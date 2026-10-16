// The install guide as three drawn screens, in the same style as the illustrations. They are
// drawings of the steps, not captures of any particular browser.
import { browser, card } from './illustrations.mjs';

const FONT = "font-family=\"ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif\"";
const MONO = "font-family=\"ui-monospace, Menlo, Consolas, monospace\"";

const pill = (T, x, y, w, label, { on = false, cls = '' } = {}) =>
  `<g class="${cls}" transform="translate(${x} ${y})"><rect width="${w}" height="30" rx="8" fill="${on ? T.teal : T.card}" stroke="${on ? T.teal : T.line}" stroke-width="1.5"/><text x="${w / 2}" y="19.5" text-anchor="middle" font-size="12" font-weight="600" fill="${on ? T.ink : T.text}" ${FONT}>${label}</text></g>`;

const folderGlyph = (T, x, y, s = 1) =>
  `<g transform="translate(${x} ${y}) scale(${s})" fill="none" stroke="${T.teal}" stroke-width="1.6" stroke-linejoin="round"><path d="M2 8a3 3 0 0 1 3-3h7l3 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3z" fill="${T.soft}"/></g>`;

/** Step 1: unzip the download into a folder you keep. */
export function installUnzip(T) {
  const css = `.arrow { stroke-dasharray: 4 6; animation: flow 1.2s linear infinite; } @keyframes flow { to { stroke-dashoffset: -20; } }
.files text { animation: rise .5s cubic-bezier(.2,.8,.2,1) both; } .files text:nth-child(2) { animation-delay: .1s; } .files text:nth-child(3) { animation-delay: .2s; } .files text:nth-child(4) { animation-delay: .3s; } .files text:nth-child(5) { animation-delay: .4s; }
@keyframes rise { from { opacity: 0; transform: translateY(4px); } }`;
  const files = ['manifest.json', 'background.js', 'overlay.js', 'popup.html', 'icons/'];
  const body = `<g transform="translate(40 92)"><rect width="150" height="118" rx="12" fill="${T.card}" stroke="${T.line}" stroke-width="1.5"/>
  <path d="M68 0v62" stroke="${T.line}" stroke-width="6" stroke-dasharray="4 4"/><rect x="60" y="62" width="16" height="20" rx="4" fill="${T.soft}" stroke="${T.line}"/>
  <text x="75" y="102" text-anchor="middle" font-size="10.5" fill="${T.mute}" ${MONO}>tabtango-extension</text><text x="75" y="114" text-anchor="middle" font-size="10.5" fill="${T.mute}" ${MONO}>-0.1.0.zip</text></g>
<path class="arrow" d="M200 151H262" stroke="${T.teal}" stroke-width="2" stroke-linecap="round"/><path d="M256 145l8 6-8 6" fill="none" stroke="${T.teal}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
<g transform="translate(276 66)"><rect width="168" height="168" rx="12" fill="${T.card}" stroke="${T.line}" stroke-width="1.5"/>${folderGlyph(T, 14, 10, 0.9)}<text x="46" y="31" font-size="11.5" font-weight="650" fill="${T.text}" ${MONO}>tabtango-extension</text>
  <g class="files">${files.map((f, i) => `<text x="22" y="${62 + i * 20}" font-size="11.5" fill="${T.mute}" ${MONO}>${f}</text>`).join('')}</g></g>`;
  return card(T, 480, 300, body, { title: 'Step 1: unzip the download into a folder you keep', css });
}

/** Step 2: the extensions page, with developer mode switched on. */
export function installDevMode(T) {
  const css = `.knob { animation: knob 3.6s cubic-bezier(.2,.8,.2,1) infinite; } @keyframes knob { 0%, 20% { transform: translateX(0); } 40%, 100% { transform: translateX(18px); } }
.track { animation: track 3.6s ease infinite; } @keyframes track { 0%, 20% { fill: ${T.soft}; } 40%, 100% { fill: ${T.teal}; } }
.ring { animation: ring 3.6s ease infinite; } @keyframes ring { 0%, 30% { opacity: 0; } 45%, 100% { opacity: 1; } }`;
  const body = browser(T, 30, 30, 420, 240, {
    url: 'extensions',
    content: `<text x="20" y="62" font-size="18" font-weight="650" fill="${T.text}" ${FONT}>Extensions</text>
  <rect x="20" y="78" width="200" height="24" rx="12" fill="${T.soft}"/>
  <text x="250" y="68" font-size="12" font-weight="600" fill="${T.text}" ${FONT}>Developer mode</text>
  <rect class="ring" x="352" y="50" width="52" height="30" rx="15" fill="none" stroke="${T.teal}" stroke-width="1.5" stroke-dasharray="3 3"/>
  <rect class="track" x="360" y="56" width="36" height="18" rx="9" fill="${T.soft}" stroke="${T.line}"/>
  <g class="knob"><circle cx="369" cy="65" r="7" fill="${T.card}" stroke="${T.line}"/></g>
  <rect x="20" y="118" width="380" height="50" rx="10" fill="${T.soft}" opacity=".6"/><rect x="20" y="176" width="380" height="50" rx="10" fill="${T.soft}" opacity=".4"/>`,
  });
  return card(T, 480, 300, body, { title: 'Step 2: open the extensions page and switch on developer mode', css });
}

/** Step 3: load the unpacked folder, then tabtango shows up in the list. */
export function installLoad(T) {
  const css = `.pick { animation: pick 4s ease infinite; } @keyframes pick { 0%, 15% { opacity: .55; } 25%, 100% { opacity: 1; } }
.done { animation: done 4s cubic-bezier(.2,.8,.2,1) infinite; } @keyframes done { 0%, 45% { opacity: 0; transform: translate(20px, 98px); } 60%, 100% { opacity: 1; transform: translate(20px, 92px); } }`;
  const mark = `<g transform="translate(14 10) scale(.66)"><rect width="64" height="64" rx="15" fill="#0c111b"/><circle cx="24" cy="27" r="13" fill="#7c9c8c"/><circle cx="41" cy="34" r="11.5" fill="#8098b1"/><path d="M42 22.5c6 0 10.5 5 10.5 11.5 0 4.5-2 7.5-4.5 9-2.5-2-4.5-5.5-4.5-10 0-4.5-.6-8-1.5-10.5z" fill="#e2e7ed"/></g>`;
  const body = browser(T, 30, 30, 420, 240, {
    url: 'extensions',
    content: `${pill(T, 20, 44, 118, 'Load unpacked', { on: true, cls: 'pick' })}${pill(T, 146, 44, 110, 'Pack extension')}${pill(T, 264, 44, 70, 'Update')}
  <g class="done" transform="translate(20 92)"><rect width="380" height="62" rx="12" fill="${T.card}" stroke="${T.teal}" stroke-width="1.5"/>${mark}
  <text x="70" y="27" font-size="13" font-weight="650" fill="${T.text}" ${FONT}>tabtango 0.1.0</text><text x="70" y="45" font-size="11" fill="${T.mute}" ${FONT}>Shows guests’ cursors on the tab you share</text>
  <rect x="330" y="22" width="34" height="18" rx="9" fill="${T.teal}"/><circle cx="355" cy="31" r="7" fill="${T.card}"/></g>
  <g transform="translate(20 172)">${folderGlyph(T, 0, 0, 0.7)}<text x="30" y="16" font-size="11.5" fill="${T.mute}" ${MONO}>pick the tabtango-extension folder</text></g>`,
  });
  return card(T, 480, 300, body, { title: 'Step 3: choose Load unpacked and pick the tabtango-extension folder', css });
}
