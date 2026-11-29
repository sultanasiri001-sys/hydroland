import {object, Row, rows} from './product-model';
import {operationDate, operationInteger, operationText} from './product-operations-form';

export const maintenanceActions = ['approve', 'reject', 'schedule', 'start', 'parts', 'reconcile-parts', 'complete', 'inspect', 'close', 'reopen'] as const;
export function maintenanceAsset(workspace: Row, choice: string) {
  const row = rows(workspace.assets).find(asset => asset.kind + ':' + asset.id === choice);
  if (!row || typeof row.kind !== 'string' || !['MARINE', 'EQUIPMENT'].includes(row.kind) || row.status === 'RETIRED') throw new Error('اختر أصلًا حاليًا من الجهة. / Select a current asset from this organization.');
  return {assetKind: row.kind, assetId: row.id};
}
export function maintenanceProof(workspace: Row, documentId: string | undefined) {
  if (!documentId) return {};
  const source = rows(workspace.documents).find(row => row.id === documentId);
  if (!source || typeof source.version !== 'number' || !Number.isSafeInteger(source.version) || source.version < 1 || typeof source.contentHash !== 'string' || !/^[a-f0-9]{64}$/i.test(source.contentHash)) throw new Error('حدّث مصدر مستند الصيانة. / Refresh the maintenance document source.');
  return {documentId: source.id, documentVersion: source.version, documentHash: source.contentHash};
}
export function maintenanceActionBody(workspace: Row, order: Row, action: string, values: Record<string, string>, requestId: string, now = Date.now()): Row {
  if (!maintenanceActions.includes(action as typeof maintenanceActions[number]) || object(order.capabilities)[action] !== true || typeof order.revision !== 'number' || !Number.isSafeInteger(order.revision) || order.revision < 1) throw new Error('حدّث أمر العمل وصلاحيات الإجراء. / Refresh the work order and available action.');
  const envelope = {requestId, expectedRevision: order.revision};
  if (action === 'schedule') {
    const participants = rows(workspace.participants), technician = participants.find(row => row.accountId === values.technicianId), inspector = participants.find(row => row.accountId === values.inspectorId);
    if (!technician?.personId || !inspector?.personId || technician.personId === inspector.personId || inspector.personId === object(object(order.metadata).requester).personId) throw new Error('اختر فاحصًا مستقلًا عن الفني ومقدم الطلب. / Choose an inspector independent of the technician and requester.');
    const startsAt = operationDate(values.startsAt ?? ''), endsAt = operationDate(values.endsAt ?? ''), start = Date.parse(startsAt), end = Date.parse(endsAt);
    if (end <= start || end <= now || end - start > 31 * 86400000 || start < now - 86400000) throw new Error('تحقق من مدة الصيانة. / Check the maintenance period.');
    return {...envelope, technicianId: technician.accountId, inspectorId: inspector.accountId, startsAt, endsAt, note: operationText(values.note, 3)};
  }
  if (action === 'parts' || action === 'reconcile-parts') {
    const options = action === 'parts' ? rows(workspace.stockIssues).map(row => row.requestId) : rows(object(order.parts).items).map(row => row.issueRequestId);
    if (!options.includes(values.issueRequestId)) throw new Error('اختر مرجع صرف أصليًا متاحًا. / Select an available original stock issue.');
    return {...envelope, issueRequestId: values.issueRequestId, note: operationText(values.note, 3)};
  }
  if (action === 'complete') return {...envelope, workPerformed: operationText(values.workPerformed, 10), evidenceReference: operationText(values.evidenceReference, 3), laborCostMinor: operationInteger(values.laborCostMinor ?? ''), ...maintenanceProof(workspace, values.documentId)};
  if (action === 'inspect') {
    if (!['PASS', 'FAIL'].includes(values.result ?? '')) throw new Error('اختر نتيجة الفحص. / Select the inspection outcome.');
    return {...envelope, result: values.result, inspectionNotes: operationText(values.inspectionNotes, 10), evidenceReference: operationText(values.evidenceReference, 3), ...maintenanceProof(workspace, values.documentId)};
  }
  return {...envelope, note: operationText(values.note, 3)};
}
