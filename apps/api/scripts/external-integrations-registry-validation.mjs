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
  'requireVerifiedAdmin(',
  "const allowed = new Set(['name', 'category', 'baseUrl', 'authMode', 'environment'])",
  "status: 'DRAFT', adapterStatus: 'NOT_IMPLEMENTED'",
  "throw new BadRequestException('Public HTTPS hostname required",
  "action: 'EXTERNAL_INTEGRATION_DRAFT_CREATED'",
  "action: 'EXTERNAL_INTEGRATION_DISABLED'",
  "await this.db.serializable(",
  "@Post(':id/credential')",
  "createCipheriv('aes-256-gcm'",
  "cipher.setAAD(",
  "HYDROLAND_EXTERNAL_CREDENTIAL_ENCRYPTION_KEY",
  "throw new ServiceUnavailableException('External credential vault key",
  "where: { key: SECRET_PREFIX + id }",
  "deleteMany({ where: { key: SECRET_PREFIX + id } })",
  "action: 'EXTERNAL_INTEGRATION_CREDENTIAL_ROTATED'",
  "return { saved: true, credentialConfigured: true, status: 'DRAFT' }",
]) assert.ok(api.includes(marker), 'Missing safe registry invariant: ' + marker);
assert.ok(!/(?:fetch|axios|http\.request|https\.request|got\()\s*\(/.test(api), 'Draft registry must not execute outbound HTTP');
assert.ok(module.includes('ExternalIntegrationRegistryController'), 'Admin registry must be mounted');
assert.ok(nav.includes("'إدارة الربط والتكاملات الخارجية','الإعدادات'"), 'Admin navigation missing');
assert.ok(nav.includes("id==='external-integrations'"), 'Admin route missing');
assert.ok(web.includes('window.HydrolandExternalIntegrations'), 'UI controller missing');
assert.ok(web.includes('getAccessToken'), 'UI auth token usage missing');
assert.ok(web.includes("'/integrations/external'"), 'UI API route missing');
assert.ok(web.includes("field.type = 'password'"), 'Secret form must hide credentials');
assert.ok(web.includes("JSON.stringify({secret: field.value})"), 'Secret must only go to guarded one-way endpoint');
assert.ok(!api.includes('cipher.createDecipheriv'), 'Draft admin API must never decrypt or return secrets');
assert.ok(!api.includes('console.log(body.secret)'), 'Credentials must never be logged');
assert.ok(index.includes('hydroland-external-integrations.js'), 'UI script not loaded');
console.log('External integrations registry: guarded draft-only contract checks passed.');
