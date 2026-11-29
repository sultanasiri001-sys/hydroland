import {authorizedFetch} from './api';
import {Request} from './product-client';
import {id, query, Row, rows, text} from './product-model';

/** Existing finance controllers remain the authority for account, center and separation of duties. */
export function createCenterFinanceClient(request: Request = authorizedFetch) {
  const get = <T = Row>(path: string, signal?: AbortSignal) => request<T>(path, {signal});
  const post = (path: string, body: unknown = {}) => request<Row>(path, {method: 'POST', body: JSON.stringify(body)});
  const center = (value: string) => '/finance/centers/' + id(value);
  return {
    async centers(signal?: AbortSignal) {
      const [operators, reviewers, periods] = await Promise.all([
        get<Row[]>('/finance/mine/centers', signal), get<Row[]>('/finance/mine/shift-close-centers', signal), get<Row[]>('/finance/mine/period-close-centers', signal),
      ]);
      if (![operators, reviewers, periods].every(Array.isArray)) throw new Error('Invalid finance centers.');
      const result = new Map<string, Row>();
      for (const [items, capability] of [[operators, 'isOperator'], [reviewers, 'canReview'], [periods, 'canReviewPeriod']] as const) {
        for (const row of items) {const key = text(row.id, ''); if (!key) throw new Error('Missing finance center.'); result.set(key, {...row, ...result.get(key), [capability]: true});}
      }
      return [...result.values()];
    },
    async workspace(selected: Row, signal?: AbortSignal): Promise<Row> {
      const key = text(selected.id, ''), root = center(key);
      const [workspace, reviewItems, periodCloseReviews, settlementImports] = await Promise.all([
        selected.isOperator === true ? get(root + '/workspace', signal) : Promise.resolve<Row>({centerOrgUnitId: key, shift: null, totals: null, entries: [], receivers: [], handovers: []}),
        selected.canReview === true ? get<Row[]>(root + '/shift-close-reviews', signal) : Promise.resolve([]),
        selected.canReviewPeriod === true ? get<Row[]>(root + '/period-close-reviews', signal) : Promise.resolve([]),
        get<Row[]>(root + '/settlement-imports', signal),
      ]);
      if (workspace.centerOrgUnitId !== key || !Array.isArray(workspace.entries) || !Array.isArray(workspace.receivers) || !Array.isArray(workspace.handovers)) throw new Error('Invalid finance workspace.');
      return {...workspace, reviewItems, periodCloseReviews, settlementImports};
    },
    open: (centerId: string, openingBalanceMinor: number) => post('/finance/shifts/open', {centerOrgUnitId: centerId, openingBalanceMinor}),
    entry: (shiftId: string, body: Row) => post('/finance/shifts/' + id(shiftId) + '/entries', body),
    handover: (shiftId: string, body: Row) => post('/finance/shifts/' + id(shiftId) + '/handover', body),
    acceptHandover: (handoverId: string) => post('/finance/shifts/handovers/' + id(handoverId) + '/accept'),
    closePreview: (centerId: string, shiftId: string, body: Row) => post(center(centerId) + '/shifts/' + id(shiftId) + '/close/preview', body),
    closeShift: (centerId: string, shiftId: string, body: Row) => post(center(centerId) + '/shifts/' + id(shiftId) + '/close', body),
    decideShift: (submissionId: string, body: Row) => post('/finance/shift-close-reviews/' + id(submissionId) + '/decision', body),
    dailyReport: (centerId: string, businessDate: string, signal?: AbortSignal) => get(center(centerId) + '/daily-close-report' + query({businessDate}), signal),
    periodPreview: (centerId: string, periodType: string, periodKey: string, signal?: AbortSignal) => get(center(centerId) + '/period-close-preview' + query({periodType, periodKey}), signal),
    submitPeriod: (centerId: string, periodType: string, periodKey: string) => post(center(centerId) + '/period-close-submissions', {periodType, periodKey}),
    decidePeriod: (submissionId: string, body: Row) => post('/finance/period-close-submissions/' + id(submissionId) + '/decision', body),
    syncSettlement: (centerId: string) => post(center(centerId) + '/settlement-payment-sync'),
    importSettlement: (centerId: string, settlementId: string) => post(center(centerId) + '/settlement-imports', {settlementId}),
    decideSettlement: (importId: string, body: Row) => post('/finance/settlement-imports/' + id(importId) + '/decision', body),
    receivables: (centerId: string, page: number, status: string, signal?: AbortSignal) => get(center(centerId) + '/receivables/workspace' + query({page, status}), signal),
    receivableInvoices: (centerId: string, page: number, signal?: AbortSignal) => get(center(centerId) + '/receivable-invoices' + query({page}), signal),
    receivable: (centerId: string, receivableId: string, page: number, signal?: AbortSignal) => get(center(centerId) + '/receivables/' + id(receivableId) + query({page}), signal),
    createReceivable: (body: Row) => post('/finance/receivables', body),
    collectReceivable: (receivableId: string, body: Row) => post('/finance/receivables/' + id(receivableId) + '/collections', body),
    accounts: (organizationId: string, signal?: AbortSignal) => get<Row[]>('/finance/admin/organizations/' + id(organizationId) + '/accounts', signal),
    entries: (organizationId: string, signal?: AbortSignal) => get<Row[]>('/finance/admin/organizations/' + id(organizationId) + '/entries', signal),
    createAccount: (body: Row) => post('/finance/admin/accounts', body),
    createEntry: (body: Row) => post('/finance/admin/entries', body),
    decideEntry: (entryId: string, approved: boolean, note: string) => post('/finance/admin/entries/' + id(entryId) + '/decision', {approved, note}),
    postEntry: (entryId: string) => post('/finance/admin/entries/' + id(entryId) + '/post'),
  };
}
export const centerFinanceApi = createCenterFinanceClient();
