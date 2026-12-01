import { createHash } from 'node:crypto';
import { parseDiveProgressionPolicy, DiveProgressionError } from './training-dive-progression';
import type { DiveProgressionPolicyV2 } from './training-dive-progression';

export type BoundDiveProgression = Omit<DiveProgressionPolicyV2, 'profileHash'>;
export const NON_WATER_TRAINING_ENVIRONMENTS = ['ONLINE','CLASSROOM','SURFACE'] as const;
export const isNonWaterTrainingEnvironment = (value: unknown): value is typeof NON_WATER_TRAINING_ENVIRONMENTS[number] =>
  (NON_WATER_TRAINING_ENVIRONMENTS as readonly unknown[]).includes(value);

/** An agency's reviewed programme, not a universal ISO-to-agency substitution. */
export type TrainingStandardProfile = {
  agencyCode: string;
  programCode: string;
  level: string;
  edition: string;
  diveProgression?: BoundDiveProgression;
  sources: Array<{ authority: 'AGENCY' | 'ISO' | 'SAUDI'; reference: string; edition: string; locator: string }>;
  requirements: {
    minimumAge: number;
    minimumCompletedSessions: number;
    minimumOpenWaterDives: number;
    /** Additional signed bottom-time total, not a per-dive qualification alternative. */
    minimumOpenWaterMinutes: number;
    instructorCredentialTitles: string[];
    prerequisites: Array<{ issuer: string; title: string }>;
    requiredSkillCodes: string[];
    requiredFormCodes: string[];
    supervision: Array<{
      environment: 'POOL' | 'CONFINED_WATER' | 'OPEN_WATER' | typeof NON_WATER_TRAINING_ENVIRONMENTS[number];
      minimumAge: number;
      maximumAge: number;
      studentsPerInstructor: number;
      maximumDepthMetres: number;
    }>;
  };
};

export class TrainingStandardError extends Error {
  readonly code: string;
  constructor(code: string, message: string) { super(message); this.name = 'TrainingStandardError'; this.code = code; }
}
function fail(code: string, message: string): never { throw new TrainingStandardError(code, message); }
const object = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return fail('INVALID_STANDARD', 'بيانات معيار التدريب غير صالحة.');
  return value as Record<string, unknown>;
};
function keys(value: Record<string, unknown>, allowed: string[]) {
  if (Object.keys(value).some(key => !allowed.includes(key))) fail('INVALID_STANDARD', 'حقول معيار التدريب غير معروفة.');
}
function text(value: unknown, maximum = 200): string {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > maximum) return fail('INVALID_STANDARD', 'مرجع أو إصدار معيار التدريب ناقص.');
  return value.trim();
}
function integer(value: unknown, maximum: number, minimum = 0): number {
  if (!Number.isSafeInteger(value) || (value as number) < minimum || (value as number) > maximum) return fail('INVALID_STANDARD', 'حدود معيار التدريب غير صالحة.');
  return value as number;
}
function strings(value: unknown, required = false): string[] {
  if (!Array.isArray(value) || value.length > 200 || (required && !value.length)) return fail('INVALID_STANDARD', 'قائمة متطلبات معيار التدريب ناقصة.');
  const result = value.map(item => text(item));
  if (new Set(result).size !== result.length) fail('INVALID_STANDARD', 'متطلبات معيار التدريب مكررة.');
  return result;
}
export function parseTrainingStandard(value: unknown): TrainingStandardProfile {
  const input = object(value);
  keys(input, ['agencyCode', 'programCode', 'level', 'edition', 'sources', 'requirements', 'diveProgression']);
  const agencyCode = text(input.agencyCode, 80).toUpperCase(), programCode = text(input.programCode, 80);
  if (!/^[A-Z0-9][A-Z0-9._-]{1,79}$/.test(agencyCode)) fail('INVALID_STANDARD', 'رمز المنظمة غير صالح.');
  if (!Array.isArray(input.sources) || !input.sources.length || input.sources.length > 30) fail('SOURCE_REQUIRED', 'أرفق مراجع المنظمة والانطباق قبل الاعتماد.');
  const sources = (input.sources as unknown[]).map(item => {
    const source = object(item); keys(source, ['authority', 'reference', 'edition', 'locator']);
    if (!['AGENCY', 'ISO', 'SAUDI'].includes(String(source.authority))) fail('INVALID_STANDARD', 'نوع مصدر المعيار غير صالح.');
    return { authority: source.authority as 'AGENCY' | 'ISO' | 'SAUDI', reference: text(source.reference, 1000), edition: text(source.edition, 80), locator: text(source.locator, 1000) };
  });
  if (!sources.some(source => source.authority === 'AGENCY')) fail('AGENCY_SOURCE_REQUIRED', 'مرجع ISO وحده لا يثبت تفاصيل برنامج المنظمة.');
  const requirements = object(input.requirements);
  keys(requirements, ['minimumAge', 'minimumCompletedSessions', 'minimumOpenWaterDives', 'minimumOpenWaterMinutes', 'instructorCredentialTitles', 'prerequisites', 'requiredSkillCodes', 'requiredFormCodes', 'supervision']);
  if (!Array.isArray(requirements.prerequisites) || requirements.prerequisites.length > 50) fail('INVALID_STANDARD', 'متطلبات الالتحاق ناقصة.');
  const prerequisites = (requirements.prerequisites as unknown[]).map(item => {
    const prerequisite = object(item); keys(prerequisite, ['issuer', 'title']);
    return { issuer: text(prerequisite.issuer, 100).toUpperCase(), title: text(prerequisite.title) };
  });
  if (!Array.isArray(requirements.supervision) || !requirements.supervision.length || requirements.supervision.length > 30) fail('INVALID_STANDARD', 'حدود الإشراف حسب العمر والبيئة مطلوبة.');
  const supervision = (requirements.supervision as unknown[]).map(item => {
    const band = object(item); keys(band, ['environment', 'minimumAge', 'maximumAge', 'studentsPerInstructor', 'maximumDepthMetres']);
    if (!['POOL', 'CONFINED_WATER', 'OPEN_WATER', ...NON_WATER_TRAINING_ENVIRONMENTS].includes(String(band.environment))) fail('INVALID_STANDARD', 'بيئة التدريب غير صالحة.');
    const minimumAge = integer(band.minimumAge, 120), maximumAge = integer(band.maximumAge, 120);
    if (maximumAge < minimumAge) fail('INVALID_STANDARD', 'نطاق العمر معكوس.');
    const nonWater=isNonWaterTrainingEnvironment(band.environment);
    // Zero is the stored compatibility value, never a claimed non-water depth.
    // Authors omit this field for non-water contexts; stored profiles remain parseable.
    if (nonWater ? band.maximumDepthMetres!==undefined&&band.maximumDepthMetres!==0 : typeof band.maximumDepthMetres !== 'number' || !Number.isFinite(band.maximumDepthMetres) || band.maximumDepthMetres < 0 || band.maximumDepthMetres > 200) fail('INVALID_STANDARD', 'حد العمق غير صالح.');
    return { environment: band.environment as TrainingStandardProfile['requirements']['supervision'][number]['environment'], minimumAge, maximumAge, studentsPerInstructor: integer(band.studentsPerInstructor, 100, 1), maximumDepthMetres: nonWater?0:band.maximumDepthMetres as number };
  });
  const minimumOpenWaterDives = integer(requirements.minimumOpenWaterDives, 10000), minimumOpenWaterMinutes = integer(requirements.minimumOpenWaterMinutes, 100000);
  const requiredSkillCodes = strings(requirements.requiredSkillCodes, true);
  let diveProgression: BoundDiveProgression | undefined;
  if (input.diveProgression !== undefined) {
    const value = object(input.diveProgression);
    if (Object.hasOwn(value, 'profileHash')) fail('INVALID_STANDARD', 'بصمة التدرج مشتقة من المعيار الكامل، ولا تقبل بصمة منفصلة.');
    try {
      // Validate all policy fields before hashing the complete source profile.
      // The placeholder never leaves validation and creates no circular hash.
      const parsed = parseDiveProgressionPolicy({ ...value, profileHash: '0'.repeat(64) });
      if (parsed.schemaVersion !== 2) fail('INVALID_STANDARD', 'ربط أدلة الغوص يتطلب الإصدار الثاني الصريح.');
      const { profileHash: _validationHash, ...definition } = parsed;
      diveProgression = definition;
    } catch (error) {
      if (error instanceof DiveProgressionError) fail('INVALID_STANDARD', 'سياسة تدرج الغوص أو أدلتها غير مكتملة.');
      throw error;
    }
    if (diveProgression.qualifyingDives.some(rule => rule.requiredSkillCodesBeforeDive.some(code => !requiredSkillCodes.includes(code)))) fail('INVALID_STANDARD', 'متطلبات ما قبل الغوص يجب أن تكون ضمن مهارات البرنامج الموثقة.');
    if (minimumOpenWaterDives !== diveProgression.qualifyingDives.length) fail('INVALID_STANDARD', 'عدد الغوصات يجب أن يطابق تسلسل سياسة الأدلة.');
  } else if (minimumOpenWaterDives > 0 || minimumOpenWaterMinutes > 0) fail('DIVE_PROGRESSION_POLICY_REQUIRED', 'برنامج الغوص يتطلب سياسة تدرج موثقة ضمن بصمة المصدر.');
  return { agencyCode, programCode, level: text(input.level, 80), edition: text(input.edition, 80), sources, ...(diveProgression ? { diveProgression } : {}),
    requirements: { minimumAge: integer(requirements.minimumAge, 120), minimumCompletedSessions: integer(requirements.minimumCompletedSessions, 10000), minimumOpenWaterDives, minimumOpenWaterMinutes, instructorCredentialTitles: strings(requirements.instructorCredentialTitles, true), prerequisites, requiredSkillCodes, requiredFormCodes: strings(requirements.requiredFormCodes), supervision } };
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value && typeof value === 'object') return '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + canonical((value as Record<string, unknown>)[key])).join(',') + '}';
  return JSON.stringify(value);
}
export const trainingStandardHash = (profile: TrainingStandardProfile) => createHash('sha256').update(canonical(parseTrainingStandard(profile))).digest('hex');
export function trainingStandardProgressionPolicy(profile: TrainingStandardProfile): DiveProgressionPolicyV2 | undefined {
  const parsed = parseTrainingStandard(profile);
  return parsed.diveProgression ? { ...parsed.diveProgression, profileHash: trainingStandardHash(parsed) } : undefined;
}
export type TrainingStandardBinding = { profileId: string; profileHash: string; agencyCode: string; programCode: string; level: string; edition: string };
export function trainingStandardBinding(profileId: string, profile: TrainingStandardProfile): TrainingStandardBinding {
  return { profileId, profileHash: trainingStandardHash(profile), agencyCode: profile.agencyCode, programCode: profile.programCode, level: profile.level, edition: profile.edition };
}
export function assertTrainingStandardBinding(binding: TrainingStandardBinding | undefined, id: string, profile: TrainingStandardProfile, courseCode: string) {
  if (!binding) fail('STANDARD_SELECTION_REQUIRED', 'اختر المنظمة وبرنامجًا بإصدار معتمد قبل بدء التدريب.');
  const expected = trainingStandardBinding(id, profile);
  if (Object.entries(expected).some(([key, value]) => binding![key as keyof TrainingStandardBinding] !== value) || courseCode !== profile.programCode) fail('STANDARD_BINDING_MISMATCH', 'تغير المعيار أو لا يطابق برنامج الدورة؛ يلزم مراجعة موثقة.');
}
export type VerifiedTrainingCredential = { issuer: string; title: string; verificationStatus: string; issuedAt: Date | null; expiresAt: Date | null };
export function hasTrainingCredential(credentials: VerifiedTrainingCredential[], issuer: string, titles: string[], now: Date) {
  return credentials.some(row => row.issuer.trim().toUpperCase() === issuer.toUpperCase() && titles.includes(row.title.trim()) && row.verificationStatus === 'VERIFIED' && (!row.issuedAt || row.issuedAt <= now) && (!row.expiresAt || row.expiresAt > now));
}
export function ageOn(dateOfBirth: Date | null | undefined, at: Date): number | null {
  if (!dateOfBirth || !Number.isFinite(dateOfBirth.getTime()) || dateOfBirth > at) return null;
  // Programme eligibility is evaluated on the Saudi calendar day of the activity.
  const day = new Date(at.getTime() + 3 * 60 * 60 * 1000);
  let age = day.getUTCFullYear() - dateOfBirth.getUTCFullYear();
  if (day.getUTCMonth() < dateOfBirth.getUTCMonth() || (day.getUTCMonth() === dateOfBirth.getUTCMonth() && day.getUTCDate() < dateOfBirth.getUTCDate())) age--;
  return age;
}
export function trainingSupervisionLimits(profile: TrainingStandardProfile, age: number, environment: string) {
  if (!Number.isSafeInteger(age) || age < profile.requirements.minimumAge) fail('AGE_REQUIREMENT', 'عمر المتدرب لا يستوفي متطلبات البرنامج.');
  const bands = profile.requirements.supervision.filter(row => row.environment === environment && row.minimumAge <= age && row.maximumAge >= age);
  if (!bands.length) fail('SUPERVISION_REVIEW_REQUIRED', 'لا يوجد حد إشراف معتمد لهذا العمر وبيئة التدريب.');
  // Intersect applicable limits. No invented assistant multipliers or permissive fallback.
  return { studentsPerInstructor: Math.min(...bands.map(row => row.studentsPerInstructor)), maximumDepthMetres: Math.min(...bands.map(row => row.maximumDepthMetres)) };
}
export function assertTrainingContextDepth(context: Record<string,unknown>, maximumDepthMetres: number) {
  if(isNonWaterTrainingEnvironment(context.environment)){
    if(context.plannedMaximumDepthMetres!==undefined||context.diveKind!==undefined||context.qualifyingNumber!==undefined)
      fail('NON_WATER_CONTEXT_INVALID','سياق التدريب غير المائي لا يتضمن عمقًا أو تصنيف غوصة.');
    return;
  }
  if(typeof context.plannedMaximumDepthMetres!=='number'||!Number.isFinite(context.plannedMaximumDepthMetres)||context.plannedMaximumDepthMetres<0||context.plannedMaximumDepthMetres>maximumDepthMetres)
    fail('TRAINING_DEPTH_REQUIRED','حد العمق المخطط غير موثق أو يتجاوز حد البرنامج لهذا العمر والبيئة.');
}
export function trainingContextDeliveryMode(environment:unknown){
  return environment==='ONLINE'?'ONLINE':environment==='CLASSROOM'?'THEORY':environment==='SURFACE'?'PRACTICAL':'BLENDED';
}
export function assertTrainingStageContext(context:Record<string,unknown>,deliveryMode:unknown){
  if(isNonWaterTrainingEnvironment(context.environment)&&deliveryMode!==trainingContextDeliveryMode(context.environment)&&deliveryMode!=='BLENDED')
    fail('TRAINING_STAGE_CONTEXT_REQUIRED','اختر مرحلة أصلية بطريقة تقديم تطابق سياق البرنامج المعتمد.');
}
export function trainingCompletionGaps(profile: TrainingStandardProfile, evidence: { completedSessions: number; completedSkillCodes: string[]; verifiedFormCodes: string[]; verifiedOpenWaterDives: number; verifiedOpenWaterBottomSeconds: number }) {
  const gaps: string[] = [];
  if (!Number.isSafeInteger(evidence.completedSessions) || evidence.completedSessions < profile.requirements.minimumCompletedSessions) gaps.push('STANDARD_SESSIONS_REQUIRED');
  if (!Number.isSafeInteger(evidence.verifiedOpenWaterDives) || evidence.verifiedOpenWaterDives < profile.requirements.minimumOpenWaterDives) gaps.push('STANDARD_DIVES_REQUIRED');
  if (!Number.isSafeInteger(evidence.verifiedOpenWaterBottomSeconds) || evidence.verifiedOpenWaterBottomSeconds < profile.requirements.minimumOpenWaterMinutes * 60) gaps.push('STANDARD_WATER_MINUTES_REQUIRED');
  if (profile.requirements.requiredSkillCodes.some(code => !evidence.completedSkillCodes.includes(code))) gaps.push('STANDARD_SKILLS_REQUIRED');
  if (profile.requirements.requiredFormCodes.some(code => !evidence.verifiedFormCodes.includes(code))) gaps.push('STANDARD_FORMS_REQUIRED');
  return gaps;
}
