// Writes every piece of art from code: the mascots, the head mark, the character sheet, the
// banners, the illustrations and the icon set, to assets/ (README) and docs/assets/ (site).
//   node scripts/art/build-art.mjs
import { mkdirSync, writeFileSync, copyFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { bird, rose } from './bird.mjs';
import { ICONS, iconSvg } from './icons.mjs';
import { THEMES, browser, cursor, extension, followMe, pointerLayer, shareTab, sixWords } from './illustrations.mjs';
import { LINO, LUA, SHARED } from './palette.mjs';
import { installDevMode, installLoad, installUnzip } from './install-steps.mjs';
import { floor, spotlights, tango } from './scenes.mjs';
import { SEAT_COLORS } from '../../src/cursor.js';

const FONT = "font-family=\"ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif\"";
const written = [];
function out(path, text) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
  written.push(path);
}

const TITLE = 'Lino and Lua, two parakeets dancing tango: Lino leads with a rose in his beak and a wing around Lua, who reaches ahead';

// ---------- mascot ----------
function mascot(dark, { beams = true } = {}, viewBox = '30 150 580 380', w = 580, h = 380) {
  const p = dark ? 'md' : 'ml';
  const t = tango(p, { light: !dark });
  const fl = floor(p, { reflect: t.svg, light: !dark, cx: 328 });
  const sp = spotlights(p, { opacity: dark ? 0.075 : 0.05 });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${w}" height="${h}" role="img">
<title>${TITLE}</title>
<defs>${t.defs}${fl.defs}${sp.defs}</defs>
${beams ? sp.svg : ''}${fl.svg}${t.svg}
</svg>
`;
}

// The two heads, cheek to cheek, with the rose: a crop of the same scene.
function head(dark) {
  const p = dark ? 'hd' : 'hl';
  const t = tango(p, { light: !dark });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="236 168 236 168" width="236" height="168" role="img">
<title>Lino and Lua cheek to cheek</title>
<defs>${t.defs}</defs>
${t.svg}
</svg>
`;
}

// A flat mark for favicons and app icons: two parakeet heads in a round spotlight.
function mark({ maskable = false, bg = '#14102f' } = {}) {
  const pad = maskable ? 10 : 0;
  const s = maskable ? 0.8 : 1;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img">
<title>tabtango</title>
<defs><radialGradient id="spot" cx=".5" cy=".38" r=".6"><stop offset="0" stop-color="#3a2f78"/><stop offset="1" stop-color="${bg}"/></radialGradient></defs>
<rect width="64" height="64" rx="${maskable ? 0 : 15}" fill="url(#spot)"/>
<g transform="translate(${pad * 0.6} ${pad * 0.6}) scale(${s})">
  <path d="M6 49c8-4 16-5 26-5s18 1 26 5" fill="none" stroke="#ff6c9f" stroke-opacity=".7" stroke-width="1.5" stroke-linecap="round"/>
  <circle cx="24" cy="27" r="13" fill="${LINO.base}"/>
  <path d="M25 14c7 0 12 6 12 13 0 5-2 8-5 10-3-2-5-6-5-11 0-5-1-9-2-12z" fill="${LINO.face}"/>
  <circle cx="31" cy="25" r="2.4" fill="${SHARED.iris}"/><circle cx="31.8" cy="24.2" r=".8" fill="#fff"/>
  <path d="M35 27c3-1 5 1 4 4-1 1-2 1-3 0 0-2-1-3-1-4z" fill="${SHARED.beak}"/>
  <circle cx="41" cy="34" r="11.5" fill="${LUA.base}"/>
  <path d="M42 22.5c6 0 10.5 5 10.5 11.5 0 4.5-2 7.5-4.5 9-2.5-2-4.5-5.5-4.5-10 0-4.5-.6-8-1.5-10.5z" fill="${LUA.face}"/>
  <path d="M44.5 32.5c1.5-2 4-2 5.5 0" fill="none" stroke="${SHARED.iris}" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M50.5 35c2.7-1 4.5 1 3.6 3.6-.9.9-1.8.9-2.7 0 0-1.8-.9-2.7-.9-3.6z" fill="${SHARED.beak}"/>
  <circle cx="35" cy="14" r="3.2" fill="${SHARED.rose}"/><path d="M33 17c-1 2-3 4-6 5" stroke="${SHARED.leaf}" stroke-width="1.4" fill="none" stroke-linecap="round"/>
</g>
</svg>
`;
}

// ---------- character sheet ----------
function characterSheet() {
  const W = 1600;
  const H = 1420;
  const defs = [];
  const parts = [];
  const pose = (key, P, opts, x, y, scale = 1, flip = false) => {
    const b = bird(key, P, opts);
    defs.push(b.defs);
    parts.push(`<g transform="translate(${x} ${y}) scale(${flip ? -scale : scale} ${scale})">${b.svg}${b.wing}</g>`);
  };
  const label = (x, y, text, sub) => `<text x="${x}" y="${y}" text-anchor="middle" font-size="15" font-weight="600" fill="#f4e7da" ${FONT}>${text}</text>${sub ? `<text x="${x}" y="${y + 20}" text-anchor="middle" font-size="12" fill="#b2a9d2" ${FONT}>${sub}</text>` : ''}`;
  const labels = [];
  // Row 1: Lino. Row 2: Lua. Four views each, far enough apart for the long tails.
  const xs = [190, 560, 930, 1300];
  pose('cs-l1', LINO, { eye: 'open', tail: 52 }, xs[0], 380);
  pose('cs-l2', LINO, { eye: 'focus', tail: 52 }, xs[1], 380, 1, true);
  pose('cs-l3', LINO, { eye: 'confident', wing: -88, legs: 'step', tail: 58, lean: 4 }, xs[2], 380);
  pose('cs-l4', LINO, { eye: 'closed', tail: 46, lean: 24, legs: 'tuck' }, xs[3], 380);
  labels.push(label(xs[0] + 10, 424, 'Lino, profile', 'he leads the dance'), label(xs[1] - 10, 424, 'Lino, turned'), label(xs[2] + 10, 424, 'Lino, the lead'), label(xs[3] + 10, 424, 'Lino, the bow'));
  pose('cs-a1', LUA, { eye: 'open', tail: 52 }, xs[0], 760);
  pose('cs-a2', LUA, { eye: 'soft', tail: 52 }, xs[1], 760, 1, true);
  pose('cs-a3', LUA, { eye: 'joy', wing: -86, legs: 'boleo', tail: 74, lean: 9 }, xs[2], 760);
  pose('cs-a4', LUA, { eye: 'wink', wing: -96, legs: 'kick', tail: 70, lean: -22 }, xs[3], 760);
  labels.push(label(xs[0] + 10, 804, 'Lua, profile', 'she follows, and steals the show'), label(xs[1] - 10, 804, 'Lua, turned'), label(xs[2] + 10, 804, 'Lua, the reach'), label(xs[3] + 10, 804, 'Lua, the dip'));
  // Row 2: expressions as head crops.
  const kinds = [
    ['open', 'calm', false],
    ['focus', 'leading', false],
    ['confident', 'smug', false],
    ['joy', 'delight', true],
    ['wink', 'playful', false],
    ['surprised', 'oh!', true],
    ['soft', 'dreamy', false],
    ['closed', 'blissful', false],
  ];
  const heads = [];
  kinds.forEach(([eye, name, open], i) => {
    for (const [row, P, who] of [
      [0, LINO, 'li'],
      [1, LUA, 'lu'],
    ]) {
      const b = bird(`cs-e-${who}-${i}`, P, { eye, beakOpen: open, texture: false });
      defs.push(b.defs);
      const x = 80 + i * 186;
      const y = 900 + row * 170;
      heads.push(`<g transform="translate(${x} ${y})"><rect width="160" height="150" rx="16" fill="#1d1847" stroke="#3a3470"/><svg x="0" y="0" width="160" height="128" viewBox="-42 -262 124 108">${b.svg}</svg>${row === 1 ? `<text x="80" y="170" text-anchor="middle" font-size="13" fill="#b2a9d2" ${FONT}>${name}</text>` : ''}</g>`);
    }
  });
  // Palette
  const swatches = [
    ['Lino', LINO.base], ['Lino light', LINO.light], ['Lino shade', LINO.shade], ['Lino mask', LINO.face],
    ['Lua', LUA.base], ['Lua light', LUA.light], ['Lua shade', LUA.shade], ['Lua mask', LUA.face],
    ['Beak', SHARED.beak], ['Cheek', SHARED.cheek], ['Rose', SHARED.rose], ['Rim light', SHARED.rim],
  ]
    .map(([n, c], i) => `<g transform="translate(${80 + i * 124} 1300)"><rect width="104" height="40" rx="10" fill="${c}" stroke="#3a3470"/><text x="0" y="60" font-size="12" fill="#f4e7da" ${FONT}>${n}</text><text x="0" y="76" font-size="11" fill="#b2a9d2" font-family="ui-monospace, Menlo, Consolas, monospace">${c}</text></g>`)
    .join('');
  const sp = spotlights('cs', { w: W, h: 820, opacity: 0.045 });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img">
<title>Character sheet: Lino and Lua, the tabtango parakeets, in profile, in four poses each, with eight expressions and their palette</title>
<defs>${defs.join('')}${sp.defs}
<pattern id="cs-grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="#f4e7da" stroke-opacity=".04"/></pattern></defs>
<rect width="${W}" height="${H}" fill="#100d26"/><rect width="${W}" height="${H}" fill="url(#cs-grid)"/>
${sp.svg}
<text x="80" y="76" font-size="34" font-weight="650" fill="#f4e7da" letter-spacing="-.02em" ${FONT}>Lino and Lua</text>
<text x="80" y="104" font-size="15" fill="#b2a9d2" ${FONT}>tabtango character sheet. Two parakeets in a midnight milonga: rim light from two crossing spotlights, barred crowns, soft feather scallops.</text>
<path d="M80 390H${W - 80}M80 770H${W - 80}" stroke="#c4cbd4" stroke-opacity=".12"/>
${parts.join('\n')}
${labels.join('')}
<text x="80" y="885" font-size="13" font-weight="600" fill="#f4e7da" letter-spacing=".12em" ${FONT}>EXPRESSIONS</text>
${heads.join('\n')}
<text x="80" y="1285" font-size="13" font-weight="600" fill="#f4e7da" letter-spacing=".12em" ${FONT}>PALETTE</text>
${swatches}
</svg>
`;
}

// ---------- banner ----------
function banner(dark) {
  const T = dark ? THEMES.dark : THEMES.light;
  const W = 1280;
  const H = 420;
  const p = dark ? 'bd' : 'bl';
  const t = tango(p, { light: !dark });
  const fl = floor(p, { reflect: '', light: !dark, cx: 328 });
  const trails = [
    ['M60 300C140 230 220 330 300 250S420 200 470 240', SEAT_COLORS[1], 'Bia', 0],
    ['M80 200C160 260 240 160 320 210S420 300 480 280', SEAT_COLORS[2], 'Caio', 1.6],
    ['M70 250C150 170 260 200 330 160S430 170 460 200', SEAT_COLORS[0], 'Ana', 3.2],
  ];
  const css = `.beam-a { transform-origin: 830px -40px; animation: ba 12s ease-in-out infinite alternate; }
.beam-b { transform-origin: 1180px -40px; animation: bb 12s ease-in-out infinite alternate; }
@keyframes ba { from { transform: rotate(-14deg); } to { transform: rotate(10deg); } }
@keyframes bb { from { transform: rotate(14deg); } to { transform: rotate(-10deg); } }
.trail { stroke-dasharray: 520; stroke-dashoffset: 520; animation: draw 4.8s ease-in-out infinite; }
@keyframes draw { 0% { stroke-dashoffset: 520; opacity: 0; } 15% { opacity: .9; } 70% { stroke-dashoffset: 0; opacity: .9; } 100% { stroke-dashoffset: 0; opacity: 0; } }
.cur { offset-rotate: 0deg; animation: ride 4.8s ease-in-out infinite; }
@keyframes ride { 0% { offset-distance: 0%; opacity: 0; } 15% { opacity: 1; } 70% { offset-distance: 100%; opacity: 1; } 100% { offset-distance: 100%; opacity: 0; } }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; } .trail { stroke-dashoffset: 0; opacity: .8; } .cur { offset-distance: 70%; } }`;
  const frame = browser(T, 0, 0, 540, 300, {
    url: 'a tab you share',
    content: `<rect x="18" y="48" width="200" height="14" rx="5" fill="${T.soft}"/><rect x="18" y="72" width="300" height="8" rx="4" fill="${T.soft}"/><rect x="18" y="88" width="260" height="8" rx="4" fill="${T.soft}"/><rect x="18" y="112" width="230" height="168" rx="10" fill="${T.soft}" opacity=".6"/><rect x="262" y="112" width="260" height="78" rx="10" fill="${T.soft}" opacity=".45"/><rect x="262" y="202" width="260" height="78" rx="10" fill="${T.soft}" opacity=".45"/>${trails
      .map(([d, c, n, delay]) => `<path class="trail" style="animation-delay:${delay}s" d="${d}" fill="none" stroke="${c}" stroke-width="2.5" stroke-linecap="round"/><g class="cur" style="offset-path: path('${d}'); animation-delay:${delay}s">${cursor(c, n, T)}</g>`)
      .join('')}`,
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img">
<title>tabtango: browse a tab together. Two parakeets dance tango while friends' cursors dance across a shared tab</title>
<style>${css}</style>
<defs>${t.defs}${fl.defs}
<linearGradient id="${p}-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${dark ? '#1a1540' : '#f9efe6'}"/><stop offset="1" stop-color="${dark ? '#100d26' : '#f1e1d3'}"/></linearGradient>
<linearGradient id="${p}-bm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${T.beam}" stop-opacity="${dark ? 0.16 : 0.14}"/><stop offset="1" stop-color="${T.beam}" stop-opacity="0"/></linearGradient>
<pattern id="${p}-grid" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M16 0 32 16 16 32 0 16Z" fill="none" stroke="${T.line}" stroke-opacity=".35" stroke-width=".6"/></pattern>
<clipPath id="${p}-clip"><rect width="${W}" height="${H}" rx="22"/></clipPath></defs>
<g clip-path="url(#${p}-clip)">
<rect width="${W}" height="${H}" fill="url(#${p}-bg)"/><rect width="${W}" height="${H}" fill="url(#${p}-grid)"/>
<path class="beam-a" d="M815 -40h30L1010 ${H + 40}H640Z" fill="url(#${p}-bm)"/>
<path class="beam-b" d="M1165 -40h30L1360 ${H + 40}H990Z" fill="url(#${p}-bm)"/>
<text x="64" y="104" font-size="62" letter-spacing="-.01em" fill="${dark ? '#f4e7da' : '#1e1b45'}" font-family="'Rozha One', 'DM Serif Display', Georgia, serif" font-weight="400">tabtango</text>
<text x="66" y="142" font-size="20" fill="${T.mute}" ${FONT}>Browse a tab together. Live cursors, voice and chat, peer to peer.</text>
<g transform="translate(64 176) scale(.72)">${frame}</g>
<g transform="translate(650 -108) scale(1.04)">${fl.svg}${t.svg}</g>
</g>
<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="22" fill="none" stroke="${T.line}"/>
</svg>
`;
}

// ---------- the dancing mascot for the README ----------
// The approved mascot, unchanged, swaying on a spotlit floor. CSS inside the SVG, so it moves
// where images are shown as files, and stands still for people who ask for reduced motion.
function dancing(dark) {
  const base = mascot(dark, { beams: false });
  const open = base.indexOf('</defs>') + '</defs>'.length;
  const close = base.lastIndexOf('</svg>');
  const spot = dark ? '#ffd36b' : '#c98a1c';
  const css = `.dance { transform-origin: 320px 500px; animation: sway 3.2s ease-in-out infinite; }
.spot { transform-origin: 320px 505px; animation: glow 3.2s ease-in-out infinite; }
.note { animation: rise 3.2s ease-out infinite; opacity: 0; }
.note.b { animation-delay: 1.6s; }
@keyframes sway { 0%, 100% { transform: rotate(-2.2deg) translateX(-6px); } 50% { transform: rotate(2.2deg) translateX(6px); } }
@keyframes glow { 0%, 100% { transform: scaleX(.94); opacity: .75; } 50% { transform: scaleX(1.06); opacity: 1; } }
@keyframes rise { 0% { transform: translateY(0); opacity: 0; } 20% { opacity: .9; } 100% { transform: translateY(-70px); opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .dance, .spot, .note { animation: none; } .note { opacity: 0; } }`;
  const notes = `<g class="note" fill="none" stroke="${spot}" stroke-width="3" stroke-linecap="round"><path d="M150 330v-34l22-6v34"/><circle cx="144" cy="332" r="6" fill="${spot}" stroke="none"/><circle cx="166" cy="326" r="6" fill="${spot}" stroke="none"/></g>
<g class="note b" fill="none" stroke="${spot}" stroke-width="3" stroke-linecap="round"><path d="M500 300v-30"/><circle cx="494" cy="302" r="6" fill="${spot}" stroke="none"/><path d="M500 270q10 4 12 14"/></g>`;
  return `${base.slice(0, open).replace('<defs>', `<style>${css}</style>
<defs>`)}
<ellipse class="spot" cx="320" cy="505" rx="210" ry="22" fill="${spot}" fill-opacity="${dark ? 0.14 : 0.18}"/>
${notes}
<g class="dance">${base.slice(open, close)}</g>
</svg>
`;
}

// ---------- write everything ----------
const both = (path, dark, light) => {
  out(path.replace('{}', ''), light);
  out(path.replace('{}', '-dark'), dark);
};
both('assets/brand/mascot{}.svg', mascot(true), mascot(false));
both('assets/brand/head{}.svg', head(true), head(false));
out('assets/brand/mark.svg', mark());
out('assets/brand/character-sheet.svg', characterSheet());
both('assets/banner{}.svg', banner(true), banner(false));
both('assets/brand/dance{}.svg', dancing(true), dancing(false));
const ill = { 'share-tab': shareTab, 'six-words': sixWords, 'pointer-layer': pointerLayer, extension, 'follow-me': followMe, 'install-unzip': installUnzip, 'install-devmode': installDevMode, 'install-load': installLoad };
for (const [name, fn] of Object.entries(ill)) both(`assets/illustrations/${name}{}.svg`, fn(THEMES.dark), fn(THEMES.light));
for (const icon of ICONS) {
  out(`assets/icons/light/${icon[0]}.svg`, iconSvg(icon, { stroke: '#1e1b45', accentColor: '#b81d57' }));
  out(`assets/icons/dark/${icon[0]}.svg`, iconSvg(icon, { stroke: '#f4e7da', accentColor: '#ff6c9f' }));
}

// The site and the app use the same files.
const copy = (from, to) => {
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(from, to);
  written.push(to);
};
// On the site the page draws its own spotlights, so these copies leave the beams out.
out('docs/assets/brand/parakeets.svg', mascot(true, { beams: false }));
out('docs/assets/brand/parakeets-light.svg', mascot(false, { beams: false }));
copy('assets/brand/head-dark.svg', 'docs/assets/brand/parakeets-head.svg');
copy('assets/brand/head.svg', 'docs/assets/brand/head.svg');
copy('assets/brand/head-dark.svg', 'docs/assets/brand/head-dark.svg');
copy('assets/brand/mark.svg', 'docs/assets/brand/mark.svg');
copy('assets/brand/mark.svg', 'docs/favicon.svg');
copy('assets/brand/mark.svg', 'docs/app/icons/icon.svg');
out('docs/app/icons/maskable.svg', mark({ maskable: true }));
for (const name of Object.keys(ill)) {
  copy(`assets/illustrations/${name}.svg`, `docs/assets/illustrations/${name}.svg`);
  copy(`assets/illustrations/${name}-dark.svg`, `docs/assets/illustrations/${name}-dark.svg`);
}
console.log(`art: ${written.length} files`);
export { rose };
