// Browser test of the optional extension, loaded unpacked into a fresh profile:
//   the app finds it, the overlay goes on the shared test tab, the capture handle proves it is the
//   tab being shared, a guest's cursor and a "point at this" flash are drawn on the real tab,
//   and an address change on that tab reaches the host for "follow me".
// A browser test cannot click the toolbar button, so the test copy of the extension also gets
// site access to 127.0.0.1 and the test asks the service worker directly, the way the popup does.
//   node test/e2e-extension.mjs [path-to-browser]
/* global chrome */
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as pw from 'playwright-core';
import { serve } from '../scripts/serve.mjs';
import { findBrowser } from './browser-path.mjs';
import { startBroker } from './local-broker.mjs';

const executablePath = findBrowser(process.argv[2]);
if (!executablePath) {
  console.error('e2e-extension: no browser found');
  process.exit(1);
}

const TITLE = 'tabtango test stage';
const PAGE = `<!doctype html><html><head><meta charset="utf-8"><title>${TITLE}</title>
<style>html,body{margin:0;height:100%;background:#2a4a6a}</style></head><body></body></html>`;
// Port 0: the system picks a free port, so tests running side by side never collide.
const server = await serve(0, 'docs', {
  extra: {
    '/stage-test.html': (_, res) => {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(PAGE);
    },
  },
});
const port = server.address().port;
const broker = await startBroker();
const base = `http://127.0.0.1:${port}/tabtango/app/`;
const dirs = [];
const temp = (n) => {
  const d = mkdtempSync(join(tmpdir(), `tabtango-${n}-`));
  dirs.push(d);
  return d;
};

// The test copy of the extension.
const ext = temp('ext');
cpSync('extension', ext, { recursive: true });
const manifest = JSON.parse(readFileSync(join(ext, 'manifest.json'), 'utf8'));
manifest.host_permissions = ['http://127.0.0.1/*'];
writeFileSync(join(ext, 'manifest.json'), JSON.stringify(manifest));

let step = 0;
const log = (m) => console.log(`${String(++step).padStart(2, '0')} ${m}`);
const ok = (c, m) => {
  if (!c) throw new Error(`check failed: ${m}`);
};
const errors = [];

async function open(name, args, fakeUi) {
  const context = await pw.chromium.launchPersistentContext(temp(name), {
    executablePath,
    headless: true,
    viewport: { width: 1280, height: 800 },
    locale: 'en-US',
    permissions: ['microphone', 'camera'],
    args: ['--use-fake-device-for-media-stream', ...(fakeUi ? ['--use-fake-ui-for-media-stream'] : []), ...args],
  });
  await context.addInitScript(([url, n]) => localStorage.setItem('tabtango:settings', JSON.stringify({ lang: 'en', name: n, brokers: [url] })), [broker.url, name]);
  const page = context.pages()[0] || (await context.newPage());
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`${name}: ${m.text()}`));
  await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForFunction(() => window.tabtango && document.documentElement.classList.contains('is-ready'), null, { timeout: 90000 });
  return { name, context, page };
}

const wait = (p, fn, arg, timeout = 30000) => p.page.waitForFunction(fn, arg, { timeout, polling: 200 });

/** Pixels of a screenshot region: true when one is close to the color. */
async function hasColor(page, x, y, w, h, [r, g, b], tolerance = 30) {
  const png = await page.screenshot({ clip: { x: Math.max(0, x), y: Math.max(0, y), width: w, height: h } });
  const found = await page.evaluate(
    async ({ data, rgb, tol }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${data}`;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const x = c.getContext('2d');
      x.drawImage(img, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height).data;
      for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - rgb[0]) < tol && Math.abs(d[i + 1] - rgb[1]) < tol && Math.abs(d[i + 2] - rgb[2]) < tol) return true;
      return false;
    },
    { data: png.toString('base64'), rgb: [r, g, b], tol: tolerance },
  );
  return found;
}

/** Polls an async check for up to ms. */
async function soon(check, ms = 6000) {
  const end = Date.now() + ms;
  for (;;) {
    if (await check()) return true;
    if (Date.now() > end) return false;
    await new Promise((r) => setTimeout(r, 300));
  }
}

let host;
let guest;
try {
  host = await open('Ana', [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`, `--auto-select-tab-capture-source-by-title=${TITLE}`], false);
  await wait(host, () => window.tabtango.S.ext.present);
  log('the unpacked extension loads and the app finds it through the bridge');

  await host.page.click('#start');
  const stage = await host.context.newPage();
  await stage.goto(`http://127.0.0.1:${port}/stage-test.html`);
  await host.page.bringToFront();
  await host.page.click('#share');
  await wait(host, () => window.tabtango.S.stage.live);

  let worker = host.context.serviceWorkers().find((w) => w.url().startsWith('chrome-extension://'));
  worker ??= await host.context.waitForEvent('serviceworker', { predicate: (w) => w.url().startsWith('chrome-extension://') });
  const status = await worker.evaluate(async (title) => {
    const [tab] = await chrome.tabs.query({ title });
    return globalThis.tabtangoRouter.fromPopup({ type: 'use-tab', tabId: tab.id, url: tab.url, title: tab.title });
  }, TITLE);
  ok(status.stage === true, `the overlay goes on the stage tab (${JSON.stringify(status)})`);
  await wait(host, () => window.tabtango.S.ext.stage);
  await wait(host, () => window.tabtango.S.ext.matches === true, null, 15000);
  log('the overlay sits on the shared tab, and the capture handle proves it is the same tab');

  guest = await open('Bia', [], true);
  await host.page.click('#invite');
  await host.page.waitForSelector('.invite-words li', { timeout: 30000 });
  const words = (await host.page.getAttribute('.invite-words', 'data-words')).split(' ');
  for (let i = 0; i < 6; i++) await guest.page.fill(`#word-${i}`, words[i]);
  await guest.page.click('#join');
  await host.page.waitForSelector('.door-guest .let-in', { timeout: 60000 });
  await host.page.click('.door-guest .let-in');
  await wait(guest, () => window.tabtango.S.admitted && window.tabtango.S.stage.live && document.querySelector('#stage video').videoWidth > 0);
  log('a guest joins and watches the tab');

  const at = (x, y) =>
    guest.page.evaluate(
      ([nx, ny]) => {
        const r = document.querySelector('#stage .layer').getBoundingClientRect();
        const v = document.querySelector('#stage video');
        const s = Math.min(r.width / v.videoWidth, r.height / v.videoHeight);
        const w = v.videoWidth * s;
        const h = v.videoHeight * s;
        return { x: r.left + (r.width - w) / 2 + nx * w, y: r.top + (r.height - h) / 2 + ny * h };
      },
      [x, y],
    );
  const a = await at(0.2, 0.2);
  const b = await at(0.5, 0.5);
  await guest.page.mouse.move(a.x, a.y);
  await guest.page.mouse.move(b.x, b.y, { steps: 10 });
  await stage.bringToFront();
  const vp = stage.viewportSize();
  if (process.env.E2E_SHOTS) await stage.screenshot({ path: join(process.env.E2E_SHOTS, 'ext-stage.png') });
  // Seat 1 is drawn in #7fb2a8: look for it just below and right of the middle of the real tab.
  ok(await soon(() => hasColor(stage, vp.width / 2 - 4, vp.height / 2 - 4, 90, 60, [0x7f, 0xb2, 0xa8])), "the guest's cursor is drawn on the real tab");
  log("the guest's cursor and name are drawn on the real shared tab");

  await guest.page.click('.tab-btn:nth-child(2)');
  await guest.page.fill('#chat-input', 'right here');
  await guest.page.click('#point');
  const c = await at(0.25, 0.7);
  await guest.page.mouse.click(c.x, c.y);
  if (process.env.E2E_SHOTS) await stage.screenshot({ path: join(process.env.E2E_SHOTS, 'ext-flash.png') });
  ok(await soon(() => hasColor(stage, vp.width * 0.25 + 20, vp.height * 0.7 - 20, 160, 40, [0x7f, 0xb2, 0xa8]), 3000), 'the flash label is drawn on the real tab');
  log('point at this flashes on the real shared tab');

  await stage.evaluate(() => history.pushState(null, '', '#chapter-2'));
  if (process.env.E2E_DEBUG) { await stage.waitForTimeout(2500); console.log(JSON.stringify(await host.page.evaluate(() => window.tabtango.S.pages)), JSON.stringify(await host.context.serviceWorkers()[0].evaluate(() => globalThis.tabtangoRouter.state))); }
  await wait(host, () => window.tabtango.S.pages.some((p) => p.href.endsWith('#chapter-2') && p.auto && p.state === 'pending'), null, 10000);
  log('follow me: the new address of the shared tab waits in the host app for a click');

  const real = errors.filter((e) => !/net::ERR_|favicon/i.test(e));
  ok(real.length === 0, `no console errors:\n${real.join('\n')}`);
  log('no console errors');
  console.log('e2e-extension: all checks passed');
} catch (err) {
  console.error(`e2e-extension failed: ${err.message}`);
  if (errors.length) console.error(errors.join('\n'));
  process.exitCode = 1;
} finally {
  await host?.context.close().catch(() => {});
  await guest?.context.close().catch(() => {});
  server.close();
  broker.close();
  for (const d of dirs) {
    try {
      rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 400 });
    } catch {}
  }
}
