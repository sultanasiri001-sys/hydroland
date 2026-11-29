import {authorizedFetch} from './api';
import {Request} from './product-client';
import {id, object, Row, rows, text} from './product-model';

export type AssetKind = 'EQUIPMENT' | 'MARINE';
export type PassportAction = 'ISSUE' | 'UPDATE' | 'REVOKE';
export const passportStates = ['CURRENT', 'STALE', 'SUPERSEDED', 'REVOKED'];
const digest = (value: unknown) => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const count = (value: unknown, minimum = 0) => Number.isSafeInteger(value) && Number(value) >= minimum;
const timestamp = (value: unknown) => typeof value === 'string' && Number.isFinite(Date.parse(value));
const failure = () => new Error('تعذر مطابقة جواز الأصل ومصدره. / Asset passport and native source could not be verified.');
export const validPassportSource = (kind: string, sourceId: string): kind is AssetKind => ['EQUIPMENT', 'MARINE'].includes(kind) && /^[a-zA-Z0-9][a-zA-Z0-9:_-]{0,119}$/.test(sourceId);
export function passportReference(value: string): string {const token = value.trim().replace(/^hydroland:passport:/, ''); if (!digest(token)) throw new Error('رمز جواز غير صالح. / Invalid passport reference.'); return token;}
function snapshot(value: Row, kind: string) {if (value.kind !== kind || typeof value.displayName !== 'string' || value.operationalClearance !== false || !Object.keys(object(value.identity)).length || typeof object(value.evidence).evidenceComplete !== 'boolean') throw failure(); return value;}
export function verifyPassportView(value: Row, kind: string, sourceId: string): Row {
  if (value.sourceKind !== kind || value.sourceId !== sourceId || !digest(value.sourceDigest) || typeof value.canManage !== 'boolean' || !Array.isArray(value.revisions) || value.revisions.length > 100) throw failure(); snapshot(object(value.source), kind);
  const passport = object(value.passport), revisions = rows(value.revisions);
  if (value.passport === null) {if (revisions.length) throw failure(); return value;}
  if (typeof passport.id !== 'string' || !count(passport.currentVersion, 1) || !['ACTIVE', 'REVOKED'].includes(text(passport.status)) || !revisions.length || revisions[0]!.version !== passport.currentVersion || new Set(revisions.map(row => row.version)).size !== revisions.length) throw failure();
  for (let index = 0; index < revisions.length; index++) {const row = revisions[index]!, expectedStatus = passport.status === 'REVOKED' ? 'REVOKED' : row.version !== passport.currentVersion ? 'SUPERSEDED' : row.sourceDigest === value.sourceDigest ? 'CURRENT' : 'STALE'; if (!count(row.version, 1) || Number(row.version) > Number(passport.currentVersion) || index > 0 && Number(revisions[index - 1]!.version) <= Number(row.version) || !digest(row.sourceDigest) || !timestamp(row.issuedAt) || typeof row.qrValue !== 'string' || !/^hydroland:passport:[a-f0-9]{64}$/.test(row.qrValue) || row.status !== expectedStatus) throw failure(); snapshot(object(row.sourceSnapshot), kind);}
  return value;
}
export function passportActions(value: Row): PassportAction[] {
  if (value.canManage !== true) return [];
  if (value.passport === null) return ['ISSUE'];
  if (object(value.passport).status === 'REVOKED') return [];
  return [...(rows(value.revisions)[0]?.sourceDigest !== value.sourceDigest ? ['UPDATE' as const] : []), 'REVOKE'];
}
export function verifyPassportResult(value: Row): Row {
  if (!['EQUIPMENT', 'MARINE'].includes(text(value.sourceKind)) || typeof value.displayName !== 'string' || !count(value.version, 1) || !timestamp(value.issuedAt) || !timestamp(value.evaluatedAt) || !passportStates.includes(text(value.status)) || typeof value.sourceMatches !== 'boolean' || value.operationalClearance !== false || typeof object(value.currentEvidence).evidenceComplete !== 'boolean' || !Object.keys(object(value.sourceState)).length || value.status === 'CURRENT' && value.sourceMatches !== true || value.status === 'STALE' && value.sourceMatches !== false) throw failure();
  return value;
}
export function createAssetPassportsClient(request: Request = authorizedFetch) {
  const sourcePath = (kind: string, sourceId: string) => {if (!validPassportSource(kind, sourceId)) throw failure(); return '/asset-passports/sources/' + kind + '/' + id(sourceId);};
  return {
    read: async (kind: string, sourceId: string, signal?: AbortSignal) => verifyPassportView(await request<Row>(sourcePath(kind, sourceId), {signal, cache: 'no-store'}), kind, sourceId),
    verify: async (reference: string, signal?: AbortSignal) => verifyPassportResult(await request<Row>('/asset-passports/verify/' + passportReference(reference), {signal, cache: 'no-store'})),
    execute: async (kind: string, sourceId: string, action: PassportAction, body: Row) => {const value = verifyPassportView(await request<Row>(sourcePath(kind, sourceId) + '/' + action.toLowerCase(), {method: 'POST', body: JSON.stringify(body)}), kind, sourceId), receipt = object(value.receipt); if (receipt.requestId !== body.requestId || receipt.action !== action || typeof receipt.revisionId !== 'string' || typeof value.replayed !== 'boolean') throw failure(); return value;},
  };
}
export const assetPassportsApi = createAssetPassportsClient();
