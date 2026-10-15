// Copied from src/ by scripts/sync-core.mjs. Edit the file in src/ instead.
(function (root) {
// The cursor protocol. Pointers travel as tiny binary packets over an unordered, unreliable
// data channel, so a late packet is dropped instead of holding the others back.
//
// Coordinates are normalized to the shared video frame: (0, 0) is its top left corner and
// (1, 1) its bottom right, whatever the size of the screen that shows it. The sender works out
// where the frame sits inside its element (letterboxing included), the receiver does the reverse.
//
// Packet, 9 bytes:
//   0     magic 0x54 ("T")
//   1     slot (0 is the host, 1 to 4 the guests)
//   2..3  sequence number, 16 bit, wraps around
//   4..5  x, 0 to 65535
//   6..7  y, 0 to 65535
//   8     low nibble: kind (1 move, 2 click, 3 leave); bit 4: laser; bit 5: pressed

const MAGIC = 0x54;
const PACKET_BYTES = 9;
const KIND = Object.freeze({ MOVE: 1, CLICK: 2, LEAVE: 3 });
const SEND_HZ = 30;
const SCALE = 65535;

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Where media of mediaW x mediaH sits inside a box with object-fit: contain. */
function fitContain(boxW, boxH, mediaW, mediaH) {
  if (!(boxW > 0 && boxH > 0)) return { left: 0, top: 0, width: 0, height: 0 };
  if (!(mediaW > 0 && mediaH > 0)) return { left: 0, top: 0, width: boxW, height: boxH };
  const scale = Math.min(boxW / mediaW, boxH / mediaH);
  const width = mediaW * scale;
  const height = mediaH * scale;
  return { left: (boxW - width) / 2, top: (boxH - height) / 2, width, height };
}

/**
 * A point in page pixels to normalized frame coordinates.
 * box is the element's bounding rect ({ left, top, width, height }), media the frame size.
 * inside is false when the point is on the letterbox bars or outside the element.
 */
function toNormalized(clientX, clientY, box, mediaW, mediaH) {
  const c = fitContain(box.width, box.height, mediaW, mediaH);
  if (!c.width || !c.height) return { x: 0, y: 0, inside: false };
  const rx = (clientX - box.left - c.left) / c.width;
  const ry = (clientY - box.top - c.top) / c.height;
  const inside = rx >= 0 && rx <= 1 && ry >= 0 && ry <= 1;
  return { x: clamp01(rx), y: clamp01(ry), inside };
}

/** Normalized frame coordinates to pixels inside a box of boxW x boxH. */
function fromNormalized(x, y, boxW, boxH, mediaW, mediaH) {
  const c = fitContain(boxW, boxH, mediaW, mediaH);
  return { left: c.left + clamp01(x) * c.width, top: c.top + clamp01(y) * c.height };
}

const quantize = (v) => Math.round(clamp01(Number(v) || 0) * SCALE);
const dequantize = (n) => n / SCALE;

/** One cursor packet as bytes. */
function encodeCursor({ slot = 0, seq = 0, x = 0, y = 0, kind = KIND.MOVE, laser = false, pressed = false }) {
  const out = new Uint8Array(PACKET_BYTES);
  const qx = quantize(x);
  const qy = quantize(y);
  out[0] = MAGIC;
  out[1] = slot & 0xff;
  out[2] = (seq >> 8) & 0xff;
  out[3] = seq & 0xff;
  out[4] = qx >> 8;
  out[5] = qx & 0xff;
  out[6] = qy >> 8;
  out[7] = qy & 0xff;
  out[8] = (kind & 0x0f) | (laser ? 0x10 : 0) | (pressed ? 0x20 : 0);
  return out;
}

/** Reads a packet. Returns null for anything that is not a well formed cursor packet. */
function decodeCursor(data) {
  const b = data instanceof Uint8Array ? data : data instanceof ArrayBuffer ? new Uint8Array(data) : ArrayBuffer.isView(data) ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength) : null;
  if (!b || b.length !== PACKET_BYTES || b[0] !== MAGIC) return null;
  const kind = b[8] & 0x0f;
  if (kind !== KIND.MOVE && kind !== KIND.CLICK && kind !== KIND.LEAVE) return null;
  return {
    slot: b[1],
    seq: (b[2] << 8) | b[3],
    x: dequantize((b[4] << 8) | b[5]),
    y: dequantize((b[6] << 8) | b[7]),
    kind,
    laser: (b[8] & 0x10) !== 0,
    pressed: (b[8] & 0x20) !== 0,
  };
}

/** Copy of a packet with another slot: the host stamps guest packets before passing them on. */
function withSlot(bytes, slot) {
  const out = new Uint8Array(bytes);
  out[1] = slot & 0xff;
  return out;
}

/** True when 16 bit sequence number a comes after b (serial number arithmetic, wraps). */
function seqNewer(a, b) {
  const d = (a - b) & 0xffff;
  return d !== 0 && d < 0x8000;
}

/**
 * Limits pointer moves to SEND_HZ while never losing the last position: a move that comes too
 * soon is held and sent when the interval is over (trailing edge), and a newer move replaces it.
 * Clicks and leaves go out at once, after any held move, so a click lands where the pointer is.
 * Positions that did not change are not sent again.
 */
class CursorThrottle {
  constructor(send, { hz = SEND_HZ, now = () => performance.now(), setTimer = (fn, ms) => setTimeout(fn, ms), clearTimer = (t) => clearTimeout(t) } = {}) {
    this.send = send;
    this.interval = 1000 / hz;
    this.now = now;
    this.setTimer = setTimer;
    this.clearTimer = clearTimer;
    this.seq = 0;
    this.lastAt = -Infinity;
    this.last = null; // last sent { qx, qy, flags }
    this.pending = null;
    this.timer = null;
    this.sent = 0;
  }

  _emit(p) {
    this.seq = (this.seq + 1) & 0xffff;
    this.lastAt = this.now();
    this.last = { qx: quantize(p.x), qy: quantize(p.y), laser: !!p.laser, pressed: !!p.pressed, kind: p.kind };
    this.sent++;
    this.send({ ...p, seq: this.seq });
  }

  _same(p) {
    const l = this.last;
    return !!l && l.kind === KIND.MOVE && l.qx === quantize(p.x) && l.qy === quantize(p.y) && l.laser === !!p.laser && l.pressed === !!p.pressed;
  }

  move(x, y, { laser = false, pressed = false } = {}) {
    const p = { kind: KIND.MOVE, x, y, laser, pressed };
    if (this._same(p)) {
      this.pending = null;
      return;
    }
    const wait = this.lastAt + this.interval - this.now();
    if (wait <= 0 && !this.timer) {
      this._emit(p);
      return;
    }
    this.pending = p;
    if (!this.timer) this.timer = this.setTimer(() => this._fire(), Math.max(0, wait));
  }

  _fire() {
    this.timer = null;
    const p = this.pending;
    this.pending = null;
    if (p && !this._same(p)) this._emit(p);
  }

  /** Sends the held move now, if there is one. */
  flush() {
    if (this.timer) this.clearTimer(this.timer);
    this.timer = null;
    const p = this.pending;
    this.pending = null;
    if (p && !this._same(p)) this._emit(p);
  }

  click(x, y, { laser = false } = {}) {
    this.flush();
    this._emit({ kind: KIND.CLICK, x, y, laser, pressed: false });
  }

  leave() {
    if (this.timer) this.clearTimer(this.timer);
    this.timer = null;
    this.pending = null;
    if (this.last?.kind === KIND.LEAVE) return;
    this._emit({ kind: KIND.LEAVE, x: 0, y: 0, laser: false, pressed: false });
  }

  dispose() {
    if (this.timer) this.clearTimer(this.timer);
    this.timer = null;
    this.pending = null;
  }
}

/**
 * Smooth motion on the receiving side. Packets arrive about every 33 ms, with jitter, so the
 * cursor is drawn a little in the past (delay) and placed between the two samples around that
 * moment. Older or repeated packets are dropped by sequence number. A long pause between two
 * samples is a jump, not a slow glide. With no samples for staleAfter, the cursor hides.
 */
class CursorInterpolator {
  constructor({ delay = 90, jumpAfter = 400, staleAfter = 4000, keep = 24 } = {}) {
    this.delay = delay;
    this.jumpAfter = jumpAfter;
    this.staleAfter = staleAfter;
    this.keep = keep;
    this.samples = []; // { t, x, y, laser, pressed }
    this.lastSeq = null;
    this.hidden = true;
    this.lastAt = -Infinity;
  }

  /** Feeds a decoded packet received at time t (ms). Returns false when it was dropped. */
  push(p, t) {
    if (this.lastSeq !== null && !seqNewer(p.seq, this.lastSeq)) return false;
    this.lastSeq = p.seq;
    this.lastAt = t;
    if (p.kind === KIND.LEAVE) {
      this.hidden = true;
      this.samples = [];
      return true;
    }
    if (this.hidden) this.samples = []; // reappearing: start where it is, no glide from the old spot
    this.hidden = false;
    this.samples.push({ t, x: p.x, y: p.y, laser: !!p.laser, pressed: !!p.pressed });
    if (this.samples.length > this.keep) this.samples.splice(0, this.samples.length - this.keep);
    return true;
  }

  /** Position to draw at time now: { visible, x, y, laser, pressed }. */
  sample(now) {
    const s = this.samples;
    if (this.hidden || !s.length || now - this.lastAt > this.staleAfter) return { visible: false, x: 0, y: 0, laser: false, pressed: false };
    const t = now - this.delay;
    if (t <= s[0].t) return { visible: true, ...pick(s[0]) };
    const last = s[s.length - 1];
    if (t >= last.t) return { visible: true, ...pick(last) };
    let i = s.length - 1;
    while (i > 0 && s[i - 1].t > t) i--;
    const a = s[i - 1];
    const b = s[i];
    if (b.t - a.t > this.jumpAfter) return { visible: true, ...pick(a) };
    const k = (t - a.t) / (b.t - a.t || 1);
    return { visible: true, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, laser: b.laser, pressed: b.pressed };
  }
}

const pick = (s) => ({ x: s.x, y: s.y, laser: s.laser, pressed: s.pressed });

/** The fading tail of a laser pointer: recent points with an opacity from 1 down to 0. */
class LaserTrail {
  constructor({ life = 650, max = 48 } = {}) {
    this.life = life;
    this.max = max;
    this.points = [];
  }

  add(x, y, t) {
    const last = this.points[this.points.length - 1];
    if (last && last.x === x && last.y === y) {
      last.t = t;
      return;
    }
    this.points.push({ x, y, t });
    if (this.points.length > this.max) this.points.shift();
  }

  /** Live points at time now, oldest first, each with alpha in (0, 1]. */
  visible(now) {
    this.points = this.points.filter((p) => now - p.t < this.life);
    return this.points.map((p) => ({ x: p.x, y: p.y, alpha: 1 - (now - p.t) / this.life }));
  }

  clear() {
    this.points = [];
  }
}

/** Muted, distinct cursor colors, one per seat. Seat 0 is the host. */
const SEAT_COLORS = Object.freeze(['#9fb8c8', '#7fb2a8', '#c7a0a8', '#b8ad8a', '#a59cc4']);
const colorForSlot = (slot) => SEAT_COLORS[((slot % SEAT_COLORS.length) + SEAT_COLORS.length) % SEAT_COLORS.length];

/**
 * Where a name label goes next to a cursor so it stays on screen: to the right and below by
 * default, flipped left near the right edge and above near the bottom edge.
 */
function labelPlacement(left, top, boxW, boxH, labelW, labelH, gap = 14) {
  const flipX = left + gap + labelW > boxW;
  const flipY = top + gap + labelH > boxH;
  return {
    left: flipX ? Math.max(0, left - gap - labelW) : left + gap,
    top: flipY ? Math.max(0, top - gap - labelH) : top + gap,
    flipX,
    flipY,
  };
}

root.tabtangoCursor = { MAGIC, PACKET_BYTES, KIND, SEND_HZ, SCALE, fitContain, toNormalized, fromNormalized, quantize, dequantize, encodeCursor, decodeCursor, withSlot, seqNewer, CursorThrottle, CursorInterpolator, LaserTrail, SEAT_COLORS, colorForSlot, labelPlacement };
})(globalThis);
