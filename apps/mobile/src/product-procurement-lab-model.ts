import {integer, moneyInput, object, Row, rows, text} from './product-model';
export const LAB_PROTOCOL = 'HYDROLAND_PROCUREMENT_EXCHANGE_V1';
export const labActionRoles: Record<string, string> = {RECOMMEND: 'RECOMMENDER', APPROVE: 'OWNER', INVOICE: 'ACCOUNTANT', RECEIVE: 'RECEIVER', RECEIPT_ACCEPTANCE: 'ACCEPTOR', PREPARE_SETTLEMENT: 'ACCOUNTANT', APPROVE_SETTLEMENT: 'OWNER', CONFIRM_SETTLEMENT: 'TREASURER', CANCEL: 'OWNER', REVERSE: 'OWNER', PREPARE_RECOVERY: 'ACCOUNTANT', APPROVE_RECOVERY: 'OWNER', CONFIRM_RECOVERY: 'TREASURER', ACCEPTANCE: 'ACCEPTOR'};
const actions: Record<string, [string, string]> = {RECOMMEND: ['توصية المشتريات', 'Procurement recommendation'], APPROVE: ['قرار التجربة', 'Simulation decision'], INVOICE: ['الفاتورة التجريبية', 'Simulated invoice'], RECEIVE: ['الاستلام التجريبي', 'Simulated receipt'], RECEIPT_ACCEPTANCE: ['قبول الاستلام التجريبي', 'Simulated receipt acceptance'], PREPARE_SETTLEMENT: ['تجهيز التسوية التجريبية', 'Prepare simulated settlement'], APPROVE_SETTLEMENT: ['قرار التسوية التجريبية', 'Decide simulated settlement'], CONFIRM_SETTLEMENT: ['تأكيد التسوية التجريبية', 'Confirm simulated settlement'], CANCEL: ['إلغاء التجربة', 'Cancel simulation'], REVERSE: ['عكس التجربة', 'Reverse simulation'], PREPARE_RECOVERY: ['تجهيز الاسترداد التجريبي', 'Prepare simulated recovery'], APPROVE_RECOVERY: ['قرار الاسترداد التجريبي', 'Decide simulated recovery'], CONFIRM_RECOVERY: ['تأكيد الاسترداد التجريبي', 'Confirm simulated recovery'], ACCEPTANCE: ['القبول النهائي التجريبي', 'Final simulation acceptance']};
export function labActionLabel(action: string, t: (ar: string, en: string) => string) {const label = Object.hasOwn(actions, action) ? actions[action]! : ['إنشاء التجربة', 'Create simulation']; return t(label[0]!, label[1]!);}
const invalid = () => new Error('تعذر إثبات حدود المحاكاة أو إصدار المصدر. أعد قراءة المساحة. / Simulation boundaries or source revision could not be verified. Reload the workspace.');
const hash = (value: unknown) => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const count = (value: unknown, min = 0) => typeof value === 'number' && Number.isSafeInteger(value) && value >= min;
export function labConnectionFresh(value: Row, now = Date.now()) {
  const age = now - Date.parse(text(object(value.lastCheck).checkedAt, ''));
  return value.state === 'CONNECTION_VERIFIED' && value.connectionCheckCurrent === true && object(value.lastCheck).status === 'SUCCEEDED' && object(value.lastCheck).configHash === value.configHash && Number.isFinite(age) && age >= 0 && age < 900000;
}
export function labIntegration(value: unknown) {
  const row = object(value);
  if (!count(row.revision) || row.protocol !== LAB_PROTOCOL || !['NOT_CONFIGURED', 'CONFIGURED', 'CONNECTION_VERIFIED'].includes(String(row.state)) || !['NONE', 'BEARER', 'API_KEY'].includes(String(row.authMode)) || !Array.isArray(row.credentialOptions) || !Array.isArray(row.missing) || row.businessExchangeEnabled !== false || row.configHash !== null && !hash(row.configHash) || typeof row.displayName !== 'string' || row.endpoint !== null && typeof row.endpoint !== 'string' || row.credentialRef !== null && typeof row.credentialRef !== 'string') throw invalid();
  if (rows(row.credentialOptions).some(item => typeof item.ref !== 'string' || typeof item.label !== 'string' || typeof item.configured !== 'boolean')) throw invalid();
  if (row.lastCheck) {const check = object(row.lastCheck); if (!['SUCCEEDED', 'FAILED'].includes(String(check.status)) || !hash(check.configHash) || !Number.isFinite(Date.parse(text(check.checkedAt))) || check.status === 'SUCCEEDED' && check.externalRequestAttempted !== true) throw invalid();}
  if (row.state === 'CONNECTION_VERIFIED' && (object(row.lastCheck).status !== 'SUCCEEDED' || object(row.lastCheck).configHash !== row.configHash || object(row.lastCheck).code !== 'CAPABILITIES_VERIFIED')) throw invalid();
  return row;
}
export function labWorkspace(value: unknown) {
  const row = object(value), contract = object(row.contract), boundary = object(contract.boundary);
  if (row.synthetic !== true || row.scope !== 'PROCUREMENT_LAB' || !Array.isArray(row.sessions) || rows(row.sessions).length > 40 || typeof object(object(row.capabilities).create).allowed !== 'boolean' || contract.protocol !== LAB_PROTOCOL || contract.version !== 1 || boundary.businessWrites !== false || boundary.liveConnectionRequiredForLab !== false || boundary.independentAcceptanceGranted !== false || boundary.receivedMessagesExecuteBusinessActions !== false || !['purchaseOrder', 'invoice', 'receipt', 'reversal'].every(key => Object.keys(object(object(contract.examples)[key])).length)) throw invalid();
  for (const session of rows(row.sessions)) if (typeof session.id !== 'string' || !count(session.revision, 1) || !hash(session.digest) || session.scenario !== 'STANDARD_V1') throw invalid();
  labIntegration(row.integration); return row;
}
export function labSession(value: unknown, expectedId?: string) {
  const row = object(value), acceptance = object(row.acceptance), totals = object(row.totals);
  if (typeof row.id !== 'string' || !row.id || expectedId && row.id !== expectedId || row.synthetic !== true || row.scope !== 'PROCUREMENT_LAB' || row.scenario !== 'STANDARD_V1' || row.currency !== 'SAR' || !count(row.revision, 1) || !hash(row.digest) || !Array.isArray(row.lines) || !row.lines.length || !Array.isArray(row.roles) || !Array.isArray(row.events) || !Array.isArray(row.simulatedLedger) || row.realRepresentativeAcceptance !== false || row.realFinancialEffects !== false || row.externalTraffic !== false || acceptance.scope !== 'SIMULATION_ONLY' || typeof acceptance.valid !== 'boolean' || acceptance.globalClosureGranted !== false || acceptance.realRepresentativeAcceptance !== false || !hash(row.receiptDigest) || !hash(row.completionDigest)) throw invalid();
  for (const key of ['amountMinor', 'settledMinor', 'recoveredMinor', 'netPaidMinor', 'remainingMinor', 'recoveryRequiredMinor']) if (!count(totals[key])) throw invalid();
  for (const [key, role] of Object.entries(labActionRoles)) if (typeof object(object(row.actions)[key]).allowed !== 'boolean' || object(object(row.actions)[key]).role !== role) throw invalid();
  for (const role of rows(row.roles)) if (!['MAKER', ...Object.values(labActionRoles)].includes(text(role.id))) throw invalid();
  for (const line of rows(row.lines)) if (typeof line.lineId !== 'string' || !line.lineId || typeof line.description !== 'string' || !count(line.quantity, 1) || !count(line.unitPriceMinor, 1) || !count(line.taxMinor) || !['receivedQuantity', 'remainingQuantity', 'returnedQuantity'].every(key => count(line[key])) || Number(line.receivedQuantity) + Number(line.remainingQuantity) !== line.quantity || Number(line.returnedQuantity) > Number(line.receivedQuantity)) throw invalid();
  return row;
}
const lineSource = (line: Row) => Object.fromEntries(['lineId', 'description', 'quantity', 'unitPriceMinor', 'taxMinor', 'taxTreatment', 'taxReason'].map(key => [key, line[key]]));
export function labPayload(action: string, values: Record<string, string>, session: Row) {
  labSession(session); if (!Object.hasOwn(labActionRoles, action) || object(object(session.actions)[action]).allowed !== true) throw invalid();
  const note = (key: string) => {const value = (values[key] ?? '').trim(); if (!value || value.length > 1000) throw invalid(); return value;};
  const reference = () => {const value = note('reference'); if (value.length > 200) throw invalid(); return value;};
  const lines = rows(session.lines), totals = object(session.totals);
  if (['RECOMMEND', 'APPROVE', 'APPROVE_SETTLEMENT', 'APPROVE_RECOVERY'].includes(action)) {if (!['APPROVE', 'DECLINE'].includes(values.decision ?? '')) throw invalid(); return {decision: values.decision, note: note('note')};}
  if (action === 'INVOICE') return {reference: reference(), lines: lines.map(lineSource), amountMinor: totals.amountMinor};
  if (action === 'RECEIVE') {const quantities = lines.map((line, index) => ({lineId: line.lineId, quantity: integer(values['quantity' + index] ?? '0', 0, Number(line.remainingQuantity))})).filter(line => line.quantity > 0); if (!quantities.length) throw invalid(); return {reference: reference(), quantities};}
  if (['RECEIPT_ACCEPTANCE', 'ACCEPTANCE'].includes(action)) return {evidenceDigest: action === 'ACCEPTANCE' ? session.completionDigest : session.receiptDigest, note: note('note')};
  if (['CONFIRM_SETTLEMENT', 'CONFIRM_RECOVERY'].includes(action)) return {reference: reference(), amountMinor: action === 'CONFIRM_RECOVERY' ? totals.recoveryRequiredMinor : totals.amountMinor};
  if (action === 'CANCEL') return {reason: note('reason')};
  if (action === 'REVERSE') return {reference: reference(), quantities: lines.filter(line => Number(line.receivedQuantity) > 0).map(line => ({lineId: line.lineId, quantity: line.receivedQuantity})), amountMinor: totals.settledMinor, reason: note('reason')};
  return {};
}
export function syntheticLines(values: Record<string, string>, ids: string[]) {
  const lines = ids.map(id => {const quantity = integer(values[id + '-quantity'] ?? '', 1, 1000000), unitPriceMinor = moneyInput(values[id + '-price'] ?? ''), taxMinor = moneyInput(values[id + '-tax'] ?? ''); const taxTreatment = values[id + '-treatment']; if (!unitPriceMinor || !['TAXABLE', 'EXEMPT', 'ZERO_RATED'].includes(taxTreatment ?? '') || taxTreatment === 'TAXABLE' && taxMinor === 0 || taxTreatment !== 'TAXABLE' && taxMinor !== 0) throw invalid(); return {lineId: id, description: values[id + '-description']?.trim(), quantity, unitPriceMinor, taxMinor, taxTreatment, taxReason: values[id + '-reason']?.trim()};});
  if (lines.some(line => !line.description || !line.taxReason || line.quantity * line.unitPriceMinor + line.taxMinor > 2147483647) || lines.reduce((sum, line) => sum + line.quantity * line.unitPriceMinor + line.taxMinor, 0) > 2147483647) throw invalid(); return lines;
}
