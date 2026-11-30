import { BadRequestException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { PDFArray, PDFDict, PDFDocument, PDFName } from 'pdf-lib';

export const ACADEMY_MEDIA_LIMIT = 8 * 1024 * 1024;
export const ACADEMY_MEDIA_TYPES = ['application/pdf','video/mp4','video/webm'] as const;
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export function academyMediaObject(value: unknown, keys: string[]) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(key => !keys.includes(key)))
    throw new BadRequestException('Invalid academy media fields.');
  return value as Record<string,unknown>;
}
export function academyMediaText(value: unknown, label: string, min: number, max: number) {
  if (typeof value !== 'string' || value.trim().length < min || value.length > max || /[\u0000-\u001f\u007f]/.test(value))
    throw new BadRequestException('Invalid '+label+'.');
  return value.trim();
}
export function academyMediaId(value: unknown) {
  if (typeof value !== 'string' || !uuid.test(value)) throw new BadRequestException('A valid academy media identifier is required.');
  return value;
}
export async function validateAcademyPdfSafety(bytes: Uint8Array) {
  try {
    const pdf=await PDFDocument.load(bytes,{ignoreEncryption:false,updateMetadata:false,throwOnInvalidObject:true});
    if (!pdf.getPageCount() || pdf.catalog.has(PDFName.of('OpenAction')) || pdf.catalog.has(PDFName.of('AA')) ||
        /\/JavaScript\b|\/JS\s|\/Launch\b|\/EmbeddedFiles\b/.test(Buffer.from(bytes).toString('latin1'))) throw new Error('Active PDF content');
    const seen=new Set<unknown>(),forbidden=new Set(['OpenAction','AA','JavaScript','JS','Launch','EmbeddedFiles','RichMedia']);
    const inspect=(value:unknown,depth=0):void=>{
      if(seen.has(value))return;
      if(depth>40||seen.size>20000)throw new Error('PDF review budget exceeded');
      if(value instanceof PDFDict){seen.add(value);for(const[key,child]of value.entries()){if(forbidden.has(key.decodeText())||key.decodeText()==='S'&&child instanceof PDFName&&forbidden.has(child.decodeText()))throw new Error('Active PDF dictionary');inspect(child,depth+1);}}
      else if(value instanceof PDFArray){seen.add(value);for(const child of value.asArray())inspect(child,depth+1);}
    };
    for(const[,value]of pdf.context.enumerateIndirectObjects())inspect(value);
  } catch { throw new BadRequestException('Use a readable, unencrypted PDF without active content.'); }
}
export async function parseAcademyMediaUpload(value: unknown) {
  const input=academyMediaObject(value,['requestId','centerOrganizationId','catalogAgencyId','title','originalName','mimeType','base64','rightsReference','rightsValidUntil']);
  const id=academyMediaId(input.requestId),centerOrganizationId=academyMediaId(input.centerOrganizationId);
  const catalogAgencyId=academyMediaId(input.catalogAgencyId);
  const title=academyMediaText(input.title,'media title',1,200),originalName=academyMediaText(input.originalName,'filename',1,180);
  if (/[\\/]/.test(originalName)) throw new BadRequestException('Use a filename without a path.');
  const mimeType=String(input.mimeType);
  if (!(ACADEMY_MEDIA_TYPES as readonly string[]).includes(mimeType)) throw new BadRequestException('Use a PDF, MP4 or WebM file.');
  if (typeof input.base64 !== 'string' || input.base64.length === 0 || input.base64.length > 4*Math.ceil(ACADEMY_MEDIA_LIMIT/3) || input.base64.length%4)
    throw new BadRequestException('Media exceeds the private upload limit.');
  const bytes=Buffer.from(input.base64,'base64');
  if (bytes.length < 12 || bytes.length > ACADEMY_MEDIA_LIMIT || bytes.toString('base64') !== input.base64) throw new BadRequestException('Invalid media bytes.');
  if (mimeType === 'application/pdf') {
    await validateAcademyPdfSafety(bytes);
  } else if (mimeType === 'video/mp4') {
    if (bytes.subarray(4,8).toString('ascii') !== 'ftyp' || bytes.readUInt32BE(0) < 16 || bytes.readUInt32BE(0) > bytes.length)
      throw new BadRequestException('Invalid MP4 container.');
  } else if (!bytes.subarray(0,4).equals(Buffer.from([0x1a,0x45,0xdf,0xa3])) || !bytes.subarray(4,128).includes(Buffer.from('webm'))) {
    throw new BadRequestException('Invalid WebM container.');
  }
  const rightsReference=academyMediaText(input.rightsReference,'rights reference',5,1000);
  if (typeof input.rightsValidUntil !== 'string') throw new BadRequestException('A rights expiry is required.');
  const rightsValidUntil=new Date(input.rightsValidUntil);
  if (!Number.isFinite(rightsValidUntil.getTime()) || rightsValidUntil.toISOString() !== input.rightsValidUntil || rightsValidUntil <= new Date())
    throw new BadRequestException('A future canonical rights expiry is required.');
  return {id,centerOrganizationId,catalogAgencyId,title,originalName,mimeType,byteSize:bytes.length,bytes:Uint8Array.from(bytes),
    contentHash:createHash('sha256').update(bytes).digest('hex'),rightsReference,rightsValidUntil};
}
