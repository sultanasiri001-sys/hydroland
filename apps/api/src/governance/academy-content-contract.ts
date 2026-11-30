import { createHash } from 'node:crypto';

export const ACADEMY_MAX_LESSONS = 20;
export const ACADEMY_MAX_PDF_BYTES = 2 * 1024 * 1024;
export const ACADEMY_MAX_TOTAL_PDF_BYTES = 5 * 1024 * 1024;

export class AcademyContentError extends Error {}
const fail = (message: string): never => { throw new AcademyContentError(message); };

function object(value: unknown, allowed: readonly string[]): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return fail('Invalid academy content object.');
  const row = value as Record<string, unknown>;
  if (Object.keys(row).some(key => !allowed.includes(key))) return fail('Unexpected academy content field.');
  return row;
}

function text(value: unknown, name: string, max: number): string {
  if (typeof value !== 'string' || !value.trim() || value.length > max || value.includes('\u0000')) return fail('Invalid ' + name + '.');
  return value.trim();
}

export function academyRightsExpiry(value: unknown, now: Date): Date {
  if (typeof value !== 'string') return fail('Rights expiry is required.');
  const date = new Date(value);
  if (!Number.isFinite(date.getTime()) || date.toISOString() !== value || date <= now) return fail('A future canonical rights expiry is required.');
  return date;
}

export const academyHash = (value: string | Uint8Array) => createHash('sha256').update(value).digest('hex');

function privatePdf(value: unknown): Buffer | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string' || !value || value.length > 4 * Math.ceil(ACADEMY_MAX_PDF_BYTES / 3) || value.length % 4 !== 0) return fail('Invalid PDF payload.');
  const bytes = Buffer.from(value, 'base64');
  if (bytes.length < 12 || bytes.length > ACADEMY_MAX_PDF_BYTES || bytes.toString('base64') !== value ||
      !/^%PDF-1\.[0-7]|^%PDF-2\.0/.test(bytes.subarray(0, 8).toString('ascii')) ||
      !/%%EOF[\r\n\t ]*$/.test(bytes.subarray(-1024).toString('latin1'))) return fail('A bounded canonical PDF payload is required.');
  // Container signature is not a malware scan. Downloads must be private
  // attachments; independent review and file-safety acceptance remain required.
  return bytes;
}

export type AcademyLessonDraft = {
  sequence: number; title: string; text: string | null;
  pdfBytes: Buffer | null; pdfHash: string | null; mediaAssetId: string | null; mediaHash: string | null; contentHash: string;
};

export type AcademyCurriculumDraft = {
  title: string; rightsReference: string; rightsValidUntil: Date;
  lessons: AcademyLessonDraft[]; contentHash: string;
};

export function academyLessonHash(lesson: Pick<AcademyLessonDraft, 'sequence'|'title'|'text'|'pdfHash'> & {mediaAssetId?:string|null;mediaHash?:string|null}): string {
  return academyHash(JSON.stringify({sequence: lesson.sequence, title: lesson.title, text: lesson.text, pdfHash: lesson.pdfHash,...(lesson.mediaAssetId?{mediaAssetId:lesson.mediaAssetId,mediaHash:lesson.mediaHash}:{})}));
}

export function academyCurriculumHash(draft: Pick<AcademyCurriculumDraft, 'title'|'rightsReference'|'rightsValidUntil'> & {catalogCourseId?:string|null;catalogHash?:string|null;lessons: {sequence: number; contentHash: string}[]}): string {
  return academyHash(JSON.stringify({schemaVersion: 1, title: draft.title, rightsReference: draft.rightsReference,
    rightsValidUntil: draft.rightsValidUntil.toISOString(),...(draft.catalogCourseId?{catalogCourseId:draft.catalogCourseId,catalogHash:draft.catalogHash}:{}), lessons: draft.lessons.map(lesson => ({sequence: lesson.sequence, contentHash: lesson.contentHash}))}));
}

export function parseAcademyCurriculumDraft(input: unknown, now = new Date()): AcademyCurriculumDraft {
  const body = object(input, ['title','rightsReference','rightsValidUntil','lessons']);
  const title = text(body.title, 'curriculum title', 200);
  const rightsReference = text(body.rightsReference, 'rights evidence reference', 1000);
  const rightsValidUntil = academyRightsExpiry(body.rightsValidUntil, now);
  if (!Array.isArray(body.lessons) || body.lessons.length < 1 || body.lessons.length > ACADEMY_MAX_LESSONS) return fail('A bounded ordered lesson list is required.');
  let totalPdfBytes = 0;
  const lessons = body.lessons.map((inputLesson, i): AcademyLessonDraft => {
    const lesson = object(inputLesson, ['title','text','pdfBase64','mediaAssetId','mediaHash']);
    const title = text(lesson.title, 'lesson title', 200);
    const plainText = lesson.text === undefined || lesson.text === null ? null : text(lesson.text, 'lesson text', 16000);
    const pdfBytes = privatePdf(lesson.pdfBase64);
    const mediaAssetId=lesson.mediaAssetId===undefined||lesson.mediaAssetId===null?null:text(lesson.mediaAssetId,'media asset id',100);
    const mediaHash=lesson.mediaHash===undefined||lesson.mediaHash===null?null:text(lesson.mediaHash,'media hash',64);
    if((mediaAssetId===null)!==(mediaHash===null)||mediaAssetId&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(mediaAssetId)||mediaHash&&!/^[a-f0-9]{64}$/.test(mediaHash))return fail('An exact private media source is required.');
    if (!plainText && !pdfBytes && !mediaAssetId) return fail('A lesson requires text, a PDF, or reviewed private media.');
    totalPdfBytes += pdfBytes?.length ?? 0;
    if (totalPdfBytes > ACADEMY_MAX_TOTAL_PDF_BYTES) return fail('Curriculum PDF budget exceeded.');
    const row = {sequence: i+1, title, text: plainText, mediaAssetId,mediaHash,pdfBytes, pdfHash: pdfBytes ? academyHash(pdfBytes) : null};
    return {...row, contentHash: academyLessonHash(row)};
  });
  const result = {title, rightsReference, rightsValidUntil, lessons};
  return {...result, contentHash: academyCurriculumHash(result)};
}

export function parseAcademyAcknowledgement(input: unknown): string {
  const body = object(input, ['expectedContentHash','acknowledged']);
  if (body.acknowledged !== true || typeof body.expectedContentHash !== 'string' || !/^[a-f0-9]{64}$/.test(body.expectedContentHash)) return fail('An explicit acknowledgement of the exact lesson revision is required.');
  return body.expectedContentHash;
}
