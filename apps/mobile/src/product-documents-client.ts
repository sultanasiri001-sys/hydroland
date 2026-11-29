import {authorizedBinaryFetch, authorizedBinaryRequest, authorizedFetch} from './api';
import {BinaryRequest, Request} from './product-client';
import {id, query, Row} from './product-model';

export function createDocumentsClient(request: Request = authorizedFetch, binary: BinaryRequest = authorizedBinaryFetch, binaryRequest = authorizedBinaryRequest) {
  const org = (organizationId: string) => '/documents/organizations/' + id(organizationId);
  const review = (organizationId: string, documentId: string) => '/document-reviews/organizations/' + id(organizationId) + '/documents/' + id(documentId);
  const read = <T = Row>(path: string, signal?: AbortSignal) => request<T>(path, {signal, cache: 'no-store'});
  const write = (path: string, body: unknown = {}, method = 'POST') => request<Row>(path, {method, body: JSON.stringify(body)});
  return {
    workspaces: (signal?: AbortSignal) => read<Row[]>('/documents/workspace', signal),
    templates: (organizationId: string, signal?: AbortSignal) => read<Row[]>(org(organizationId) + '/templates', signal),
    list: (organizationId: string, signal?: AbortSignal) => read<Row[]>(org(organizationId) + '/list', signal),
    inventory: (organizationId: string, signal?: AbortSignal) => read(org(organizationId) + '/inventory', signal),
    document: (documentId: string, signal?: AbortSignal) => read('/documents/' + id(documentId), signal),
    revisions: (documentId: string, signal?: AbortSignal) => read<Row[]>('/documents/' + id(documentId) + '/revisions', signal),
    revision: (documentId: string, version: number, signal?: AbortSignal) => read('/documents/' + id(documentId) + '/revisions/' + version, signal),
    create: (body: Row) => write('/documents', body),
    revise: (documentId: string, body: Row) => write('/documents/' + id(documentId) + '/revise', body),
    transition: (documentId: string, action: 'submit' | 'approve' | 'sign' | 'archive') => write('/documents/' + id(documentId) + '/' + action),
    attachments: (documentId: string, signal?: AbortSignal) => read<Row[]>('/documents/' + id(documentId) + '/attachments', signal),
    attach: (documentId: string, body: {filename: string; mimeType: 'application/pdf'; base64: string}) => write('/documents/' + id(documentId) + '/attachments', body),
    attachment: (documentId: string, attachmentId: string, signal?: AbortSignal) => binary('/documents/' + id(documentId) + '/attachments/' + id(attachmentId), signal),
    pdf: (documentId: string, identity = false, signal?: AbortSignal) => binary('/documents/' + id(documentId) + (identity ? '/identity-pdf' : '/pdf'), signal),
    printContract: (documentId: string, signal?: AbortSignal) => read('/documents/' + id(documentId) + '/print-contract', signal),
    readiness: (organizationId: string, documentId: string, signal?: AbortSignal) => read(org(organizationId) + '/documents/' + id(documentId) + '/workflow-readiness', signal),
    createTemplate: (body: Row, custom = false) => write('/documents/templates' + (custom ? '/custom' : ''), body),
    updateTemplate: (templateId: string, body: Row) => write('/documents/templates/' + id(templateId), body, 'PUT'),
    templateHistory: (organizationId: string, code: string, beforeVersion?: number, signal?: AbortSignal) => read(org(organizationId) + '/templates/' + id(code) + '/history' + query({beforeVersion}), signal),
    templatePreview: (organizationId: string, templateId: string, body: Row = {}) => binaryRequest(org(organizationId) + '/templates/' + id(templateId) + '/preview-pdf', {method: 'POST', body: JSON.stringify(body)}),
    templatePlan: (organizationId: string, kind: 'setup' | 'completion', department: string, signal?: AbortSignal) => read(org(organizationId) + '/template-' + kind + query({department}), signal),
    applyTemplatePlan: (organizationId: string, kind: 'setup' | 'completion', department: string, expectedPlanHash: string) => write(org(organizationId) + '/template-' + kind, {department, expectedPlanHash, confirmed: true}),
    sourceAudit: (organizationId: string, signal?: AbortSignal) => read(org(organizationId) + '/platform-source-audit', signal),
    sourceCandidates: (organizationId: string, kind: string, cursor?: string, signal?: AbortSignal) => read(org(organizationId) + '/platform-sources/' + id(kind) + query({cursor}), signal),
    sourcePreview: (organizationId: string, templateId: string, references: Array<{kind: string; id: string}>) => write(org(organizationId) + '/platform-source-preview', {templateId, references}),
    reviewInbox: (cursor?: string, signal?: AbortSignal) => read('/document-reviews/inbox' + query({cursor}), signal),
    reviewAssignment: (organizationId: string, documentId: string, signal?: AbortSignal) => read(review(organizationId, documentId) + '/assignment', signal),
    reviewPlan: (organizationId: string, documentId: string, body: Row) => write(review(organizationId, documentId) + '/plan', body),
    reviewAssign: (organizationId: string, documentId: string, body: Row) => write(review(organizationId, documentId) + '/assignment', body),
    reviewRevoke: (organizationId: string, documentId: string, body: Row) => write(review(organizationId, documentId) + '/revoke', body),
    reviewView: (organizationId: string, documentId: string, signal?: AbortSignal) => read(review(organizationId, documentId) + '/view', signal),
    reviewDecision: (organizationId: string, documentId: string, body: Row) => write(review(organizationId, documentId) + '/decisions', body),
    reviewPdf: (organizationId: string, documentId: string, signal?: AbortSignal) => binary(review(organizationId, documentId) + '/pdf', signal),
    ownerApproval: (organizationId: string, documentId: string, signal?: AbortSignal) => read(org(organizationId) + '/documents/' + id(documentId) + '/owner-approval', signal),
    recordOwnerApproval: (organizationId: string, documentId: string, body: Row) => write(org(organizationId) + '/documents/' + id(documentId) + '/owner-approval', body),
    reopenOwnerApproval: (organizationId: string, documentId: string, body: Row) => write(org(organizationId) + '/documents/' + id(documentId) + '/owner-approval/reopen', body),
    ownerApprovalPdf: (organizationId: string, documentId: string, version: number, signal?: AbortSignal) => binary(org(organizationId) + '/documents/' + id(documentId) + '/owner-approval/pdf' + query({version}), signal),
    branding: (organizationId: string, signal?: AbortSignal) => read(org(organizationId) + '/branding', signal),
    updateBranding: (organizationId: string, body: Row) => write(org(organizationId) + '/branding', body, 'PUT'),
    uploadLogo: (organizationId: string, body: {mimeType: string; base64: string}) => write(org(organizationId) + '/logo', body),
  };
}
export const documentsApi = createDocumentsClient();
