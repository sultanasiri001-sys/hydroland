import {authorizedFetch} from './api';
import {Request} from './product-client';
import {id, Row} from './product-model';
export function createProcurementLabClient(request: Request = authorizedFetch) {
  const get = (path: string, signal?: AbortSignal) => request<Row>('/procurement-lab' + path, {signal, cache: 'no-store'});
  const post = (path: string, body: Row) => request<Row>('/procurement-lab' + path, {method: 'POST', body: JSON.stringify(body)});
  return {workspace: (signal?: AbortSignal) => get('/workspace', signal), session: (sessionId: string, signal?: AbortSignal) => get('/sessions/' + id(sessionId), signal),
    create: (body: Row) => post('/sessions', body), act: (sessionId: string, body: Row) => post('/sessions/' + id(sessionId) + '/actions', body),
    saveIntegration: (body: Row) => post('/integration', body), checkIntegration: (body: Row) => post('/integration/check', body), validate: (message: unknown) => post('/exchange/validate', {message})};
}
export const procurementLabApi = createProcurementLabClient();
