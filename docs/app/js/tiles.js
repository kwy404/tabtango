// Camera tiles: one small video per person whose camera is on, with a name tag in their seat
// color. Your own tile is mirrored, like a mirror. The container is left alone by Voodoo.js.

import { colorForSlot } from '../core/cursor.js?v=236806b4a3';

export class Tiles {
  constructor(root) {
    this.root = root;
    this.tiles = new Map(); // slot -> { el, video, label }
  }

  /** Shows or updates a tile. track: a video MediaStreamTrack, or null to remove the tile. */
  set(slot, { track, name, mirror = false }) {
    if (!track) return this.remove(slot);
    let t = this.tiles.get(slot);
    if (!t) {
      const el = document.createElement('figure');
      el.className = 'tile';
      el.dataset.slot = String(slot);
      el.style.setProperty('--c', colorForSlot(slot));
      const video = document.createElement('video');
      video.autoplay = true;
      video.muted = true;
      video.playsInline = true;
      const label = document.createElement('figcaption');
      el.append(video, label);
      this.root.append(el);
      t = { el, video, label };
      this.tiles.set(slot, t);
      [...this.tiles.entries()].sort((a, b) => a[0] - b[0]).forEach(([, x]) => this.root.append(x.el));
    }
    t.label.textContent = name || '';
    t.el.classList.toggle('mirror', mirror);
    const current = t.video.srcObject?.getVideoTracks?.()[0];
    if (current !== track) {
      t.video.srcObject = new MediaStream([track]);
      t.video.play().catch(() => {});
    }
    this.root.hidden = this.tiles.size === 0;
  }

  remove(slot) {
    const t = this.tiles.get(slot);
    if (!t) return;
    t.video.srcObject = null;
    t.el.remove();
    this.tiles.delete(slot);
    this.root.hidden = this.tiles.size === 0;
  }

  clear() {
    for (const slot of [...this.tiles.keys()]) this.remove(slot);
  }

  /** For the browser test: which tiles show moving video. */
  state() {
    return [...this.tiles.entries()].map(([slot, t]) => ({ slot, width: t.video.videoWidth, name: t.label.textContent }));
  }
}
