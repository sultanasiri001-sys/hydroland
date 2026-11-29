import {apiFetch, authorizedFetch} from './api';
import {Request} from './product-client';
import {id, Row} from './product-model';

export type ProgramConsent = {sourceHash: string; consent: true; safetyAcknowledged: true};
export type SourcePin = {documentId: string; expectedVersion: number; expectedHash: string};
/** Native adapters preserve the existing D16/D19 source and server authority checks. */
export function createCommunityClient(request: Request = authorizedFetch, publicRequest: Request = apiFetch) {
  const read = <T = Row>(path: string, signal?: AbortSignal, published = false) => (published ? publicRequest : request)<T>('/community/' + path, {signal, cache: 'no-store'});
  const write = <T = Row>(path: string, body: unknown = {}, method = 'POST') => request<T>('/community/' + path, {method, body: JSON.stringify(body)});
  return {
    policy: (signal?: AbortSignal) => read('policy', signal, true),
    audioPolicy: (signal?: AbortSignal) => read('audio-policy', signal, true),
    posts: (signal?: AbortSignal) => read<Row[]>('posts', signal, true),
    events: (signal?: AbortSignal) => read<Row[]>('events', signal, true),
    myPosts: (signal?: AbortSignal) => read<Row[]>('posts/mine', signal),
    createPost: (body: {title: string; body: string}) => write('posts', body),
    editPost: (postId: string, body: {title: string; body: string; expectedUpdatedAt: string}) => write('posts/' + id(postId), body, 'PATCH'),
    withdrawPost: (postId: string) => write('posts/' + id(postId) + '/withdraw'),
    reportPost: (postId: string, reason: string) => write('posts/' + id(postId) + '/report', {reason}),
    volunteers: (signal?: AbortSignal) => read('volunteers/mine', signal),
    registerVolunteer: (eventId: string, programConsent?: ProgramConsent) => write('events/' + id(eventId) + '/volunteers', programConsent ? {programConsent} : {}),
    cancelVolunteer: (registrationId: string) => write('volunteers/' + id(registrationId) + '/cancel', {}, 'PATCH'),
    requests: (signal?: AbortSignal) => read<Row[]>('engagement-requests/mine', signal),
    createRequest: (body: {type: 'CONSULTATION' | 'MEETING'; subject: string; description: string; requestedFor?: string}) => write('engagement-requests', body),
    cancelRequest: (requestId: string) => write('engagement-requests/' + id(requestId) + '/cancel', {}, 'PATCH'),
    adminPosts: (signal?: AbortSignal) => read<Row[]>('admin/posts', signal),
    decidePost: (postId: string, body: Row) => write('admin/posts/' + id(postId) + '/status', body, 'PATCH'),
    adminEvents: (signal?: AbortSignal) => read<Row[]>('admin/events', signal),
    createEvent: (body: Row) => write('admin/events', body),
    updateEvent: (eventId: string, body: Row) => write('admin/events/' + id(eventId), body, 'PATCH'),
    adminVolunteers: (signal?: AbortSignal) => read<Row[]>('admin/volunteers', signal),
    decideVolunteer: (registrationId: string, body: Row) => write('admin/volunteers/' + id(registrationId) + '/status', body, 'PATCH'),
    adminRequests: (signal?: AbortSignal) => read<Row[]>('admin/engagement-requests', signal),
    decideRequest: (requestId: string, body: Row) => write('admin/engagement-requests/' + id(requestId) + '/status', body, 'PATCH'),
    reports: (signal?: AbortSignal) => read<Row[]>('admin/reports', signal),
    releaseReport: (caseId: string) => write('admin/reports/' + id(caseId) + '/release'),
    purgePosts: (confirm = false) => write('admin/posts/purge', {confirm}),
    policyAuthoring: (signal?: AbortSignal) => read('admin/policy-authoring', signal),
    policySources: (signal?: AbortSignal) => read<Row[]>('admin/policy-sources', signal),
    policyDraft: (body: Row) => write('admin/policy-drafts', body),
    activatePolicy: (pin: SourcePin) => write('admin/policy', pin, 'PUT'),
    programs: (signal?: AbortSignal) => read('f03/programs', signal, true),
    programMine: (signal?: AbortSignal) => read('f03/mine', signal),
    directory: (programId: string, signal?: AbortSignal) => read('f03/programs/' + id(programId) + '/directory', signal),
    joinProgram: (programId: string, body: {alias: string; region: string; consent: ProgramConsent}) => write('f03/programs/' + id(programId) + '/membership', body, 'PUT'),
    leaveProgram: (programId: string) => write('f03/programs/' + id(programId) + '/withdraw'),
    buddyRequest: (programId: string, body: {recipientMembershipId: string; requestKey: string; consent: ProgramConsent}) => write('f03/programs/' + id(programId) + '/requests', body),
    buddyDecision: (requestId: string, action: 'ACCEPT' | 'DECLINE' | 'WITHDRAW', consent?: ProgramConsent) => write('f03/requests/' + id(requestId) + '/decision', {action, ...(consent ? {consent} : {})}),
    programAuthoring: (signal?: AbortSignal) => read('f03/admin/authoring', signal),
    programSources: (signal?: AbortSignal) => read<Row[]>('f03/admin/sources', signal),
    programDraft: (body: Row) => write('f03/admin/drafts', body),
    adoptProgram: (pin: SourcePin) => write('f03/admin/programs', pin),
    withdrawProgram: (programId: string) => write('f03/admin/programs/' + id(programId) + '/withdraw'),
    programEvent: (programId: string, body: Row) => write('f03/admin/programs/' + id(programId) + '/events', body),
  };
}
export const communityApi = createCommunityClient();
