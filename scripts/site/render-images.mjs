// Renders the social images: one Open Graph card per language (docs/og/<code>.png, 1200 by 630)
// and the GitHub social preview (assets/social-preview.png, 1280 by 640). Uses playwright-core with
// a local browser (BROWSER=path, or the usual install places). The web fonts come from the font host
// while rendering, so run it online.
// Usage: node scripts/site/render-images.mjs
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as pw from 'playwright-core';
import { findBrowser } from '../../test/browser-path.mjs';
import { FONT_LINKS } from './layout.mjs';
import { LANGS, STR } from './i18n.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const browserPath = findBrowser();
if (!browserPath) throw new Error('no browser found: set BROWSER');

const uri = (file) => `data:image/svg+xml;base64,${readFileSync(join(root, file)).toString('base64')}`;
const birds = uri('docs/assets/brand/parakeets.svg');
const mark = uri('docs/assets/brand/mark.svg');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function card({ code, size: [w, h], title, sub, label }) {
  const ja = code === 'ja';
  const font = ja ? FONT_LINKS.ja : FONT_LINKS.latin;
  const display = ja ? "'Zen Antique', serif" : "'Rozha One', Georgia, serif";
  const text = ja ? "'Zen Maru Gothic', sans-serif" : "'DM Sans', sans-serif";
  return `<!doctype html><html lang="${code}"><head><meta charset="utf-8"><link rel="stylesheet" href="${font}"><style>
*{box-sizing:border-box;margin:0}
body{width:${w}px;height:${h}px;overflow:hidden;background:#100d26;color:#f4e7da;font-family:${text};position:relative}
.spot{position:absolute;inset:0;background:radial-gradient(700px 420px at 78% 12%,rgba(255,211,107,.22),transparent 70%)}
.tiles{position:absolute;inset:0;background:repeating-conic-gradient(rgba(255,108,159,.07) 0 25%,transparent 0 50%) 0 0/72px 72px;opacity:.9}
.frame{position:absolute;inset:26px;border:2px solid #f4e7da;border-radius:14px}
.frame::after{content:'';position:absolute;inset:8px;border:1.5px dashed rgba(255,108,159,.65);border-radius:9px}
.copy{position:absolute;left:84px;top:80px;width:${Math.round(w * 0.55)}px}
.brand{display:flex;align-items:center;gap:14px;font:400 34px ${display}}
.brand img{width:52px;height:52px}
.label{margin-top:26px;font:700 22px ${text};letter-spacing:.08em;text-transform:uppercase;color:#ff6c9f}
h1{margin-top:14px;font:400 ${ja ? 74 : 86}px/1.06 ${display};text-wrap:balance}
p{margin-top:24px;font-size:28px;line-height:1.45;color:#c9bfe4;max-width:620px}
.birds{position:absolute;right:70px;bottom:62px;width:${Math.round(w * 0.36)}px;filter:drop-shadow(0 18px 24px rgba(0,0,0,.5))}
.url{position:absolute;left:84px;bottom:62px;font:600 24px 'Geist Mono',monospace;color:#ff6c9f}
</style></head><body><div class="spot"></div><div class="tiles"></div><div class="frame"></div>
<div class="copy"><div class="brand"><img src="${mark}" alt="">tabtango</div><div class="label">${esc(label)}</div><h1>${esc(title)}</h1><p>${esc(sub)}</p></div>
<img class="birds" src="${birds}" alt=""><div class="url">kwy404.github.io/tabtango</div></body></html>`;
}

const jobs = LANGS.map((l) => ({ code: l.code, out: `docs/og/${l.code}.png`, size: [1200, 630], title: STR[l.code].meta.ogTitle, sub: STR[l.code].meta.ogSub, label: STR[l.code].meta.ogLabel }));
jobs.push({ code: 'en', out: 'assets/social-preview.png', size: [1280, 640], title: STR.en.meta.ogTitle, sub: STR.en.meta.ogSub, label: STR.en.meta.ogLabel });

mkdirSync(join(root, 'docs', 'og'), { recursive: true });
const browser = await pw.chromium.launch({ executablePath: browserPath, headless: true });
for (const job of jobs) {
  const page = await browser.newPage({ viewport: { width: job.size[0], height: job.size[1] } });
  await page.setContent(card(job), { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(root, job.out) });
  await page.close();
  console.log(`rendered ${job.out}`);
}
await browser.close();
