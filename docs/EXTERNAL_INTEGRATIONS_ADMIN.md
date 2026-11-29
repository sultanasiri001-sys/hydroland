# HYDROLAND — External Integrations Administration

Status: **PR candidate, NOT merged or deployed**. This feature is deliberately **draft-only** until provider-specific contracts and acceptance tests exist.

## Owner workflow (administration only)

1. Open **الإدارة الرئيسية → إدارة الربط والتكاملات الخارجية**.
2. Register an external organization by name, category, public HTTPS API base URL, authentication mode and test/production designation.
3. The API stores a **DRAFT** with `adapterStatus=NOT_IMPLEMENTED`; **no outbound call or operational enablement** occurs.
4. For API Key / Bearer only, if the platform owner has securely provisioned the credential-encryption key on the server, the administration form may submit a provider-issued token over HTTPS for **one-way encrypted storage**. No retrieval/display endpoint exists. The API rejects unsupported authorization flows and never echoes the secret.
5. Disabling a draft atomically marks it disabled, erases the associated encrypted envelope and writes an AuditEvent.

## API and safeguards

- `GET /api/v1/integrations/external`: guarded registry list; no ciphertext or credentials included.
- `POST /api/v1/integrations/external`: guarded draft creation. Allowlisted fields only; rejects arbitrary secret properties.
- `POST /api/v1/integrations/external/:id/credential`: guarded encryption/rotation for draft API_KEY or BEARER only; rejects unconfigured or invalid encryption key.
- `POST /api/v1/integrations/external/:id/disable`: guarded disable and encrypted credential erasure.
- All endpoints use existing AccessTokenGuard + AdminGuard; no-store responses; transactional AuditEvent persistence.
- Draft URLs require public HTTPS hostnames. This is a registration filter, **not an outbound SSRF defence**: there is no outbound HTTP in this phase.
- Configuration secrets are never requested by ChatGPT or placed in Git, Linear, Notion, provider URLs, logs or audit metadata.

## Infrastructure owner prerequisite

The API service must receive `HYDROLAND_EXTERNAL_CREDENTIAL_ENCRYPTION_KEY` through its protected runtime secret configuration, never in a repository file or chat. It must be a cryptographically random 32-byte key encoded in standard Base64 (44 characters). **Do not configure or generate a production key automatically from the application.** Key management, backup, and documented rotation/migration procedure must be reviewed before onboarding real credentials.

If the key is absent or invalid, credential registration returns a service-unavailable error and **saves nothing**. Existing provider drafts and unrelated integrations remain unaffected.

## Blocked capabilities requiring a separate approved adapter

- Live API connection tests, generic proxying, outbound networking or webhooks.
- OAuth 2.0 consent / mTLS private key handling.
- Production activation, certification issuance, regulatory submissions, AIS safety use, financial payments.
- DNS resolution and redirect pinning, egress allowlisting, provider-specific endpoint allowlist, SSRF and DNS-rebinding protection, tight timeouts, request budgets/rate limits, signed response verification, idempotency and replay checks.
- D19 owner/legal/contract/permissions approval, provider source attribution, role-specific Q01 acceptance, rollback and operational monitoring.

**An API URL plus key is not sufficient for every provider.** Each provider must supply its actual protocol, contract, permitted endpoints, rate limits, terms and onboarding evidence. No `DRAFT` should be described as a connected or verified integration.

## CI and acceptance checklist before merge

- [ ] API typecheck, build and `validate:integrations` pass.
- [ ] Web validation and navigation checks pass.
- [ ] Unauthenticated and non-ADMIN calls denied; inputs validated and unsafe URL fields rejected.
- [ ] Create, list, rotate and disable executed on an isolated test database; confirm exactly one audit event per successful mutation.
- [ ] Confirm the submitted secret is absent from response payload, logs, registry list and plaintext database records.
- [ ] Encrypted secret cannot be written without a protected key; tamper detection and associated-data binding reviewed.
- [ ] Disable removes encrypted credentials and prevents subsequent credential writes.
- [ ] Independent security review and release gates pass; no manual bypass.
- [ ] Existing main release deployment remains unchanged until PR acceptance.

## Evidence

- [Feature PR #745](https://github.com/sultanasiri001-sys/hydroland/pull/745)
- [Related F08 acceptance scope](https://linear.app/hydroland/issue/HYD-65/f08-b2b-walmshtryat-waljhat-waltkamlat-almtqdmh)
