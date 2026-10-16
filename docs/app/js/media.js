// Microphone, tab capture and the hidden audio elements that play other people's sound.

export const canShareTab = () => !!navigator.mediaDevices?.getDisplayMedia;

/**
 * Asks to share a browser tab, with its sound. mode 'pick' prefers a tab and leaves this app's
 * own tab out of the list; mode 'this' offers the tab the app runs in; mode 'screen' also offers
 * windows and whole screens.
 */
export async function captureTab(mode = 'pick') {
  const options = {
    video: { ...(mode === 'screen' ? {} : { displaySurface: 'browser' }), frameRate: { ideal: 30, max: 30 }, width: { max: 1920 }, height: { max: 1080 } },
    audio: { suppressLocalAudioPlayback: false, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    selfBrowserSurface: mode === 'this' ? 'include' : 'exclude',
    surfaceSwitching: 'include',
    systemAudio: 'exclude',
    monitorTypeSurfaces: mode === 'screen' ? 'include' : 'exclude',
  };
  if (mode === 'this') options.preferCurrentTab = true;
  const stream = await navigator.mediaDevices.getDisplayMedia(options);
  const video = stream.getVideoTracks()[0] || null;
  if (video && 'contentHint' in video) video.contentHint = 'detail';
  return { stream, video, audio: stream.getAudioTracks()[0] || null };
}

/** Plays remote audio tracks, one hidden audio element per key. */
export class AudioSinks {
  constructor(root) {
    this.root = root;
    this.els = new Map();
    this.sinkId = '';
    this.slots = new Map(); // key -> seat
    this.levels = new Map(); // seat -> { volume 0..1, muted }
  }

  /** Volume and mute for one person's voice, on this device only. */
  setLevel(slot, { volume, muted } = {}) {
    const cur = this.level(slot);
    this.levels.set(slot, { volume: volume ?? cur.volume, muted: muted ?? cur.muted });
    for (const [key, s] of this.slots) if (s === slot) this.applyLevel(this.els.get(key), slot);
  }

  level(slot) {
    return this.levels.get(slot) || { volume: 1, muted: false };
  }

  applyLevel(el, slot) {
    if (!el || slot == null) return;
    const l = this.level(slot);
    el.volume = Math.max(0, Math.min(1, l.volume));
    el.muted = !!l.muted;
  }

  /** Plays everything on this speaker ('' is the default one), where the browser allows it. */
  setSink(id) {
    this.sinkId = id || '';
    for (const el of this.els.values()) this.applySink(el);
  }

  applySink(el) {
    if (typeof el.setSinkId === 'function') el.setSinkId(this.sinkId).catch(() => {});
  }

  play(key, track, slot = null) {
    let el = this.els.get(key);
    if (!el) {
      el = document.createElement('audio');
      el.autoplay = true;
      el.dataset.key = key;
      this.root.appendChild(el);
      this.els.set(key, el);
      if (this.sinkId) this.applySink(el);
    }
    if (slot !== null) {
      this.slots.set(key, slot);
      this.applyLevel(el, slot);
    }
    const current = el.srcObject?.getAudioTracks?.()[0];
    if (current !== track) el.srcObject = track ? new MediaStream([track]) : null;
    if (track) el.play().catch(() => {});
  }

  stop(key) {
    const el = this.els.get(key);
    if (!el) return;
    el.srcObject = null;
    el.remove();
    this.els.delete(key);
    this.slots.delete(key);
  }

  stopAll() {
    for (const key of [...this.els.keys()]) this.stop(key);
  }
}
