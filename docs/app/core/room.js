// Copied from src/ by scripts/sync-core.mjs. Edit the file in src/ instead.
// Room rules that do not depend on WebRTC: seats, who is let in, and the control messages that
// travel on the reliable data channel. The host is the hub of a star: every guest has one
// connection, to the host, and the host passes chat, cursors and voices on to the others.

export const MAX_PEOPLE = 5;
export const GUEST_SEATS = MAX_PEOPLE - 1;
export const NAME_MAX = 24;
export const CHAT_MAX = 500;

const clean = (s, max) =>
  String(s ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);

/** A display name: printable, trimmed, at most NAME_MAX characters, never empty. */
export const cleanName = (s, fallback = 'Guest') => clean(s, NAME_MAX) || fallback;

/** Chat text keeps line breaks but no other control characters. */
export const cleanChat = (s) =>
  String(s ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, CHAT_MAX);

/**
 * The host's list of people. Seat 0 is the host. A guest gets a seat when its connection opens
 * (state 'waiting'), is 'in' once the host lets it in after comparing the words, and frees the
 * seat when it leaves or is turned away.
 */
export class Roster {
  constructor(host) {
    this.people = new Map([[host.id, { id: host.id, name: cleanName(host.name, 'Host'), slot: 0, state: 'in', host: true, muted: true }]]);
    this.hostId = host.id;
  }

  get size() {
    return this.people.size;
  }

  seatsLeft() {
    return MAX_PEOPLE - this.people.size;
  }

  /** Gives a newcomer the lowest free seat. Returns the person, or null when the room is full. */
  seat(id, name) {
    if (this.people.has(id)) return this.people.get(id);
    if (this.seatsLeft() <= 0) return null;
    const used = new Set([...this.people.values()].map((p) => p.slot));
    let slot = 1;
    while (used.has(slot)) slot++;
    const person = { id, name: cleanName(name), slot, state: 'waiting', host: false, muted: true };
    this.people.set(id, person);
    return person;
  }

  admit(id) {
    const p = this.people.get(id);
    if (!p || p.host) return false;
    p.state = 'in';
    return true;
  }

  rename(id, name) {
    const p = this.people.get(id);
    if (p) p.name = cleanName(name, p.host ? 'Host' : 'Guest');
  }

  setMuted(id, muted) {
    const p = this.people.get(id);
    if (p) p.muted = !!muted;
  }

  remove(id) {
    const p = this.people.get(id);
    if (!p || p.host) return null;
    this.people.delete(id);
    return p;
  }

  get(id) {
    return this.people.get(id) || null;
  }

  bySlot(slot) {
    for (const p of this.people.values()) if (p.slot === slot) return p;
    return null;
  }

  /** People who are in, guests only: they receive the stream, chat and cursors. */
  admitted() {
    return [...this.people.values()].filter((p) => !p.host && p.state === 'in');
  }

  /** What every guest is told about the room. Waiting guests are not shown to others. */
  publicList() {
    return [...this.people.values()]
      .filter((p) => p.state === 'in')
      .sort((a, b) => a.slot - b.slot)
      .map((p) => ({ slot: p.slot, name: p.name, host: p.host, muted: p.muted }));
  }
}

// Control messages: { t: type, ...fields }. Everything that arrives is checked and trimmed.
const TYPES = {
  hello: (m) => ({ name: cleanName(m.name) }),
  welcome: (m) => (Number.isInteger(m.slot) && m.slot >= 0 && m.slot < MAX_PEOPLE ? { slot: m.slot, room: clean(m.room, 40) } : null),
  admitted: () => ({}),
  people: (m) => (Array.isArray(m.people) ? { people: m.people.slice(0, MAX_PEOPLE).map(personIn).filter(Boolean) } : null),
  chat: (m) => {
    const text = cleanChat(m.text);
    if (!text) return null;
    const out = { text, id: clean(m.id, 24) };
    if (Number.isInteger(m.slot)) out.slot = m.slot;
    if (Number.isFinite(m.at)) out.at = m.at;
    return out;
  },
  muted: (m) => {
    const out = { muted: !!m.muted };
    if (Number.isInteger(m.slot)) out.slot = m.slot;
    return out;
  },
  media: (m) => (m.map && typeof m.map === 'object' ? { map: mediaMapIn(m.map) } : null),
  stage: (m) => ({ live: !!m.live, audio: !!m.audio, w: posInt(m.w), h: posInt(m.h) }),
  follow: (m) => (typeof m.url === 'string' ? { url: m.url.slice(0, 2048), title: clean(m.title, 120) } : null),
  bye: (m) => ({ reason: clean(m.reason, 24) }),
  ping: (m) => ({ at: Number(m.at) || 0 }),
  pong: (m) => ({ at: Number(m.at) || 0 }),
};

const posInt = (n) => (Number.isInteger(n) && n > 0 && n < 100000 ? n : 0);

function personIn(p) {
  if (!p || !Number.isInteger(p.slot) || p.slot < 0 || p.slot >= MAX_PEOPLE) return null;
  return { slot: p.slot, name: cleanName(p.name), host: !!p.host, muted: !!p.muted };
}

const MID = /^[A-Za-z0-9_-]{1,16}$/;
function mediaMapIn(map) {
  const out = { tab: null, tabAudio: null, voice: null, voices: {} };
  for (const k of ['tab', 'tabAudio', 'voice']) if (typeof map[k] === 'string' && MID.test(map[k])) out[k] = map[k];
  if (map.voices && typeof map.voices === 'object') {
    for (const [mid, slot] of Object.entries(map.voices)) if (MID.test(mid) && Number.isInteger(slot) && slot >= 0 && slot < MAX_PEOPLE) out.voices[mid] = slot;
  }
  return out;
}

/** Builds a control message string. */
export const message = (t, fields = {}) => JSON.stringify({ t, ...fields });

/** Parses and checks a control message. Returns { t, ...fields } or null. */
export function parseMessage(text) {
  if (typeof text !== 'string' || text.length > 8192) return null;
  let m;
  try {
    m = JSON.parse(text);
  } catch {
    return null;
  }
  if (!m || typeof m !== 'object' || typeof m.t !== 'string' || !Object.hasOwn(TYPES, m.t)) return null;
  const fields = TYPES[m.t](m);
  return fields ? { t: m.t, ...fields } : null;
}

/** Messages a guest may send to the host. Everything else from a guest is ignored. */
export const FROM_GUEST = new Set(['hello', 'chat', 'muted', 'bye', 'ping', 'pong']);
/** What a guest may send before it is let in. */
export const BEFORE_ADMIT = new Set(['hello', 'bye', 'ping', 'pong']);
