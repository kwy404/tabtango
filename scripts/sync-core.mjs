// The shared modules live in src/ and are tested there. The site only serves docs/, and the
// extension is loaded as its own folder, so this copies them:
//   every src/*.js        to docs/app/core/
//   src/cursor.js         to extension/lib/cursor.js (the overlay draws with the same math)
// With --check it fails when a copy is stale.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const check = process.argv.includes('--check');
const banner = '// Copied from src/ by scripts/sync-core.mjs. Edit the file in src/ instead.\n';
const names = readdirSync('src').filter((f) => f.endsWith('.js'));
const targets = [
  { dir: 'docs/app/core', names, prune: true },
  { dir: 'extension/lib', names: ['cursor.js'], prune: false, classic: true },
];
const stale = [];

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
    const want = banner + (plain ? classic(source) : source);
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
if (stale.length) {
  console.error(`core copies are stale, run npm run core:\n${stale.join('\n')}`);
  process.exit(1);
}
console.log(check ? `core: ${names.length} modules in sync` : `core: ${names.length} modules copied`);
