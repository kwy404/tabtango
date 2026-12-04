// Builds the landing page in English (docs/index.html), Portuguese (docs/pt/), Spanish (docs/es/)
// and Japanese (docs/ja/), plus docs/404.html, docs/sitemap.xml and docs/robots.txt, from the
// strings in scripts/site/i18n/. Every path is relative, so the site works under any sub-path (it
// is served from /tabtango/). With --check it fails when a file is stale or a language is
// incomplete.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { VERSION, ZIP_NAME, ZIP_PATH, sha256 } from '../pack-extension.mjs';
import { homeBody, jsonld } from './home.mjs';
import { LANGS, STR, checkStrings } from './i18n.mjs';
import { FONT_LINKS, SITE, THEME_COLORS, esc, head } from './layout.mjs';

const check = process.argv.includes('--check');
const { problems } = checkStrings();
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}

const ZIP = readFileSync(ZIP_PATH);
const ctx = {
  version: VERSION,
  zipName: ZIP_NAME,
  zipKb: `${(ZIP.length / 1024).toFixed(1)} kB`,
  zipSha: sha256(ZIP),
  zipHref: (base) => `${base}extension/${ZIP_NAME}`,
};
const UPDATED = process.env.SITE_DATE || new Date(readFileSync('CHANGELOG.md', 'utf8').match(/^## \S+ \((\d{4}-\d{2}-\d{2})\)/m)?.[1] || '2026-12-04').toISOString().slice(0, 10);

const alternates = [...LANGS.map((l) => [l.html, SITE + l.dir]), ['x-default', SITE]];

function homePage(l) {
  const t = STR[l.code];
  const base = l.dir ? '../' : '';
  const zipUrl = `${SITE}extension/${ZIP_NAME}`;
  return (
    head({ kind: 'home', path: l.dir, base, lang: l.code, title: t.meta.title, description: t.meta.description, og: `og/${l.code}.png`, ogAlt: t.meta.ogAlt, alternates, jsonld: jsonld(l.code, { version: VERSION, zipUrl }) }) +
    homeBody(l.code, base, ctx)
  );
}

function notFound() {
  const lines = LANGS.map((l) => {
    const t = STR[l.code].notFound;
    return `<section lang="${l.html}"><h1>${esc(t.title)}</h1><p><a href="/tabtango/${l.dir}">${esc(t.text)}</a> <a href="/tabtango/app/">${esc(t.app)}</a></p></section>`;
  }).join('\n');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<script>(function(){var r=document.documentElement,q=matchMedia('(prefers-color-scheme: light)');function t(){var a=r.getAttribute('data-theme');if(a==='light'||a==='dark')return a;return q.matches?'light':'dark'}function p(){var c='only '+t(),m=document.querySelector('meta[name=color-scheme]');if(r.style.colorScheme!==c)r.style.colorScheme=c;if(m&&m.content!==c)m.content=c}try{var s=localStorage.getItem('voodoo:theme');if(s&&s.charAt(0)==='"')s=JSON.parse(s);if(s==='light'||s==='dark')r.setAttribute('data-theme',s)}catch(e){}p();new MutationObserver(p).observe(r,{attributes:true,attributeFilter:['data-theme','style']})})();</script>
<title>404 tabtango</title>
<meta name="robots" content="noindex">
<meta name="theme-color" content="${THEME_COLORS.light}" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="${THEME_COLORS.dark}" media="(prefers-color-scheme: dark)">
<link rel="icon" href="/tabtango/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONT_LINKS.latin}">
<style>
:root { color-scheme: only light !important; --paper: ${THEME_COLORS.light}; --ink: #1e1b45; --rose: #b81d57; --line: rgba(30, 27, 69, .25); }
@media (prefers-color-scheme: dark) { :root:not([data-theme='light']) { color-scheme: only dark !important; --paper: ${THEME_COLORS.dark}; --ink: #f4e7da; --rose: #ff6c9f; --line: rgba(244, 231, 218, .25); } }
:root[data-theme='dark'] { color-scheme: only dark !important; --paper: ${THEME_COLORS.dark}; --ink: #f4e7da; --rose: #ff6c9f; --line: rgba(244, 231, 218, .25); }
:root[data-theme='light'] { color-scheme: only light !important; --paper: ${THEME_COLORS.light}; --ink: #1e1b45; --rose: #b81d57; --line: rgba(30, 27, 69, .25); }
* { box-sizing: border-box; }
html { background: var(--paper); color: var(--ink); font: 17px/1.55 'DM Sans', system-ui, sans-serif; }
body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px; }
main { width: min(560px, 100%); text-align: center; }
img { width: 180px; height: auto; }
h1 { font: 400 clamp(26px, 6vw, 38px)/1.15 'Rozha One', Georgia, serif; margin: 12px 0 6px; text-wrap: balance; }
section { padding: 14px 0; border-top: 1px dashed var(--line); }
section:first-of-type { border-top: 0; }
section h1 { font-size: clamp(20px, 4.4vw, 26px); }
section:first-of-type h1 { font-size: clamp(26px, 6vw, 38px); }
p { margin: 0; }
a { color: var(--rose); font-weight: 600; margin: 0 6px; display: inline-block; }
a:focus-visible { outline: 2px solid var(--rose); outline-offset: 3px; border-radius: 4px; }
</style>
</head>
<body><main><img src="/tabtango/assets/brand/head.svg" width="236" height="168" alt="">
${lines}
</main></body>
</html>
`;
}

function sitemap() {
  const alt = LANGS.map((l) => `    <xhtml:link rel="alternate" hreflang="${l.html}" href="${SITE}${l.dir}"/>`).join('\n') + `\n    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE}"/>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${LANGS.map((l) => `  <url>\n    <loc>${SITE}${l.dir}</loc>\n    <lastmod>${UPDATED}</lastmod>\n${alt}\n  </url>`).join('\n')}
</urlset>
`;
}

const pages = {
  ...Object.fromEntries(LANGS.map((l) => [`docs/${l.dir}index.html`, homePage(l)])),
  'docs/404.html': notFound(),
  'docs/sitemap.xml': sitemap(),
  'docs/robots.txt': `User-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`,
  'docs/.nojekyll': '',
};
const stale = [];
for (const [path, html] of Object.entries(pages)) {
  if (check) {
    if (!existsSync(path) || readFileSync(path, 'utf8') !== html) stale.push(path);
    continue;
  }
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, html);
}
if (stale.length) {
  console.error(`site pages are stale, run npm run site:\n${stale.join('\n')}`);
  process.exit(1);
}
console.log(check ? 'site: pages in sync' : `site: ${Object.keys(pages).length} files written`);
