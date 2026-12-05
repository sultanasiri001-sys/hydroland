import { test, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

// Keep ServiceWorkers enabled only for this actual-worker lifecycle scenario.
test.use({ serviceWorkers: 'allow' });

test('installed public UI recovers transient failures without reviving denied content', async ({ page }, testInfo) => {
  const worker = await readFile(path.join(path.dirname(testInfo.file), '..', 'public', 'sw.js'), 'utf8');
  const state = { status: 200, version: 1 };
  const requests = [];
  const server = createServer((request, response) => {
    const pathname = new URL(request.url, 'http://localhost').pathname;
    const status = pathname === '/sw.js' ? 200 : state.status;
    requests.push({ pathname, status });
    const headers = { 'cache-control': 'no-store' };
    if (pathname === '/sw.js') {
      response.writeHead(200, { ...headers, 'content-type': 'text/javascript' }).end(worker);
    } else if (status !== 200) {
      response.writeHead(status, { ...headers, 'content-type': 'text/plain' }).end(`host failure ${status}`);
    } else if (pathname === '/' || pathname === '/index.html') {
      response.writeHead(200, { ...headers, 'content-type': 'text/html' }).end(`<!doctype html>
        <main data-public-shell>public shell v${state.version}</main>
        <script>navigator.serviceWorker.register('/sw.js');</script>`);
    } else if (pathname === '/manifest.webmanifest') {
      response.writeHead(200, { ...headers, 'content-type': 'application/manifest+json' }).end('{"name":"Public UI fixture"}');
    } else {
      response.writeHead(200, { ...headers, 'content-type': pathname.endsWith('.js') ? 'text/javascript' : 'text/css' }).end('');
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = `http://127.0.0.1:${server.address().port}/`;
  try {
    expect((await page.goto(url)).status()).toBe(200);
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    await expect(page.locator('[data-public-shell]')).toHaveText('public shell v1');

    for (const status of [502, 503, 504]) {
      state.status = status;
      const before = requests.length;
      expect((await page.reload({ waitUntil: 'domcontentloaded' })).status()).toBe(200);
      await expect(page.locator('[data-public-shell]')).toHaveText('public shell v1');
      expect(requests.slice(before)).toContainEqual({ pathname: '/', status });
      // A missing asset must keep its real failure, not receive cached HTML.
      expect(await page.evaluate(async () => {
        const result = await fetch('/uncached-public.js');
        return { status: result.status, body: await result.text() };
      })).toEqual({ status, body: `host failure ${status}` });
    }

    for (const status of [403, 404]) {
      state.status = status;
      expect((await page.reload({ waitUntil: 'domcontentloaded' })).status()).toBe(status);
      await expect(page.locator('body')).toHaveText(`host failure ${status}`);
      // A later outage must not bring back the successful page cached before
      // the denial, including through the index.html navigation fallback.
      state.status = 503;
      expect((await page.reload({ waitUntil: 'domcontentloaded' })).status()).toBe(503);
      await expect(page.locator('body')).toHaveText('host failure 503');
      await expect(page.locator('[data-public-shell]')).toHaveCount(0);
    }

    state.status = 200;
    state.version = 2;
    expect((await page.goto(url)).status()).toBe(200);
    await expect(page.locator('[data-public-shell]')).toHaveText('public shell v2');
    await expect.poll(() => page.evaluate(async () => {
      const cached = await caches.match(location.href);
      return cached ? cached.text() : '';
    })).toContain('public shell v2');

    state.status = 503;
    expect((await page.reload({ waitUntil: 'domcontentloaded' })).status()).toBe(200);
    await expect(page.locator('[data-public-shell]')).toHaveText('public shell v2');
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
});
