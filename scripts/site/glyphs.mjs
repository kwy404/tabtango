// UI icons of the site, taken from glyphfox (https://github.com/kwy404/glyphfox) at build time
// and inlined as one sprite, so the page makes no icon request.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const ICONS = JSON.parse(readFileSync(join(root, 'node_modules', 'glyphfox', 'dist', 'icons.json'), 'utf8'));
export const GLYPHFOX_VERSION = JSON.parse(readFileSync(join(root, 'node_modules', 'glyphfox', 'package.json'), 'utf8')).version;

// A site name for each glyphfox icon it uses.
const MAP = {
  share: 'monitor',
  qr: 'qr-code',
  link: 'link',
  users: 'users',
  shield: 'shield-check',
  lock: 'lock',
  download: 'download',
  check: 'check',
  x: 'x',
  copy: 'copy',
  sun: 'sun',
  moon: 'moon',
  menu: 'menu',
  github: 'brand-github',
  linkedin: 'brand-linkedin',
  arrow: 'arrow-right',
  play: 'play',
  pause: 'pause',
  mic: 'mic',
  chat: 'message-circle',
  hide: 'eye-off',
  cursor: 'cursor',
  laser: 'zap',
  puzzle: 'puzzle',
  key: 'key',
  package: 'package',
  history: 'history',
  external: 'external-link',
  chevron: 'chevron-down',
  radio: 'radio',
  door: 'door',
  globe: 'globe',
  wifi: 'wifi',
  server: 'server',
};

export const GLYPH_NAMES = Object.keys(MAP);

function body(name) {
  const g = ICONS[MAP[name]];
  if (!g) throw new Error(`glyphfox has no icon named ${MAP[name]}`);
  return g.body;
}

/** The sprite symbols, stroked with currentColor like glyphfox draws them. */
export function glyphSymbols() {
  return GLYPH_NAMES.map((n) => `<symbol id="i-${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body(n)}</symbol>`).join('');
}
