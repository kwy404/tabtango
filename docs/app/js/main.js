// tabtango app entry. The interface is declared in index.html with Voodoo.js directives that read
// one reactive store ($store.tt) and call the actions below (act.*). Rooms, media and cursors
// live in host.js, guest.js and stage.js; nothing here talks to a server of ours.

import { checkStun, STUN_SERVERS, buildIceServers, parseTurn } from '../core/ice.js';
import { MAX_PEOPLE, cleanName } from '../core/room.js';
import { resolvePhrase, resolveWord, splitPhrase, wordsFromLink } from '../core/words.js';
import { ExtensionClient } from './ext.js';
import { GuestRoom } from './guest.js';
import { HostRoom } from './host.js';
import { LANGS, pickLanguage, translate } from './i18n.js';
import { hasReacted } from './chat.js';
import { AudioSinks, canShareTab } from './media.js';
import { Stage } from './stage.js';
import { Tiles } from './tiles.js';
import { NOISE_MODES, VoiceChain } from './voice.js';

const V = window.V;
const KEY = 'tabtango:settings';
const $ = (s) => document.querySelector(s);

function loadSettings() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}') || {};
  } catch {
    return {};
  }
}
const saved = loadSettings();
function saveSettings() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ lang: S.lang, name: S.name, turn: S.settings.turn, brokers: S.settings.brokers, dropQuery: S.dropQuery, noiseMode: S.noise.mode, sensitivity: S.noise.sensitivity }));
  } catch {}
}

const blankInvite = () => ({ status: 'idle', words: [], qr: '', expires: 0, left: '', relays: 0, total: 0, error: '' });

const S = V.store('tt', {
  lang: pickLanguage(saved.lang),
  name: typeof saved.name === 'string' ? saved.name : '',
  screen: 'home', // home, joining, room, ended
  role: null,
  roomName: '',
  online: navigator.onLine,
  stun: { state: 'checking', answered: 0, total: STUN_SERVERS.length },
  canShare: canShareTab(),
  canScan: false,
  join: { words: ['', '', '', '', '', ''], status: 'idle', error: '', errorVars: null, relays: 0, total: 0, confirm: [] },
  admitted: false,
  mySlot: null,
  invite: blankInvite(),
  inviteOpen: false,
  waiting: [],
  people: [],
  count: 1,
  max: MAX_PEOPLE,
  chat: [],
  draft: '',
  unread: 0,
  panel: 'people',
  stage: { live: false, audio: false, w: 0, h: 0, error: '', surface: '' },
  tool: 'pointer',
  mic: { on: false, error: '' },
  cam: { on: false, error: '' },
  noise: { mode: NOISE_MODES.includes(saved.noiseMode) ? saved.noiseMode : 'strong', sensitivity: Number.isFinite(saved.sensitivity) ? saved.sensitivity : 50, active: '', testing: false, level: 0, gate: false },
  replyTo: null,
  pointing: false,
  picker: '',
  net: { rtt: null },
  ext: { present: false, stage: false, title: '', url: '', lost: false, matches: null },
  pages: [],
  pageDraft: '',
  pageError: '',
  dropQuery: !!saved.dropQuery,
  ended: '',
  toasts: [],
  settingsOpen: false,
  settings: {
    turn: saved.turn && typeof saved.turn === 'object' ? saved.turn : null,
    turnUrls: saved.turn?.urls?.join(' ') || '',
    turnUser: saved.turn?.username || '',
    turnPass: saved.turn?.credential || '',
    turnError: '',
    brokers: Array.isArray(saved.brokers) ? saved.brokers.filter((b) => typeof b === 'string') : [],
    brokersText: Array.isArray(saved.brokers) ? saved.brokers.join('\n') : '',
    note: '',
  },
});

const t = (key, vars) => translate(V.stores.tt.lang, key, vars);
let toastId = 0;
function toast(key, vars) {
  const id = ++toastId;
  S.toasts.push({ id, text: t(key, vars) });
  if (S.toasts.length > 3) S.toasts.shift();
  setTimeout(() => {
    const i = S.toasts.findIndex((x) => x.id === id);
    if (i >= 0) S.toasts.splice(i, 1);
  }, 4500);
}

const stage = new Stage($('#stage'));
const sinks = new AudioSinks($('#audio-sinks'));
const tiles = new Tiles($('#tiles'));
const voice = new VoiceChain(() => ({ noiseMode: S.noise.mode, sensitivity: S.noise.sensitivity / 100 }));
voice.onLevel = (lv) => (S.noise.gate = !!lv?.open);
let micPipe = null;
let host = null;
let guest = null;

const ext = new ExtensionClient((msg) => {
  S.ext.present = true;
  if (msg.type === 'status') {
    S.ext.stage = !!msg.stage;
    S.ext.title = msg.title || '';
    S.ext.url = msg.url || '';
  } else if (msg.type === 'stage') {
    S.ext.stage = !!msg.on;
    S.ext.title = msg.title || '';
    S.ext.url = msg.url || '';
    S.ext.lost = !msg.on && msg.reason === 'navigated';
    if (msg.on) {
      host?.checkHandle();
      host?.syncPeople();
      if (host) setTimeout(() => host?.checkHandle(), 1500);
    }
  } else if (msg.type === 'page' && host) {
    S.ext.url = msg.url || S.ext.url;
    S.ext.title = msg.title || S.ext.title;
    if (host.pageSeen(msg.url, msg.title, msg.auto)) S.panel = 'pages';
  }
});
S.ext.present = ext.present;
ext.hello();

const ice = () => buildIceServers(S.settings.turn);
const brokers = () => (S.settings.brokers.length ? [...S.settings.brokers] : undefined);
const appUrl = () => location.href.split('#')[0].split('?')[0];

function resetRoom() {
  S.invite = blankInvite();
  S.inviteOpen = false;
  S.waiting = [];
  S.people = [];
  S.count = 1;
  S.chat = [];
  S.unread = 0;
  S.pages = [];
  S.panel = 'people';
  S.stage = { live: false, audio: false, w: 0, h: 0, error: '', surface: '' };
  S.mic = { on: false, error: '' };
  S.cam = { on: false, error: '' };
  S.noise.active = '';
  S.replyTo = null;
  S.pointing = false;
  S.picker = '';
  if (micPipe) voice.close(micPipe);
  micPipe = null;
  S.admitted = false;
  S.mySlot = null;
  S.join.confirm = [];
  S.join.status = 'idle';
  S.join.error = '';
  S.ext.matches = null;
  S.ext.lost = false;
  stage.setTool((S.tool = 'pointer'));
}

function endRoom(key) {
  host?.close();
  guest?.close();
  host = null;
  guest = null;
  S.ended = key || 'room.ended';
  S.screen = 'ended';
  S.role = null;
}

const act = {
  startRoom() {
    resetRoom();
    S.name = cleanName(S.name, 'Host');
    saveSettings();
    S.role = 'host';
    S.screen = 'room';
    host = new HostRoom({ S, stage, sinks, tiles, ext, ice: ice(), brokers: brokers(), toast, appUrl: appUrl() });
    host.openDoor();
  },

  join() {
    const r = resolvePhrase(S.join.words);
    if (!r.ok) {
      S.join.status = 'error';
      S.join.error = 'join.bad';
      S.join.errorVars = { list: r.missing.map((i) => i + 1).join(', ') };
      return;
    }
    resetRoom();
    S.name = cleanName(S.name, 'Guest');
    saveSettings();
    S.join.words = [...r.words];
    S.role = 'guest';
    S.screen = 'joining';
    guest = new GuestRoom({ S, stage, sinks, tiles, ice: ice(), brokers: brokers(), toast, onEnd: (key) => endRoom(key) });
    guest.join(r.words);
  },

  cancelJoin() {
    guest?.close();
    guest = null;
    S.role = null;
    S.screen = 'home';
    S.join.status = 'idle';
  },

  leave() {
    endRoom(S.role === 'host' ? 'room.ended' : 'room.ended');
  },

  home() {
    S.screen = 'home';
    S.ended = '';
    S.join.status = 'idle';
  },

  wordInput(i, e) {
    const parts = splitPhrase(e.target.value);
    if (parts.length > 1) {
      // A pasted phrase spreads over the boxes.
      for (let k = 0; k < parts.length && i + k < 6; k++) S.join.words[i + k] = parts[k].toLowerCase();
      const next = Math.min(5, i + parts.length);
      document.getElementById(`word-${next}`)?.focus();
      return;
    }
    S.join.words[i] = e.target.value;
    if (resolveWord(e.target.value)?.how === 'exact' && i < 5 && e.inputType !== 'deleteContentBackward') document.getElementById(`word-${i + 1}`)?.focus();
  },

  wordKey(i, e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (i < 5) document.getElementById(`word-${i + 1}`)?.focus();
      else act.join();
    } else if (e.key === 'Backspace' && !e.target.value && i > 0) {
      document.getElementById(`word-${i - 1}`)?.focus();
    }
  },

  wordState(i) {
    const v = S.join.words[i];
    if (!v) return '';
    return resolveWord(v) ? 'ok' : v.length >= 4 ? 'bad' : '';
  },

  // ---------- host ----------
  openInvite() {
    S.inviteOpen = true;
    if (host && (S.invite.status === 'closed' || S.invite.status === 'error' || S.invite.status === 'idle')) host.openDoor();
  },
  closeInvite() {
    S.inviteOpen = false;
  },
  newWords() {
    host?.openDoor();
  },
  closeDoor() {
    host?.closeDoor();
  },
  admit(id) {
    host?.admit(id);
  },
  turnAway(id) {
    host?.turnAway(id);
  },
  removePerson(slot) {
    if (!host) return;
    for (const g of host.guests.values()) if (g.person?.slot === slot) host.remove(g.id);
  },
  async share(mode) {
    if (host) await host.share(mode);
  },
  stopShare() {
    host?.stopTab();
  },
  sendPage(id) {
    host?.sendPage(id);
  },
  sendTypedPage() {
    S.pageError = '';
    const page = host?.pageSeen(S.pageDraft.trim(), '', false);
    if (!page) {
      S.pageError = 'pages.bad';
      return;
    }
    host.sendPage(page.id);
    S.pageDraft = '';
  },
  setDropQuery(on) {
    S.dropQuery = !!on;
    saveSettings();
  },
  stopOverlay() {
    ext.send({ type: 'stop-stage' });
  },

  // ---------- everyone ----------
  setTool(tool) {
    S.tool = tool;
    stage.setTool(tool);
  },
  async toggleMic() {
    const room = host || guest;
    if (!room) return;
    if (S.mic.on) {
      await room.setMic(null);
      voice.close(micPipe);
      micPipe = null;
      S.mic.on = false;
      S.noise.active = '';
      return;
    }
    try {
      micPipe = await voice.open();
      await room.setMic(micPipe.track);
      S.mic.on = true;
      S.mic.error = '';
      S.noise.active = micPipe.mode;
    } catch (err) {
      S.mic.error = err?.name || 'error';
      toast('room.micError', { error: err?.name || err?.message || '' });
    }
  },
  async toggleCamera() {
    const room = host || guest;
    if (!room) return;
    if (S.cam.on) {
      const track = room.cam;
      await room.setCamera(null);
      track?.stop();
      S.cam.on = false;
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: 24 } }, audio: false });
      await room.setCamera(stream.getVideoTracks()[0]);
      S.cam.on = true;
      S.cam.error = '';
    } catch (err) {
      S.cam.error = err?.name || 'error';
      toast('room.camError', { error: err?.name || err?.message || '' });
    }
  },
  replyTo(id) {
    const msg = S.chat.find((x) => x.id === id);
    if (!msg) return;
    S.replyTo = { id, name: msg.name, text: msg.text.slice(0, 80) };
    S.picker = '';
    $('#chat-input')?.focus();
  },
  cancelReply() {
    S.replyTo = null;
  },
  togglePicker(id) {
    S.picker = S.picker === id ? '' : id;
  },
  react(id, key) {
    const room = host || guest;
    if (!room) return;
    const mine = S.mySlot ?? (host ? 0 : null);
    room.sendReact(id, key, !hasReacted(S, id, key, mine));
    S.picker = '';
  },
  /** "Point at this": the next click on the stage sends a message with that spot. */
  pointAt() {
    const room = host || guest;
    if (!room || !S.stage.live) return;
    S.pointing = stage.pointOnce((x, y) => {
      S.pointing = false;
      const text = S.draft.trim() || t('chat.pointDefault');
      if (room.sendChat(text, { spot: { x, y }, reply: S.replyTo?.id })) {
        S.draft = '';
        S.replyTo = null;
      }
    });
  },
  showSpot(id) {
    const msg = S.chat.find((x) => x.id === id);
    if (msg?.spot) stage.flash(msg.slot, msg.spot.x, msg.spot.y, `${msg.name}: ${msg.text}`.slice(0, 80));
  },
  setNoiseMode(mode) {
    if (!NOISE_MODES.includes(mode)) return;
    S.noise.mode = mode;
    saveSettings();
    act.restartVoice();
  },
  setSensitivity(v) {
    S.noise.sensitivity = Math.max(0, Math.min(100, Number(v) || 0));
    voice.setSensitivity(S.noise.sensitivity / 100);
    saveSettings();
  },
  /** A new noise mode applies at once: the microphone reopens with it. */
  async restartVoice() {
    if (S.noise.testing) {
      act.toggleMicTest();
      await act.toggleMicTest();
    }
    const room = host || guest;
    if (!S.mic.on || !room) return;
    const old = micPipe;
    micPipe = await voice.open();
    await room.setMic(micPipe.track);
    voice.close(old);
    S.noise.active = micPipe.mode;
  },
  async toggleMicTest() {
    if (S.noise.testing) {
      voice.stopTest();
      S.noise.testing = false;
      S.noise.level = 0;
      return;
    }
    try {
      S.noise.testing = true;
      const pipe = await voice.startTest((level) => (S.noise.level = Math.round(level * 100)));
      S.noise.active = S.mic.on ? S.noise.active : pipe.mode;
    } catch (err) {
      S.noise.testing = false;
      toast('room.micError', { error: err?.name || err?.message || '' });
    }
  },
  sendChat() {
    const text = S.draft;
    if (!text.trim()) return;
    if ((host || guest)?.sendChat(text, { reply: S.replyTo?.id })) {
      S.draft = '';
      S.replyTo = null;
    }
    requestAnimationFrame(() => {
      const list = $('#chat-list');
      if (list) list.scrollTop = list.scrollHeight;
    });
  },
  chatKey(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      act.sendChat();
    }
  },
  setPanel(p) {
    S.panel = p;
    if (p === 'chat') S.unread = 0;
  },
  fullscreen() {
    const el = $('#stage');
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else el.requestFullscreen?.().catch(() => {});
  },

  // ---------- settings ----------
  openSettings() {
    S.settingsOpen = true;
  },
  closeSettings() {
    S.settingsOpen = false;
    if (S.noise.testing) act.toggleMicTest();
  },
  setLang(l) {
    if (LANGS.includes(l)) S.lang = l;
    document.documentElement.lang = S.lang === 'pt' ? 'pt-BR' : 'en';
    saveSettings();
  },
  saveTurn() {
    const s = S.settings;
    s.turnError = '';
    try {
      s.turn = parseTurn({ urls: s.turnUrls, username: s.turnUser, credential: s.turnPass });
      s.note = 'settings.saved';
      saveSettings();
    } catch (err) {
      s.turnError = err.message;
    }
  },
  clearTurn() {
    const s = S.settings;
    s.turn = null;
    s.turnUrls = s.turnUser = s.turnPass = '';
    s.turnError = '';
    saveSettings();
  },
  saveBrokers() {
    const list = S.settings.brokersText
      .split(/\s+/)
      .map((x) => x.trim())
      .filter((x) => /^wss?:\/\/[^\s]+$/i.test(x));
    S.settings.brokers = list;
    S.settings.brokersText = list.join('\n');
    S.settings.note = 'settings.saved';
    saveSettings();
  },
  async checkStun() {
    S.stun.state = 'checking';
    const r = await checkStun({ timeout: 5000 });
    S.stun.answered = r.answered.length;
    S.stun.state = r.ok ? 'ok' : 'fail';
  },
  async scan() {
    const { scanWords } = await import('./scan.js');
    const words = await scanWords(t);
    if (words) {
      S.join.words = words.slice(0, 6);
      act.join();
    }
  },
};

V.config.globals.t = t;
V.config.globals.act = act;
V.config.globals.fmtTime = (at) => new Date(at).toLocaleTimeString(S.lang === 'pt' ? 'pt-BR' : 'en', { hour: '2-digit', minute: '2-digit' });

// Dialogs follow the store.
V.effect(() => {
  const d = $('#invite-dialog');
  if (S.inviteOpen && !d.open) d.showModal();
  else if (!S.inviteOpen && d.open) d.close();
});
V.effect(() => {
  const d = $('#settings-dialog');
  if (S.settingsOpen && !d.open) d.showModal();
  else if (!S.settingsOpen && d.open) d.close();
});
$('#invite-dialog').addEventListener('close', () => (S.inviteOpen = false));
$('#settings-dialog').addEventListener('close', () => (S.settingsOpen = false));
V.effect(() => {
  document.documentElement.lang = S.lang === 'pt' ? 'pt-BR' : 'en';
  document.title = S.screen === 'room' ? `tabtango (${S.count}/${MAX_PEOPLE})` : 'tabtango';
});

// Six words from a scanned QR code: app/#w=word-word-... The words are read, then removed from
// the address bar, so the invite never shows up as a link on screen.
const fromLink = wordsFromLink(location.hash);
if (fromLink?.length === 6) {
  S.join.words = fromLink.map((w) => w.toLowerCase());
  history.replaceState(null, '', appUrl());
}

addEventListener('online', () => (S.online = true));
addEventListener('offline', () => (S.online = false));
addEventListener('beforeunload', () => {
  host?.close();
  guest?.close();
});

(async () => {
  try {
    S.canScan = 'BarcodeDetector' in window && (await BarcodeDetector.getSupportedFormats()).includes('qr_code');
  } catch {
    S.canScan = false;
  }
})();
act.checkStun();

if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});

V.start();
document.documentElement.classList.add('is-ready');

// For the browser test and for debugging from the console.
window.tabtango = { S, stage, tiles, voice, host: () => host, guest: () => guest, mic: () => micPipe, ext, act };
