// Shared page chrome for the tabtango site: the head, the top bar with its stepping chart, the
// language listbox, the icon sprite and the footer. Pages live at the docs root or in docs/pt/,
// docs/es/ and docs/ja/, so every internal link is written relative to `base` ('' or '../').
import { glyphSymbols } from './glyphs.mjs';
import { assetVersion } from '../asset-version.mjs';
import { LANGS, STR } from './i18n.mjs';

export const SITE = 'https://kwy404.github.io/tabtango/';
export const GITHUB = 'https://github.com/kwy404/tabtango';
export const MONSOON_CSS = 'https://cdn.jsdelivr.net/npm/monsooncss@0.2.1/dist/monsoon.min.css';
export const VOODOO_JS = 'https://cdn.jsdelivr.net/npm/voodoojs@1.1.1/dist/voodoo.full.min.js';
export const THEME_COLORS = { light: '#f7ece3', dark: '#100d26' };

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Visible text: escaped, with a non breaking hyphen inside hyphenated words so a line never
 * breaks in the middle of one, and the folder name kept as code with its real hyphen.
 */
export const txt = (s) =>
  String(s)
    .split(/(tabtango-extension)/)
    .map((part) => (part === 'tabtango-extension' ? `<code>${part}</code>` : esc(part).replace(/([\p{L}\p{N}])-(?=[\p{L}\p{N}])/gu, '$1‑')))
    .join('');

export const lang = (code) => LANGS.find((l) => l.code === code) || LANGS[0];

/** The address of a language's home page from a page at `base`. */
export const homeOf = (base, code) => `${base}${lang(code).dir}` || './';

/** An inline icon from the sprite. */
export const icon = (name, cls = 'tg-ic') => `<svg class="${cls}" aria-hidden="true" focusable="false"><use href="#i-${name}"/></svg>`;

/** The footprint, one dancer's shoe sole: ball of the foot and heel. */
const FOOT = '<path d="M12 1c3.6 0 5.8 3.2 5.4 7.4-.3 3-1.6 4.6-2.2 6.6H8.8c-.6-2-1.9-3.6-2.2-6.6C6.2 4.2 8.4 1 12 1z"/><path d="M9.2 22.5c0-1.6 1.2-2.5 2.8-2.5s2.8.9 2.8 2.5c0 2-1.1 3.5-2.8 3.5s-2.8-1.5-2.8-3.5z"/>';
export const FOOT_MASK = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 28">${FOOT}</svg>`)}")`;

export function sprite() {
  return `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${glyphSymbols()}<symbol id="tg-foot" viewBox="0 0 24 28" fill="currentColor">${FOOT}</symbol></svg>`;
}

// The theme before first paint. Voodoo.js keeps the choice in voodoo:theme; with no choice the
// page follows the system. Forced dark browsers repaint light pages, so the color scheme is set
// with the "only" keyword, in CSS with !important and by the toggle, which wins over inline styles.
const SCHEME_SNIPPET = `<script>/*scheme*/(function(){var r=document.documentElement,q=matchMedia('(prefers-color-scheme: light)');function t(){var a=r.getAttribute('data-theme');if(a==='light'||a==='dark')return a;return q.matches?'light':'dark'}function p(){var c='only '+t(),m=document.querySelectorAll('meta[name=color-scheme]'),i;if(r.style.colorScheme!==c)r.style.colorScheme=c;if(!m.length&&document.head){var n=document.createElement('meta');n.name='color-scheme';document.head.appendChild(n);m=[n]}for(i=0;i<m.length;i++)if(m[i].content!==c)m[i].content=c}try{var s=localStorage.getItem('voodoo:theme');if(s&&s.charAt(0)==='"')s=JSON.parse(s);if(s==='light'||s==='dark')r.setAttribute('data-theme',s)}catch(e){}p();new MutationObserver(p).observe(r,{attributes:true,attributeFilter:['data-theme','style']});if(q.addEventListener)q.addEventListener('change',p);document.addEventListener('DOMContentLoaded',p)})();</script>`;

const THEME_COLOR_SNIPPET = `<script>(function(){var r=document.documentElement,m=document.querySelectorAll('meta[name="theme-color"]'),c=[],d,l,i;for(i=0;i<m.length;i++){c.push(m[i].content);var q=m[i].media||"";if(/dark/.test(q))d=m[i].content;else if(/light/.test(q))l=m[i].content}function s(){var t=r.getAttribute("data-theme");for(var j=0;j<m.length;j++)m[j].content=t==="dark"&&d?d:t==="light"&&l?l:c[j]}s();new MutationObserver(s).observe(r,{attributes:true,attributeFilter:["data-theme"]})})();</script>`;

// A first visit to the English home page moves to the visitor's language when it is Portuguese,
// Spanish or Japanese. A choice made in the language listbox is kept and wins.
const LANG_SNIPPET = `<script>(function(){try{var k='tabtango:site-lang',s=localStorage.getItem(k),n=(navigator.language||'').slice(0,2).toLowerCase(),t=s||n;if(t==='pt'||t==='es'||t==='ja')location.replace(t+'/'+location.hash)}catch(e){}})();</script>`;

export const FONT_LINKS = {
  latin: 'https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,400..700;1,9..40,400..700&family=Geist+Mono:wght@400..600&family=Mynerve&family=Rozha+One&display=swap',
  ja: 'https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,400..700&family=Geist+Mono:wght@400..600&family=Mynerve&family=Zen+Antique&family=Zen+Maru+Gothic:wght@400;500;700&display=swap',
};

/**
 * The document head.
 * p: { kind, path, base, lang, title, description, og, ogAlt, noindex, jsonld, alternates: [[hreflang, url]] }
 */
export function head(p) {
  const L = lang(p.lang);
  const t = STR[L.code];
  const url = SITE + (p.path || '');
  const og = SITE + p.og;
  const ld = (p.jsonld || []).map((j) => `\n<script type="application/ld+json">\n${JSON.stringify(j, null, 2)}\n</script>`).join('');
  const alts = (p.alternates || []).map(([l, u]) => `\n<link rel="alternate" hreflang="${l}" href="${u}">`).join('');
  return `<!doctype html>
<html lang="${L.html}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="light dark">
${SCHEME_SNIPPET}${p.kind === 'home' && L.code === 'en' ? `\n${LANG_SNIPPET}` : ''}
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.description)}">
${p.noindex ? '<meta name="robots" content="noindex">' : `<meta name="robots" content="index, follow, max-image-preview:large">\n<link rel="canonical" href="${url}">`}${alts}
<meta name="author" content="Alexandre Kohler">
<meta name="theme-color" content="${THEME_COLORS.light}" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="${THEME_COLORS.dark}" media="(prefers-color-scheme: dark)">
${THEME_COLOR_SNIPPET}
<meta property="og:type" content="website">
<meta property="og:site_name" content="tabtango">
<meta property="og:locale" content="${L.og}">${p.kind === 'home' ? LANGS.filter((x) => x.code !== L.code).map((x) => `\n<meta property="og:locale:alternate" content="${x.og}">`).join('') : ''}
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(p.description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${og}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(p.ogAlt || t.meta.ogAlt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(p.title)}">
<meta name="twitter:description" content="${esc(p.description)}">
<meta name="twitter:image" content="${og}">
<link rel="icon" href="${p.base}favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>
<link rel="stylesheet" href="${esc(L.code === 'ja' ? FONT_LINKS.ja : FONT_LINKS.latin)}">
<link rel="stylesheet" href="${MONSOON_CSS}">
<link rel="stylesheet" href="${p.base}site.css?v=${assetVersion()}">
<script src="${VOODOO_JS}" data-manual defer></script>
<script type="module" src="${p.base}site.js?v=${assetVersion()}"></script>${ld}
</head>
`;
}

/** The language listbox: a Voodoo.js v-select whose values are the addresses of each home page. */
export function langPick(base, code) {
  const opts = LANGS.map((l) => ({ value: homeOf(base, l.code), label: l.name }));
  const here = homeOf(base, code);
  return `<v-select id="tg-lang" class="tg-lang" size="sm" aria-label="${esc(STR[code].nav.lang)}" options="${esc(JSON.stringify(opts))}" value="${esc(here)}"></v-select>`;
}

/** The top bar: brand, the stepping chart of the sections, language, theme and the app button. */
export function topBar(base, code) {
  const t = STR[code];
  const app = `${base}app/`;
  return `<header class="tg-top" v-data="{ open: false }" @keydown.escape="open = false">
  <div class="tg-top-in">
    <a class="tg-brand" href="${homeOf(base, code)}" aria-label="${esc(t.nav.home)}"><img src="${base}assets/brand/mark.svg" width="34" height="34" alt=""><span>tabtango</span></a>
    <nav class="tg-steps" id="tg-nav" :class="{ 'is-open': open }" aria-label="${esc(t.nav.sections)}">
      <ol>
        ${t.nav.items.map(([id, label], i) => `<li><a href="#${id}" data-step="${id}" @click="open = false"><b aria-hidden="true">${i + 1}</b><span>${txt(label)}</span></a></li>`).join('\n        ')}
      </ol>
    </nav>
    <div class="tg-tools">
      ${langPick(base, code)}
      <a class="tg-iconbtn" href="https://github.com/sponsors/kwy404" rel="noopener" aria-label="Sponsor" title="Sponsor"><svg class="tg-ic" viewBox="0 0 24 24" width="20" height="20" style="fill:#ea4aaa;stroke:none" aria-hidden="true" focusable="false"><path d="M12 21s-7.5-4.6-9.6-9.3C.9 8.2 3 4.5 6.6 4.5c2.2 0 4 1.2 5.4 3.1 1.4-1.9 3.2-3.1 5.4-3.1 3.6 0 5.7 3.7 4.2 7.2C19.5 16.4 12 21 12 21z"/></svg></a><button class="tg-iconbtn tg-theme" type="button" v-theme-toggle aria-label="${esc(t.nav.theme)}" title="${esc(t.nav.theme)}">${icon('moon', 'tg-ic tg-moon')}${icon('sun', 'tg-ic tg-sun')}</button>
      <a class="tg-btn tg-btn-sm tg-open" href="${app}">${txt(t.nav.open)}</a>
      <button class="tg-iconbtn tg-menu" type="button" @click="open = !open" :aria-expanded="open ? 'true' : 'false'" aria-controls="tg-nav" aria-label="${esc(t.nav.menu)}" title="${esc(t.nav.menu)}">${icon('menu')}</button>
    </div>
  </div>
</header>`;
}

/** Items joined as "a, b and c" (or "a、b、c" in Japanese). */
const joinList = (items, and) => (and.length === 1 && !/[\p{L}]/u.test(and) ? items.join(and) : `${items.slice(0, -1).join(', ')} ${and} ${items.at(-1)}`);

export function footer(base, code, { version }) {
  const t = STR[code];
  const f = t.footer;
  const built = joinList(
    [['monsoon', 'Monsoon'], ['Voodoo.js', 'Voodoo.js'], ['glyphfox', 'glyphfox']].map(([slug, name]) => `<a href="https://kwy404.github.io/${slug}/" rel="noopener">${name}</a>`),
    f.and,
  );
  const who = joinList(['<a href="https://github.com/kwy404" rel="me noopener">GitHub</a>', '<a href="https://www.linkedin.com/in/alexandre-silva-173687256/" rel="me noopener">LinkedIn</a>'], f.and);
  return `<footer class="tg-foot">
  <div class="tg-foot-grid">
    <div class="tg-foot-brand">
      <a class="tg-brand" href="${homeOf(base, code)}"><img src="${base}assets/brand/mark.svg" width="34" height="34" alt=""><span>tabtango</span></a>
      <p>${txt(f.made)} Alexandre Kohler: ${who}.</p>
      <p class="tg-built">${txt(f.builtWith)} ${built}.</p>
      <p class="tg-muted">${txt(f.license)} ${txt(f.version)} ${version}.</p>
    </div>
    <nav aria-labelledby="foot-page">
      <h2 class="tg-foot-title" id="foot-page">${txt(f.onPage)}</h2>
      <ul>${t.nav.items.map(([id, label]) => `<li><a href="#${id}">${txt(label)}</a></li>`).join('')}</ul>
      <h2 class="tg-foot-title" id="foot-lang">${txt(f.languages)}</h2>
      <ul class="tg-langs">${LANGS.map((l) => `<li><a href="${homeOf(base, l.code)}" hreflang="${l.html}" lang="${l.html}"${l.code === code ? ' aria-current="page"' : ''}>${l.name}</a></li>`).join('')}</ul>
    </nav>
    <nav aria-labelledby="foot-more">
      <h2 class="tg-foot-title" id="foot-more">${txt(f.more)}</h2>
      <ul class="tg-more">${f.projects.map(([slug, name, sub]) => `<li><a href="https://kwy404.github.io/${slug}/" rel="noopener">${esc(name)}</a><small>${txt(sub)}</small></li>`).join('')}</ul>
      <ul class="tg-src"><li><a href="${GITHUB}" rel="noopener">${icon('github')} ${txt(f.source)}</a></li><li><a href="${GITHUB}/blob/main/CHANGELOG.md" rel="noopener">${icon('history')} ${txt(f.changelog)}</a></li></ul>
    </nav>
  </div>
</footer>`;
}
