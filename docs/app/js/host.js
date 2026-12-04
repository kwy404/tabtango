// The host side of a room: opens the door with six words, makes one connection per guest, lets
// guests in after the confirmation words match, shares the tab and passes chat, cursors and
// voices between everyone (the host is the hub of a star).

import { randomId } from '../core/bytes.js?v=236806b4a3';
import { colorForSlot, decodeCursor, encodeCursor, withSlot } from '../core/cursor.js?v=236806b4a3';
import { safeFollowUrl } from '../core/follow.js?v=236806b4a3';
import { PeerLink, RELAY_SLOTS } from '../core/link.js?v=236806b4a3';
import { RoomDoor } from '../core/pairing.js?v=236806b4a3';
import { encodeQR, qrSvg } from '../core/qr.js?v=236806b4a3';
import { BEFORE_ADMIT, FROM_GUEST, Roster, message, parseMessage } from '../core/room.js?v=236806b4a3';
import { confirmWords, wordsLink } from '../core/words.js?v=236806b4a3';
import { addChat, reactChat } from './chat.js?v=236806b4a3';
import { captureTab } from './media.js?v=236806b4a3';

const HOST_ID = 'host';

export class HostRoom {
  constructor({ S, stage, sinks, tiles, ext, ice, brokers, toast, appUrl }) {
    this.tiles = tiles;
    this.cam = null;
    this.S = S;
    this.stage = stage;
    this.sinks = sinks;
    this.ext = ext;
    this.ice = ice;
    this.brokers = brokers;
    this.toast = toast;
    this.appUrl = appUrl;
    this.roster = new Roster({ id: HOST_ID, name: S.name });
    this.guests = new Map(); // guest id -> { id, link, nonce, person, voice, words, admitted }
    this.door = null;
    this.tab = null; // { stream, video, audio }
    this.mic = null;
    this.handle = randomId(12);
    this.closed = false;

    stage.mySlot = 0;
    stage.sendPacket = (p) => this.broadcastCursor(encodeCursor({ ...p, slot: 0 }));
    stage.onSize = () => this.sendStage();
    this.ext.send({ type: 'handle', handle: this.handle });
    this.syncPeople();
    this.timer = setInterval(() => this.tick(), 1000);
  }

  // ---------- the door ----------

  async openDoor() {
    this.door?.stop();
    const S = this.S;
    S.invite.status = 'opening';
    S.invite.words = [];
    S.invite.qr = '';
    S.invite.link = '';
    S.invite.error = '';
    const door = new RoomDoor((guest) => this.makeOffer(guest), { brokers: this.brokers, seats: () => this.roster.seatsLeft() });
    this.door = door;
    door.on('status', (s) => {
      S.invite.relays = s.connected.length;
      S.invite.total = s.total;
    });
    door.on('answer', (m) => this.onAnswer(m));
    door.on('expired', () => {
      if (this.door === door) S.invite.status = 'closed';
    });
    try {
      const words = await door.start();
      if (this.door !== door) return;
      S.invite.words = words;
      S.invite.expires = door.expires;
      // The words, the QR code and the link all carry the same six words.
      S.invite.link = wordsLink(this.appUrl, words);
      const qr = encodeQR(S.invite.link, { ecl: 'M' });
      S.invite.qr = qrSvg(qr, { margin: 2, dark: '#0b0f17', light: '#ffffff', title: 'tabtango' });
      S.invite.status = 'open';
    } catch (err) {
      if (this.door !== door) return;
      S.invite.status = 'error';
      S.invite.error = err.message;
    }
  }

  closeDoor() {
    this.door?.stop();
    this.door = null;
    this.S.invite.status = 'closed';
  }

  async makeOffer(guestId) {
    const link = new PeerLink({ role: 'host', iceServers: this.ice });
    const entry = { id: guestId, link, nonce: randomId(12), person: null, voice: null, words: [], admitted: false, name: '' };
    this.guests.set(guestId, entry);
    this.wire(entry);
    // Every media slot is in the offer already; the tab and voices are only attached with
    // replaceTrack after the guest is let in.
    const sdp = await link.offer();
    // A guest that knocked but never connected gives its seat back.
    setTimeout(() => !link.open && this.drop(entry, 'failed', true), 60000);
    return { sdp, nonce: entry.nonce, room: this.S.name };
  }

  async onAnswer({ guest, sdp, name }) {
    const entry = this.guests.get(guest);
    if (!entry || typeof sdp !== 'string') return;
    entry.name = name || '';
    try {
      await entry.link.complete(sdp);
    } catch {
      this.drop(entry, 'failed');
    }
  }

  wire(entry) {
    const { link } = entry;
    link.on('open', () => this.onOpen(entry));
    link.on('message', (text) => this.onMessage(entry, text));
    link.on('cursor', (data) => this.onCursor(entry, data));
    link.on('track', ({ track, mid }) => {
      if (mid && mid === link.tx.voice.mid) {
        entry.voice = track;
        if (entry.admitted) {
          this.sinks.play(`voice-${entry.id}`, track, entry.person?.slot ?? null);
          this.updateRelays();
        }
      } else if (mid && mid === link.tx.camera.mid) {
        entry.camTrack = track;
        if (entry.admitted) {
          this.updateRelays();
          this.refreshTiles();
        }
      }
    });
    link.on('close', () => this.drop(entry, 'left'));
    link.on('fail', () => this.drop(entry, 'failed'));
  }

  onOpen(entry) {
    const person = this.roster.seat(entry.id, entry.name);
    if (!person) {
      entry.link.send(message('bye', { reason: 'full' }));
      setTimeout(() => entry.link.close(), 300);
      this.toast('toast.full');
      return;
    }
    entry.person = person;
    const [local, remote] = entry.link.fingerprints();
    entry.words = confirmWords(local, remote, entry.nonce);
    entry.link.send(message('welcome', { slot: person.slot, room: this.S.name }));
    this.syncWaiting();
    this.toast('toast.atDoor', { name: person.name });
    this.S.inviteOpen = true;
  }

  syncWaiting() {
    this.S.waiting = [...this.guests.values()].filter((g) => g.person && !g.admitted).map((g) => ({ id: g.id, name: g.person.name, slot: g.person.slot, words: g.words, color: colorForSlot(g.person.slot) }));
  }

  async admit(id) {
    const entry = this.guests.get(id);
    if (!entry?.person || entry.admitted) return;
    entry.admitted = true;
    this.roster.admit(id);
    entry.link.send(message('admitted'));
    await entry.link.setTab(this.tab?.video, this.tab?.audio);
    await entry.link.setVoice(this.mic);
    await entry.link.setCamera(this.cam);
    if (entry.voice) this.sinks.play(`voice-${entry.id}`, entry.voice, entry.person?.slot ?? null);
    await this.updateRelays();
    this.sendStage(entry);
    this.syncWaiting();
    this.syncPeople();
    this.toast('toast.joined', { name: entry.person.name });
    if (!this.waitingCount()) this.S.inviteOpen = false;
    if (this.roster.seatsLeft() === 0) this.S.invite.status = 'full';
  }

  turnAway(id) {
    const entry = this.guests.get(id);
    if (!entry) return;
    entry.link.send(message('bye', { reason: 'turned-away' }));
    setTimeout(() => entry.link.close(), 300);
    this.drop(entry, 'turned-away', true);
  }

  remove(id) {
    const entry = this.guests.get(id);
    if (!entry) return;
    entry.link.send(message('bye', { reason: 'removed' }));
    setTimeout(() => entry.link.close(), 300);
    this.drop(entry, 'removed', true);
  }

  waitingCount() {
    return [...this.guests.values()].filter((g) => g.person && !g.admitted).length;
  }

  drop(entry, reason, quiet = false) {
    if (!this.guests.has(entry.id)) return;
    this.guests.delete(entry.id);
    this.door?.release(entry.id);
    const p = this.roster.remove(entry.id);
    this.sinks.stop(`voice-${entry.id}`);
    if (entry.person) this.tiles.remove(entry.person.slot);
    if (reason !== 'removed' && reason !== 'turned-away') entry.link.close();
    this.syncWaiting();
    if (entry.admitted) {
      this.updateRelays();
      this.syncPeople();
      if (!quiet && p) this.toast('toast.left', { name: p.name });
    }
    if (this.S.invite.status === 'full' && this.roster.seatsLeft() > 0) this.S.invite.status = this.door && !this.door.stopped ? 'open' : 'closed';
  }

  admitted() {
    return [...this.guests.values()].filter((g) => g.admitted);
  }

  // ---------- messages ----------

  onMessage(entry, text) {
    const m = parseMessage(text);
    if (!m || !FROM_GUEST.has(m.t)) return;
    if (!entry.admitted && !BEFORE_ADMIT.has(m.t)) return;
    if (m.t === 'hello') {
      entry.name = m.name;
      if (entry.person) {
        this.roster.rename(entry.id, m.name);
        this.syncWaiting();
        if (entry.admitted) this.syncPeople();
      }
    } else if (m.t === 'chat') {
      const msg = { id: m.id || randomId(6), slot: entry.person.slot, text: m.text, at: Date.now(), ...(m.reply ? { reply: m.reply } : {}), ...(m.spot ? { spot: m.spot } : {}) };
      this.addChat(msg);
      for (const g of this.admitted()) if (g !== entry) g.link.send(message('chat', msg));
    } else if (m.t === 'react') {
      const slot = entry.person.slot;
      if (reactChat(this.S, m.id, m.key, slot, m.on, 0)) for (const g of this.admitted()) if (g !== entry) g.link.send(message('react', { id: m.id, key: m.key, on: m.on, slot }));
    } else if (m.t === 'muted') {
      this.roster.setMuted(entry.id, m.muted);
      this.syncPeople();
    } else if (m.t === 'cam') {
      this.roster.setCam(entry.id, m.on);
      this.syncPeople();
      this.refreshTiles();
    } else if (m.t === 'bye') {
      this.drop(entry, 'left');
    } else if (m.t === 'ping') {
      entry.link.send(message('pong', { at: m.at }));
    }
  }

  addChat(msg) {
    const item = addChat(this.S, msg, 0);
    if (item?.spot) this.flash(msg.slot, item.spot, item.text);
  }

  /** Shows a "point at this" spot on the stage and, with the extension, on the real tab. */
  flash(slot, spot, text) {
    this.stage.flash(slot, spot.x, spot.y, `${this.roster.bySlot(slot)?.name || ''}: ${text}`.slice(0, 80));
    const { w, h } = this.stage.size();
    this.ext.send({ type: 'flash', slot, x: spot.x, y: spot.y, text: `${this.roster.bySlot(slot)?.name || ''}: ${text}`.slice(0, 80), fw: w, fh: h });
  }

  sendChat(text, { reply, spot } = {}) {
    const parsed = parseMessage(message('chat', { text, id: randomId(6), reply, spot }));
    if (!parsed) return false;
    const msg = { id: parsed.id, slot: 0, text: parsed.text, at: Date.now(), ...(parsed.reply ? { reply: parsed.reply } : {}), ...(parsed.spot ? { spot: parsed.spot } : {}) };
    this.addChat(msg);
    for (const g of this.admitted()) g.link.send(message('chat', msg));
    return true;
  }

  sendReact(id, key, on) {
    if (!reactChat(this.S, id, key, 0, on, 0)) return;
    for (const g of this.admitted()) g.link.send(message('react', { id, key, on, slot: 0 }));
  }

  async setCamera(track) {
    this.cam = track;
    this.roster.setCam(HOST_ID, !!track);
    await Promise.all(this.admitted().map((g) => g.link.setCamera(track)));
    this.syncPeople();
    this.refreshTiles();
  }

  refreshTiles() {
    this.tiles.set(0, { track: this.cam, name: this.S.name, mirror: true });
    for (const g of this.guests.values()) {
      if (!g.person) continue;
      const on = g.admitted && g.person.cam && g.camTrack;
      this.tiles.set(g.person.slot, { track: on ? g.camTrack : null, name: g.person.name });
    }
  }

  /** Names the driver (a seat), or nobody with null or the same seat again. */
  setDriver(slot) {
    const next = this.roster.driver === slot ? null : slot;
    this.roster.setDriver(next);
    this.syncPeople();
    return this.roster.driver;
  }

  syncPeople() {
    const list = this.roster.publicList();
    this.S.people = list.map((p) => ({ ...p, me: p.slot === 0, color: colorForSlot(p.slot), route: this.routeOf(p.slot) }));
    this.S.count = list.length;
    this.stage.setPeople(list);
    for (const g of this.admitted()) g.link.send(message('people', { people: list }));
    this.ext.send({ type: 'people', people: list.filter((p) => p.slot !== 0).map((p) => ({ slot: p.slot, name: p.name, color: colorForSlot(p.slot) })) });
  }

  routeOf(slot) {
    for (const g of this.guests.values()) if (g.person?.slot === slot) return g.route || '';
    return '';
  }

  // ---------- cursors ----------

  onCursor(entry, data) {
    if (!entry.admitted) return;
    const p = decodeCursor(data);
    if (!p) return;
    const slot = entry.person.slot;
    const bytes = withSlot(new Uint8Array(data), slot);
    this.stage.push({ ...p, slot });
    for (const g of this.admitted()) if (g !== entry) g.link.sendCursor(bytes);
    const { w, h } = this.stage.size();
    this.ext.send({ type: 'cursor', slot, seq: p.seq, x: p.x, y: p.y, kind: p.kind, laser: p.laser, pressed: p.pressed, fw: w, fh: h });
  }

  broadcastCursor(bytes) {
    for (const g of this.admitted()) g.link.sendCursor(bytes);
  }

  // ---------- media ----------

  async share(mode) {
    const S = this.S;
    S.stage.error = '';
    let tab;
    try {
      tab = await captureTab(mode);
    } catch (err) {
      S.stage.error = err?.name === 'NotAllowedError' || err?.name === 'AbortError' ? 'stage.denied' : 'stage.unsupported';
      return false;
    }
    this.stopTab(false);
    this.tab = tab;
    tab.video?.addEventListener('ended', () => this.tab === tab && this.stopTab());
    this.stage.setStream(tab.stream, { muted: true });
    await Promise.all(this.admitted().map((g) => g.link.setTab(tab.video, tab.audio)));
    S.stage.live = true;
    S.stage.audio = !!tab.audio;
    S.stage.surface = tab.video?.getSettings?.().displaySurface || '';
    this.checkHandle();
    tab.video?.addEventListener('capturehandlechange', () => this.checkHandle());
    this.sendStage();
    return true;
  }

  stopTab(announce = true) {
    if (!this.tab) return;
    for (const tr of this.tab.stream.getTracks()) tr.stop();
    this.tab = null;
    this.stage.setStream(null);
    for (const g of this.admitted()) g.link.setTab(null, null).catch(() => {});
    this.S.stage.live = false;
    this.S.stage.audio = false;
    this.S.ext.matches = null;
    if (announce) this.sendStage();
  }

  /** With the extension's overlay on the captured tab, the capture handle proves it is the same tab. */
  checkHandle() {
    const h = this.tab?.video?.getCaptureHandle?.();
    if (!this.tab) this.S.ext.matches = null;
    else if (h?.handle) this.S.ext.matches = h.handle === `tabtango:${this.handle}`;
    else this.S.ext.matches = this.S.ext.stage ? false : null;
  }

  sendStage(only) {
    const { w, h } = this.stage.size();
    const msg = message('stage', { live: !!this.tab, audio: !!this.tab?.audio, w, h });
    for (const g of only ? [only] : this.admitted()) g.link.send(msg);
    this.S.stage.w = w;
    this.S.stage.h = h;
  }

  async setMic(track) {
    this.mic = track;
    this.roster.setMuted(HOST_ID, !track);
    await Promise.all(this.admitted().map((g) => g.link.setVoice(track)));
    this.syncPeople();
  }

  /** Every guest hears the other guests through the host: relay slot i carries another guest's voice. */
  async updateRelays() {
    const list = this.admitted().sort((a, b) => a.person.slot - b.person.slot);
    for (const g of list) {
      const others = list.filter((o) => o !== g).slice(0, RELAY_SLOTS);
      for (let i = 0; i < RELAY_SLOTS; i++) {
        const o = others[i];
        await g.link.setRelay(i, o?.voice || null, o?.person.slot ?? null).catch(() => {});
        await g.link.setCamRelay(i, o?.person.cam ? o.camTrack || null : null, o?.person.slot ?? null).catch(() => {});
      }
      g.link.send(message('media', { map: g.link.mediaMap() }));
    }
  }

  // ---------- follow me ----------

  /** A page address from the extension (auto) or typed by the host. */
  pageSeen(url, title, auto) {
    const safe = safeFollowUrl(url, { dropQuery: this.S.dropQuery });
    if (!safe) return null;
    const pages = this.S.pages;
    if (pages[0]?.href === safe.href) return pages[0];
    const page = { id: randomId(6), ...safe, title: title || '', at: Date.now(), state: 'pending', auto: !!auto };
    pages.unshift(page);
    if (pages.length > 30) pages.pop();
    return page;
  }

  sendPage(id) {
    const page = this.S.pages.find((p) => p.id === id);
    if (!page) return;
    for (const g of this.admitted()) g.link.send(message('follow', { url: page.href, title: page.title }));
    page.state = 'sent';
  }

  // ---------- housekeeping ----------

  async tick() {
    const S = this.S;
    if (S.invite.status === 'open' && this.door) {
      const left = Math.max(0, this.door.expires - Date.now());
      S.invite.left = `${Math.floor(left / 60000)}:${String(Math.floor((left % 60000) / 1000)).padStart(2, '0')}`;
    }
    if (Date.now() % 4000 < 1000) {
      let changed = false;
      for (const g of this.admitted()) {
        const s = await g.link.stats().catch(() => null);
        if (s && s.route !== g.route) {
          g.route = s.route;
          changed = true;
        }
      }
      if (changed) this.syncPeople();
    }
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    clearInterval(this.timer);
    for (const g of this.guests.values()) {
      g.link.send(message('bye', { reason: 'ended' }));
      setTimeout(() => g.link.close(), 200);
    }
    this.guests.clear();
    this.door?.stop();
    this.stopTab(false);
    this.mic?.stop();
    this.cam?.stop();
    this.tiles.clear();
    this.sinks.stopAll();
    this.stage.clear();
    this.stage.sendPacket = null;
    this.ext.send({ type: 'clear' });
  }

  /** For the browser test and debugging: what the host has seen. */
  debug() {
    return {
      guests: [...this.guests.values()].map((g) => ({ id: g.id, slot: g.person?.slot, admitted: g.admitted, words: g.words })),
      stage: { ...this.stage.stats },
      cursors: [...this.stage.seats.entries()].map(([slot, s]) => ({ slot, visible: s.visible, x: s.x, y: s.y })),
    };
  }
}
