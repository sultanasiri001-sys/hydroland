import {authorizedFetch} from './api';
import {Request} from './product-client';
import {id, query, Row} from './product-model';

/** Existing center/reviewer contracts. The authenticated server resolves authority. */
export function createCenterClient(request: Request = authorizedFetch) {
  const get = <T = Row>(path: string, signal?: AbortSignal) => request<T>(path, {signal});
  const send = (path: string, body: Row, method = 'POST') => request<Row>(path, {method, body: JSON.stringify(body)});
  return {
    training: (cursor?: string, signal?: AbortSignal) => get('/center/me/training' + query({cursor}), signal),
    assignEnrollment: (enrollmentId: string, body: {instructorAccountId: string; reason: string; expectedUpdatedAt: string; transferUpcomingSessions: boolean}) => send('/center/me/training/enrollments/' + id(enrollmentId) + '/instructor', body, 'PATCH'),
    assignSession: (sessionId: string, body: {instructorAccountId: string; reason: string; expectedUpdatedAt: string}) => send('/center/me/training/sessions/' + id(sessionId) + '/instructor', body, 'PATCH'),
    createSession: (enrollmentId: string, body: Row) => send('/center/me/training/enrollments/' + id(enrollmentId) + '/sessions', body),
    scheduleSession: (sessionId: string, body: {startsAt: string; endsAt: string; expectedUpdatedAt: string; reason: string}) => send('/center/me/training/sessions/' + id(sessionId) + '/schedule', body, 'PATCH'),
    sessionAction: (sessionId: string, body: {action: string; expectedUpdatedAt: string; reason: string}) => send('/center/me/training/sessions/' + id(sessionId) + '/actions', body, 'PATCH'),
    standards: (signal?: AbortSignal) => get('/training/standards', signal),
    draftStandard: (profile: Row, reason: string) => send('/training/standards', {profile, reason}),
    decideStandard: (standardId: string, body: Row) => send('/training/standards/' + id(standardId) + '/decision', body),
    certificates: (status: string, cursor?: string, signal?: AbortSignal) => get('/training/certificates' + query({status, cursor}), signal),
    certificate: (certificateId: string, signal?: AbortSignal) => get('/training/certificates/' + id(certificateId), signal),
    decideCertificate: (certificateId: string, body: {outcome: 'APPROVED' | 'REJECTED'; expectedUpdatedAt: string; reviewed: true; reason: string}) => send('/training/certificates/' + id(certificateId) + '/decision', body),
    certificateLifecycle: (certificateId: string, kind: 'reconsideration-decision' | 'revoke', body: Row) => send('/training/certificates/' + id(certificateId) + '/' + kind, body),
  };
}
export const centerApi = createCenterClient();
