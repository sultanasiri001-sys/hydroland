import { ConflictException } from '@nestjs/common';
import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto';

// A technical freshness bound for this screen, not a customer-service SLA.
export const CUSTOMER_CASE_REVIEW_TTL_MS = 120_000;
const purpose = 'hydroland-customer-case-review-v1';
type ReviewClaims = { version: 1; nonce: string; actorId: string; sessionId: string; caseId: string;
  authorityDigest: string; sourceDigest: string; observedAt: number; expiresAt: number };

export const customerCaseDigest = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const secret = () => {
  const value = process.env.JWT_SECRET;
  if (!value || value.length < 32) throw new Error('JWT_SECRET required.');
  return value;
};
const signature = (payload: string) => createHmac('sha256', secret()).update(`${purpose}.${payload}`).digest('base64url');
const refreshRequired = () => new ConflictException('Refresh and review the current customer case before applying an action.');

export function issueCustomerCaseReview(context: Pick<ReviewClaims, 'actorId' | 'sessionId' | 'caseId' | 'authorityDigest' | 'sourceDigest'>, now = Date.now()) {
  const claims: ReviewClaims = { version: 1, nonce: randomUUID(), ...context, observedAt: now, expiresAt: now + CUSTOMER_CASE_REVIEW_TTL_MS };
  const payload = Buffer.from(JSON.stringify(claims)).toString('base64url');
  return { token: `${payload}.${signature(payload)}`, observedAt: new Date(now).toISOString(),
    expiresAt: new Date(claims.expiresAt).toISOString(), actorAccountId: context.actorId };
}

export function verifyCustomerCaseReview(token: unknown, context: Pick<ReviewClaims, 'actorId' | 'sessionId' | 'caseId' | 'authorityDigest' | 'sourceDigest'>, now = Date.now()) {
  if (typeof token !== 'string' || token.length > 4096) throw refreshRequired();
  const [payload, received, extra] = token.split('.');
  if (!payload || !/^[A-Za-z0-9_-]+$/.test(payload) || !received || !/^[A-Za-z0-9_-]{43}$/.test(received) || extra !== undefined) throw refreshRequired();
  const expected = signature(payload);
  if (received.length !== expected.length || !timingSafeEqual(Buffer.from(received), Buffer.from(expected))) throw refreshRequired();
  let claims: ReviewClaims;
  try { claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')); } catch { throw refreshRequired(); }
  if (!claims || claims.version !== 1 || typeof claims.nonce !== 'string' || !/^[0-9a-f-]{36}$/.test(claims.nonce)
    || !Number.isSafeInteger(claims.observedAt) || !Number.isSafeInteger(claims.expiresAt)
    || claims.observedAt > now || claims.expiresAt <= now || claims.expiresAt - claims.observedAt !== CUSTOMER_CASE_REVIEW_TTL_MS
    || Object.entries(context).some(([key, value]) => claims[key as keyof ReviewClaims] !== value)) throw refreshRequired();
  return { nonce: claims.nonce, observedAt: new Date(claims.observedAt).toISOString(), sourceDigest: claims.sourceDigest };
}
