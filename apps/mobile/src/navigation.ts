/** Authentication resumes only implemented native routes and their documented record selectors. */
const destinations: Record<string, readonly string[]> = {
  '/': [], '/account': [], '/credentials': ['credentialId'], '/trips': ['tripId'], '/bookings': ['bookingId'], '/training': ['enrollmentId'], '/finance': ['paymentId'], '/notifications': [], '/trip-day': ['tripId'],
  '/store': [], '/community': [], '/messages': ['conversationId'], '/organization': [], '/center': [], '/center-training': [], '/center-finance': [], '/participation': [],
  '/documents': ['organizationId', 'documentId'], '/research': [], '/governance': [], '/people': ['employmentId', 'organizationId', 'documentId', 'templateId'], '/executive-decisions': ['organizationId', 'documentId'],
  '/marketing': ['campaignId'], '/customer-service': ['caseId'], '/technology': ['requestId', 'view'], '/agents': ['view', 'agentKey', 'taskId', 'cycleId'],
  '/administrative-affairs': ['organizationId', 'recordId', 'workspace'], '/contract-library': ['templateId'], '/provider-courses': ['courseId'], '/procurement-lab': ['sessionId', 'view'],
  '/cooperation-contracts': ['documentId', 'organizationId'], '/center-business-profile': ['organizationId'], '/maintenance': ['organizationId', 'orderId'], '/asset-passports': ['kind', 'sourceId', 'reference'],
};
const selectors: Record<string, Record<string, readonly string[]>> = {
  '/asset-passports': {kind: ['EQUIPMENT', 'MARINE']},
  '/technology': {view: ['REQUESTS', 'AGENT_ACCESS']}, '/agents': {view: ['CATALOG', 'TASKS', 'REVIEWS', 'SOURCES', 'REPORTS']},
  '/administrative-affairs': {workspace: ['REGISTER', 'EVIDENCE']}, '/procurement-lab': {view: ['SIMULATION', 'INTEGRATION']},
};
export function safeReturnTo(value: unknown): string {
  if (typeof value !== 'string' || value.length > 800 || /[\u0000-\u001f\u007f#]/.test(value)) return '/';
  const [path, query, extra] = value.split('?');
  if (!path || !Object.hasOwn(destinations, path) || extra !== undefined) return '/';
  if (query === undefined) return path;
  const names = destinations[path]!;
  if (!names.length || !query) return '/';
  try {
    const records = new Map<string, string>();
    for (const pair of query.split('&')) {
      const separator = pair.indexOf('='), name = pair.slice(0, separator);
      if (separator < 1 || !names.includes(name) || records.has(name)) return '/';
      const record = decodeURIComponent(pair.slice(separator + 1));
      if (!record || record.length > 200 || /[\u0000-\u001f\u007f]/.test(record)) return '/';
      if (Object.hasOwn(selectors, path) && selectors[path]?.[name] && !selectors[path]![name]!.includes(record)) return '/';
      records.set(name, record);
    }
    return path + '?' + names.filter(name => records.has(name)).map(name => name + '=' + encodeURIComponent(records.get(name)!)).join('&');
  } catch {return '/';}
}
