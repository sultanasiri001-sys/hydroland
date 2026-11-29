import * as DocumentPicker from 'expo-document-picker';
import {File, Paths} from 'expo-file-system';
import {SessionChangedError} from './session';

export async function pickCatalogCsv(current: () => boolean) {
  if (!current()) throw new SessionChangedError();
  const selected = await DocumentPicker.getDocumentAsync({type: ['text/csv', 'text/comma-separated-values', 'text/plain', 'application/csv'], multiple: false, copyToCacheDirectory: true});
  if (selected.canceled || !selected.assets[0]) return null;
  const asset = selected.assets[0], file = new File(asset.uri);
  try {
    if (!current()) throw new SessionChangedError();
    if (!file.exists || file.size < 1 || file.size > 2 * 1024 * 1024 || !asset.name.toLowerCase().endsWith('.csv')) throw new Error('اختر CSV بحد أقصى ٢ ميغابايت. / Choose a CSV up to 2 MB.');
    const bytes = await file.bytes(); if (!current()) throw new SessionChangedError();
    return new TextDecoder('utf-8', {fatal: true}).decode(bytes);
  } finally {if (asset.uri.startsWith(Paths.cache.uri) && file.exists) file.delete();}
}

export async function withDamagePdf<T>(amountMinor: number, kind: string, current: () => boolean, upload: (body: FormData) => Promise<T>) {
  const requireCurrent = () => {if (!current()) throw new SessionChangedError();};
  requireCurrent();
  const selected = await DocumentPicker.getDocumentAsync({type: 'application/pdf', multiple: false, copyToCacheDirectory: true});
  if (selected.canceled || !selected.assets[0]) throw new Error('لم يُختَر مستند. / No document was selected.');
  const asset = selected.assets[0], file = new File(asset.uri);
  try {
    requireCurrent();
    if (!file.exists || file.size < 5 || file.size > 10_000_000 || (asset.mimeType && asset.mimeType !== 'application/pdf')) throw new Error('مستند PDF بحد أقصى ١٠ ميغابايت مطلوب. / A PDF up to 10 MB is required.');
    const bytes = await file.bytes(); requireCurrent();
    if (String.fromCharCode(...bytes.slice(0, 5)) !== '%PDF-') throw new Error('محتوى الملف ليس PDF. / The file content is not PDF.');
    const body = new FormData(); body.append('amountMinor', String(amountMinor)); body.append('kind', kind);
    body.append('document', {uri: file.uri, name: asset.name, type: 'application/pdf'} as unknown as Blob);
    requireCurrent(); const result = await upload(body); requireCurrent(); return result;
  } finally {if (asset.uri.startsWith(Paths.cache.uri) && file.exists) file.delete();}
}
