/** Expanded virtual-device read views. No provider, financial action, approval or message is executed. */
import {createNativeCommerceFixture} from './product-commerce-fixture.mjs';

export function createExpandedNativeFixture({accountId, issuer, stamp, trip}) {
  const commerce = createNativeCommerceFixture({accountId, issuer, stamp});
  const conversation = {id: 'native-conversation', title: 'QA · محادثة خاصة اصطناعية', participants: [{accountId, firstName: 'QA'}, {accountId: 'native-other-account', firstName: 'Synthetic buddy'}], updatedAt: stamp};
  return {
    publicViews: {
      ...commerce.publicViews,
      '/community/policy': {active: true, documentId: 'native-synthetic-policy', version: 1, noticeAr: 'سياسة قبول اصطناعية للاختبار فقط؛ لا نشر أو موافقة حقيقية.', noticeEn: 'Synthetic acceptance policy only; no real publishing or consent.'},
      '/community/audio-policy': {active: false, documentId: null, version: null},
      '/community/posts': [{id: 'native-post', title: 'QA · منشور اصطناعي', body: 'Synthetic virtual-device content only · لا منشور حقيقي', status: 'PUBLISHED', publishedAt: stamp, author: {person: {firstName: 'QA'}}}],
    },
    privateViews: {
      ...commerce.privateViews,
      '/organizations/mine': [{id: 'native-membership', role: 'OWNER', status: 'ACTIVE', updatedAt: stamp, organization: {id: 'native-organization', displayName: 'QA · جهة اصطناعية', kind: 'ORGANIZATION', status: 'ACTIVE'}}],
      '/center/me/overview': {center: {id: issuer.organizationId, displayName: issuer.displayName}, date: '2026-11-27', metrics: {newBookings: 0, tripsToday: 0, activeMembers: 1}, operations: {draftTrips: 1, confirmedSeatsToday: 0}, safety: {openIncidents: 0, criticalIncidents: 0}, licenses: {expired: 0, incomplete: 1}, schedule: {trips: {items: [{...trip, status: 'DRAFT'}]}, training: {items: []}}},
      '/center/me/training': {center: {displayName: issuer.displayName}, instructors: [], enrollments: [{id: 'native-center-enrollment', updatedAt: stamp, courseCode: 'QA · برنامج اصطناعي', status: 'PENDING', student: {displayName: 'QA · متدرب اصطناعي'}, instructor: {displayName: 'QA · مدرب اصطناعي'}, canAssign: false, canCreateSession: false, record: {sessions: []}}], nextCursor: null},
      '/training/standards': {profiles: []},
      '/participation/workspace': {actor: {id: accountId, name: 'QA'}, organizations: [], subjects: [], cases: [], sources: [], capabilities: {createSource: {allowed: false}, createCase: {allowed: false}}},
      '/documents/workspace': [{role: 'OWNER', accessBasis: 'PLATFORM_OWNER', organization: {id: 'native-document-org', displayName: 'QA · مساحة مستندات اصطناعية'}}],
      '/documents/organizations/native-document-org/list': [{id: 'native-document', templateId: 'native-template', department: 'ADMIN_AFFAIRS_RECORDS', referenceNumber: 'QA-DOC-1', version: 1, status: 'DRAFT', updatedAt: stamp, template: {titleAr: 'QA · وثيقة اصطناعية', titleEn: 'QA · Synthetic document'}}],
      '/documents/organizations/native-document-org/templates': [{id: 'native-template', version: 1, department: 'ADMIN_AFFAIRS_RECORDS', titleAr: 'QA · وثيقة اصطناعية', titleEn: 'QA · Synthetic document', fields: [{key: 'summary', type: 'TEXTAREA', labelAr: 'ملخص', labelEn: 'Summary', required: true}]}],
      '/messages/conversations': [conversation],
      '/messages/conversations/native-conversation': {...conversation, messages: [{id: 'native-message', kind: 'TEXT', body: 'Synthetic private message · رسالة قبول اصطناعية بلا إرسال', senderAccountId: accountId, senderFirstName: 'QA', createdAt: stamp}], hasMore: false, olderCursor: null},
      '/finance/centers/native-finance-center/service-transfers': {canSubmit: false, candidates: [], items: []},
      '/finance/centers/native-finance-center/commerce-transfers': {canSubmit: false, candidates: [], items: []},
      '/finance/centers/native-finance-center/commerce-sources': {canAllocate: false, canPrepare: true, accounts: [], items: []},
    },
  };
}
