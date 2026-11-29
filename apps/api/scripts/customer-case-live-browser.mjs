import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, expect } from '@playwright/test';
import { createStaticServer } from '../../web/scripts/serve.mjs';
import { openWorkspaceSwitcher } from '../../web/e2e/portal-test-helpers.js';

// Serve the actual built app and proxy to the isolated real API on the same
// origin. Responses are passed through; no API behavior or auth is mocked.
export async function customerCaseLiveBrowser({ apiBase, session, caseId, customerReply, readCase, readAudit }) {
  assert(['127.0.0.1', 'localhost', '[::1]'].includes(new URL(apiBase).hostname));
  const assets = createStaticServer();
  const server = createServer(async (request, response) => {
    if (!request.url.startsWith('/api/v1/')) { assets.emit('request', request, response); return; }
    try {
      const chunks = []; for await (const chunk of request) chunks.push(chunk);
      const headers = { ...request.headers }; delete headers.host; delete headers['content-length']; delete headers['accept-encoding'];
      const upstream = await fetch(new URL(request.url, apiBase), { method: request.method, headers,
        ...(['GET', 'HEAD'].includes(request.method) ? {} : { body: Buffer.concat(chunks) }), signal: AbortSignal.timeout(20000) });
      const replyHeaders = Object.fromEntries(upstream.headers); delete replyHeaders['content-encoding']; delete replyHeaders['content-length'];
      response.writeHead(upstream.status, replyHeaders).end(Buffer.from(await upstream.arrayBuffer()));
    } catch { response.writeHead(502, { 'content-type': 'application/json' }).end('{"message":"Isolated API unavailable"}'); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  let browser;
  try {
    browser = await chromium.launch({ headless: true, ...(process.env.F04_BROWSER_EXECUTABLE_PATH ? { executablePath: process.env.F04_BROWSER_EXECUTABLE_PATH } : {}) });
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Riyadh', serviceWorkers: 'block' });
    await context.route('**/*', route => ['127.0.0.1', 'localhost', '[::1]'].includes(new URL(route.request().url()).hostname) ? route.continue() : route.abort());
    await context.addInitScript(base => { window.HYDROLAND_API_BASE = base; }, origin + '/api/v1');
    const page = await context.newPage(); page.setDefaultTimeout(15000);
    await page.goto(origin, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.HydrolandAuth && window.HydrolandSupport && window.HydrolandProfile && window.HydrolandI18n);
    await page.evaluate(async credentials => {
      window.HydrolandAuth.acceptSession(credentials, window.HydrolandAuth.beginAuthAttempt());
      await window.HydrolandProfile.load();
    }, session);
    await openWorkspaceSwitcher(page);
    await page.locator('#role-dialog [data-role="admin"]').click();
    await page.locator('.hl-role-dashboard[data-role="admin"] [data-action-label="خدمة العملاء"]').click();
    await page.locator(`[data-support-select="${caseId}"]`).click();
    await expect(page.locator('[data-support-review-state]')).toContainText('البيانات حديثة');
    let form = page.locator('[data-support-action]');
    await form.locator('[name="assignedAccountId"]').selectOption(session.accountId);
    await form.locator('[name="dueAt"]').fill('2031-03-10T15:30');

    await context.setOffline(true);
    await expect(form.locator('[type="submit"]')).toBeDisabled();
    await context.setOffline(false);
    await expect(page.locator('[data-support-review-state]')).toContainText('عادت الشبكة');
    await expect(form.locator('[type="submit"]')).toBeDisabled();
    assert.equal((await readCase()).status, 'OPEN');
    await page.locator('[data-support-resume]').click();
    form = page.locator('[data-support-action]');
    await expect(form.locator('[name="assignedAccountId"]')).toHaveValue(session.accountId);
    await expect(form.locator('[type="submit"]')).toBeEnabled();
    await form.locator('[type="submit"]').click();
    await expect.poll(async () => (await readCase()).status).toBe('ASSIGNED');
    await expect(page.locator('[data-support-action] [name="action"] option[value="RESOLVE"]')).toHaveCount(1);
    const assignment = (await readAudit()).find(row => row.action === 'customer_case.assign');
    assert.equal(assignment.metadata.review.actorAccountId, session.accountId);
    assert.equal(typeof assignment.metadata.review.observedAt, 'string');

    // A new native customer reply invalidates the still-visible staff receipt.
    await customerReply();
    form = page.locator('[data-support-action]');
    await form.locator('[name="action"]').selectOption('RESOLVE');
    await form.locator('[name="message"]').fill('Synthetic reviewed support response, not a trip clearance.');
    await form.locator('[type="submit"]').click();
    await expect(page.locator('[data-support-review-state]')).toContainText('تعذر تأكيد الحالة');
    assert.equal((await readCase()).status, 'ASSIGNED');
    assert.equal((await readAudit()).some(row => row.action === 'customer_case.resolve'), false);
    await page.locator('[data-support-resume]').click();
    await expect(page.locator('[data-support-admin-detail]')).toContainText('Native browser source changed');
    form = page.locator('[data-support-action]');
    await expect(form.locator('[name="message"]')).toHaveValue('Synthetic reviewed support response, not a trip clearance.');
    await expect(form.locator('[type="submit"]')).toBeEnabled();
    await form.locator('[type="submit"]').click();
    await expect.poll(async () => (await readCase()).status).toBe('RESOLVED');
    await expect(page.locator('[data-support-action]')).toHaveCount(0);
    assert.equal((await readAudit()).filter(row => row.action === 'customer_case.resolve').length, 1);
    assert.equal((await readCase()).status, 'RESOLVED', 'Staff resolution still awaits the customer acceptance workflow.');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    if (process.env.F04_BROWSER_EVIDENCE_DIR) {
      await mkdir(process.env.F04_BROWSER_EVIDENCE_DIR, { recursive: true });
      await page.screenshot({ path: join(process.env.F04_BROWSER_EVIDENCE_DIR, 'f04-native-ar-mobile.png'), fullPage: true });
    }
    await page.evaluate(() => window.HydrolandI18n.setLocale('en'));
    await expect(page.locator('[data-support-admin-detail]')).toContainText('Source read time:');
    await expect(page.locator('[data-support-admin-detail]')).toContainText('does not grant trip or navigation clearance');
    await page.evaluate(() => window.HydrolandAuth.terminateSession());
    await expect(page.locator('[data-support-admin]')).toBeHidden();
    await expect(page.locator('[data-support-admin-detail]')).toBeEmpty();
    console.log('F04 connected Chromium/API/PostgreSQL passed: actual shipped app, native sessions, offline stop and explicit resume, source/reply conflict denial, refreshed resolution, actor audit, customer-only closure boundary, Arabic mobile/English labels and logout privacy.');
  } finally {
    await browser?.close();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}
