// The guest side of a room: knocks with the six words, answers the host's offer, shows the
// confirmation words, then watches the shared tab, talks, chats and points.

import { randomId } from '../core/bytes.js?v=236806b4a3';
import { colorForSlot, decodeCursor, encodeCursor } from '../core/cursor.js?v=236806b4a3';
import { safeFollowUrl } from '../core/follow.js?v=236806b4a3';
import { diagnose } from '../core/ice.js?v=236806b4a3';
import { PeerLink } from '../core/link.js?v=236806b4a3';
import { DoorKnocker } from '../core/pairing.js?v=236806b4a3';
import { message, parseMessage } from '../core/room.js?v=236806b4a3';
import { confirmWords } from '../core/words.js?v=236806b4a3';
import { addChat, reactChat } from './chat.js?v=236806b4a3';

export class GuestRoom {
  constructor({ S, stage, sinks, tiles, ice, brokers, toast, onEnd }) {
    this.tiles = tiles;
    this.cam = null;
    this.S = S;
    this.stage = stage;
    this.sinks = sinks;
    this.ice = ice;
    this.brokers = brokers;
    this.toast = toast;
    this.onEnd = onEnd;
    this.link = null;
    this.knocker = null;
    this.slot = null;
    this.map = null;
    this.tracks = new Map(); // mid -> track
    this.mic = null;
    this.closed = false;
  }

  async join(words) {
    const S = this.S;
    S.join.status = 'looking';
    S.join.error = '';
    const k = new DoorKnocker({ brokers: this.brokers });
    this.knocker = k;
    k.on('status', (s) => {
      S.join.relays = s.connected.length;
      S.join.total = s.total;
    });
    k.on('full', () => this.fail('join.full'));
    k.on('timeout', () => this.fail('join.timeout'));
    k.on('offer', (m) => this.onOffer(m));
    try {
      await k.start(words);
    } catch (err) {
      if (!this.closed) this.fail(err.message === 'stopped' ? '' : 'join.noRelay');
    }
  }

  async onOffer(m) {
    if (typeof m.sdp !== 'string') return;
    this.S.join.status = 'connecting';
    this.nonce = String(m.nonce || '');
    this.S.roomName = String(m.room || '').slice(0, 40);
    const link = new PeerLink({ role: 'guest', iceServers: this.ice });
    this.link = link;
    link.on('open', () => this.onOpen());
    link.on('message', (text) => this.onMessage(text));
    link.on('cursor', (data) => {
      const p = decodeCursor(data);
      if (p) this.stage.push(p);
    });
    link.on('track', ({ track, mid }) => {
      this.tracks.set(mid, track);
      this.attach();
    });
    link.on('close', () => this.end('room.lost'));
    link.on('fail', (reason) => {
      const why = diagnose({ localSdp: link.pc.localDescription?.sdp, remoteSdp: link.pc.remoteDescription?.sdp, online: navigator.onLine });
      this.fail(reason === 'timeout' ? `reason.${why}` : 'room.lost');
    });
    try {
      const sdp = await link.answer(m.sdp);
      this.knocker.sendAnswer({ sdp, name: this.S.name });
    } catch {
      this.fail('room.lost');
    }
  }

  onOpen() {
    this.knocker?.stop();
    const [local, remote] = this.link.fingerprints();
    this.S.join.confirm = confirmWords(local, remote, this.nonce);
    this.S.join.status = 'confirm';
    this.link.send(message('hello', { name: this.S.name }));
    this.stage.sendPacket = (p) => this.slot !== null && this.S.admitted && this.link.sendCursor(encodeCursor({ ...p, slot: this.slot }));
    this.pinger = setInterval(() => this.ping(), 3000);
  }

  onMessage(text) {
    const m = parseMessage(text);
    if (!m) return;
    const S = this.S;
    switch (m.t) {
      case 'welcome':
        this.slot = m.slot;
        this.stage.mySlot = m.slot;
        S.mySlot = m.slot;
        break;
      case 'admitted':
        S.admitted = true;
        S.screen = 'room';
        this.attach();
        break;
      case 'people':
        S.people = m.people.map((p) => ({ ...p, me: p.slot === this.slot, color: colorForSlot(p.slot), route: '' }));
        S.count = m.people.length;
        this.stage.setPeople(m.people);
        this.refreshTiles();
        break;
      case 'media':
        this.map = m.map;
        this.attach();
        break;
      case 'stage':
        S.stage.live = m.live;
        S.stage.audio = m.audio;
        S.stage.w = m.w;
        S.stage.h = m.h;
        if (!m.live) this.stage.clear();
        break;
      case 'chat': {
        const item = addChat(S, { id: m.id || randomId(6), slot: m.slot ?? 0, text: m.text, at: m.at, reply: m.reply, spot: m.spot }, this.slot);
        if (item?.spot) this.stage.flash(item.slot, item.spot.x, item.spot.y, `${item.name}: ${item.text}`.slice(0, 80));
        break;
      }
      case 'react':
        if (Number.isInteger(m.slot)) reactChat(S, m.id, m.key, m.slot, m.on, this.slot);
        break;
      case 'follow': {
        const safe = safeFollowUrl(m.url);
        if (!safe) break;
        S.pages.unshift({ id: randomId(6), ...safe, title: m.title, at: Date.now(), state: 'received', auto: false });
        if (S.pages.length > 30) S.pages.pop();
        this.toast('toast.page', { host: safe.host });
        break;
      }
      case 'bye':
        this.end(m.reason === 'ended' ? 'room.endedHost' : m.reason === 'removed' ? 'room.removed' : m.reason === 'turned-away' ? 'room.turnedAway' : m.reason === 'full' ? 'join.full' : 'room.lost');
        break;
      case 'pong':
        if (m.at) S.net.rtt = Math.max(0, Math.round(performance.now() - m.at));
        break;
    }
  }

  /** Camera tiles: your own, the host's and the other guests' that are on. */
  refreshTiles() {
    if (!this.map) return;
    const on = (slot) => this.S.people.find((p) => p.slot === slot)?.cam;
    const name = (slot) => this.S.people.find((p) => p.slot === slot)?.name || '';
    if (this.slot !== null) this.tiles.set(this.slot, { track: this.cam, name: this.S.name, mirror: true });
    this.tiles.set(0, { track: on(0) ? this.tracks.get(this.map.cam) : null, name: name(0) });
    const shown = new Set([0, this.slot]);
    for (const [mid, slot] of Object.entries(this.map.cams || {})) {
      shown.add(slot);
      this.tiles.set(slot, { track: on(slot) ? this.tracks.get(mid) : null, name: name(slot) });
    }
    for (const p of this.S.people) if (!shown.has(p.slot)) this.tiles.remove(p.slot);
  }

  /** Puts each received track where it belongs, as soon as both the track and the map are known. */
  attach() {
    if (!this.map || !this.S.admitted) return;
    this.refreshTiles();
    const { tab, tabAudio, voice, voices } = this.map;
    const video = this.tracks.get(tab);
    if (video) this.stage.setStream(new MediaStream([video]), { muted: true });
    if (this.tracks.get(tabAudio)) this.sinks.play('tab', this.tracks.get(tabAudio));
    if (this.tracks.get(voice)) this.sinks.play('host-voice', this.tracks.get(voice), 0);
    for (const [mid, track] of this.tracks) {
      if (mid in voices) this.sinks.play(`relay-${mid}`, track, voices[mid]);
    }
  }

  sendChat(text, { reply, spot } = {}) {
    const id = randomId(6);
    const parsed = parseMessage(message('chat', { text, id, reply, spot }));
    if (!parsed || !this.link?.open) return false;
    this.link.send(message('chat', { text: parsed.text, id, reply: parsed.reply, spot: parsed.spot }));
    const item = addChat(this.S, { id, slot: this.slot, text: parsed.text, reply: parsed.reply, spot: parsed.spot }, this.slot);
    if (item?.spot) this.stage.flash(this.slot, item.spot.x, item.spot.y, `${this.S.name}: ${item.text}`.slice(0, 80));
    return true;
  }

  sendReact(id, key, on) {
    if (!this.link?.open || !reactChat(this.S, id, key, this.slot, on, this.slot)) return;
    this.link.send(message('react', { id, key, on }));
  }

  async setCamera(track) {
    this.cam = track;
    await this.link?.setCamera(track);
    this.link?.send(message('cam', { on: !!track }));
    this.refreshTiles();
  }

  async setMic(track) {
    this.mic = track;
    await this.link?.setVoice(track);
    this.link?.send(message('muted', { muted: !track }));
  }

  ping() {
    this.link?.send(message('ping', { at: performance.now() }));
  }

  fail(key) {
    if (this.closed) return;
    this.S.join.status = 'error';
    this.S.join.error = key;
    this.close();
  }

  end(key) {
    if (this.closed) return;
    this.close();
    this.onEnd?.(key);
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    clearInterval(this.pinger);
    this.knocker?.stop();
    try {
      this.link?.send(message('bye', { reason: 'left' }));
    } catch {}
    const link = this.link;
    setTimeout(() => link?.close(), 150);
    this.mic?.stop();
    this.cam?.stop();
    this.tiles.clear();
    this.sinks.stopAll();
    this.stage.clear();
    this.stage.setStream(null);
    this.stage.sendPacket = null;
  }

  debug() {
    return { slot: this.slot, map: this.map, tracks: [...this.tracks.keys()], stage: { ...this.stage.stats } };
  }
}
