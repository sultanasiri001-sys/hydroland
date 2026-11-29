import { BadRequestException, Body, Controller, Get, Header, Param, Post, Req, ServiceUnavailableException, UseGuards } from '@nestjs/common';
import { createCipheriv, randomBytes, randomUUID } from 'node:crypto';
import { AccessTokenGuard } from '../auth/access-token.guard';
import { AdminGuard } from '../admin/admin.guard';
import { DatabaseService } from '../database/database.service';
import { AuditService } from '../audit/audit.service';
import { lockAdminIdentities, requireVerifiedAdmin } from '../admin/admin-authorization';

type RecordValue = {
  id: string; name: string; category: string; baseUrl: string;
  authMode: string; environment: 'SANDBOX' | 'PRODUCTION';
  status: 'DRAFT' | 'DISABLED'; adapterStatus: 'NOT_IMPLEMENTED';
  createdBy: string; createdAt: string; updatedAt: string;
};
const PREFIX = 'EXTERNAL_INTEGRATION:';
const SECRET_PREFIX = 'EXTERNAL_INTEGRATION_SECRET:';
const encryptionKey = (): Buffer => {
  const encoded = process.env.HYDROLAND_EXTERNAL_CREDENTIAL_ENCRYPTION_KEY;
  if (!encoded || !/^[A-Za-z0-9+/]{43}=$/.test(encoded))
    throw new ServiceUnavailableException('External credential vault key is not configured.');
  const key = Buffer.from(encoded, 'base64');
  if (key.length !== 32 || key.every(byte => byte === 0))
    throw new ServiceUnavailableException('External credential vault key is invalid.');
  return key;
};
const secretEnvelope = (providerId: string, secret: string) => {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv);
  cipher.setAAD(Buffer.from('HYDROLAND_EXTERNAL_INTEGRATION:' + providerId));
  const ciphertext = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()]);
  return { version: 1, algorithm: 'AES-256-GCM', iv: iv.toString('base64'),
    ciphertext: ciphertext.toString('base64'), tag: cipher.getAuthTag().toString('base64'),
    updatedAt: new Date().toISOString() };
};
const CATEGORIES = new Set(['GOVERNMENT', 'CERTIFICATION', 'MARINE', 'PAYMENTS', 'MESSAGING', 'OTHER']);
const AUTH = new Set(['NONE', 'API_KEY', 'BEARER', 'OAUTH2', 'MTLS']);
const own = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);
const requiredText = (v: unknown, max: number, label: string) => {
  if (typeof v !== 'string' || v.trim().length < 2 || v.trim().length > max || /[\u0000-\u001f]/.test(v))
    throw new BadRequestException('Invalid ' + label);
  return v.trim();
};
const publicHttpsOrigin = (v: unknown): string => {
  const raw = requiredText(v, 500, 'baseUrl');
  let url: URL;
  try { url = new URL(raw); } catch { throw new BadRequestException('Invalid baseUrl'); }
  const hostname = url.hostname.toLowerCase().replace(/\.$/, '');
  // Metadata-only registration. No server-side HTTP request or DNS lookup is made.
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash ||
      (url.port && url.port !== '443') || !hostname.includes('.') ||
      hostname === 'localhost' || hostname.endsWith('.localhost') ||
      hostname.endsWith('.local') || hostname.endsWith('.internal') ||
      hostname.endsWith('.test') || hostname.endsWith('.invalid') ||
      /^\d+\.\d+\.\d+\.\d+$/.test(hostname) || hostname.includes(':'))
    throw new BadRequestException('Public HTTPS hostname required (no IP or private host).');
  return url.toString();
};

@Controller('integrations/external')
@UseGuards(AccessTokenGuard, AdminGuard)
export class ExternalIntegrationRegistryController {
  constructor(private readonly db: DatabaseService, private readonly audit: AuditService) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  async list(@Req() request: {auth: {accountId: string}}) {
    await requireVerifiedAdmin(this.db, request.auth.accountId);
    const [rows, secured] = await Promise.all([
      this.db.operationalSetting.findMany({
        where: { key: { startsWith: PREFIX } }, orderBy: { updatedAt: 'desc' }, take: 250,
      }),
      this.db.operationalSetting.findMany({
        where: { key: { startsWith: SECRET_PREFIX } }, select: { key: true }, take: 250,
      }),
    ]);
    const secretIds = new Set(secured.map(row => row.key.slice(SECRET_PREFIX.length)));
    return { items: rows.filter(row => own(row.value)).map(row => ({
      ...row.value as Record<string, unknown>,
      credentialConfigured: secretIds.has(row.key.slice(PREFIX.length)),
    })), capabilities: {
      createDraft: true, disable: true, testConnection: false,
      activateProduction: false, credentialStorage: Boolean(process.env.HYDROLAND_EXTERNAL_CREDENTIAL_ENCRYPTION_KEY),
      genericAdapter: false,
    } };
  }

  @Post()
  @Header('Cache-Control', 'private, no-store')
  async create(@Req() request: {auth: {accountId: string}}, @Body() body: unknown) {
    if (!own(body)) throw new BadRequestException('A JSON object is required.');
    // Never accept tokens, secrets, custom headers, arbitrary outbound URLs or writable lifecycle state.
    const allowed = new Set(['name', 'category', 'baseUrl', 'authMode', 'environment']);
    if (Object.keys(body).some(key => !allowed.has(key)))
      throw new BadRequestException('Unsupported property or secret. Configure credentials in the secret store, never here.');
    await requireVerifiedAdmin(this.db, request.auth.accountId);
    const name = requiredText(body.name, 120, 'name');
    if (typeof body.category !== 'string' || !CATEGORIES.has(body.category))
      throw new BadRequestException('Invalid category');
    if (typeof body.authMode !== 'string' || !AUTH.has(body.authMode))
      throw new BadRequestException('Invalid authMode');
    if (body.environment !== 'SANDBOX' && body.environment !== 'PRODUCTION')
      throw new BadRequestException('Invalid environment');
    const baseUrl = publicHttpsOrigin(body.baseUrl);
    const id = randomUUID(), now = new Date().toISOString();
    const entry: RecordValue = {
      id, name, category: body.category, baseUrl, authMode: body.authMode,
      environment: body.environment, status: 'DRAFT', adapterStatus: 'NOT_IMPLEMENTED',
      createdBy: request.auth.accountId, createdAt: now, updatedAt: now,
    };
    await this.db.serializable(async tx => {
      await lockAdminIdentities(tx, request.auth.accountId);
      await tx.operationalSetting.create({ data: { key: PREFIX + id, value: entry } });
      await this.audit.record({ actorId: request.auth.accountId,
        action: 'EXTERNAL_INTEGRATION_DRAFT_CREATED', resource: 'ExternalIntegration', resourceId: id,
        metadata: { category: entry.category, environment: entry.environment, authMode: entry.authMode } }, tx);
    });
    return entry;
  }

  @Post(':id/credential')
  @Header('Cache-Control', 'private, no-store')
  async saveCredential(@Req() request: {auth: {accountId: string}}, @Param('id') id: string, @Body() body: unknown) {
    if (!/^[0-9a-f]{8}-[0-9a-f-]{27,36}$/i.test(id)) throw new BadRequestException('Invalid id');
    if (!own(body) || Object.keys(body).length !== 1 || typeof body.secret !== 'string' ||
        body.secret.length < 8 || body.secret.length > 4096 || /[\u0000-\u001f]/.test(body.secret))
      throw new BadRequestException('A supported credential value is required.');
    // Encryption fails closed before writing anything if the deployment has no vault key.
    await requireVerifiedAdmin(this.db, request.auth.accountId);
    const sealed = secretEnvelope(id, body.secret);
    await this.db.serializable(async tx => {
      await lockAdminIdentities(tx, request.auth.accountId);
      const row = await tx.operationalSetting.findUnique({ where: { key: PREFIX + id } });
      if (!row || !own(row.value) || row.value.status !== 'DRAFT')
        throw new BadRequestException('Only active drafts can receive credentials.');
      if (row.value.authMode !== 'API_KEY' && row.value.authMode !== 'BEARER')
        throw new BadRequestException('This authorization flow needs its dedicated provider adapter.');
      await tx.operationalSetting.upsert({
        where: { key: SECRET_PREFIX + id },
        create: { key: SECRET_PREFIX + id, value: sealed },
        update: { value: sealed },
      });
      await this.audit.record({ actorId: request.auth.accountId,
        action: 'EXTERNAL_INTEGRATION_CREDENTIAL_ROTATED', resource: 'ExternalIntegration',
        resourceId: id, metadata: { encrypted: true, algorithm: 'AES-256-GCM' } }, tx);
    });
    // Never expose the submitted value, envelope, ciphertext or key material in responses.
    return { saved: true, credentialConfigured: true, status: 'DRAFT' };
  }

  @Post(':id/disable')
  @Header('Cache-Control', 'private, no-store')
  async disable(@Req() request: {auth: {accountId: string}}, @Param('id') id: string) {
    if (!/^[0-9a-f]{8}-[0-9a-f-]{27,36}$/i.test(id)) throw new BadRequestException('Invalid id');
    return this.db.serializable(async tx => {
      await lockAdminIdentities(tx, request.auth.accountId);
      const row = await tx.operationalSetting.findUnique({ where: { key: PREFIX + id } });
      if (!row || !own(row.value)) throw new BadRequestException('Unknown external integration');
      const entry = row.value as Record<string, unknown>;
      const next = { ...entry, status: 'DISABLED', updatedAt: new Date().toISOString() };
      await tx.operationalSetting.update({ where: { key: PREFIX + id }, data: { value: next } });
      await tx.operationalSetting.deleteMany({ where: { key: SECRET_PREFIX + id } });
      await this.audit.record({ actorId: request.auth.accountId,
        action: 'EXTERNAL_INTEGRATION_DISABLED', resource: 'ExternalIntegration', resourceId: id }, tx);
      return next;
    });
  }
}
