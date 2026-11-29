import {integer, moneyInput, object, Row, text} from './product-model';
import {saudiDateTime} from './product-store-contract';

export const catalogColumns = [
  ['sku', 'رقم المنتج', 'SKU'], ['nameAr', 'اسم المنتج', 'Product name'], ['description', 'الوصف', 'Description'],
  ['category', 'التصنيف', 'Category'], ['brand', 'العلامة التجارية', 'Brand'], ['family', 'رمز مجموعة المقاسات', 'Variant group code'],
  ['size', 'المقاس', 'Size'], ['color', 'اللون', 'Color'], ['barcode', 'الباركود', 'Barcode'], ['price', 'السعر الأساسي', 'Base price'],
  ['sale', 'سعر البيع بعد الخصم', 'Sale price'], ['currency', 'العملة', 'Currency'], ['stock', 'المخزون', 'Stock'],
  ['status', 'الحالة', 'Status'], ['startsAt', 'بداية الخصم', 'Sale start'], ['endsAt', 'نهاية الخصم', 'Sale end'], ['kind', 'نوع العرض', 'Offer type'],
] as const;
export const catalogLabels = [['family', 'رمز مجموعة المقاسات', 'Variant group'], ['size', 'المقاس', 'Size'], ['color', 'اللون', 'Color'], ['barcode', 'الباركود', 'Barcode'], ['category', 'التصنيف', 'Category'], ['brand', 'العلامة التجارية', 'Brand']] as const;
const invalid = () => new Error('تحقق من أعمدة الكتالوج والقيم والعملة وفترة الخصم. / Check catalog columns, values, currency and sale period.');
export function decimalMinor(value: unknown, currency: unknown = 'SAR'): string {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0 || typeof currency !== 'string' || !/^[A-Z]{3}$/.test(currency)) return '';
  const digits = new Intl.NumberFormat('en', {style: 'currency', currency}).resolvedOptions().maximumFractionDigits ?? 2;
  const parts = String(value).padStart(digits + 1, '0');
  return digits ? parts.slice(0, -digits) + '.' + parts.slice(-digits) : parts;
}
export function riyadhInput(value: unknown): string {
  return typeof value === 'string' && Number.isFinite(Date.parse(value)) ? new Date(Date.parse(value) + 3 * 3600000).toISOString().slice(0, 16) : '';
}
export function saleInput(values: Record<string, string>, base: number, currency = 'SAR', previous: Row = {}) {
  const salePriceMinor = values.sale?.trim() ? moneyInput(values.sale.trim(), currency) : null;
  const timestamp = (key: string) => values[key]?.trim() ? typeof previous[key] === 'string' && values[key] === riyadhInput(previous[key]) ? new Date(previous[key] as string).toISOString() : saudiDateTime(values[key]!.trim()) : null;
  const startsAt = timestamp('startsAt'), endsAt = timestamp('endsAt');
  if (salePriceMinor !== null && (salePriceMinor <= 0 || salePriceMinor >= base) || (startsAt || endsAt) && salePriceMinor === null || startsAt && endsAt && startsAt >= endsAt) throw invalid();
  return {salePriceMinor, startsAt, endsAt};
}
export function catalogInput(values: Record<string, string>, base: number, currency = 'SAR', previous: Row = {}) {
  const labels: Record<string, string> = {};
  for (const [key] of catalogLabels) {
    const value = (values[key] ?? '').trim();
    if (value.length > 100 || /[\u0000-\u001f\u007f]/.test(value)) throw invalid();
    labels[key] = value;
  }
  return {...labels, ...saleInput(values, base, currency, previous)};
}
export function saleState(row: Row, now = new Date().toISOString()) {
  const details = object(row.catalogDetails);
  return details.salePriceMinor == null ? 'NONE' : typeof details.startsAt === 'string' && details.startsAt > now ? 'SCHEDULED' : typeof details.endsAt === 'string' && details.endsAt <= now ? 'ENDED' : 'ACTIVE';
}
/** RFC 4180 fields, 200 data rows, no loose quote recovery and no evaluation. */
export function parseCatalogCsv(source: string, statuses = false, provider = false): Row[] {
  if (new TextEncoder().encode(source).length > 2 * 1024 * 1024) throw invalid();
  const input = source.replace(/^\uFEFF/, ''), records: string[][] = [], row: string[] = [];
  let field = '', quoted = false, closed = false;
  const finish = () => {row.push(field); field = ''; closed = false;};
  const nextRow = () => {finish(); if (row.some(value => value !== '')) records.push([...row]); row.length = 0; if (records.length > 201) throw invalid();};
  for (let i = 0; i < input.length; i++) {
    const character = input[i]!;
    if (quoted) {if (character !== '"') field += character; else if (input[i + 1] === '"') {field += '"'; i++;} else {quoted = false; closed = true;} continue;}
    if (character === ',') {finish(); continue;}
    if (character === '\r' || character === '\n') {if (character === '\r' && input[i + 1] === '\n') i++; nextRow(); continue;}
    if (closed) throw invalid();
    if (character === '"') {if (field) throw invalid(); quoted = true;} else field += character;
  }
  if (quoted) throw invalid(); nextRow();
  const [header, ...data] = records;
  if (!header || !data.length || data.length > 200) throw invalid();
  const names = header.map(value => catalogColumns.find(column => (column as readonly string[]).includes(value.trim()))?.[0]);
  if (names.some(value => !value) || new Set(names).size !== names.length || ['sku', 'nameAr', 'price', 'stock', 'kind'].some(value => !(names as string[]).includes(value))) throw invalid();
  const skus = new Set<string>();
  return data.map((record, index) => {
    try {
      if (record.length !== names.length) throw invalid();
      const values = Object.fromEntries(names.map((name, column) => [name!, record[column]!.trim()])), currency = values.currency || 'SAR';
      if (!values.sku || values.sku.length > 80 || !values.nameAr || values.nameAr.length > 240 || (values.description?.length ?? 0) > 4000 || !['GOODS', 'SERVICE'].includes(values.kind!) || !/^[A-Z]{3}$/.test(currency) || provider && currency !== 'SAR' || skus.has(values.sku)) throw invalid();
      skus.add(values.sku);
      const priceMinor = moneyInput(values.price!, currency), stockQuantity = integer(values.stock!, 0, 2147483647);
      if (priceMinor > 2147483647) throw invalid();
      const status = statuses ? values.status || 'DRAFT' : 'DRAFT'; if (!['DRAFT', 'ACTIVE', 'INACTIVE'].includes(status)) throw invalid();
      const timestamps: Record<string, string | null> = {startsAt: null, endsAt: null};
      for (const key of ['startsAt', 'endsAt']) if (values[key]) {
        if (!/T.*(Z|[+-]\d\d:\d\d)$/.test(values[key]!) || !Number.isFinite(Date.parse(values[key]!))) throw invalid();
        timestamps[key] = new Date(values[key]!).toISOString();
      }
      const details = {...catalogInput({...values, startsAt: '', endsAt: ''}, priceMinor, currency), ...timestamps};
      if ((details.startsAt || details.endsAt) && details.salePriceMinor === null || details.startsAt && details.endsAt && details.startsAt >= details.endsAt) throw invalid();
      return {sku: values.sku, nameAr: values.nameAr, description: values.description || '', kind: values.kind, status, currency, priceMinor, stockQuantity, catalogDetails: details};
    } catch (error) {throw new Error('السطر / Row ' + (index + 2) + ': ' + (error instanceof Error ? error.message : 'Invalid value'));}
  });
}
/** Prefix spreadsheet formulas while keeping commas, quotes and line breaks intact. */
export function csvText(records: unknown[][]) {
  const cell = (value: unknown) => {const raw = String(value ?? ''), literal = /^[\s\uFEFF]*[=+@-]/.test(raw) || /^[\t\r\n]/.test(raw) ? "'" + raw : raw; return '"' + literal.replace(/"/g, '""') + '"';};
  return '\uFEFF' + records.map(record => record.map(cell).join(',')).join('\r\n');
}
export function catalogCsv(products: Row[]) {
  return csvText([catalogColumns.map(column => column[0]), ...products.map(row => {
    const details = object(row.catalogDetails);
    return [row.sku, row.nameAr, row.description, details.category, details.brand, details.family, details.size, details.color, details.barcode, decimalMinor(row.priceMinor, row.currency), decimalMinor(details.salePriceMinor, row.currency), row.currency, row.stockQuantity, row.status, details.startsAt, details.endsAt, row.kind ?? 'GOODS'];
  })]);
}
export function orderCsv(orders: Row[]) {return csvText([['id', 'createdAt', 'status', 'orderValue', 'currency'], ...orders.map(row => [text(row.id), row.createdAt, row.status, decimalMinor(row.totalMinor, row.currency), row.currency])]);}
