// The static site: generated pages in sync, both languages complete, the app's translations
// complete, a correctly scoped PWA, the extension zip current, and the footer the family shares.
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HTML_LANG, LANGS, LANG_NAMES, STRINGS, pickLanguage, translate } from '../docs/app/js/i18n.js';
import { COPY } from '../scripts/site/copy.mjs';
import { ZIP_PATH, buildZip, sha256, unzip } from '../scripts/pack-extension.mjs';

const read = (p) => readFileSync(p, 'utf8');
const shape = (v) => (Array.isArray(v) ? v.map(shape) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shape(x)])) : typeof v);

describe('generated files', () => {
  it('pages, core copies, links and the extension zip are current', () => {
    for (const script of ['scripts/site/build-site.mjs', 'scripts/sync-core.mjs', 'scripts/pack-extension.mjs']) {
      execFileSync(process.execPath, [script, '--check'], { stdio: 'pipe' });
    }
    execFileSync(process.execPath, ['scripts/site/check-links.mjs'], { stdio: 'pipe' });
  });
});

describe('languages', () => {
  const others = ['pt', 'es', 'ja'];

  it('has every app string in English, Portuguese, Spanish and Japanese', () => {
    const en = Object.keys(STRINGS.en).sort();
    expect(LANGS).toEqual(['en', ...others]);
    for (const lang of others) {
      expect(Object.keys(STRINGS[lang]).sort(), lang).toEqual(en);
      for (const key of en) expect(STRINGS[lang][key].trim().length, `${lang} ${key}`).toBeGreaterThan(0);
    }
  });

  it('keeps the same placeholders in every language', () => {
    for (const key of Object.keys(STRINGS.en)) {
      const vars = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
      for (const lang of others) expect(vars(STRINGS[lang][key]), `${lang} ${key}`).toEqual(vars(STRINGS.en[key]));
    }
  });

  it('names every language and gives it a page language tag', () => {
    for (const lang of LANGS) {
      expect(LANG_NAMES[lang], lang).toBeTypeOf('string');
      expect(HTML_LANG[lang], lang).toBeTypeOf('string');
    }
  });

  it('every key the app page and scripts use exists', () => {
    const sources = [read('docs/app/index.html'), ...readdirSync('docs/app/js').map((f) => read(join('docs/app/js', f)))].join('\n');
    const used = new Set([...sources.matchAll(/\bt\('([a-z]+\.[A-Za-z.-]+)'/g)].map((m) => m[1]));
    for (const m of sources.matchAll(/'((?:room|join|stage|reason|toast|pages|settings|invite)\.[A-Za-z-]+)'/g)) used.add(m[1]);
    for (const k of [...used]) if (k.endsWith('.')) used.delete(k); // keys built at run time
    for (const key of used) expect(STRINGS.en[key], key).toBeTypeOf('string');
  });

  it('fills variables and picks a language', () => {
    expect(translate('pt', 'room.count', { n: 3 })).toBe('3 de 5');
    expect(translate('es', 'room.count', { n: 3 })).toBe('3 de 5');
    expect(translate('ja', 'room.count', { n: 3 })).toBe('3 / 5');
    expect(translate('en', 'no.such.key')).toBe('no.such.key');
    expect(pickLanguage(undefined, ['pt-BR', 'en'])).toBe('pt');
    expect(pickLanguage(undefined, ['fr'])).toBe('en');
    expect(pickLanguage('en', ['pt-BR'])).toBe('en');
    expect(pickLanguage(undefined, ['es-MX', 'en'])).toBe('es');
    expect(pickLanguage(undefined, ['ja-JP'])).toBe('ja');
  });

  it('has the same landing copy structure in both languages', () => {
    expect(shape(COPY.pt)).toEqual(shape(COPY.en));
  });
});

describe('landing and app pages', () => {
  const en = read('docs/index.html');
  const pt = read('docs/pt/index.html');
  const app = read('docs/app/index.html');

  it('use Monsoon 0.2.1 and Voodoo.js 1.1.1', () => {
    for (const html of [en, pt, app]) {
      expect(html).toContain('https://cdn.jsdelivr.net/npm/monsooncss@0.2.1/dist/monsoon.min.css');
      expect(html).toContain('https://cdn.jsdelivr.net/npm/voodoojs@1.1.1/dist/voodoo.full.min.js');
    }
    expect(app).toMatch(/v-data|v-show|v-for/);
  });

  it('have the footer credits and the family links', () => {
    for (const html of [en, pt]) {
      expect(html).toContain('Alexandre Kohler');
      expect(html).toContain('href="https://github.com/kwy404" rel="me noopener"');
      expect(html).toContain('href="https://www.linkedin.com/in/alexandre-silva-173687256/" rel="me noopener"');
      expect(html).toMatch(/Built with|Feito com/);
      for (const slug of ['monsoon', 'Voodoo.js', 'kastor', 'fontsketch', 'filefinch', 'howlden', 'installkite', 'a11ymedic', 'cookieowl']) expect(html).toContain(`https://kwy404.github.io/${slug}/`);
    }
  });

  it('say what needs the extension and that there is no remote control', () => {
    expect(en).toContain('The app works on its own');
    expect(en).toContain('No remote control, on purpose');
    expect(en).toContain('href="extension/tabtango-extension-0.1.0.zip" download');
    expect(pt).toContain('href="../extension/tabtango-extension-0.1.0.zip" download');
    expect(pt).toContain('Sem controle remoto, de propósito');
  });

  it('offer the invite three ways in the app: words, QR code and a link with Copy', () => {
    expect(app).toContain('id="invite-link"');
    expect(app).toContain('act.copyInvite()');
    expect(app).toContain('class="qr-card"');
    expect(app).toContain('class="invite-words"');
  });

  it('respect reduced motion', () => {
    expect(read('docs/site.css')).toContain('prefers-reduced-motion');
    expect(read('docs/app/app.css')).toContain('prefers-reduced-motion');
    for (const f of readdirSync('assets/illustrations')) expect(read(join('assets/illustrations', f))).toContain('prefers-reduced-motion');
  });
});

describe('PWA', () => {
  it('scopes the manifest and the service worker to the app folder', () => {
    const m = JSON.parse(read('docs/app/manifest.webmanifest'));
    expect(m.scope).toBe('./');
    expect(m.start_url).toBe('./');
    expect(m.icons.some((i) => i.purpose === 'maskable')).toBe(true);
    expect(read('docs/app/js/main.js')).toContain("navigator.serviceWorker.register('sw.js')");
  });

  it('caches every app module', () => {
    const sw = read('docs/app/sw.js');
    for (const dir of ['js', 'core']) for (const f of readdirSync(join('docs/app', dir))) expect(sw, `${dir}/${f}`).toContain(`'${dir}/${f}'`);
  });
});

describe('extension package', () => {
  const manifest = JSON.parse(read('extension/manifest.json'));

  it('asks for the minimum', () => {
    expect(manifest.manifest_version).toBe(3);
    expect(manifest.permissions.sort()).toEqual(['activeTab', 'scripting', 'storage']);
    expect(manifest.host_permissions).toBeUndefined();
    expect(manifest.optional_host_permissions).toEqual(['https://*/*', 'http://*/*']);
    expect(manifest.content_scripts).toHaveLength(1);
    for (const m of manifest.content_scripts[0].matches) expect(m).toMatch(/\/tabtango\/app\/\*$/);
    expect(manifest.externally_connectable).toBeUndefined();
    expect(manifest.web_accessible_resources).toBeUndefined();
  });

  it('has its messages in English, Portuguese, Spanish and Japanese', () => {
    const en = JSON.parse(read('extension/_locales/en/messages.json'));
    for (const folder of ['pt_BR', 'es', 'ja']) {
      const other = JSON.parse(read(`extension/_locales/${folder}/messages.json`));
      expect(Object.keys(other).sort(), folder).toEqual(Object.keys(en).sort());
      for (const [key, m] of Object.entries(other)) expect(m.message.trim().length, `${folder} ${key}`).toBeGreaterThan(0);
    }
    const html = read('extension/popup.html');
    for (const m of html.matchAll(/data-i18n="(\w+)"/g)) expect(en[m[1]], m[1]).toBeDefined();
  });

  it('zips every extension file under one folder, readable back', () => {
    const files = [];
    const walk = (d) => readdirSync(d).forEach((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : files.push(relative('extension', join(d, n)).replace(/\\/g, '/'))));
    walk('extension');
    const entries = unzip(buildZip());
    expect(entries.map((e) => e.name).sort()).toEqual(files.map((f) => `tabtango-extension/${f}`).sort());
    expect(JSON.parse(entries.find((e) => e.name === 'tabtango-extension/manifest.json').data.toString('utf8')).version).toBe('0.1.0');
  });

  it('the zip the site serves holds exactly the extension sources, byte for byte', () => {
    const served = readFileSync(ZIP_PATH);
    const entries = unzip(served);
    const files = [];
    const walk = (d) => readdirSync(d).forEach((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : files.push(join(d, n))));
    walk('extension');
    expect(entries).toHaveLength(files.length);
    for (const f of files) {
      const name = `tabtango-extension/${relative('extension', f).split(sep).join('/')}`;
      const e = entries.find((x) => x.name === name);
      expect(e, name).toBeDefined();
      expect(e.data.equals(readFileSync(f)), name).toBe(true);
    }
    expect(served.equals(buildZip())).toBe(true);
  });

  it('shows the real size and SHA-256 of that zip on the landing page', () => {
    const served = readFileSync(ZIP_PATH);
    const html = read('docs/index.html');
    expect(html).toContain(`<code data-sha256>${sha256(served)}</code>`);
    expect(html).toContain(`${(served.length / 1024).toFixed(1)} kB`);
    expect(html).toContain('<dd>0.1.0</dd>');
  });
});
