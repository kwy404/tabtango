// Strings of the website in four languages, one JSON file each in scripts/site/i18n/. English is
// the reference: every other file must have the same keys, the same array lengths, the same %s
// placeholders and no empty string, or the build fails. Titles and descriptions must also fit
// what search engines show. Run on its own to see the report: node scripts/site/i18n.mjs
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const dir = fileURLToPath(new URL('./i18n/', import.meta.url));

/** Site languages: code, html lang, Open Graph locale, folder and own name. */
export const LANGS = [
  { code: 'en', html: 'en', og: 'en_US', dir: '', name: 'English' },
  { code: 'pt', html: 'pt-BR', og: 'pt_BR', dir: 'pt/', name: 'Português' },
  { code: 'es', html: 'es', og: 'es_ES', dir: 'es/', name: 'Español' },
  { code: 'ja', html: 'ja', og: 'ja_JP', dir: 'ja/', name: '日本語' },
];

export const STR = Object.fromEntries(LANGS.map((l) => [l.code, JSON.parse(readFileSync(join(dir, `${l.code}.json`), 'utf8'))]));

/** Fills %s placeholders in order. */
export const fmt = (s, ...args) => args.reduce((out, a) => out.replace('%s', a), s);

function compare(ref, other, path, problems) {
  if (typeof ref === 'string') {
    if (typeof other !== 'string') problems.push(`${path}: missing or not a string`);
    else if (!other.trim()) problems.push(`${path}: empty`);
    else if ((ref.match(/%s/g) || []).length !== (other.match(/%s/g) || []).length) problems.push(`${path}: placeholders differ from English`);
    return 1;
  }
  if (Array.isArray(ref)) {
    if (!Array.isArray(other)) {
      problems.push(`${path}: missing or not a list`);
      return 0;
    }
    if (other.length !== ref.length) problems.push(`${path}: ${other.length} items, English has ${ref.length}`);
    return ref.reduce((n, r, i) => n + compare(r, other[i], `${path}[${i}]`, problems), 0);
  }
  if (!other || typeof other !== 'object') {
    problems.push(`${path}: missing`);
    return 0;
  }
  for (const k of Object.keys(other)) if (!(k in ref)) problems.push(`${path}.${k}: not in English`);
  return Object.keys(ref).reduce((n, k) => n + compare(ref[k], other[k], `${path}.${k}`, problems), 0);
}

// Search results cut a title near 60 characters and a description near 155. Japanese characters
// are wide, so the limit counts them double.
const width = (s) => [...s].reduce((n, c) => n + (c.charCodeAt(0) > 0x2e80 ? 2 : 1), 0);

/** Returns a list of problems, empty when every language is complete. */
export function checkStrings() {
  const problems = [];
  const counts = {};
  const dash = new RegExp(`[${String.fromCharCode(0x2013, 0x2014)}]`);
  for (const l of LANGS) {
    counts[l.code] = compare(STR.en, STR[l.code], l.code, problems);
    const m = STR[l.code].meta;
    if (width(m.title) > (l.code === 'ja' ? 64 : 70)) problems.push(`${l.code}.meta.title: too long for a search result (${width(m.title)})`);
    if (width(m.description) > (l.code === 'ja' ? 170 : 160)) problems.push(`${l.code}.meta.description: too long for a search result (${width(m.description)})`);
    if (dash.test(JSON.stringify(STR[l.code]))) problems.push(`${l.code}: contains an en or em dash`);
  }
  return { problems, counts };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const { problems, counts } = checkStrings();
  for (const l of LANGS) console.log(`i18n: ${l.code} ${counts[l.code]} strings`);
  if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
  console.log('i18n: every language has every string');
}
