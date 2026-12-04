// Illustrations as plates of a dance manual: a ruled frame with corner marks, browser frames,
// crossing spotlights and cursors that dance. Each one is animated with CSS inside the SVG (so it also moves in a README
// image) and holds still for people who prefer reduced motion.

import { SEAT_COLORS } from '../../src/cursor.js';

export const THEMES = {
  dark: { bg: '#14102f', card: '#1d1847', line: '#4a4380', soft: '#2a2460', text: '#f4e7da', mute: '#b2a9d2', teal: '#ff6c9f', beam: '#ffd36b', ink: '#100d26' },
  light: { bg: '#f7ece3', card: '#fffaf4', line: '#cdbcae', soft: '#ecdccd', text: '#1e1b45', mute: '#58557a', teal: '#b81d57', beam: '#d4a02a', ink: '#ffffff' },
};

const FONT = "font-family=\"ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif\"";
const MONO = "font-family=\"ui-monospace, Menlo, Consolas, monospace\"";

export function card(T, w, h, body, { title, css = '', defs = '' } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img">
<title>${title}</title>
<style>
${css}
@media (prefers-reduced-motion: reduce) { * { animation: none !important; } }
</style>
<defs>${defs}
  <pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M12 0 24 12 12 24 0 12Z" fill="none" stroke="${T.line}" stroke-opacity=".3" stroke-width=".6"/></pattern>
  <linearGradient id="beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${T.beam}" stop-opacity=".22"/><stop offset="1" stop-color="${T.beam}" stop-opacity="0"/></linearGradient>
</defs>
<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="18" fill="${T.bg}" stroke="${T.line}"/>
<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="18" fill="url(#grid)"/>
<rect x="7" y="7" width="${w - 14}" height="${h - 14}" rx="13" fill="none" stroke="${T.teal}" stroke-opacity=".55" stroke-width="1" stroke-dasharray="2 5" stroke-linecap="round"/>
${body}
</svg>
`;
}

export function browser(T, x, y, w, h, { url = 'example.com', content = '' } = {}) {
  return `<g transform="translate(${x} ${y})">
  <rect width="${w}" height="${h}" rx="12" fill="${T.card}" stroke="${T.line}" stroke-width="1.5"/>
  <path d="M0 30H${w}" stroke="${T.line}" stroke-width="1.5"/>
  <circle cx="16" cy="15" r="3.5" fill="${T.line}"/><circle cx="28" cy="15" r="3.5" fill="${T.line}"/><circle cx="40" cy="15" r="3.5" fill="${T.line}"/>
  <rect x="56" y="8" width="${Math.min(w - 76, 220)}" height="14" rx="7" fill="${T.soft}"/>
  <text x="66" y="18.5" font-size="9.5" fill="${T.mute}" ${FONT}>${url}</text>
  ${content}
</g>`;
}

const page = (T, w, h) => `<rect x="18" y="46" width="${w * 0.42}" height="12" rx="4" fill="${T.soft}"/>
  <rect x="18" y="66" width="${w * 0.6}" height="7" rx="3.5" fill="${T.soft}"/>
  <rect x="18" y="80" width="${w * 0.52}" height="7" rx="3.5" fill="${T.soft}"/>
  <rect x="18" y="100" width="${w * 0.4}" height="${h - 120}" rx="8" fill="${T.soft}" opacity=".7"/>
  <rect x="${w * 0.45}" y="100" width="${w * 0.5}" height="${(h - 120) / 2 - 4}" rx="8" fill="${T.soft}" opacity=".5"/>
  <rect x="${w * 0.45}" y="${100 + (h - 120) / 2 + 4}" width="${w * 0.5}" height="${(h - 120) / 2 - 4}" rx="8" fill="${T.soft}" opacity=".5"/>`;

export function cursor(color, name, T) {
  const tw = 10 + name.length * 6.4;
  return `<path d="M0 0 13 8l-5.5 1.3L5 15z" fill="${color}" stroke="${T.ink}" stroke-width="1.2" stroke-linejoin="round"/>
  <rect x="12" y="12" width="${tw}" height="17" rx="8.5" fill="${color}"/><text x="${12 + tw / 2}" y="24" text-anchor="middle" font-size="10" font-weight="600" fill="#05070b" ${FONT}>${name}</text>`;
}

/** 1. Share a tab: a page under two crossing spotlights, streaming to friends. */
export function shareTab(T) {
  const css = `.sweep-a { transform-origin: 140px -20px; animation: swa 9s ease-in-out infinite alternate; }
.sweep-b { transform-origin: 500px -20px; animation: swb 9s ease-in-out infinite alternate; }
@keyframes swa { from { transform: rotate(-10deg); } to { transform: rotate(8deg); } }
@keyframes swb { from { transform: rotate(10deg); } to { transform: rotate(-8deg); } }
.live { animation: pulse 1.6s ease-in-out infinite; } @keyframes pulse { 50% { opacity: .25; } }
.flow { stroke-dasharray: 3 6; animation: flow 1.2s linear infinite; } @keyframes flow { to { stroke-dashoffset: -18; } }`;
  const guests = [0, 1, 2]
    .map((i) => `<g transform="translate(482 ${86 + i * 96})"><rect width="118" height="76" rx="9" fill="${T.card}" stroke="${T.line}" stroke-width="1.5"/><rect x="8" y="8" width="102" height="52" rx="5" fill="${T.soft}"/><rect x="14" y="14" width="40" height="6" rx="3" fill="${T.line}"/><circle cx="102" cy="68" r="3" fill="${SEAT_COLORS[i + 1]}"/></g>
<path class="flow" d="M424 ${200} C450 ${200} 450 ${124 + i * 96} 482 ${124 + i * 96}" fill="none" stroke="${T.teal}" stroke-width="1.5"/>`)
    .join('');
  const body = `<path class="sweep-a" d="M130 -20h20L300 400H40Z" fill="url(#beam)"/><path class="sweep-b" d="M490 -20h20L580 400H330Z" fill="url(#beam)"/>
${browser(T, 40, 70, 384, 260, { url: 'the tab you share', content: page(T, 384, 260) })}
<g transform="translate(330 56)"><rect width="74" height="24" rx="12" fill="${T.ink}" stroke="${T.line}"/><circle class="live" cx="16" cy="12" r="4.5" fill="${T.teal}"/><text x="28" y="16.5" font-size="11" font-weight="700" fill="${T.text}" letter-spacing=".08em" ${FONT}>LIVE</text></g>
${guests}`;
  return card(T, 640, 400, body, { title: 'Share one browser tab: friends see it live, with its sound', css });
}

/** 2. Six words, a QR code or a link, and the friend is in: nothing to confirm after. */
export function sixWords(T) {
  const words = ['dance', 'rose', 'velvet', 'moon', 'silver', 'swing'];
  const css = `.tile { animation: rise .6s cubic-bezier(.2,.8,.2,1) both; }
${words.map((_, i) => `.t${i} { animation-delay: ${0.15 * i}s; }`).join('\n')}
@keyframes rise { from { opacity: 0; transform: translateY(8px); } }
.ok { stroke-dasharray: 30; stroke-dashoffset: 30; animation: draw 4s ease-in-out infinite; }
@keyframes draw { 40%, 100% { stroke-dashoffset: 0; } }`;
  const tiles = words
    .map((w, i) => {
      const x = 60 + (i % 3) * 112;
      const y = 108 + Math.floor(i / 3) * 62;
      return `<g class="tile t${i}"><rect x="${x}" y="${y}" width="100" height="48" rx="10" fill="${T.card}" stroke="${T.line}" stroke-width="1.5"/><text x="${x + 12}" y="${y + 29}" font-size="10" fill="${T.mute}" ${MONO}>${i + 1}</text><text x="${x + 26}" y="${y + 30}" font-size="16" font-weight="600" fill="${T.text}" ${MONO}>${w}</text></g>`;
    })
    .join('');
  // A QR like block (decorative, not a real code).
  let qr = '';
  const seed = [0x9b, 0x4e, 0xd3, 0x6a, 0xb5, 0x2c, 0xe7, 0x58, 0xa1, 0x3f, 0xc6, 0x71, 0x8d];
  for (let r = 0; r < 13; r++) for (let c = 0; c < 13; c++) if ((seed[r] >> (c % 8)) & 1 && !((r < 4 && c < 4) || (r < 4 && c > 8) || (r > 8 && c < 4))) qr += `M${c * 8} ${r * 8}h8v8h-8z`;
  const finder = (x, y) => `<rect x="${x}" y="${y}" width="28" height="28" rx="4" fill="none" stroke="#0b0f17" stroke-width="5"/><rect x="${x + 9}" y="${y + 9}" width="10" height="10" rx="2" fill="#0b0f17"/>`;
  const body = `<text x="60" y="78" font-size="15" font-weight="650" fill="${T.text}" ${FONT}>Six words, a QR code or a link</text>
<text x="60" y="96" font-size="12" fill="${T.mute}" ${FONT}>No account and no check in</text>
${tiles}
<g transform="translate(424 104)"><rect width="128" height="128" rx="14" fill="#fff" stroke="${T.line}"/><g transform="translate(12 12)">${finder(0, 0)}${finder(76, 0)}${finder(0, 76)}<path d="${qr}" fill="#0b0f17"/></g></g>
<g transform="translate(60 268)"><rect width="492" height="78" rx="14" fill="${T.card}" stroke="${T.line}" stroke-width="1.5"/>
<text x="18" y="30" font-size="12.5" font-weight="600" fill="${T.text}" ${FONT}>Paste the words and you are in the room</text>
<text x="18" y="54" font-size="12" fill="${T.mute}" ${FONT}>Nothing to read back, nobody to approve</text>
<circle cx="452" cy="39" r="18" fill="none" stroke="${T.teal}" stroke-width="1.5"/><path class="ok" d="m443 39 6 6 12-12" fill="none" stroke="${T.teal}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  return card(T, 612, 380, body, { title: 'Invite with six words, a QR code or a link: paste them and you are in', css });
}

/** 3. The pointer layer: everyone's cursors, a laser trail and click ripples over the stream. */
export function pointerLayer(T) {
  const css = `.c1 { animation: m1 7s ease-in-out infinite; } .c2 { animation: m2 8s ease-in-out infinite; } .c3 { animation: m3 6.5s ease-in-out infinite; }
@keyframes m1 { 0%,100% { transform: translate(150px,170px); } 30% { transform: translate(260px,140px); } 60% { transform: translate(220px,250px); } }
@keyframes m2 { 0%,100% { transform: translate(420px,140px); } 35% { transform: translate(360px,230px); } 70% { transform: translate(470px,260px); } }
@keyframes m3 { 0%,100% { transform: translate(330px,300px); } 50% { transform: translate(300px,170px); } }
.laser { stroke-dasharray: 260; animation: zap 3.2s ease-in-out infinite; } @keyframes zap { 0% { stroke-dashoffset: 260; opacity: 1; } 60% { stroke-dashoffset: 0; opacity: 1; } 100% { stroke-dashoffset: 0; opacity: 0; } }
.rip { transform-box: fill-box; transform-origin: center; animation: rip 2.4s ease-out infinite; } .rip2 { animation-delay: 1.2s; }
@keyframes rip { from { transform: scale(.2); opacity: 1; } to { transform: scale(1.8); opacity: 0; } }`;
  const body = `${browser(T, 40, 40, 560, 320, { url: 'pointer layer', content: page(T, 560, 320) })}
<path class="laser" d="M330 300C380 260 420 300 470 250S520 180 560 200" fill="none" stroke="${SEAT_COLORS[3]}" stroke-width="3.5" stroke-linecap="round"/>
<circle class="rip" cx="262" cy="148" r="14" fill="none" stroke="${SEAT_COLORS[1]}" stroke-width="2"/>
<circle class="rip rip2" cx="362" cy="236" r="14" fill="none" stroke="${SEAT_COLORS[2]}" stroke-width="2"/>
<g class="c1">${cursor(SEAT_COLORS[1], 'Bia', T)}</g>
<g class="c2">${cursor(SEAT_COLORS[2], 'Caio', T)}</g>
<g class="c3">${cursor(SEAT_COLORS[0], 'Ana', T)}</g>`;
  return card(T, 640, 400, body, { title: 'Everyone sees everyone else’s colored cursor, click ripples and a laser pointer', css });
}

/** 4. The optional extension: cursors drawn on the real tab, nothing else. */
export function extension(T) {
  const css = `.piece { animation: dock 5s cubic-bezier(.2,.8,.2,1) infinite; } @keyframes dock { 0% { transform: translate(0,-40px); opacity: 0; } 20%,85% { transform: translate(0,0); opacity: 1; } 100% { opacity: 0; } }
.over { animation: show 5s ease-in-out infinite; } @keyframes show { 0%,25% { opacity: 0; } 35%,85% { opacity: 1; } 100% { opacity: 0; } }
.c1 { animation: m1 5s ease-in-out infinite; } @keyframes m1 { 0%,30% { transform: translate(210px,220px); } 60% { transform: translate(300px,190px); } 85%,100% { transform: translate(260px,260px); } }`;
  const piece = '<path d="M9 4.5h2.5a1.5 1.5 0 1 1 3 0H17A1.5 1.5 0 0 1 18.5 6v2.5a1.5 1.5 0 1 1 0 3V14a1.5 1.5 0 0 1-1.5 1.5h-2.5a1.5 1.5 0 1 0-3 0H9A1.5 1.5 0 0 1 7.5 14v-2.5a1.5 1.5 0 1 0 0-3V6A1.5 1.5 0 0 1 9 4.5z"/>';
  const body = `${browser(T, 40, 52, 560, 300, { url: 'the real tab', content: page(T, 560, 300) })}
<g class="piece" transform="translate(0 0)"><g transform="translate(548 52) scale(1.25)" fill="${T.card}" stroke="${T.teal}" stroke-width="1.5" stroke-linejoin="round">${piece}</g></g>
<g class="over"><rect x="44" y="86" width="552" height="262" rx="8" fill="none" stroke="${T.teal}" stroke-dasharray="4 5" stroke-opacity=".7"/>
<g class="c1">${cursor(SEAT_COLORS[1], 'Bia', T)}</g>
<g transform="translate(430 280)">${cursor(SEAT_COLORS[2], 'Caio', T)}</g>
<text x="586" y="340" text-anchor="end" font-size="11" fill="${T.mute}" ${FONT}>overlay: draws only, never clicks</text></g>`;
  return card(T, 640, 400, body, { title: 'The optional extension draws guests’ cursors on the real shared tab', css });
}

/** 5. Follow me: the host's page address travels to guests, who open it themselves. */
export function followMe(T) {
  const steps = [
    [222, 250, -10],
    [254, 226, 14],
    [290, 246, -8],
    [324, 220, 16],
    [360, 240, -6],
    [394, 214, 12],
  ];
  const css = `${steps.map((_, i) => `.s${i} { animation: step 4.2s ${0.35 * i}s ease-in-out infinite; }`).join('\n')}
@keyframes step { 0%,8% { opacity: 0; } 18%,70% { opacity: 1; } 90%,100% { opacity: 0; } }`;
  const foot = (x, y, r, i) => `<g class="s${i}" transform="translate(${x} ${y}) rotate(${r})" fill="none" stroke="${i % 2 ? SEAT_COLORS[1] : SEAT_COLORS[0]}" stroke-width="2.2" stroke-linecap="round"><path d="M0 0l10 -3M0 0l9 4M0 0l-8 1M0 0l-3 7"/></g>`;
  const body = `${browser(T, 30, 70, 250, 190, { url: 'docs.example.com/guide', content: page(T, 250, 190) })}
${browser(T, 360, 140, 250, 190, { url: 'docs.example.com/guide', content: page(T, 250, 190) })}
${steps.map(([x, y, r], i) => foot(x, y, r, i)).join('')}
<text x="30" y="50" font-size="13" font-weight="650" fill="${T.text}" ${FONT}>Host</text>
<text x="610" y="360" text-anchor="end" font-size="13" font-weight="650" fill="${T.text}" ${FONT}>Guest, in their own browser</text>`;
  return card(T, 640, 400, body, { title: 'Follow me: guests get the page address and open it in their own browser', css });
}
