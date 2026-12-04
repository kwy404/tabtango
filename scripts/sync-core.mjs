// The shared modules live in src/ and are tested there. The site only serves docs/, and the
// extension is loaded as its own folder, so this copies them:
//   every src/*.js        to docs/app/core/
//   src/cursor.js         to extension/lib/cursor.js (the overlay draws with the same math)
// It also stamps the asset version (scripts/asset-version.mjs) on what the app loads: the relative
// imports in the core copies and in docs/app/js/, the app.css and main.js URLs in
// docs/app/index.html and the service worker's cache name. With --check it fails when a copy or a
// stamp is stale.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { assetVersion, stampImports } from './asset-version.mjs';

const check = process.argv.includes('--check');
const banner = '// Copied from src/ by scripts/sync-core.mjs. Edit the file in src/ instead.\n';
const names = readdirSync('src').filter((f) => f.endsWith('.js'));
const targets = [
  { dir: 'docs/app/core', names, prune: true },
  { dir: 'extension/lib', names: ['cursor.js'], prune: false, classic: true },
];
const stale = [];
const v = assetVersion();

// The overlay is injected as a plain script, so its copy drops the export keywords and puts the
// exported names on globalThis.tabtangoCursor instead.
function classic(source) {
  const exported = [...source.matchAll(/^export (?:const|function|class) (\w+)/gm)].map((m) => m[1]);
  const body = source.replace(/^export /gm, '');
  return `(function (root) {\n${body}\nroot.tabtangoCursor = { ${exported.join(', ')} };\n})(globalThis);\n`;
}

for (const { dir, names: list, prune, classic: plain } of targets) {
  if (!check) mkdirSync(dir, { recursive: true });
  for (const name of list) {
    const source = readFileSync(join('src', name), 'utf8');
    const want = banner + (plain ? classic(source) : stampImports(source, v));
    const target = join(dir, name);
    const have = existsSync(target) ? readFileSync(target, 'utf8') : null;
    if (have === want) continue;
    if (check) stale.push(target);
    else writeFileSync(target, want);
  }
  if (prune && existsSync(dir)) {
    for (const name of readdirSync(dir)) {
      if (list.includes(name)) continue;
      if (check) stale.push(`${join(dir, name)} (no source)`);
      else rmSync(join(dir, name));
    }
  }
}

// Hand written app files get the version stamped in place.
function stamp(file, fn) {
  const have = readFileSync(file, 'utf8');
  const want = fn(have);
  if (want === have) return;
  if (check) stale.push(file);
  else writeFileSync(file, want);
}
for (const name of readdirSync('docs/app/js')) {
  if (name.endsWith('.js')) stamp(join('docs/app/js', name), (text) => stampImports(text, v));
}
stamp('docs/app/index.html', (text) => {
  const out = text.replace(/(href|src)="(app\.css|js\/main\.js)(\?v=[0-9a-f]{10})?"/g, `$1="$2?v=${v}"`);
  if (!out.includes(`app.css?v=${v}`) || !out.includes(`js/main.js?v=${v}`)) throw new Error('docs/app/index.html asset URLs changed: update scripts/sync-core.mjs');
  return out;
});
stamp('docs/app/sw.js', (text) => {
  const out = text.replace(/const VERSION = '[0-9a-f]{10}';/, `const VERSION = '${v}';`);
  if (!out.includes(`const VERSION = '${v}';`)) throw new Error('docs/app/sw.js VERSION line changed: update scripts/sync-core.mjs');
  return out;
});

if (stale.length) {
  console.error(`core copies are stale, run npm run core:\n${stale.join('\n')}`);
  process.exit(1);
}
console.log(check ? `core: ${names.length} modules in sync, asset version ${v}` : `core: ${names.length} modules copied, asset version ${v}`);
