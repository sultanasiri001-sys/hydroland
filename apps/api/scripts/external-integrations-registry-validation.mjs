import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const api = read('src/integrations/external-integration-registry.controller.ts');
const module = read('src/integrations/integration.module.ts');
const web = read('../web/src/hydroland-external-integrations.js');
const nav = read('../web/src/hydroland-role-dashboards.js');
const index = read('../web/src/index.html');

execFileSync(process.execPath, ['--check', new URL('../../web/src/hydroland-external-integrations.js', import.meta.url).pathname]);
for (const marker of [
  "@Controller('integrations/external')",
  '@UseGuards(AccessTokenGuard, AdminGuard)',
  "const allowed = new Set(['name', 'category', 'baseUrl', 'authMode', 'environment'])",
  "status: 'DRAFT', adapterStatus: 'NOT_IMPLEMENTED'",
  "throw new BadRequestException('Public HTTPS hostname required",
  "action: 'EXTERNAL_INTEGRATION_DRAFT_CREATED'",
  "action: 'EXTERNAL_INTEGRATION_DISABLED'",
  "await this.db.serializable(",
]) assert.ok(api.includes(marker), 'Missing safe registry invariant: ' + marker);
assert.ok(!/(?:fetch|axios|http\.request|https\.request|got\()\s*\(/.test(api), 'Draft registry must not execute outbound HTTP');
assert.ok(module.includes('ExternalIntegrationRegistryController'), 'Admin registry must be mounted');
assert.ok(nav.includes("'إدارة الربط والتكاملات الخارجية','الإعدادات'"), 'Admin navigation missing');
assert.ok(nav.includes("id==='external-integrations'"), 'Admin route missing');
assert.ok(web.includes('window.HydrolandExternalIntegrations'), 'UI controller missing');
assert.ok(web.includes('getAccessToken'), 'UI auth token usage missing');
assert.ok(web.includes("'/integrations/external'"), 'UI API route missing');
assert.ok(!/name=["'](?:token|apiKey|secret)["']/.test(web), 'Do not expose secret inputs before a vault flow exists');
assert.ok(index.includes('hydroland-external-integrations.js'), 'UI script not loaded');
console.log('External integrations registry: guarded draft-only contract checks passed.');
