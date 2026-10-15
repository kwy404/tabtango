// The guest side of a room: knocks with the six words, answers the host's offer, shows the
// confirmation words, then watches the shared tab, talks, chats and points.

import { randomId } from '../core/bytes.js';
import { colorForSlot, decodeCursor, encodeCursor } from '../core/cursor.js';
import { safeFollowUrl } from '../core/follow.js';
import { diagnose } from '../core/ice.js';
import { PeerLink } from '../core/link.js';
import { DoorKnocker } from '../core/pairing.js';
import { message, parseMessage } from '../core/room.js';
import { confirmWords } from '../core/words.js';

export class GuestRoom {
  constructor({ S, stage, sinks, ice, brokers, toast, onEnd }) {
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
        const p = S.people.find((x) => x.slot === m.slot);
        S.chat.push({ id: m.id || randomId(6), slot: m.slot ?? 0, text: m.text, at: m.at || Date.now(), name: p?.name || '', me: false, color: colorForSlot(m.slot ?? 0) });
        if (S.chat.length > 300) S.chat.splice(0, S.chat.length - 300);
        if (S.panel !== 'chat') S.unread++;
        break;
      }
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

  /** Puts each received track where it belongs, as soon as both the track and the map are known. */
  attach() {
    if (!this.map || !this.S.admitted) return;
    const { tab, tabAudio, voice, voices } = this.map;
    const video = this.tracks.get(tab);
    if (video) this.stage.setStream(new MediaStream([video]), { muted: true });
    if (this.tracks.get(tabAudio)) this.sinks.play('tab', this.tracks.get(tabAudio));
    if (this.tracks.get(voice)) this.sinks.play('host-voice', this.tracks.get(voice));
    for (const [mid, track] of this.tracks) {
      if (mid in voices) this.sinks.play(`relay-${mid}`, track);
    }
  }

  sendChat(text) {
    const id = randomId(6);
    const parsed = parseMessage(message('chat', { text, id }));
    if (!parsed || !this.link?.open) return false;
    this.link.send(message('chat', { text: parsed.text, id }));
    this.S.chat.push({ id, slot: this.slot, text: parsed.text, at: Date.now(), name: this.S.name, me: true, color: colorForSlot(this.slot ?? 1) });
    return true;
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
    this.sinks.stopAll();
    this.stage.clear();
    this.stage.setStream(null);
    this.stage.sendPacket = null;
  }

  debug() {
    return { slot: this.slot, map: this.map, tracks: [...this.tracks.keys()], stage: { ...this.stage.stats } };
  }
}
