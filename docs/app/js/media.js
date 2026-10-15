// Microphone, tab capture and the hidden audio elements that play other people's sound.

export const canShareTab = () => !!navigator.mediaDevices?.getDisplayMedia;

/**
 * Asks to share a browser tab, with its sound. mode 'pick' prefers a tab and leaves this app's
 * own tab out of the list; mode 'this' offers the tab the app runs in.
 */
export async function captureTab(mode = 'pick') {
  const options = {
    video: { displaySurface: 'browser', frameRate: { ideal: 30, max: 30 }, width: { max: 1920 }, height: { max: 1080 } },
    audio: { suppressLocalAudioPlayback: false, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    selfBrowserSurface: mode === 'this' ? 'include' : 'exclude',
    surfaceSwitching: 'include',
    systemAudio: 'exclude',
    monitorTypeSurfaces: 'exclude',
  };
  if (mode === 'this') options.preferCurrentTab = true;
  const stream = await navigator.mediaDevices.getDisplayMedia(options);
  const video = stream.getVideoTracks()[0] || null;
  if (video && 'contentHint' in video) video.contentHint = 'detail';
  return { stream, video, audio: stream.getAudioTracks()[0] || null };
}

export async function getMic() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
  return stream.getAudioTracks()[0];
}

/** Plays remote audio tracks, one hidden audio element per key. */
export class AudioSinks {
  constructor(root) {
    this.root = root;
    this.els = new Map();
  }

  play(key, track) {
    let el = this.els.get(key);
    if (!el) {
      el = document.createElement('audio');
      el.autoplay = true;
      el.dataset.key = key;
      this.root.appendChild(el);
      this.els.set(key, el);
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
  }

  stopAll() {
    for (const key of [...this.els.keys()]) this.stop(key);
  }
}
