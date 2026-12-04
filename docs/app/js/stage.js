// The stage: the shared tab's video with the pointer layer on top. The layer draws everyone's
// cursors (smoothed by CursorInterpolator), name labels, click ripples and laser trails, and
// turns this person's pointer or finger into normalized cursor packets.

import { CursorInterpolator, CursorThrottle, KIND, LaserTrail, colorForSlot, fromNormalized, labelPlacement, toNormalized } from '../core/cursor.js?v=236806b4a3';

const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 2.5 19.5 12l-7 1.6L9 20.5z" stroke-width="1.5" stroke-linejoin="round"/></svg>';
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Stage {
  /** root holds a <video> and a .layer element. */
  constructor(root) {
    this.root = root;
    this.video = root.querySelector('video');
    this.layer = root.querySelector('.layer');
    this.canvas = root.querySelector('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.seats = new Map();
    this.names = new Map();
    this.mySlot = null;
    this.raf = 0;
    this.stats = { packets: 0, clicks: 0, ripples: 0, drawn: 0 };
    this.tool = 'pointer';
    this.following = null; // a seat whose pointer the view follows, zoomed in
    this.view = null;
    this.driver = null;
    this.sendPacket = null;
    this.throttle = new CursorThrottle((p) => this.sendPacket?.(p));
    this.input();
    new ResizeObserver(() => this.schedule()).observe(this.layer);
    this.video.addEventListener('resize', () => this.onSize?.(this.size()));
  }

  size() {
    return { w: this.video.videoWidth || 0, h: this.video.videoHeight || 0 };
  }

  setStream(stream, { muted = true } = {}) {
    if (this.video.srcObject !== stream) this.video.srcObject = stream;
    this.video.muted = muted;
    if (stream) this.video.play().catch(() => {});
  }

  /** The stage size in its own pixels, not counting the follow zoom. */
  box() {
    return { width: this.layer.offsetWidth, height: this.layer.offsetHeight };
  }

  /** people: [{ slot, name, driver }] */
  setPeople(people) {
    this.names = new Map(people.map((p) => [p.slot, p.name]));
    this.driver = people.find((p) => p.driver)?.slot ?? null;
    for (const [slot, s] of this.seats) s.el.classList.toggle('is-driver', slot === this.driver);
    if (this.following !== null && !this.names.has(this.following)) this.follow(null);
    for (const [slot, s] of this.seats) {
      if (!this.names.has(slot)) {
        s.el.remove();
        this.seats.delete(slot);
      } else {
        s.label.textContent = this.names.get(slot);
      }
    }
  }

  seat(slot) {
    let s = this.seats.get(slot);
    if (s) return s;
    const el = document.createElement('div');
    el.className = 'cursor is-hidden';
    el.dataset.slot = String(slot);
    el.style.setProperty('--c', colorForSlot(slot));
    el.classList.toggle('is-driver', slot === this.driver);
    el.innerHTML = `${ARROW}<span class="cursor-name"></span>`;
    const label = el.querySelector('.cursor-name');
    label.textContent = this.names.get(slot) || '';
    this.layer.appendChild(el);
    s = { el, label, ip: new CursorInterpolator(), trail: new LaserTrail(), x: 0, y: 0, visible: false };
    this.seats.set(slot, s);
    return s;
  }

  /** A decoded packet from someone else. */
  push(p) {
    if (p.slot === this.mySlot) return;
    this.stats.packets++;
    const s = this.seat(p.slot);
    if (s.ip.push(p, performance.now()) && p.kind === KIND.CLICK) {
      this.stats.clicks++;
      this.ripple(p.slot, p.x, p.y);
    }
    this.schedule();
  }

  /** This person's own pointer, drawn at once (touch screens have no visible cursor). */
  showOwn(x, y, visible) {
    if (this.mySlot === null) return;
    const s = this.seat(this.mySlot);
    s.own = { x, y, visible };
    this.schedule();
  }

  ripple(slot, x, y) {
    const box = this.box();
    const { w, h } = this.size();
    const at = fromNormalized(x, y, box.width, box.height, w, h);
    const el = document.createElement('span');
    el.className = 'ripple';
    el.dataset.slot = String(slot);
    el.style.cssText = `left:${at.left}px;top:${at.top}px;--c:${colorForSlot(slot)}`;
    this.layer.appendChild(el);
    this.stats.ripples++;
    setTimeout(() => el.remove(), reduced() ? 300 : 800);
  }

  /** "Point at this": a pulsing marker with a short label that stays a few seconds. */
  flash(slot, x, y, label = '') {
    const box = this.box();
    const { w, h } = this.size();
    const at = fromNormalized(x, y, box.width, box.height, w, h);
    const el = document.createElement('div');
    el.className = 'flash';
    el.dataset.slot = String(slot);
    el.style.cssText = `left:${at.left}px;top:${at.top}px;--c:${colorForSlot(slot)}`;
    el.innerHTML = '<i></i><i></i><span></span>';
    el.querySelector('span').textContent = label;
    if (at.left > box.width - 160) el.classList.add('flip');
    this.layer.appendChild(el);
    this.stats.flashes = (this.stats.flashes || 0) + 1;
    setTimeout(() => el.remove(), 3200);
  }

  clear() {
    for (const s of this.seats.values()) s.el.remove();
    this.seats.clear();
    this.schedule();
  }

  schedule() {
    if (!this.raf) this.raf = requestAnimationFrame(() => this.frame());
  }

  frame() {
    this.raf = 0;
    const now = performance.now();
    const box = this.box();
    const { w, h } = this.size();
    const dpr = devicePixelRatio || 1;
    const cw = Math.round(box.width * dpr);
    const ch = Math.round(box.height * dpr);
    if (this.canvas.width !== cw || this.canvas.height !== ch) {
      this.canvas.width = cw;
      this.canvas.height = ch;
    }
    const ctx = this.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, box.width, box.height);
    let active = false;
    for (const [slot, s] of this.seats) {
      const p = s.own ? { ...s.own, laser: this.tool === 'laser', pressed: false } : s.ip.sample(now);
      if (p.visible) {
        const at = fromNormalized(p.x, p.y, box.width, box.height, w, h);
        s.el.style.transform = `translate(${at.left}px, ${at.top}px)`;
        const lw = s.label.offsetWidth || 60;
        const lh = s.label.offsetHeight || 20;
        const pl = labelPlacement(at.left, at.top, box.width, box.height, lw, lh);
        s.label.style.transform = `translate(${pl.left - at.left}px, ${pl.top - at.top}px)`;
        s.x = p.x;
        s.y = p.y;
        if (p.laser && !reduced()) s.trail.add(at.left, at.top, now);
        this.stats.drawn++;
        active = active || !s.own;
      }
      s.visible = p.visible;
      s.el.classList.toggle('is-hidden', !p.visible);
      s.el.classList.toggle('is-pressed', !!(p.visible && p.pressed));
      s.el.classList.toggle('is-laser', !!(p.visible && p.laser));
      const pts = s.trail.visible(now);
      if (pts.length > 1) {
        active = true;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = colorForSlot(slot);
        for (let i = 1; i < pts.length; i++) {
          ctx.globalAlpha = pts[i].alpha * 0.8;
          ctx.lineWidth = 1.5 + 3.5 * pts[i].alpha;
          ctx.beginPath();
          ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
          ctx.lineTo(pts[i].x, pts[i].y);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    }
    if (this.following !== null) {
      this.followFrame(box, w, h);
      active = true;
    }
    if (active) this.schedule();
  }

  /** Follows a person's pointer: the view zooms in and glides to keep it in the middle. */
  follow(slot) {
    this.following = slot ?? null;
    if (this.following === null) {
      this.view = null;
      this.root.classList.remove('is-following');
      this.root.style.removeProperty('--follow');
    } else this.root.classList.add('is-following');
    this.schedule();
  }

  followFrame(box, w, h) {
    const s = this.seats.get(this.following);
    const zoom = 2;
    let target = this.view ? { x: this.view.x, y: this.view.y } : { x: -box.width / 2, y: -box.height / 2 };
    if (s?.visible) {
      const at = fromNormalized(s.x, s.y, box.width, box.height, w, h);
      target = { x: box.width / 2 - zoom * at.left, y: box.height / 2 - zoom * at.top };
    }
    target.x = Math.min(0, Math.max(box.width - zoom * box.width, target.x));
    target.y = Math.min(0, Math.max(box.height - zoom * box.height, target.y));
    const k = this.view && !reduced() ? 0.18 : 1;
    this.view = this.view ? { x: this.view.x + (target.x - this.view.x) * k, y: this.view.y + (target.y - this.view.y) * k } : target;
    this.root.style.setProperty('--follow', `translate(${this.view.x.toFixed(1)}px, ${this.view.y.toFixed(1)}px) scale(${zoom})`);
  }

  /** Normalized frame point under a window point, or null outside the picture. */
  pointAt(clientX, clientY) {
    const p = this.point({ clientX, clientY });
    return p.inside ? p : null;
  }

  /** The seat whose pointer is closest to a window point, within 40 pixels. */
  seatNear(clientX, clientY) {
    const r = this.layer.getBoundingClientRect();
    const scale = r.width / (this.layer.offsetWidth || 1);
    const box = this.box();
    const { w, h } = this.size();
    let best = null;
    for (const [slot, s] of this.seats) {
      if (!s.visible || slot === this.mySlot) continue;
      const at = fromNormalized(s.x, s.y, box.width, box.height, w, h);
      const d = Math.hypot(r.left + at.left * scale - clientX, r.top + at.top * scale - clientY);
      if (d < 40 && (!best || d < best.d)) best = { slot, d };
    }
    return best?.slot ?? null;
  }

  /** Where a pointer event lands on the frame. */
  point(e) {
    const { w, h } = this.size();
    return toNormalized(e.clientX, e.clientY, this.layer.getBoundingClientRect(), w, h);
  }

  input() {
    const L = this.layer;
    let down = null;
    let touchTimer = 0;
    const ok = () => this.tool !== 'hidden' && this.sendPacket && this.size().w > 0;
    const opts = () => ({ laser: this.tool === 'laser', pressed: !!down });

    L.addEventListener('pointerdown', (e) => {
      if (!ok() || e.button !== 0) return; // a right click opens the menu, it is not a click
      const p = this.point(e);
      if (!p.inside) return;
      down = { x: e.clientX, y: e.clientY, at: performance.now(), touch: e.pointerType !== 'mouse' };
      clearTimeout(touchTimer);
      try {
        L.setPointerCapture(e.pointerId);
      } catch {}
      this.throttle.move(p.x, p.y, opts());
      if (down.touch) this.showOwn(p.x, p.y, true);
    });

    L.addEventListener('pointermove', (e) => {
      if (!ok()) return;
      if (e.pointerType !== 'mouse' && !down) return; // a finger only points while it touches
      const p = this.point(e);
      if (!p.inside && !down) {
        this.throttle.leave();
        return;
      }
      this.throttle.move(p.x, p.y, opts());
      if (e.pointerType !== 'mouse') this.showOwn(p.x, p.y, true);
    });

    const up = (e) => {
      if (!down) return;
      const d = down;
      down = null;
      if (!ok()) return;
      const p = this.point(e);
      const still = Math.hypot(e.clientX - d.x, e.clientY - d.y) < 10 && performance.now() - d.at < 500;
      if (still && p.inside && this.onPoint) {
        // Point mode: the click becomes a "point at this" message instead of a ripple.
        const done = this.onPoint;
        this.onPoint = null;
        this.layer.classList.remove('is-pointing');
        done(p.x, p.y);
      } else if (still && p.inside) {
        this.throttle.click(p.x, p.y, { laser: this.tool === 'laser' });
        this.ripple(this.mySlot ?? 0, p.x, p.y);
      } else this.throttle.move(p.x, p.y, opts());
      if (d.touch) {
        // Keep a finger's pointer up for a moment so others can see where it pointed.
        touchTimer = setTimeout(() => {
          this.throttle.leave();
          this.showOwn(0, 0, false);
        }, 2500);
      }
    };
    L.addEventListener('pointerup', up);
    L.addEventListener('pointercancel', () => {
      down = null;
      this.throttle.leave();
    });
    L.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'mouse' && !down) this.throttle.leave();
    });
  }

  /** The next click on the stage calls fn(x, y). Calling it again cancels. */
  pointOnce(fn) {
    this.onPoint = this.onPoint ? null : fn;
    this.layer.classList.toggle('is-pointing', !!this.onPoint);
    return !!this.onPoint;
  }

  setTool(tool) {
    this.tool = tool;
    this.layer.dataset.tool = tool;
    if (tool === 'hidden') {
      this.throttle.leave();
      this.showOwn(0, 0, false);
    }
  }
}
