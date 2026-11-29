import * as DocumentPicker from 'expo-document-picker';
import {File, Paths} from 'expo-file-system';
import {SessionChangedError} from './session';

/** Only the picker-owned cache copy is erased; original provider documents stay untouched. */
export async function withDocumentPdf<T>(current: () => boolean, work: (file: {filename: string; mimeType: 'application/pdf'; base64: string}) => Promise<T>): Promise<T | null> {
  if (!current()) throw new SessionChangedError();
  const picked = await DocumentPicker.getDocumentAsync({type: 'application/pdf', copyToCacheDirectory: true, multiple: false});
  if (picked.canceled || !picked.assets?.[0]) return null;
  const asset = picked.assets[0], file = new File(asset.uri);
  try {
    if (!current()) throw new SessionChangedError();
    if (asset.mimeType && asset.mimeType !== 'application/pdf' || !file.exists || file.size < 5 || file.size > 10_000_000) throw new Error('Choose a PDF up to 10 MB.');
    const bytes = await file.bytes();
    if (bytes.length < 5 || bytes.length > 10_000_000 || String.fromCharCode(...bytes.subarray(0, 5)) !== '%PDF-') throw new Error('A valid PDF is required.');
    const base64 = await file.base64(); bytes.fill(0);
    if (!current()) throw new SessionChangedError();
    const filename = asset.name.replace(/[\\/\u0000-\u001f\u007f]/g, '_').slice(0, 176).replace(/\.pdf$/i, '') + '.pdf';
    return await work({filename, mimeType: 'application/pdf', base64});
  } finally {if (asset.uri.startsWith(Paths.cache.uri.replace(/\/$/, '') + '/') && file.exists) file.delete();}
}
export async function withDocumentLogo<T>(current: () => boolean, work: (file: {mimeType: string; base64: string}) => Promise<T>): Promise<T | null> {
  if (!current()) throw new SessionChangedError();
  const picked = await DocumentPicker.getDocumentAsync({type: ['image/png', 'image/jpeg'], copyToCacheDirectory: true, multiple: false});
  if (picked.canceled || !picked.assets?.[0]) return null;
  const asset = picked.assets[0], file = new File(asset.uri);
  try {
    if (!current()) throw new SessionChangedError();
    if (!file.exists || file.size < 3 || file.size > 2_000_000) throw new Error('Choose a PNG or JPEG logo up to 2 MB.');
    const bytes = await file.bytes(), png = bytes.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value), jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    if (!png && !jpeg || bytes.length > 2_000_000) throw new Error('A PNG or JPEG image is required.');
    const base64 = await file.base64(); bytes.fill(0); if (!current()) throw new SessionChangedError();
    return await work({mimeType: png ? 'image/png' : 'image/jpeg', base64});
  } finally {if (asset.uri.startsWith(Paths.cache.uri.replace(/\/$/, '') + '/') && file.exists) file.delete();}
}
