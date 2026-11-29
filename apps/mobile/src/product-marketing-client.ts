import {authorizedFetch} from './api';
import {Request} from './product-client';
import {id, query, Row} from './product-model';
export function createMarketingClient(request: Request = authorizedFetch) {
  const base = '/admin/marketing-campaign-drafts', campaign = (value: string) => base + '/' + id(value), evidence = '/admin/operational-evidence';
  const read = (path: string, signal?: AbortSignal) => request<Row>(path, {signal, cache: 'no-store'}), write = (path: string, body: Row, method = 'POST') => request<Row>(path, {method, body: JSON.stringify(body)});
  return {
    list: (status?: string, cursor?: string, signal?: AbortSignal) => read(base + query({status, cursor}), signal),
    detail: (campaignId: string, signal?: AbortSignal) => read(campaign(campaignId), signal),
    create: (body: Row) => write(base, body),
    edit: (campaignId: string, body: Row) => write(campaign(campaignId), body, 'PATCH'),
    transition: (campaignId: string, action: 'archive' | 'restore', body: Row) => write(campaign(campaignId) + '/' + action, body),
    lifecycle: (campaignId: string, signal?: AbortSignal) => read(campaign(campaignId) + '/lifecycle', signal),
    sources: (campaignId: string, signal?: AbortSignal) => read(campaign(campaignId) + '/lifecycle/sources', signal),
    install: () => write(base + '/lifecycle/templates/install', {}),
    prepare: (campaignId: string, body: Row) => write(campaign(campaignId) + '/lifecycle/prepare', body),
    decide: (campaignId: string, body: Row) => write(campaign(campaignId) + '/lifecycle/decision', body),
    revoke: (campaignId: string, body: Row) => write(campaign(campaignId) + '/lifecycle/revoke', body),
    bindEvidence: (campaignId: string, body: Row) => write(campaign(campaignId) + '/lifecycle/evidence', body),
    evidence: (evidenceId: string, signal?: AbortSignal) => read(evidence + '/' + id(evidenceId), signal),
    createEvidence: (body: Row) => write(evidence, body),
    transitionEvidence: (evidenceId: string, action: 'record' | 'archive', body: Row) => write(evidence + '/' + id(evidenceId) + '/' + action, body),
    references: (type: 'document' | 'publication', kind: string, search: string, cursor?: string, subjectId?: string, signal?: AbortSignal) => read(evidence + '/references' + query({type, kind, query: search, cursor, subjectId}), signal),
  };
}
export const marketingApi = createMarketingClient();
