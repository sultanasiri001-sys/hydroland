import {useState} from 'react';
import {useProduct} from './product-context';
import {object, rows, Row, text} from './product-model';
import {Button, Card, Choices, Field, Heading, Paragraph} from './product-ui';

export const DOCUMENT_DEPARTMENTS = ['HR', 'TRAINING', 'MARINE_OPERATIONS', 'INVENTORY_LOGISTICS', 'FINANCE', 'SAFETY_COMPLIANCE_RISK', 'CUSTOMER_EXPERIENCE', 'MARKETING_GROWTH', 'TECHNOLOGY_CYBERSECURITY', 'FACILITIES_ASSETS_MAINTENANCE', 'ADMIN_AFFAIRS_RECORDS', 'EXECUTIVE_GOVERNANCE', 'RND_MARKET_INTELLIGENCE', 'LEGAL_CONTRACTS_INSURANCE'];
const names: Record<string, [string, string]> = {HR: ['الموارد البشرية', 'Human resources'], TRAINING: ['التدريب', 'Training'], MARINE_OPERATIONS: ['العمليات البحرية', 'Marine operations'], INVENTORY_LOGISTICS: ['المخزون والإمداد', 'Inventory and logistics'], FINANCE: ['المالية', 'Finance'], SAFETY_COMPLIANCE_RISK: ['السلامة والامتثال', 'Safety and compliance'], CUSTOMER_EXPERIENCE: ['تجربة العميل', 'Customer experience'], MARKETING_GROWTH: ['التسويق والنمو', 'Marketing and growth'], TECHNOLOGY_CYBERSECURITY: ['التقنية والأمن', 'Technology and security'], FACILITIES_ASSETS_MAINTENANCE: ['المرافق والصيانة', 'Facilities and maintenance'], ADMIN_AFFAIRS_RECORDS: ['الشؤون الإدارية', 'Administrative records'], EXECUTIVE_GOVERNANCE: ['التنفيذ والحوكمة', 'Executive governance'], RND_MARKET_INTELLIGENCE: ['البحث ودراسة السوق', 'Research and market intelligence'], LEGAL_CONTRACTS_INSURANCE: ['القانون والعقود والتأمين', 'Legal, contracts and insurance']};
export function departmentOptions(t: (ar: string, en: string) => string) {return DOCUMENT_DEPARTMENTS.map(value => ({value, label: t(...names[value]!)}));}
export function answerPayload(fields: Row[], value: Row): Row {return Object.fromEntries(fields.filter(field => !['SECTION', 'STATEMENT'].includes(text(field.type)) && value[text(field.key)] !== undefined).map(field => [text(field.key), value[text(field.key)]]));}
export function completePayload(fields: Row[], value: Row) {
  return fields.every(field => {
    if (['SECTION', 'STATEMENT'].includes(text(field.type))) return true;
    const answer = value[text(field.key)], empty = answer === undefined || answer === null || typeof answer === 'string' && !answer.trim();
    if (empty) return field.required !== true;
    if (field.type === 'NUMBER') return /^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(String(answer)) && Number.isFinite(Number(answer));
    if (field.type === 'DATE') return typeof answer === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(answer) && Number.isFinite(Date.parse(answer + 'T00:00:00Z')) && new Date(answer + 'T00:00:00Z').toISOString().slice(0, 10) === answer;
    if (field.type === 'SELECT') return Array.isArray(field.options) && field.options.includes(answer);
    if (field.type === 'BOOLEAN') return typeof answer === 'boolean';
    if (field.type === 'TABLE') return Array.isArray(answer) && (field.required !== true || answer.length > 0) && answer.length <= 100 && answer.every(item => Object.values(object(item)).some(cell => cell !== undefined && cell !== null && String(cell).trim()));
    return typeof answer === 'string' && answer.length <= 8000;
  });
}
export function DocumentFields({fields, values, change, locked = {}, prefix = 'document-field'}: {fields: Row[]; values: Row; change?: (values: Row) => void; locked?: Row; prefix?: string}) {
  const {locale, t} = useProduct();
  return <>{fields.map(field => {
    const key = text(field.key), label = text(locale === 'ar' ? field.labelAr : field.labelEn, text(field.labelAr)), value = values[key], set = (next: unknown) => change?.({...values, [key]: next});
    if (field.type === 'SECTION') return <Heading key={key}>{label}</Heading>;
    if (field.type === 'STATEMENT') return <Paragraph key={key}>{text(locale === 'ar' ? field.contentAr : field.contentEn)}</Paragraph>;
    if (!change || Object.hasOwn(locked, key)) return <Card key={key} title={label}><DocumentValue value={value}/>{change ? <Paragraph muted>{t('هذا الحقل مرتبط بسجل مصدر محفوظ.', 'This field is bound to a saved source record.')}</Paragraph> : null}</Card>;
    if (field.type === 'BOOLEAN') return <Choices key={key} testID={prefix + '-' + key} label={label + (field.required ? ' *' : '')} value={value === true ? 'true' : value === false ? 'false' : ''} onChange={next => set(next === 'true')} options={[{value: 'true', label: t('نعم', 'Yes')}, {value: 'false', label: t('لا', 'No')}]}/>;
    if (field.type === 'SELECT') return <Choices key={key} testID={prefix + '-' + key} label={label + (field.required ? ' *' : '')} value={text(value, '')} onChange={set} options={(Array.isArray(field.options) ? field.options : []).map(option => ({value: text(option), label: text(option)}))}/>;
    if (field.type === 'TABLE') return <DocumentTable key={key} field={field} values={rows(value, [])} change={set} prefix={prefix + '-' + key}/>;
    return <Field key={key} testID={prefix + '-' + key} label={label + (field.required ? ' *' : '')} value={text(value, '')} onChange={set} multiline={['TEXTAREA', 'LONG_TEXT', 'SIGNATURE'].includes(text(field.type))} keyboard={field.type === 'NUMBER' ? 'decimal-pad' : 'default'} placeholder={field.type === 'DATE' ? 'YYYY-MM-DD' : undefined} maxLength={8000}/>;
  })}</>;
}
/** Saved typed values are rendered as readable cells, never raw JSON. */
export function DocumentValue({value}: {value: unknown}) {
  const {t} = useProduct();
  if (Array.isArray(value)) return <>{value.map((item, index) => <Card key={index} title={t('صف ', 'Row ') + (index + 1)}>{Object.entries(object(item)).map(([label, cell]) => <Paragraph key={label}>{label + ': ' + (typeof cell === 'boolean' ? cell ? t('نعم', 'Yes') : t('لا', 'No') : text(cell))}</Paragraph>)}</Card>)}</>;
  if (value && typeof value === 'object') return <>{Object.entries(object(value)).filter(([, cell]) => cell === null || ['string', 'number', 'boolean'].includes(typeof cell)).map(([label, cell]) => <Paragraph key={label}>{label + ': ' + text(cell)}</Paragraph>)}</>;
  return <Paragraph>{typeof value === 'boolean' ? value ? t('نعم', 'Yes') : t('لا', 'No') : text(value)}</Paragraph>;
}
function DocumentTable({field, values, change, prefix}: {field: Row; values: Row[]; change: (rows: Row[]) => void; prefix: string}) {
  const {locale, t} = useProduct(), supplied = Array.isArray(field.options) ? field.options.map(value => text(value)) : [], initial = supplied.length ? supplied : [...new Set(values.flatMap(row => Object.keys(row)))];
  const [columns, setColumns] = useState(initial.length ? initial : [t('البيان', 'Description')]), [column, setColumn] = useState('');
  return <Card title={text(locale === 'ar' ? field.labelAr : field.labelEn)}>{!supplied.length ? <><Field testID={prefix + '-column'} label={t('عنوان عمود إضافي', 'Additional column heading')} value={column} onChange={setColumn} maxLength={128}/><Button testID={prefix + '-add-column'} kind="quiet" disabled={!column.trim() || columns.includes(column.trim()) || ['__proto__', 'prototype', 'constructor'].includes(column.trim()) || columns.length >= 30} label={t('إضافة العمود', 'Add column')} onPress={() => {setColumns(current => [...current, column.trim()]); setColumn('');}}/></> : null}{values.map((row, index) => <Card key={index} title={t('صف ', 'Row ') + (index + 1)}>{columns.map(key => <Field key={key} testID={prefix + '-' + index + '-' + key} label={key} value={text(row[key], '')} onChange={value => change(values.map((current, at) => at === index ? {...current, [key]: value} : current))} maxLength={8000}/>)}<Button testID={prefix + '-remove-' + index} kind="quiet" label={t('حذف الصف', 'Remove row')} onPress={() => change(values.filter((_, at) => at !== index))}/></Card>)}<Button testID={prefix + '-add-row'} kind="quiet" disabled={values.length >= 100} label={t('إضافة صف', 'Add row')} onPress={() => change([...values, Object.fromEntries(columns.map(column => [column, '']))])}/></Card>;
}
