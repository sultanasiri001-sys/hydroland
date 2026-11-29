import {authorizedBinaryFetch, authorizedFetch} from './api';
import {BinaryRequest, Request} from './product-client';
import {id, query, Row} from './product-model';

export function createMessagesClient(request: Request = authorizedFetch, binary: BinaryRequest = authorizedBinaryFetch) {
  const conversation = (value: string) => '/messages/conversations/' + id(value);
  const write = <T = Row>(path: string, body: unknown = {}) => request<T>(path, {method: 'POST', body: JSON.stringify(body)});
  return {
    conversations: (signal?: AbortSignal) => request<Row[]>('/messages/conversations', {signal, cache: 'no-store'}),
    create: (participantAccountIds: string[], title?: string) => write('/messages/conversations', {participantAccountIds, ...(title ? {title} : {})}),
    conversation: (conversationId: string, signal?: AbortSignal) => request<Row>(conversation(conversationId), {signal, cache: 'no-store'}),
    history: (conversationId: string, before: string, signal?: AbortSignal) => request<Row>(conversation(conversationId) + '/messages' + query({before}), {signal, cache: 'no-store'}),
    sendText: (conversationId: string, body: string) => write(conversation(conversationId) + '/messages', {kind: 'TEXT', body}),
    read: (conversationId: string) => write(conversation(conversationId) + '/read'),
    withdraw: (conversationId: string, messageId: string) => write(conversation(conversationId) + '/messages/' + id(messageId) + '/withdraw'),
    report: (conversationId: string, messageId: string) => write(conversation(conversationId) + '/messages/' + id(messageId) + '/report'),
    sendAudio: (conversationId: string, base64: string, requestKey: string) => write(conversation(conversationId) + '/audio', {mimeType: 'audio/wav', base64, consent: true, requestKey}),
    audio: (conversationId: string, messageId: string, signal?: AbortSignal) => binary(conversation(conversationId) + '/messages/' + id(messageId) + '/audio', signal),
    evidence: (caseId: string, signal?: AbortSignal) => request<Row>('/customer-service/admin/cases/' + id(caseId) + '/message-evidence', {signal, cache: 'no-store'}),
    evidenceAudio: (caseId: string, signal?: AbortSignal) => binary('/customer-service/admin/cases/' + id(caseId) + '/message-audio-evidence', signal),
    releaseEvidence: (caseId: string, reason: string) => write('/customer-service/admin/cases/' + id(caseId) + '/release-message-hold', {reason}),
  };
}
export const messagesApi = createMessagesClient();
