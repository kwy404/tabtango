// The home page body, in every language, from scripts/site/i18n/<lang>.json. Classes start with
// tg- so they never meet Monsoon's own names (.hero, .btn, .chip, .sheet and so on).
import { STR, fmt } from './i18n.mjs';
import { SITE, esc, footer, homeOf, icon, sprite, topBar, txt } from './layout.mjs';

/** One illustration as a light and a dark image, drawn as a plate. */
const plate = (base, name, alt, { lazy = true } = {}) => {
  const l = lazy ? ' loading="lazy" decoding="async"' : ' fetchpriority="high"';
  return `<img class="tg-only-light" src="${base}assets/illustrations/${name}.svg" width="640" height="400" alt="${esc(alt)}"${l}><img class="tg-only-dark" src="${base}assets/illustrations/${name}-dark.svg" width="640" height="400" alt=""${l}>`;
};

/** A section heading: a handwritten kicker, the title and a ruled line. */
const head = (id, kicker, title) => `<header class="tg-sechead">
    <p class="tg-kicker reveal">${txt(kicker)}</p>
    <h2 id="${id}" class="tg-h2 reveal">${txt(title)}</h2>
  </header>`;

/** The structured data: the app and the questions people ask. */
export function jsonld(code, { version, zipUrl }) {
  const t = STR[code];
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'tabtango',
      url: SITE,
      description: t.meta.appDescription,
      applicationCategory: 'CommunicationApplication',
      operatingSystem: 'Any desktop or mobile web browser',
      browserRequirements: 'Requires WebRTC and JavaScript',
      softwareVersion: version,
      inLanguage: ['en', 'pt-BR', 'es', 'ja'],
      isAccessibleForFree: true,
      license: 'https://opensource.org/licenses/MIT',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      author: { '@type': 'Person', name: 'Alexandre Kohler', url: 'https://github.com/kwy404' },
      sameAs: ['https://github.com/kwy404/tabtango'],
      downloadUrl: zipUrl,
      image: `${SITE}og/${code}.png`,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      inLanguage: code === 'pt' ? 'pt-BR' : code,
      mainEntity: t.faq.items.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
    },
  ];
}

export function homeBody(code, base, { version, zipName, zipKb, zipSha, zipHref }) {
  const t = STR[code];
  const app = `${base}app/`;
  const H = t.hero;
  const birds = () => `<img class="tg-birds tg-only-light" src="${base}assets/brand/parakeets-light.svg" width="300" height="197" alt="${esc(H.birdsAlt)}" fetchpriority="high"><img class="tg-birds tg-only-dark" src="${base}assets/brand/parakeets.svg" width="300" height="197" alt="">`;
  const fig = t.figures;
  const pr = t.practice;
  const seatOptions = pr.seats.map(([value, label]) => ({ value, label }));
  const tools = [
    ['pointer', 'cursor'],
    ['laser', 'laser'],
    ['hidden', 'hide'],
  ];
  const d = t.download;
  const ex = t.ext;

  return `<body class="tg">
${sprite()}
<a class="tg-skip" href="#main">${txt(t.nav.skip)}</a>
${topBar(base, code)}

<main id="main">
<section class="tg-hero" aria-labelledby="hero-title">
  <div class="tg-hero-copy">
    <p class="tg-kicker tg-kicker-hero">${txt(H.kicker)}</p>
    <h1 id="hero-title" class="tg-h1"><span class="tg-h1-a">${txt(H.title[0])}</span> <em class="tg-h1-b">${txt(H.title[1])}</em></h1>
    <p class="tg-lead">${txt(H.lead)}</p>
    <div class="tg-cta">
      <a class="tg-btn tg-btn-lg" href="${app}">${icon('share')} ${txt(H.start)}</a>
      <a class="tg-btn tg-btn-lg tg-btn-line" href="${app}">${icon('key')} ${txt(H.join)}</a>
    </div>
    <p class="tg-note">${txt(H.note)}</p>
  </div>
  <figure class="tg-plate tg-hero-plate" v-data="{ paused: false }">
    <div class="tg-frame">
      <div class="tg-chrome" aria-hidden="true"><i></i><i></i><i></i><span>${txt(H.frameUrl)}</span></div>
      <div class="tg-floor" id="tg-floor" data-you="${esc(H.you)}" aria-hidden="true"></div>
      <button class="tg-pause" type="button" @click="paused = !paused; $dispatch('tg-motion', { paused: paused })" :aria-pressed="paused ? 'true' : 'false'">
        <span class="tg-pause-ic" aria-hidden="true"><span v-show="!paused">${icon('pause')}</span><span v-show="paused">${icon('play')}</span></span>
        <span v-show="!paused">${txt(H.pause)}</span><span v-show="paused">${txt(H.play)}</span>
      </button>
    </div>
    ${birds()}
    <figcaption><b>${txt(H.plateLabel)}.</b> ${txt(H.plateCaption)}</figcaption>
    <p class="tg-sr">${txt(H.art)}</p>
  </figure>
</section>

<section id="how" class="tg-sec" aria-labelledby="how-title">
  ${head('how-title', fig.kicker, fig.title)}
  <ol class="tg-figs">
    ${fig.items
      .map(
        ([title, text, alt], i) => `<li class="tg-fig reveal">
      <div class="tg-fig-num" aria-hidden="true"><small>${txt(fig.figure)}</small><b>${i + 1}</b></div>
      <figure class="tg-plate tg-fig-plate">${plate(base, ['share-tab', 'six-words', 'pointer-layer'][i], alt)}</figure>
      <div class="tg-fig-copy"><h3>${txt(title)}</h3><p>${txt(text)}</p></div>
    </li>`,
      )
      .join('\n    ')}
  </ol>
</section>

<section id="practice" class="tg-sec tg-prac" aria-labelledby="practice-title">
  ${head('practice-title', pr.kicker, pr.title)}
  <p class="tg-sublead reveal">${txt(pr.lead)}</p>
  <div class="tg-prac-grid" id="tg-practice" v-data="{ tool: 'pointer', names: true, seat: 'rose', smooth: 6 }" :data-tool="tool" :data-names="names ? 'on' : 'off'" :data-seat="seat" :data-smooth="smooth">
    <div class="tg-controls reveal">
      <div class="tg-ctl">
        <span class="tg-ctl-label" id="tg-tools-label">${txt(pr.toolsLabel)}</span>
        <div class="tg-seg" role="radiogroup" aria-labelledby="tg-tools-label">
          ${tools
            .map(
              ([id, ic], i) => `<button class="tg-seg-b" type="button" role="radio" data-tool="${id}" :aria-checked="tool === '${id}' ? 'true' : 'false'" :tabindex="tool === '${id}' ? 0 : -1" :class="{ 'is-on': tool === '${id}' }" @click="tool = '${id}'">${icon(ic)}<span>${txt(pr.tools[i])}</span></button>`,
            )
            .join('\n          ')}
        </div>
      </div>
      <div class="tg-ctl">
        <v-switch class="tg-switch" label="${esc(pr.namesLabel)}" checked @change="names = typeof $detail === 'boolean' ? $detail : names"></v-switch>
      </div>
      <div class="tg-ctl">
        <span class="tg-ctl-label">${txt(pr.seatLabel)}</span>
        <v-select id="tg-seat" class="tg-select" size="sm" aria-label="${esc(pr.seatLabel)}" options="${esc(JSON.stringify(seatOptions))}" value="rose" @change="seat = $detail"></v-select>
      </div>
      <div class="tg-ctl">
        <span class="tg-ctl-label" id="tg-smooth-label">${txt(pr.smoothLabel)}</span>
        <tg-slider :min="0" :max="10" :step="1" :value="6" label="${esc(pr.smoothLabel)}" @slide="smooth = $detail"></tg-slider>
        <span class="tg-ctl-ends"><span>${txt(pr.low)}</span><span>${txt(pr.high)}</span></span>
        <span class="tg-ctl-hint">${txt(pr.smoothHint)}</span>
      </div>
    </div>
    <figure class="tg-plate tg-stage-plate reveal">
      <div class="tg-frame">
        <div class="tg-chrome" aria-hidden="true"><i></i><i></i><i></i><span>${txt(pr.pageTitle)}</span></div>
        <div class="tg-stage" id="tg-stage" tabindex="0" role="group" aria-label="${esc(pr.stageLabel)}" aria-describedby="tg-stage-help" data-names="${esc(['Ana', 'Bia', 'Caio'].join(','))}" data-you="${esc(H.you)}" data-status="${esc(pr.status)}" data-tool-names="${esc(pr.tools.join('|'))}">
          <div class="tg-page" aria-hidden="true"><i class="tg-pg-bar"></i><i class="tg-pg-h"></i><i class="tg-pg-l"></i><i class="tg-pg-l tg-pg-l2"></i><i class="tg-pg-c1"></i><i class="tg-pg-c2"></i><i class="tg-pg-c3"></i></div>
          <svg class="tg-laser" id="tg-laser" aria-hidden="true"></svg>
          <div class="tg-cursors" id="tg-cursors" aria-hidden="true"></div>
        </div>
      </div>
      <figcaption><b>${txt(pr.plateLabel)}.</b> <span id="tg-stage-help">${txt(pr.stageHelp)}</span></figcaption>
    </figure>
  </div>
  <p class="tg-sr" id="tg-status" role="status" aria-live="polite"></p>
</section>

<section id="extension" class="tg-sec" aria-labelledby="ext-title">
  ${head('ext-title', ex.kicker, ex.title)}
  <p class="tg-sublead reveal">${txt(ex.lead)}</p>
  <div class="tg-ledger reveal">
    <div class="tg-ledger-col">
      <h3>${icon('cursor')} ${txt(ex.colApp)}</h3>
      <ul>${ex.app.map((x) => `<li>${txt(x)}</li>`).join('')}</ul>
    </div>
    <div class="tg-ledger-col tg-ledger-ext">
      <h3>${icon('puzzle')} ${txt(ex.colExt)}</h3>
      <ul>${ex.extItems.map((x) => `<li>${txt(x)}</li>`).join('')}</ul>
    </div>
  </div>
  <div class="tg-pair">
    <figure class="tg-plate reveal">${plate(base, 'extension', ex.figAlt)}</figure>
    <figure class="tg-plate reveal">${plate(base, 'follow-me', ex.followAlt)}</figure>
  </div>
</section>

<section id="download" class="tg-sec" aria-labelledby="dl-title">
  ${head('dl-title', d.kicker, d.title)}
  <div class="tg-card-wrap reveal">
    <div class="tg-dcard">
      <span class="tg-dcard-label">${txt(d.cardLabel)}</span>
      <p class="tg-sublead tg-dcard-lead">${txt(d.lead)}</p>
      <a class="tg-btn tg-btn-lg" href="${zipHref(base)}" download>${icon('download')} ${txt(d.button)}</a>
      <dl class="tg-leaders">
        <div><dt>${txt(d.version)}</dt><dd>${version}</dd></div>
        <div><dt>${txt(d.size)}</dt><dd>${zipKb}</dd></div>
        <div><dt>${txt(d.file)}</dt><dd><code>${zipName}</code></dd></div>
      </dl>
      <div class="tg-sum">
        <span>${txt(d.checksum)}</span>
        <code data-sha256>${zipSha}</code>
        <button class="tg-copy" type="button" data-copy="${zipSha}" data-copied="${esc(d.copied)}" aria-label="${esc(d.copy)}" title="${esc(d.copy)}">${icon('copy')}<span class="tg-copy-ok" aria-hidden="true">${icon('check')}</span></button>
      </div>
      <p class="tg-muted tg-small">${txt(d.checksumHint)}</p>
    </div>
    <div class="tg-cancan">
      <h3>${icon('check')} ${txt(d.canTitle)}</h3>
      <ul class="tg-can">${d.can.map((x) => `<li>${txt(x)}</li>`).join('')}</ul>
      <h3>${icon('x')} ${txt(d.cannotTitle)}</h3>
      <ul class="tg-cannot">${d.cannot.map((x) => `<li>${txt(x)}</li>`).join('')}</ul>
      <p class="tg-muted tg-small">${txt(d.compat)}</p>
    </div>
  </div>
  <h3 class="tg-h3 reveal">${txt(d.install)}</h3>
  <ol class="tg-install">
    ${d.steps
      .map(
        ([title, text], i) => `<li class="reveal"><figure class="tg-plate">${plate(base, ['install-unzip', 'install-devmode', 'install-load'][i], d.stepAlts[i])}</figure><div class="tg-install-copy"><span class="tg-step-n" aria-hidden="true">${i + 1}</span><h4>${txt(title)}</h4><p>${txt(text)}</p></div></li>`,
      )
      .join('\n    ')}
  </ol>
  <p class="tg-muted tg-small reveal">${txt(d.drawn)}</p>
  <div class="tg-program reveal">
    <h3 class="tg-h3">${txt(d.permsTitle)}</h3>
    <dl>${d.perms.map(([k, v], i) => `<div><dt><span aria-hidden="true">${i + 1}</span><code>${esc(k)}</code></dt><dd>${txt(v)}</dd></div>`).join('')}</dl>
  </div>
  <aside class="tg-stamp reveal" aria-labelledby="nc-title"><span class="tg-seal" aria-hidden="true">${icon('lock')}</span><div><h3 id="nc-title">${txt(d.noControl)}</h3><p>${txt(d.noControlText)}</p></div></aside>
</section>

<section id="limits" class="tg-sec" aria-labelledby="limits-title">
  ${head('limits-title', t.limits.kicker, t.limits.title)}
  <ol class="tg-rules">
    ${t.limits.items.map(([title, text], i) => `<li class="reveal"><span class="tg-rule-n" aria-hidden="true">${i + 1}</span><div><h3>${txt(title)}</h3><p>${txt(text)}</p></div></li>`).join('\n    ')}
  </ol>
</section>

<section class="tg-sec tg-privacy" aria-labelledby="privacy-title">
  ${head('privacy-title', t.privacy.kicker, t.privacy.title)}
  <ul class="tg-seals">
    ${t.privacy.items.map(([title, text], i) => `<li class="reveal"><span class="tg-seal" aria-hidden="true">${icon(['wifi', 'lock', 'users'][i])}</span><h3>${txt(title)}</h3><p>${txt(text)}</p></li>`).join('\n    ')}
  </ul>
</section>

<section id="faq" class="tg-sec" aria-labelledby="faq-title">
  ${head('faq-title', t.faq.kicker, t.faq.title)}
  <div class="tg-faq">
    ${t.faq.items
      .map(
        ([q, a], i) => `<div class="tg-qa reveal" v-data="{ open: false }">
      <h3><button class="tg-q" type="button" id="faq-q-${i}" :aria-expanded="open ? 'true' : 'false'" aria-controls="faq-a-${i}" @click="open = !open"><span>${txt(q)}</span>${icon('chevron', 'tg-ic tg-chev')}</button></h3>
      <div class="tg-a" id="faq-a-${i}" role="region" aria-labelledby="faq-q-${i}" v-show="open"><p>${txt(a)}</p></div>
    </div>`,
      )
      .join('\n    ')}
  </div>
</section>

<section class="tg-cta-band reveal" aria-labelledby="cta-title">
  <img class="tg-only-light" src="${base}assets/brand/head.svg" width="236" height="168" alt="" loading="lazy">
  <img class="tg-only-dark" src="${base}assets/brand/head-dark.svg" width="236" height="168" alt="" loading="lazy">
  <h2 id="cta-title">${txt(t.cta.title)}</h2>
  <div class="tg-cta"><a class="tg-btn tg-btn-lg" href="${app}">${icon('share')} ${txt(t.cta.start)}</a><a class="tg-btn tg-btn-lg tg-btn-line" href="${app}">${icon('key')} ${txt(t.cta.join)}</a></div>
</section>
</main>

${footer(base, code, { version })}
</body>
</html>
`;
}

export { fmt, homeOf };
