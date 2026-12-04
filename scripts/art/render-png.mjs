// Renders the PNG files from the SVG art with a headless browser: app and extension icons, the
// social preview, and the approval previews in assets/preview/.
//   node scripts/art/render-png.mjs [--previews] [--hero]
// --hero also screenshots the landing page hero (it serves docs/ under /tabtango/ for that).
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { mkdtempSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import * as pw from 'playwright-core';
import { findBrowser } from '../../test/browser-path.mjs';
import { serve } from '../serve.mjs';

const executablePath = findBrowser();
if (!executablePath) {
  console.error('render-png: no browser found (set BROWSER)');
  process.exit(1);
}
const args = new Set(process.argv.slice(2));
const context = await pw.chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'tabtango-art-')), { executablePath, headless: true });

async function render(svgPath, out, w, h, { bg = 'transparent', wait = 150 } = {}) {
  const page = await context.newPage();
  await page.setViewportSize({ width: w, height: h });
  const svg = readFileSync(svgPath, 'utf8').replace('<svg', '<svg style="width:100vw;height:100vh;display:block"');
  await page.setContent(`<!doctype html><html><body style="margin:0;background:${bg}">${svg}</body></html>`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(wait);
  await page.screenshot({ path: out, omitBackground: bg === 'transparent' });
  await page.close();
  console.log(`png: ${out}`);
}

for (const size of [192, 512]) await render('assets/brand/mark.svg', `docs/app/icons/icon-${size}.png`, size, size);
await render('docs/app/icons/maskable.svg', 'docs/app/icons/maskable-512.png', 512, 512);
for (const size of [16, 32, 48, 128]) await render('assets/brand/mark.svg', `extension/icons/icon-${size}.png`, size, size);
await render('assets/banner-dark.svg', 'assets/social-preview.png', 1280, 420, { bg: '#100d26', wait: 2600 });

if (args.has('--previews')) {
  mkdirSync('assets/preview', { recursive: true });
  await render('assets/brand/mascot-dark.svg', 'assets/preview/mascot-dark.png', 1160, 760, { bg: '#100d26' });
  await render('assets/brand/mascot.svg', 'assets/preview/mascot-light.png', 1160, 760, { bg: '#f7ece3' });
  await render('assets/brand/character-sheet.svg', 'assets/preview/character-sheet.png', 1600, 1420);
  await render('assets/banner-dark.svg', 'assets/preview/banner-dark.png', 1280, 420, { bg: '#100d26', wait: 2600 });
  await render('assets/banner.svg', 'assets/preview/banner-light.png', 1280, 420, { bg: '#f7ece3', wait: 2600 });
}

if (args.has('--hero')) {
  const port = 8600 + Math.floor(Math.random() * 300);
  const server = await serve(port, 'docs');
  for (const [theme, file] of [
    ['dark', 'landing-hero-dark.png'],
    ['light', 'landing-hero-light.png'],
  ]) {
    const page = await context.newPage();
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.addInitScript((t) => localStorage.setItem('voodoo:theme', t), theme);
    await page.goto(`http://127.0.0.1:${port}/tabtango/`);
    await page.waitForTimeout(3200);
    await page.screenshot({ path: `assets/preview/${file}` });
    await page.close();
    console.log(`png: assets/preview/${file}`);
  }
  server.close();
}
await context.close().catch(() => {});
process.exit(0);
