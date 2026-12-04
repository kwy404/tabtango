// tabtango app entry. The interface is declared in index.html with Voodoo.js directives that read
// one reactive store ($store.tt) and call the actions below (act.*). Rooms, media and cursors
// live in host.js, guest.js and stage.js; nothing here talks to a server of ours.

import { defineControls, nameSelectTriggers } from './controls.js?v=236806b4a3';
import { checkStun, STUN_SERVERS, buildIceServers, parseTurn } from '../core/ice.js?v=236806b4a3';
import { MAX_PEOPLE, cleanName } from '../core/room.js?v=236806b4a3';
import { resolvePhrase, resolveWord, splitPhrase, wordsFromLink } from '../core/words.js?v=236806b4a3';
import { ExtensionClient } from './ext.js?v=236806b4a3';
import { GuestRoom } from './guest.js?v=236806b4a3';
import { HostRoom } from './host.js?v=236806b4a3';
import { HTML_LANG, LANGS, LANG_NAMES, pickLanguage, translate } from './i18n.js?v=236806b4a3';
import { hasReacted } from './chat.js?v=236806b4a3';
import { AudioSinks, canShareTab } from './media.js?v=236806b4a3';
import { ContextMenu, attachContextMenus } from './menu.js?v=236806b4a3';
import { Stage } from './stage.js?v=236806b4a3';
import { Tiles } from './tiles.js?v=236806b4a3';
import { NOISE_MODES, VoiceChain } from './voice.js?v=236806b4a3';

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
    localStorage.setItem(KEY, JSON.stringify({ lang: S.lang, name: S.name, turn: S.settings.turn, brokers: S.settings.brokers, dropQuery: S.dropQuery, noiseMode: S.noise.mode, sensitivity: S.noise.sensitivity, micId: S.devices.micId, camId: S.devices.camId, speakerId: S.devices.speakerId }));
  } catch {}
}

const blankInvite = () => ({ status: 'idle', words: [], qr: '', link: '', copied: false, expires: 0, left: '', relays: 0, total: 0, error: '' });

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
  // Device pickers. An empty id means the system default.
  devices: {
    mics: [],
    cams: [],
    speakers: [],
    micId: typeof saved.micId === 'string' ? saved.micId : '',
    camId: typeof saved.camId === 'string' ? saved.camId : '',
    speakerId: typeof saved.speakerId === 'string' ? saved.speakerId : '',
    canPickSpeaker: typeof HTMLMediaElement !== 'undefined' && 'setSinkId' in HTMLMediaElement.prototype,
  },
  noise: { mode: NOISE_MODES.includes(saved.noiseMode) ? saved.noiseMode : 'strong', sensitivity: Number.isFinite(saved.sensitivity) ? saved.sensitivity : 50, active: '', testing: false, level: 0, gate: false },
  replyTo: null,
  pointing: false,
  following: null, // the seat whose pointer this view follows
  levels: {}, // seat -> { volume, muted }: other people's voices, on this device only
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
const voice = new VoiceChain(() => ({ noiseMode: S.noise.mode, sensitivity: S.noise.sensitivity / 100, micId: S.devices.micId }));
if (S.devices.speakerId) sinks.setSink(S.devices.speakerId);

/** The camera, from the picked device when it is still there, else the default one. */
async function openCamera() {
  const video = { width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: 24 } };
  const id = S.devices.camId;
  try {
    return await navigator.mediaDevices.getUserMedia({ video: id ? { ...video, deviceId: { exact: id } } : video, audio: false });
  } catch (err) {
    if (!id || (err?.name !== 'OverconstrainedError' && err?.name !== 'NotFoundError')) throw err;
    return navigator.mediaDevices.getUserMedia({ video, audio: false });
  }
}

/** Lists microphones, cameras and speakers. Names show once the browser has been allowed one. */
async function listDevices() {
  let all = [];
  try {
    all = await navigator.mediaDevices.enumerateDevices();
  } catch {}
  const pick = (kind, word) =>
    all
      .filter((d) => d.kind === kind && d.deviceId && d.deviceId !== 'default' && d.deviceId !== 'communications')
      .map((d, i) => ({ id: d.deviceId, label: d.label || `${word} ${i + 1}` }));
  S.devices.mics = pick('audioinput', t('settings.mic'));
  S.devices.cams = pick('videoinput', t('settings.camera'));
  S.devices.speakers = pick('audiooutput', t('settings.speaker'));
}
navigator.mediaDevices?.addEventListener?.('devicechange', () => listDevices());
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
  S.following = null;
  stage.follow(null);
  S.levels = {};
  sinks.levels.clear();
  menu.close(false);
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

  /**
   * Spreads pasted text over the six boxes: an invite link, a phrase, or a share text with a label.
   * Phone keyboards paste through an input event with no paste event, so both handlers use it.
   */
  spread(i, text) {
    let parts = wordsFromLink(text) || splitPhrase(text);
    if (parts.length < 2) return false;
    if (parts.length > 6) {
      const known = parts.filter((p) => resolveWord(p)?.how === 'exact');
      if (known.length >= 6) parts = known.slice(-6);
    }
    const start = parts.length >= 6 ? 0 : i;
    S.join.words[i] = '';
    parts.slice(0, 6 - start).forEach((p, k) => (S.join.words[start + k] = p.toLowerCase()));
    S.join.status = 'idle';
    for (let k = 0; k < 6; k++) {
      const box = document.getElementById(`word-${k}`);
      if (box) box.value = S.join.words[k];
    }
    const next = S.join.words.findIndex((w) => !resolveWord(w));
    document.getElementById(`word-${next < 0 ? 5 : next}`)?.focus();
    if (next < 0) act.join();
    return true;
  },

  wordPaste(i, e) {
    if (act.spread(i, e.clipboardData?.getData('text') ?? '')) e.preventDefault();
  },

  wordInput(i, e) {
    const value = e.target.value;
    if (/[^A-Za-z\u00c0-\u024f]/.test(value.trim()) && act.spread(i, value)) return;
    S.join.words[i] = value;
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
  async copyInvite() {
    const link = S.invite.link;
    if (!link) return;
    let done = false;
    try {
      await navigator.clipboard.writeText(link);
      done = true;
    } catch {
      const box = $('#invite-link');
      box?.select();
      try {
        done = document.execCommand('copy');
      } catch {}
    }
    S.invite.copied = done;
    toast(done ? 'invite.copied' : 'invite.copyFailed');
    if (done) setTimeout(() => (S.invite.copied = false), 2500);
  },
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
    // The switch also lets the native change event through, which carries no boolean.
    if (typeof on !== 'boolean') return;
    S.dropQuery = on;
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
      listDevices();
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
      const stream = await openCamera();
      await room.setCamera(stream.getVideoTracks()[0]);
      S.cam.on = true;
      S.cam.error = '';
      listDevices();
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
  /** "Point here" from the menu: a message with that spot, flashed on every screen. */
  pointHere(x, y) {
    const room = host || guest;
    if (!room || !S.stage.live) return;
    const text = S.draft.trim() || t('chat.pointDefault');
    if (room.sendChat(text, { spot: { x, y }, reply: S.replyTo?.id })) {
      S.draft = '';
      S.replyTo = null;
    }
  },
  follow(slot) {
    S.following = slot ?? null;
    stage.follow(S.following);
    const p = S.people.find((x) => x.slot === S.following);
    if (p) toast('menu.followingNow', { name: p.name });
  },
  setVolume(slot, volume) {
    sinks.setLevel(slot, { volume });
    S.levels[slot] = { ...sinks.level(slot) };
  },
  toggleLocalMute(slot) {
    sinks.setLevel(slot, { muted: !sinks.level(slot).muted });
    S.levels[slot] = { ...sinks.level(slot) };
  },
  makeDriver(slot) {
    host?.setDriver(slot);
  },
  async copyText(text, doneKey) {
    try {
      await navigator.clipboard.writeText(text);
      toast(doneKey);
    } catch {
      toast('invite.copyFailed');
    }
  },
  showSpot(id) {
    const msg = S.chat.find((x) => x.id === id);
    if (msg?.spot) stage.flash(msg.slot, msg.spot.x, msg.spot.y, `${msg.name}: ${msg.text}`.slice(0, 80));
  },
  /** A new microphone applies at once: it reopens through the same noise suppression. */
  async setMicDevice(id) {
    S.devices.micId = String(id || '');
    saveSettings();
    try {
      await act.restartVoice();
    } catch (err) {
      toast('room.micError', { error: err?.name || err?.message || '' });
    }
  },
  /** A new camera replaces the old one on every connection, with nothing renegotiated. */
  async setCamDevice(id) {
    S.devices.camId = String(id || '');
    saveSettings();
    const room = host || guest;
    if (!S.cam.on || !room) return;
    try {
      const old = room.cam;
      const stream = await openCamera();
      await room.setCamera(stream.getVideoTracks()[0]);
      old?.stop();
    } catch (err) {
      toast('room.camError', { error: err?.name || err?.message || '' });
    }
  },
  setSpeakerDevice(id) {
    S.devices.speakerId = String(id || '');
    saveSettings();
    sinks.setSink(S.devices.speakerId);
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
    listDevices();
  },
  closeSettings() {
    S.settingsOpen = false;
    if (S.noise.testing) act.toggleMicTest();
  },
  setLang(l) {
    if (LANGS.includes(l)) S.lang = l;
    document.documentElement.lang = HTML_LANG[S.lang] || 'en';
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
    const { scanWords } = await import('./scan.js?v=236806b4a3');
    const words = await scanWords(t);
    if (words) {
      S.join.words = words.slice(0, 6);
      act.join();
    }
  },
};

// Options for the ready-made v-select components. An empty value means nothing chosen there, but
// "" is a real choice for a device (the system default), so devices travel as "d:<id>".
V.config.globals.langOptions = LANGS.map((code) => ({ value: code, label: LANG_NAMES[code] || code }));
V.config.globals.deviceOptions = (list, fallback) => [{ value: 'd:', label: fallback }, ...(list || []).map((d) => ({ value: `d:${d.id}`, label: d.label }))];
V.config.globals.deviceValue = (id) => `d:${id || ''}`;
V.config.globals.fromDevice = (v) => String(v ?? '').replace(/^d:/, '');
V.config.globals.t = t;
V.config.globals.act = act;
V.config.globals.fmtTime = (at) => new Date(at).toLocaleTimeString(HTML_LANG[S.lang] || 'en', { hour: '2-digit', minute: '2-digit' });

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
// The Japanese fonts load only for people who use the app in Japanese.
const JA_FONTS = 'https://fonts.googleapis.com/css2?family=Zen+Antique&family=Zen+Maru+Gothic:wght@400;500;700&display=swap';
function loadJapaneseFonts() {
  if (document.querySelector('link[data-ja-fonts]')) return;
  const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: JA_FONTS });
  link.dataset.jaFonts = '';
  document.head.append(link);
}
V.effect(() => {
  if (S.lang === 'ja') loadJapaneseFonts();
  document.documentElement.lang = HTML_LANG[S.lang] || 'en';
  document.title = S.screen === 'room' ? `tabtango (${S.count}/${MAX_PEOPLE})` : 'tabtango';
});

// An invite link or a scanned QR code: app/#join=word-word-... The words are read from the hash
// (never sent to any server), cleared from the address bar, and the guest goes straight in.
const fromLink = wordsFromLink(location.hash);
if (fromLink) history.replaceState(null, '', appUrl());
const joinFromLink = fromLink?.length === 6;
if (joinFromLink) S.join.words = fromLink.map((w) => w.toLowerCase());
addEventListener('hashchange', () => {
  const words = wordsFromLink(location.hash);
  if (!words) return;
  history.replaceState(null, '', appUrl());
  if (words.length === 6 && S.screen === 'home') {
    S.join.words = words.map((w) => w.toLowerCase());
    act.join();
  }
});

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

// ---------- context menus ----------
const menu = new ContextMenu();
const others = () => S.people.filter((p) => !p.me);
const pageLink = () => S.ext.url || S.pages[0]?.href || '';
const REACTION_KEYS = ['heart', 'laugh', 'clap', 'wow', 'up', 'rose'];

function stageMenu(at) {
  const spot = S.stage.live ? (at ? stage.pointAt(at.x, at.y) : { x: 0.5, y: 0.5 }) : null;
  const near = at ? stage.seatNear(at.x, at.y) : null;
  const nearPerson = S.people.find((p) => p.slot === near);
  const follow = nearPerson
    ? { label: t('menu.followName', { name: nearPerson.name }), icon: 'i-follow', action: () => act.follow(nearPerson.slot) }
    : { label: t('menu.follow'), icon: 'i-follow', disabled: !others().length, items: others().map((p) => ({ label: p.name, radio: true, checked: S.following === p.slot, action: () => act.follow(p.slot) })) };
  return {
    label: t('menu.stage'),
    items: [
      { label: t('menu.pointHere'), icon: 'i-point', disabled: !spot, action: () => act.pointHere(spot.x, spot.y) },
      follow,
      { label: t('menu.stopFollow'), icon: 'i-x', disabled: S.following === null, action: () => act.follow(null) },
      { separator: true },
      { label: t('menu.copyPage'), icon: 'i-copy', disabled: !pageLink(), action: () => act.copyText(pageLink(), 'menu.copiedPage') },
    ],
  };
}

function personMenu(slot) {
  const p = S.people.find((x) => x.slot === slot);
  if (!p) return null;
  const level = sinks.level(slot);
  const vol = Math.round(level.volume * 100);
  return {
    label: t('menu.person', { name: p.name }),
    items: [
      { label: t('menu.volume'), icon: 'i-volume', disabled: p.me, items: [100, 75, 50, 25].map((v) => ({ label: `${v}%`, radio: true, checked: vol === v, action: () => act.setVolume(slot, v / 100) })) },
      { label: t('menu.muteLocal'), checked: level.muted, disabled: p.me, action: () => act.toggleLocalMute(slot) },
      { label: t('menu.follow'), checked: S.following === slot, disabled: p.me, action: () => act.follow(S.following === slot ? null : slot) },
      { separator: true },
      { label: S.role === 'host' ? t('menu.makeDriver') : t('menu.driverHostOnly'), checked: !!p.driver, disabled: S.role !== 'host', action: () => act.makeDriver(slot) },
    ],
  };
}

function messageMenu(id) {
  const msg = S.chat.find((x) => x.id === id);
  if (!msg) return null;
  const mine = S.mySlot ?? (host ? 0 : null);
  return {
    label: t('menu.message'),
    items: [
      { label: t('menu.copy'), icon: 'i-copy', action: () => act.copyText(msg.text, 'menu.copiedText') },
      { label: t('chat.reply'), icon: 'i-reply', action: () => act.replyTo(id) },
      { label: t('chat.react'), icon: 'i-react', items: REACTION_KEYS.map((k) => ({ label: t(`chat.reaction.${k}`), icon: `r-${k}`, checked: hasReacted(S, id, k, mine), action: () => act.react(id, k) })) },
    ],
  };
}

attachContextMenus($('main'), menu, (target, at) => {
  if (S.screen !== 'room') return null;
  const msg = target.closest('.msg[data-id]');
  if (msg) return { ...messageMenu(msg.dataset.id), anchor: msg, focus: msg };
  const person = target.closest('#people li[data-slot]');
  if (person) return { ...personMenu(Number(person.dataset.slot)), anchor: person, focus: person };
  const layer = target.closest('#stage .layer');
  if (layer) return { ...stageMenu(at), anchor: layer, focus: layer };
  return null;
});

// Everyone hears about a new driver.
let lastDriver = null;
V.effect(() => {
  const d = S.people.find((p) => p.driver);
  const slot = d ? d.slot : null;
  if (slot === lastDriver) return;
  const had = lastDriver !== null;
  lastDriver = slot;
  if (d) toast('menu.driverNow', { name: d.me ? t('room.you') : d.name });
  else if (had) toast('menu.noDriver');
});

// The ready-made controls read the store and the helpers above the moment they are in the page,
// so they wait in <template data-late> until everything exists.
for (const tpl of document.querySelectorAll('template[data-late]')) tpl.replaceWith(tpl.content);
defineControls(V);
V.start();
nameSelectTriggers();
document.documentElement.classList.add('is-ready');
if (joinFromLink) act.join();

// For the browser test and for debugging from the console.
window.tabtango = { S, stage, tiles, voice, sinks, menu, host: () => host, guest: () => guest, mic: () => micPipe, ext, act, listDevices };
