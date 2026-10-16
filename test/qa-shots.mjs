// Visual QA: screenshots of the landing pages and the app at 1860 x 930, 1440 x 900 and
// 375 x 812, in light and dark, plus checks at 320 and 2560: no console errors and no sideways
// scrolling. Screenshots go to QA_DIR (default tmp/qa).
//   node test/qa-shots.mjs
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as pw from 'playwright-core';
import { serve } from '../scripts/serve.mjs';
import { findBrowser } from './browser-path.mjs';

const executablePath = findBrowser(process.argv[2]);
if (!executablePath) {
  console.error('qa: no browser found');
  process.exit(1);
}
const out = process.env.QA_DIR || 'tmp/qa';
mkdirSync(out, { recursive: true });
const port = 8500 + Math.floor(Math.random() * 300);
const server = await serve(port, 'docs');
const dir = mkdtempSync(join(tmpdir(), 'tabtango-qa-'));
const context = await pw.chromium.launchPersistentContext(dir, { executablePath, headless: true, args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });

const pages = [
  ['landing-en', ''],
  ['landing-pt', 'pt/'],
  ['app', 'app/'],
];
const sizes = [
  [1860, 930, true],
  [1440, 900, true],
  [375, 812, true],
  [320, 640, false],
  [2560, 1300, false],
];
const problems = [];
let shots = 0;

for (const [name, path] of pages) {
  for (const theme of ['dark', 'light']) {
    for (const [w, h, shoot] of sizes) {
      const page = await context.newPage();
      const errors = [];
      page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
      page.on('pageerror', (e) => errors.push(e.message));
      await page.setViewportSize({ width: w, height: h });
      await page.addInitScript((t) => {
        localStorage.setItem('voodoo:theme', t);
        localStorage.setItem('tabtango:settings', JSON.stringify({ lang: location.pathname.includes('/pt/') ? 'pt' : 'en', name: 'Ana' }));
      }, theme);
      await page.goto(`http://127.0.0.1:${port}/tabtango/${path}`);
      await page.waitForTimeout(1200);
      // Walk down the page so every reveal has run.
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 700) {
          scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 60));
        }
        scrollTo(0, 0);
      });
      await page.waitForTimeout(400);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (overflow > 1) problems.push(`${name} ${theme} ${w}px: scrolls sideways by ${overflow}px`);
      if (shoot) {
        await page.screenshot({ path: join(out, `${name}-${theme}-${w}.png`), fullPage: name !== 'app' });
        shots++;
      }
      const real = errors.filter((e) => !/fonts\.g|net::ERR_/i.test(e));
      if (real.length) problems.push(`${name} ${theme} ${w}px: ${real.join(' | ')}`);
      await page.close();
    }
  }
}

await context.close().catch(() => {});
server.close();
rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`qa: ${shots} screenshots in ${out}, no console errors, no sideways scrolling from 320 to 2560 px`);
process.exit(0);
