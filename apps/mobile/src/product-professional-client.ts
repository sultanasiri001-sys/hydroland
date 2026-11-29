import {ApiError, authorizedFetch} from './api';
import {id, Row} from './product-model';
import type {Request} from './product-client';

export type DiveLogInput = {siteName: string; diveDate: string; maxDepthM: number; durationMin: number; regionCode?: string; buddyName?: string; instructorName?: string; notes?: string};
/** These are the existing owner-scoped/reviewer-scoped web contracts. */
export function createProfessionalClient(request: Request = authorizedFetch) {
  return {
    diveLogs: (signal?: AbortSignal) => request<Row[]>('/dive-logs', {signal}),
    createDiveLog: (body: DiveLogInput) => request<Row>('/dive-logs', {method: 'POST', body: JSON.stringify(body)}),
    pendingDiveLogs: (signal?: AbortSignal) => request<Row[]>('/dive-logs/review', {signal}),
    reviewDiveLog: (logId: string, status: 'VERIFIED' | 'REJECTED', reason: string) => request<Row>('/dive-logs/review/' + id(logId), {method: 'PATCH', body: JSON.stringify({status, reason})}),
  };
}
export const professionalApi = createProfessionalClient();

export function diveLogInput(draft: Row): DiveLogInput {
  const value = (key: string) => typeof draft[key] === 'string' ? (draft[key] as string).trim() : '';
  const siteName = value('siteName'), diveDate = value('diveDate');
  const timestamp = Date.parse(diveDate + 'T00:00:00Z');
  if (!siteName || !/^\d{4}-\d{2}-\d{2}$/.test(diveDate) || !Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== diveDate)
    throw new ApiError(400, 'Enter a site and valid YYYY-MM-DD date.');
  const depth = value('maxDepthM'), duration = value('durationMin');
  if (!/^\d+(?:[.,]\d+)?$/.test(depth) || Number(depth.replace(',', '.')) <= 0 || Number(depth.replace(',', '.')) > 150 || !/^\d+$/.test(duration) || Number(duration) < 1 || Number(duration) > 600)
    throw new ApiError(400, 'Depth must be over zero and at most 150 m, and duration 1–600 whole minutes.');
  return {siteName, diveDate, maxDepthM: Number(depth.replace(',', '.')), durationMin: Number(duration), regionCode: value('regionCode'), buddyName: value('buddyName'), instructorName: value('instructorName'), notes: value('notes')};
}
