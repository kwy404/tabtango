// Checks every local link and asset in the site's pages: href, src, srcset, manifest icons and
// the service worker's app shell. External links are only checked for a valid https address.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';

const pages = ['docs/index.html', 'docs/pt/index.html', 'docs/es/index.html', 'docs/ja/index.html', 'docs/404.html', 'docs/app/index.html'];
const problems = [];
let count = 0;

function local(fromFile, ref) {
  const clean = ref.split('#')[0].split('?')[0];
  if (!clean) return;
  const target = normalize(join(dirname(fromFile), clean));
  count++;
  const ok = existsSync(target) && (!target.endsWith('/') || existsSync(join(target, 'index.html')));
  const dir = existsSync(join(target, 'index.html'));
  if (!ok && !dir) problems.push(`${fromFile}: ${ref} does not exist`);
}

for (const file of pages) {
  const html = readFileSync(file, 'utf8');
  for (const m of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    const ref = m[1];
    if (ref.startsWith('#')) {
      const id = ref.slice(1);
      if (id && !new RegExp(`id="${id}"`).test(html)) problems.push(`${file}: missing anchor ${ref}`);
      continue;
    }
    if (/^(mailto:|data:)/.test(ref)) continue;
    if (/^https?:/.test(ref)) {
      count++;
      if (!/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(ref)) problems.push(`${file}: odd external address ${ref}`);
      continue;
    }
    // The 404 page is served from any depth, so it names everything from the site root.
    if (file === 'docs/404.html' && ref.startsWith('/tabtango/')) {
      local('docs/index.html', ref.slice('/tabtango/'.length) || 'index.html');
      continue;
    }
    if (ref.startsWith('/')) {
      problems.push(`${file}: absolute path ${ref} breaks under a sub-path`);
      continue;
    }
    local(file, ref);
  }
}

// README images and relative links.
for (const file of ['README.md', 'i18n/README.pt-BR.md', 'i18n/README.es.md', 'i18n/README.ja.md']) {
  const text = readFileSync(file, 'utf8');
  for (const m of text.matchAll(/(?:src|srcset)="((?!https?:)[^"]+)"|\]\(((?!https?:)[^)#]+)\)/g)) local(file, m[1] || m[2]);
}

// Open Graph images named in the pages, and every SVG must be well formed.
for (const code of ['en', 'pt', 'es', 'ja']) local('docs/index.html', `og/${code}.png`);
local('README.md', 'assets/social-preview.png');
function svgs(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (name === 'node_modules' || name === '.git') return [];
    return statSync(path).isDirectory() ? svgs(path) : name.endsWith('.svg') ? [path] : [];
  });
}
for (const file of [...svgs('docs'), ...svgs('assets')]) {
  const text = readFileSync(file, 'utf8').replace(/<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<!DOCTYPE[^>]*>/g, '');
  const stack = [];
  for (const m of text.matchAll(/<(\/?)([A-Za-z][\w:.-]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>/g)) {
    if (m[4]) continue;
    if (!m[1]) stack.push(m[2]);
    else if (stack.pop() !== m[2]) {
      problems.push(`${file}: unbalanced </${m[2]}>`);
      break;
    }
  }
  if (stack.length) problems.push(`${file}: unclosed <${stack.at(-1)}>`);
  if (!/^\s*<svg[\s>]/.test(text)) problems.push(`${file}: does not start with <svg>`);
}

const manifest = JSON.parse(readFileSync('docs/app/manifest.webmanifest', 'utf8'));
for (const icon of manifest.icons) local('docs/app/manifest.webmanifest', icon.src);
if (manifest.scope !== './' || manifest.start_url !== './') problems.push('manifest: scope and start_url must be ./');

const sw = readFileSync('docs/app/sw.js', 'utf8');
for (const m of sw.matchAll(/^\s+'([^']+)',$/gm)) if (!/^https:/.test(m[1])) local('docs/app/sw.js', m[1] === './' ? 'index.html' : m[1]);

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`links: ${count} references checked, all present`);
