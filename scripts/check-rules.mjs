// House rules for every tracked or new text file:
//   no emoji, no en or em dash characters,
//   no mention of who or what wrote the code,
//   no names of other products or brands in prose.
// A brand inside a host name (stun.l.google.com) or an API name (chrome.runtime) is not prose
// and is allowed. The BIP39 wordlist is data and test/browser-path.mjs lists browser install
// paths, so those two skip the brand rule. Test data that needs a banned character uses escapes.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const binary = /\.(png|jpe?g|gif|ico|webp|avif|pdf|ttf|otf|woff2?|wasm|zip|mp3|ogg|webm|mp4|y4m|wav)$/i;
const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' })
  .split('\n')
  .filter(Boolean)
  .filter((f) => !binary.test(f) && f !== 'package-lock.json');

const w = (...parts) => parts.join('');
// Capitalized names, matched case sensitively so plain words like "edge" or "brave" pass.
const capitalized = [
  w('Chr', 'ome'), w('Chro', 'mium'), w('Ed', 'ge'), w('Fire', 'fox'), w('Saf', 'ari'), w('Op', 'era'), w('Bra', 've'),
  w('Goo', 'gle'), w('Cloud', 'flare'), w('Micro', 'soft'), w('App', 'le'), w('Zo', 'om'), w('Dis', 'cord'), w('Sla', 'ck'),
  w('Sky', 'pe'), w('Whats', 'App'), w('Tele', 'gram'), w('Tele', 'party'), w('Net', 'flix'), w('You', 'Tube'), w('Twi', 'tch'),
  w('Ver', 'cel'), w('Mo', 'zilla'), w('Fig', 'ma'), w('Mi', 'ro'), w('Lo', 'om'), w('Hyper', 'beam'),
];
// Names that are never ordinary words, matched in any case.
const anyCase = [w('goo', 'gle'), w('cloud', 'flare'), w('fire', 'fox'), w('chro', 'mium'), w('ver', 'cel'), w('net', 'flix'), w('you', 'tube'), w('whats', 'app'), w('mo', 'zilla'), w('em', 'qx'), w('hive', 'mq'), w('mos', 'quitto'), w('ms', 'edge'), w('tail', 'wind'), w('boot', 'strap')];
// Not part of a host name or an API path: no letter, digit or dot right before or after.
const prose = (name, flags) => new RegExp(`(?<![\\w.@/-])${name}(?![\\w.-])`, flags);
const brandRules = [...capitalized.map((n) => prose(n, '')), ...anyCase.map((n) => prose(n, 'i'))];

const rules = [
  [new RegExp(`[${String.fromCharCode(0x2013, 0x2014)}]`), 'an en or em dash'],
  [/\p{Extended_Pictographic}/u, 'an emoji'],
  [new RegExp(`\\b(${w('Clau', 'de')}|${w('Anthro', 'pic')}|${w('Chat', 'GPT')}|${w('Co', 'pilot')}|${w('Open', 'A', 'I')}|${w('Gem', 'ini')})\\b`, 'i'), 'a mention of an assistant'],
  [new RegExp(`\\b${w('A', 'I')}\\b`), 'a mention of generated code'],
];
const noBrandCheck = new Set(['src/wordlist.js', 'docs/app/core/wordlist.js', 'test/browser-path.mjs']);

const problems = [];
for (const file of files) {
  let text;
  try {
    text = readFileSync(file, 'utf8');
  } catch {
    continue;
  }
  const checkBrands = !noBrandCheck.has(file);
  text.split('\n').forEach((line, i) => {
    for (const [re, what] of rules) if (re.test(line)) problems.push(`${file}:${i + 1}: contains ${what}`);
    if (checkBrands) for (const re of brandRules) if (re.test(line)) problems.push(`${file}:${i + 1}: names another product (${line.match(re)[0]})`);
  });
}
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`house rules: ${files.length} files clean`);
