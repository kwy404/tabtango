// Packs extension/ into a zip that people unzip and load as an unpacked extension.
// Written to docs/extension/ so the site offers it. With --check it fails when the zip is stale.
// The zip is reproducible byte for byte: stored (not compressed, so no zlib version can change
// it), fixed timestamps, sorted entries. The site shows its size and SHA-256.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';

const manifest = JSON.parse(readFileSync('extension/manifest.json', 'utf8'));
export const VERSION = manifest.version;
export const ZIP_NAME = `tabtango-extension-${manifest.version}.zip`;
export const ZIP_PATH = `docs/extension/${ZIP_NAME}`;
export const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
const ROOT_DIR = 'tabtango-extension';

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
export function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function walk(dir) {
  return readdirSync(dir)
    .flatMap((name) => {
      const p = join(dir, name);
      return statSync(p).isDirectory() ? walk(p) : [p];
    })
    .sort();
}

/** Builds the zip bytes from a list of { name, data }. DOS time 2026-01-01 00:00. */
export function zip(entries) {
  const time = 0;
  const date = ((2026 - 1980) << 9) | (1 << 5) | 1;
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const nameBytes = Buffer.from(name, 'utf8');
    const packed = data;
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // utf-8 names
    local.writeUInt16LE(0, 8); // stored
    local.writeUInt16LE(time, 10);
    local.writeUInt16LE(date, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    locals.push(local, nameBytes, packed);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt16LE(time, 12);
    central.writeUInt16LE(date, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(packed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBytes.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, nameBytes);
    offset += 30 + nameBytes.length + packed.length;
  }
  const centralSize = centrals.reduce((n, b) => n + b.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, ...centrals, end]);
}

/** Reads the entries back (used by the tests). */
export function unzip(buf) {
  const out = [];
  const endAt = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const count = buf.readUInt16LE(endAt + 10);
  let p = buf.readUInt32LE(endAt + 16);
  for (let i = 0; i < count; i++) {
    const nameLen = buf.readUInt16LE(p + 28);
    const extra = buf.readUInt16LE(p + 30);
    const comment = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const size = buf.readUInt32LE(p + 20);
    const crc = buf.readUInt32LE(p + 16);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen);
    const lName = buf.readUInt16LE(local + 26);
    const lExtra = buf.readUInt16LE(local + 28);
    const start = local + 30 + lName + lExtra;
    const data = Buffer.from(buf.subarray(start, start + size));
    out.push({ name, data, crc });
    p += 46 + nameLen + extra + comment;
  }
  return out;
}

export function buildZip() {
  const files = walk('extension');
  return zip(files.map((f) => ({ name: `${ROOT_DIR}/${relative('extension', f).replace(/\\/g, '/')}`, data: readFileSync(f) })));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const bytes = buildZip();
  if (process.argv.includes('--check')) {
    if (!existsSync(ZIP_PATH) || !readFileSync(ZIP_PATH).equals(bytes)) {
      console.error(`${ZIP_PATH} is stale, run npm run pack:extension`);
      process.exit(1);
    }
    console.log(`extension zip: ${ZIP_PATH} is current`);
  } else {
    mkdirSync('docs/extension', { recursive: true });
    writeFileSync(ZIP_PATH, bytes);
    console.log(`extension zip: ${ZIP_PATH} (${(bytes.length / 1024).toFixed(1)} kB, sha256 ${sha256(bytes)})`);
  }
}
