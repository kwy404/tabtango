// Builds the landing page in English (docs/index.html) and Portuguese (docs/pt/index.html), plus
// docs/404.html, from scripts/site/copy.mjs. Every path is relative, so the site works under any
// sub-path (it is served from /tabtango/). With --check it fails when a page is stale.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { ICONS } from '../art/icons.mjs';
import { COPY } from './copy.mjs';
import { VERSION, ZIP_NAME, ZIP_PATH, sha256 } from '../pack-extension.mjs';

const check = process.argv.includes('--check');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const SITE = 'https://kwy404.github.io/tabtango/';
// The download section shows the real file: built by scripts/pack-extension.mjs first.
const ZIP = readFileSync(ZIP_PATH);
const EXT_ZIP = `extension/${ZIP_NAME}`;
const ZIP_SHA = sha256(ZIP);
const ZIP_KB = `${(ZIP.length / 1024).toFixed(1)} kB`;

const sprite = `<svg width="0" height="0" class="sprite" aria-hidden="true"><defs>${ICONS.map(([name, line, accent]) => `<symbol id="i-${name}" viewBox="0 0 24 24">${line}<g class="ac">${accent}</g></symbol>`).join('')}</defs></svg>`;
const icon = (name) => `<svg class="ic" aria-hidden="true"><use href="#i-${name}"/></svg>`;

function page(c, root) {
  const other = c.lang === 'en' ? `${root}pt/` : root;
  const app = `${root}app/`;
  const ill = (name, alt) => `<img class="ill ill-dark" src="${root}assets/illustrations/${name}-dark.svg" width="640" height="400" alt="${esc(alt)}" loading="lazy"><img class="ill ill-light" src="${root}assets/illustrations/${name}.svg" width="640" height="400" alt="" loading="lazy">`;
  return `<!doctype html>
<html lang="${c.htmlLang}" data-theme="dark">
<head><script>/*cs-force*/(function(){var r=document.documentElement,q=matchMedia('(prefers-color-scheme: light)'),L={'colmeia-clara':1,papel:1};function t(){var s=r.getAttribute('data-site-theme');if(s)return L[s]?'light':'dark';var a=r.getAttribute('data-theme');if(a==='light'||a==='dark')return a;return q.matches?'light':'dark'}function p(){var c='only '+t(),m=document.querySelectorAll('meta[name=color-scheme]'),i;if(r.style.colorScheme!==c)r.style.colorScheme=c;if(!m.length&&document.head){var n=document.createElement('meta');n.name='color-scheme';document.head.appendChild(n);m=[n]}for(i=0;i<m.length;i++)if(m[i].content!==c)m[i].content=c}var z=document.createElement('style');z.textContent=':root[data-theme=light],:root.light{color-scheme:only light!important}:root[data-theme=dark],:root.dark{color-scheme:only dark!important}:root[data-site-theme=colmeia-clara],:root[data-site-theme=papel]{color-scheme:only light!important}';(document.head||r).appendChild(z);p();new MutationObserver(p).observe(r,{attributes:true,attributeFilter:['data-theme','data-site-theme','style']});if(q.addEventListener)q.addEventListener('change',p);document.addEventListener('DOMContentLoaded',p)})();</script>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(c.title)}</title>
<meta name="description" content="${esc(c.description)}">
<meta name="theme-color" content="#f3f4f6" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#05070b" media="(prefers-color-scheme: dark)">
<script>(function(){var r=document.documentElement,m=document.querySelectorAll('meta[name="theme-color"]'),c=[],d,l,i;for(i=0;i<m.length;i++){c.push(m[i].content);var q=m[i].media||"";if(/dark/.test(q))d=m[i].content;else if(/light/.test(q))l=m[i].content}function s(){var t=r.getAttribute("data-theme");for(var j=0;j<m.length;j++)m[j].content=t==="dark"&&d?d:t==="light"&&l?l:c[j]}s();new MutationObserver(s).observe(r,{attributes:true,attributeFilter:["data-theme"]})})();</script>
<meta name="color-scheme" content="dark light">
<link rel="canonical" href="${SITE}${c.lang === 'en' ? '' : 'pt/'}">
<link rel="alternate" hreflang="en" href="${SITE}">
<link rel="alternate" hreflang="pt-BR" href="${SITE}pt/">
<meta property="og:title" content="${esc(c.title)}">
<meta property="og:description" content="${esc(c.description)}">
<meta property="og:image" content="${SITE}assets/social-preview.png">
<meta property="og:type" content="website">
<link rel="icon" href="${root}favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400..700&family=Instrument+Serif:ital@0;1&display=swap">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/monsooncss@0.2.0/dist/monsoon.min.css">
<link rel="stylesheet" href="${root}site.css">
<script>(function(){try{var t=localStorage.getItem('voodoo:theme');if(t&&t.charAt(0)==='"')t=JSON.parse(t);var r=document.documentElement;if(t!=='light'&&t!=='dark')t=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';r.setAttribute('data-theme',t);r.style.colorScheme=t}catch(e){}})();</script>
<script src="https://cdn.jsdelivr.net/npm/voodoojs@1.0.0/dist/voodoo.full.min.js" data-manual defer></script>
<script type="module" src="${root}site.js"></script>
</head>
<body class="site">
${sprite}
<a class="skip-link" href="#main">${esc(c.nav.skip)}</a>

<header class="nav" v-data="{ open: false }" @keydown.escape="open = false">
  <a class="brand" href="${root}"><img src="${root}assets/brand/mark.svg" width="32" height="32" alt=""><span>tabtango</span></a>
  <nav class="nav-links" :class="{ 'is-open': open }" aria-label="${esc(c.nav.menu)}">
    <a href="#how" @click="open = false">${esc(c.nav.how)}</a>
    <a href="#extension" @click="open = false">${esc(c.nav.ext)}</a>
    <a href="#download" @click="open = false">${esc(c.ext.dlKicker)}</a>
    <a href="#limits" @click="open = false">${esc(c.nav.limits)}</a>
    <a href="#faq" @click="open = false">${esc(c.nav.faq)}</a>
    <a href="${other}" hreflang="${c.nav.otherLang}" lang="${c.nav.otherLang}">${esc(c.nav.other)}</a>
  </nav>
  <span class="nav-gap"></span>
  <button class="btn btn-ghost btn-sm btn-square theme-btn" type="button" v-theme-toggle aria-label="${esc(c.nav.theme)}" title="${esc(c.nav.theme)}">
    <svg class="ic ic-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10z"/></svg>
    <svg class="ic ic-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.5"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/></svg>
  </button>
  <a class="btn btn-primary btn-sm nav-cta" href="${app}">${esc(c.nav.open)}</a>
  <button class="btn btn-ghost btn-sm btn-square menu-btn" type="button" @click="open = !open" :aria-expanded="open ? 'true' : 'false'" aria-label="${esc(c.nav.menu)}">
    <svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
  </button>
</header>

<main id="main">
<section class="floor" aria-labelledby="hero-title">
  <div class="floor-tiles" aria-hidden="true"></div>
  <div class="floor-spot" aria-hidden="true"></div>
  <svg id="hero-trails" class="trails" viewBox="0 0 1600 900" preserveAspectRatio="none" aria-hidden="true"></svg>
  <div id="hero-cursors" class="hero-cursors" aria-hidden="true"></div>
  <div class="crossing" aria-hidden="true">
    <img class="dancers dancers-dark" src="${root}assets/brand/parakeets.svg" width="580" height="380" alt="">
    <img class="dancers dancers-light" src="${root}assets/brand/parakeets-light.svg" width="580" height="380" alt="">
  </div>
  <div class="floor-copy">
    <p class="kicker reveal">${esc(c.hero.kicker)}</p>
    <h1 id="hero-title" class="split-title">
      <span class="line line-a">${esc(c.hero.title[0])}</span>
      <span class="line line-b"><em>${esc(c.hero.title[1])}</em></span>
    </h1>
    <p class="hero-lead reveal">${esc(c.hero.lead)}</p>
    <div class="hero-cta reveal">
      <a class="btn btn-primary btn-lg" href="${app}">${icon('share-tab')} ${esc(c.hero.start)}</a>
      <a class="btn btn-outline btn-lg" href="${app}">${icon('six-words')} ${esc(c.hero.join)}</a>
    </div>
    <p class="hero-note reveal">${esc(c.hero.note)}</p>
  </div>
  <div class="motion-ctl" v-data="{ paused: false }">
    <button class="btn btn-ghost btn-xs motion-btn" type="button" @click="paused = !paused; $dispatch('tt-motion', { paused })" :aria-pressed="paused ? 'true' : 'false'"><span class="motion-ic" :data-paused="paused ? 'true' : 'false'" aria-hidden="true"></span>{ paused ? '${esc(c.hero.play)}' : '${esc(c.hero.pause)}' }</button>
  </div>
  <p class="sr-only">${esc(c.hero.art)}</p>
</section>

<section id="how" class="tt-block steps-block" aria-labelledby="how-title">
  <div class="block-head">
    <p class="kicker reveal">${esc(c.steps.kicker)}</p>
    <h2 id="how-title" class="block-title reveal">${esc(c.steps.title)}</h2>
  </div>
  <div class="diagonal">
    <svg class="diag-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M8 0L92 100"/></svg>
    <ol class="dance">
      ${c.steps.items
        .map(
          ([title, text, art, alt], i) => `<li class="dance-step reveal" style="--i:${i}">
        <div class="prints" aria-hidden="true">${[0, 1, 2].map((k) => `<span style="--k:${k}"><svg class="print" viewBox="0 0 40 40" aria-hidden="true"><g transform="rotate(-18 20 20)"><path d="M20 28V12M20 28l-9-11M20 28l9-11M20 28l0 7"/></g></svg></span>`).join('')}</div>
        <article class="step-card reveal">
          <span class="step-n" aria-hidden="true">${i + 1}</span>
          <figure class="step-art">${ill(art, alt)}</figure>
          <h3>${esc(title)}</h3>
          <p>${esc(text)}</p>
        </article>
      </li>`,
        )
        .join('\n      ')}
    </ol>
  </div>
</section>

<section id="extension" class="tt-block" aria-labelledby="ext-title">
  <p class="kicker reveal">${esc(c.ext.kicker)}</p>
  <h2 id="ext-title" class="block-title reveal">${esc(c.ext.title)}</h2>
  <p class="block-lead reveal">${esc(c.ext.lead)}</p>
  <div class="tt-compare reveal">
    <div class="col">
      <h3>${icon('pointer')} ${esc(c.ext.colApp)}</h3>
      <ul>${c.ext.app.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
    </div>
    <div class="col col-ext">
      <h3>${icon('extension')} ${esc(c.ext.colExt)}</h3>
      <ul>${c.ext.extItems.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
    </div>
  </div>
  <figure class="ext-art reveal">${ill('extension', c.ext.colExt)}</figure>
</section>

<section id="download" class="tt-block" aria-labelledby="dl-title">
  <div class="dl reveal">
    <div class="dl-main">
      <p class="kicker">${esc(c.ext.dlKicker)}</p>
      <h2 id="dl-title" class="block-title">${esc(c.ext.dlTitle)}</h2>
      <p class="block-lead">${esc(c.ext.dlLead)}</p>
      <a class="btn btn-primary btn-lg dl-btn" href="${root}${EXT_ZIP}" download>${icon('download')} ${esc(c.ext.download)}</a>
      <dl class="dl-facts">
        <div><dt>${esc(c.ext.version)}</dt><dd>${VERSION}</dd></div>
        <div><dt>${esc(c.ext.size)}</dt><dd>${ZIP_KB}</dd></div>
        <div><dt>${c.lang === 'pt' ? 'Arquivo' : 'File'}</dt><dd><code>${ZIP_NAME}</code></dd></div>
      </dl>
      <p class="dl-sum"><span>${esc(c.ext.checksum)}</span> <code data-sha256>${ZIP_SHA}</code></p>
      <p class="muted small">${esc(c.ext.checksumHint)}</p>
    </div>
    <div class="dl-side">
      <h3>${icon('pointer')} ${esc(c.ext.canTitle)}</h3>
      <ul class="can">${c.ext.can.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      <h3>${icon('no-control')} ${esc(c.ext.cannotTitle)}</h3>
      <ul class="cannot">${c.ext.cannot.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      <p class="muted small">${esc(c.ext.compat)}</p>
    </div>
  </div>
  <h3 class="guide-title reveal">${esc(c.ext.install)}</h3>
  <ol class="guide">
    ${c.ext.steps.map(([t, x, art, ic], i) => `<li class="reveal"><figure>${ill(art, t)}</figure><div class="guide-copy"><span class="guide-n">${icon(ic)}<b>${i + 1}</b></span><h4>${esc(t)}</h4><p>${esc(x)}</p></div></li>`).join('\n    ')}
  </ol>
  <p class="muted small reveal">${esc(c.ext.drawn)}</p>
  <div class="perms reveal">
    <h3>${esc(c.ext.permsTitle)}</h3>
    <dl>${c.ext.perms.map(([k, v]) => `<div><dt><code>${esc(k)}</code></dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
  </div>
  <div class="no-control reveal">${icon('no-control')}<div><h3>${esc(c.ext.noControl)}</h3><p>${esc(c.ext.noControlText)}</p></div></div>
</section>

<section class="tt-block follow reveal" aria-label="Follow me">
  <figure>${ill('follow-me', c.ext.extItems[2])}</figure>
</section>

<section id="limits" class="tt-block" aria-labelledby="limits-title">
  <p class="kicker reveal">${esc(c.limits.kicker)}</p>
  <h2 id="limits-title" class="block-title reveal">${esc(c.limits.title)}</h2>
  <div class="cards">
    ${c.limits.items.map(([t, x]) => `<article class="mini reveal"><h3>${esc(t)}</h3><p>${esc(x)}</p></article>`).join('\n    ')}
  </div>
</section>

<section class="tt-block" aria-labelledby="privacy-title">
  <p class="kicker reveal">${esc(c.privacy.kicker)}</p>
  <h2 id="privacy-title" class="block-title reveal">${esc(c.privacy.title)}</h2>
  <div class="cards cards-3">
    ${c.privacy.items.map(([t, x], i) => `<article class="mini reveal">${icon(['peer', 'shield', 'people'][i])}<h3>${esc(t)}</h3><p>${esc(x)}</p></article>`).join('\n    ')}
  </div>
</section>

<section id="faq" class="tt-block" aria-labelledby="faq-title">
  <h2 id="faq-title" class="block-title reveal">${esc(c.faq.title)}</h2>
  <div class="faq">
    ${c.faq.items.map(([q, a]) => `<details class="reveal"><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n    ')}
  </div>
</section>

<section class="cta reveal">
  <img src="${root}assets/brand/parakeets-head.svg" width="236" height="168" alt="">
  <h2>${esc(c.cta.title)}</h2>
  <div class="hero-cta"><a class="btn btn-primary btn-lg" href="${app}">${esc(c.cta.start)}</a><a class="btn btn-outline btn-lg" href="${app}">${esc(c.cta.join)}</a></div>
</section>
</main>

<footer class="foot">
  <div class="foot-grid">
    <div>
      <a class="brand" href="${root}"><img src="${root}assets/brand/mark.svg" width="28" height="28" alt=""><span>tabtango</span></a>
      <p>${esc(c.footer.made)} Alexandre Kohler: <a href="https://github.com/kwy404" rel="me noopener">GitHub</a> and <a href="https://www.linkedin.com/in/alexandre-silva-173687256/" rel="me noopener">LinkedIn</a>.</p>
      <p>${esc(c.footer.monsoon)} <a href="https://kwy404.github.io/monsoon/">Monsoon</a>. ${esc(c.footer.voodoo)} <a href="https://kwy404.github.io/Voodoo.js/">Voodoo.js</a>.</p>
      <p class="muted">${esc(c.footer.license)}</p>
    </div>
    <nav aria-labelledby="more-title">
      <h2 id="more-title" class="foot-title">${esc(c.footer.more)}</h2>
      <ul class="more">${c.footer.projects.map(([slug, name, sub]) => `<li><a href="https://kwy404.github.io/${slug}/">${esc(name)}</a><small>${esc(sub)}</small></li>`).join('')}</ul>
    </nav>
  </div>
</footer>
</body>
</html>
`;
}

function notFound() {
  return `<!doctype html>
<html lang="en" data-theme="dark">
<head><script>/*cs-force*/(function(){var r=document.documentElement,q=matchMedia('(prefers-color-scheme: light)'),L={'colmeia-clara':1,papel:1};function t(){var s=r.getAttribute('data-site-theme');if(s)return L[s]?'light':'dark';var a=r.getAttribute('data-theme');if(a==='light'||a==='dark')return a;return q.matches?'light':'dark'}function p(){var c='only '+t(),m=document.querySelectorAll('meta[name=color-scheme]'),i;if(r.style.colorScheme!==c)r.style.colorScheme=c;if(!m.length&&document.head){var n=document.createElement('meta');n.name='color-scheme';document.head.appendChild(n);m=[n]}for(i=0;i<m.length;i++)if(m[i].content!==c)m[i].content=c}var z=document.createElement('style');z.textContent=':root[data-theme=light],:root.light{color-scheme:only light!important}:root[data-theme=dark],:root.dark{color-scheme:only dark!important}:root[data-site-theme=colmeia-clara],:root[data-site-theme=papel]{color-scheme:only light!important}';(document.head||r).appendChild(z);p();new MutationObserver(p).observe(r,{attributes:true,attributeFilter:['data-theme','data-site-theme','style']});if(q.addEventListener)q.addEventListener('change',p);document.addEventListener('DOMContentLoaded',p)})();</script><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Not found: tabtango</title>
<meta name="color-scheme" content="dark light">
<script>(function(){try{var t=localStorage.getItem('voodoo:theme');if(t&&t.charAt(0)==='"')t=JSON.parse(t);if(t!=='light'&&t!=='dark')t=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';var r=document.documentElement;r.setAttribute('data-theme',t);r.style.colorScheme=t}catch(e){}})();</script>
<meta name="theme-color" content="#f3f4f6" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#05070b" media="(prefers-color-scheme: dark)">
<script>(function(){var r=document.documentElement,m=document.querySelectorAll('meta[name="theme-color"]'),c=[],d,l,i;for(i=0;i<m.length;i++){c.push(m[i].content);var q=m[i].media||"";if(/dark/.test(q))d=m[i].content;else if(/light/.test(q))l=m[i].content}function s(){var t=r.getAttribute("data-theme");for(var j=0;j<m.length;j++)m[j].content=t==="dark"&&d?d:t==="light"&&l?l:c[j]}s();new MutationObserver(s).observe(r,{attributes:true,attributeFilter:["data-theme"]})})();</script>
<link rel="icon" href="/tabtango/favicon.svg" type="image/svg+xml">
<style>html{background:#05070b;color:#e6ebf1;font:16px/1.5 ui-sans-serif,system-ui,sans-serif}html[data-theme='light']{background:#f3f4f6;color:#10151d}body{min-height:100vh;margin:0;display:grid;place-items:center;text-align:center;padding:24px}a{color:#86b5b0}html[data-theme='light'] a{color:#0f6b66}img{width:200px;height:auto}</style></head>
<body><main><img src="/tabtango/assets/brand/parakeets-head.svg" alt=""><h1>This page missed a step</h1><p><a href="/tabtango/">Back to the dance floor</a> or <a href="/tabtango/app/">open the app</a>.</p></main></body>
</html>
`;
}

const pages = { 'docs/index.html': page(COPY.en, ''), 'docs/pt/index.html': page(COPY.pt, '../'), 'docs/404.html': notFound(), 'docs/.nojekyll': '' };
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
