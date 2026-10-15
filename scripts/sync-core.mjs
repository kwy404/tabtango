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
  { dir: 'extension/lib', names: ['cursor.js'], prune: false },
];
const stale = [];

for (const { dir, names: list, prune } of targets) {
  if (!check) mkdirSync(dir, { recursive: true });
  for (const name of list) {
    const want = banner + readFileSync(join('src', name), 'utf8');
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
