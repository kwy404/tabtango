import { describe, expect, it } from 'vitest';
import {
  CursorInterpolator,
  CursorThrottle,
  KIND,
  LaserTrail,
  PACKET_BYTES,
  SEAT_COLORS,
  colorForSlot,
  decodeCursor,
  dequantize,
  encodeCursor,
  fitContain,
  fromNormalized,
  labelPlacement,
  quantize,
  seqNewer,
  toNormalized,
  withSlot,
} from '../src/cursor.js';

// A fake clock with timers, so the throttle runs on exact milliseconds.
function clock() {
  let now = 0;
  let timers = [];
  return {
    now: () => now,
    setTimer: (fn, ms) => {
      const t = { at: now + ms, fn };
      timers.push(t);
      return t;
    },
    clearTimer: (t) => (timers = timers.filter((x) => x !== t)),
    advance(ms) {
      const end = now + ms;
      for (;;) {
        timers.sort((a, b) => a.at - b.at);
        const next = timers[0];
        if (!next || next.at > end) break;
        timers.shift();
        now = next.at;
        next.fn();
      }
      now = end;
    },
    pending: () => timers.length,
  };
}

describe('normalized coordinates', () => {
  it('fits a wide frame into a tall box with bars above and below', () => {
    const c = fitContain(400, 600, 1600, 900);
    expect(c.width).toBe(400);
    expect(c.height).toBe(225);
    expect(c.left).toBe(0);
    expect(c.top).toBeCloseTo(187.5);
  });

  it('fits a tall frame into a wide box with bars left and right', () => {
    const c = fitContain(1000, 500, 500, 1000);
    expect(c).toEqual({ left: 375, top: 0, width: 250, height: 500 });
  });

  it('maps the corners and the center of the frame, whatever the box size', () => {
    const box = { left: 100, top: 50, width: 400, height: 600 };
    const c = fitContain(box.width, box.height, 1600, 900);
    const tl = toNormalized(box.left + c.left, box.top + c.top, box, 1600, 900);
    const br = toNormalized(box.left + c.left + c.width, box.top + c.top + c.height, box, 1600, 900);
    const mid = toNormalized(box.left + 200, box.top + 300, box, 1600, 900);
    expect(tl).toEqual({ x: 0, y: 0, inside: true });
    expect(br).toEqual({ x: 1, y: 1, inside: true });
    expect(mid.x).toBeCloseTo(0.5);
    expect(mid.y).toBeCloseTo(0.5);
  });

  it('flags points on the letterbox bars as outside and clamps them', () => {
    const box = { left: 0, top: 0, width: 400, height: 600 };
    const p = toNormalized(200, 20, box, 1600, 900);
    expect(p.inside).toBe(false);
    expect(p.y).toBe(0);
  });

  it('round trips between two screens of different shapes', () => {
    const phone = { left: 0, top: 0, width: 375, height: 700 };
    const n = toNormalized(300, 380, phone, 1920, 1080);
    const desk = fromNormalized(n.x, n.y, 1440, 810, 1920, 1080);
    expect(desk.left / 1440).toBeCloseTo(n.x, 5);
    expect(desk.top / 810).toBeCloseTo(n.y, 5);
  });

  it('treats an unknown frame size as filling the box and an empty box as nothing', () => {
    expect(fitContain(300, 200, 0, 0)).toEqual({ left: 0, top: 0, width: 300, height: 200 });
    expect(toNormalized(10, 10, { left: 0, top: 0, width: 0, height: 0 }, 100, 100).inside).toBe(false);
  });
});

describe('packets', () => {
  it('encodes into 9 bytes and decodes back within one step of 1/65535', () => {
    const bytes = encodeCursor({ slot: 3, seq: 513, x: 0.123456, y: 0.987654, kind: KIND.CLICK, laser: true, pressed: true });
    expect(bytes.length).toBe(PACKET_BYTES);
    const p = decodeCursor(bytes);
    expect(p).toMatchObject({ slot: 3, seq: 513, kind: KIND.CLICK, laser: true, pressed: true });
    expect(Math.abs(p.x - 0.123456)).toBeLessThan(1 / 65535);
    expect(Math.abs(p.y - 0.987654)).toBeLessThan(1 / 65535);
  });

  it('decodes from an ArrayBuffer and a typed array view', () => {
    const bytes = encodeCursor({ slot: 1, seq: 7, x: 0.5, y: 0.25 });
    expect(decodeCursor(bytes.buffer).seq).toBe(7);
    const big = new Uint8Array(20);
    big.set(bytes, 5);
    expect(decodeCursor(big.subarray(5, 14)).x).toBeCloseTo(0.5, 4);
  });

  it('rejects wrong sizes, wrong magic and unknown kinds', () => {
    const ok = encodeCursor({ x: 0.5, y: 0.5 });
    expect(decodeCursor(ok.subarray(0, 8))).toBeNull();
    expect(decodeCursor(Uint8Array.of(0, ...ok.subarray(1)))).toBeNull();
    const bad = new Uint8Array(ok);
    bad[8] = 9;
    expect(decodeCursor(bad)).toBeNull();
    expect(decodeCursor('text')).toBeNull();
  });

  it('clamps coordinates and keeps the ends exact', () => {
    expect(quantize(-1)).toBe(0);
    expect(quantize(2)).toBe(65535);
    expect(quantize(Number.NaN)).toBe(0);
    expect(dequantize(quantize(1))).toBe(1);
  });

  it('restamps the seat without touching the original', () => {
    const a = encodeCursor({ slot: 0, seq: 1, x: 0.1, y: 0.2 });
    const b = withSlot(a, 4);
    expect(decodeCursor(b).slot).toBe(4);
    expect(decodeCursor(a).slot).toBe(0);
  });

  it('orders sequence numbers across the 16 bit wrap', () => {
    expect(seqNewer(2, 1)).toBe(true);
    expect(seqNewer(1, 2)).toBe(false);
    expect(seqNewer(0, 65535)).toBe(true);
    expect(seqNewer(65535, 0)).toBe(false);
    expect(seqNewer(5, 5)).toBe(false);
  });
});

describe('throttling on the sending side', () => {
  const make = () => {
    const c = clock();
    const out = [];
    const th = new CursorThrottle((p) => out.push({ ...p, at: c.now() }), { hz: 30, now: c.now, setTimer: c.setTimer, clearTimer: c.clearTimer });
    return { c, out, th };
  };

  it('sends the first move at once and at most 30 per second after that', () => {
    const { c, out, th } = make();
    for (let i = 0; i <= 1000; i += 4) {
      th.move(i / 1000, 0.5);
      c.advance(4);
    }
    c.advance(100);
    expect(out[0].at).toBe(0);
    expect(out.length).toBeGreaterThanOrEqual(30);
    expect(out.length).toBeLessThanOrEqual(32);
    for (let i = 1; i < out.length; i++) expect(out[i].at - out[i - 1].at).toBeGreaterThanOrEqual(1000 / 30 - 0.001);
  });

  it('never loses the last position (trailing send)', () => {
    const { c, out, th } = make();
    th.move(0.1, 0.1);
    th.move(0.2, 0.2);
    th.move(0.9, 0.8);
    expect(out).toHaveLength(1);
    c.advance(40);
    expect(out).toHaveLength(2);
    expect(out[1].x).toBe(0.9);
    expect(out[1].y).toBe(0.8);
    expect(c.pending()).toBe(0);
  });

  it('does not send a position that did not change', () => {
    const { c, out, th } = make();
    th.move(0.3, 0.3);
    c.advance(50);
    th.move(0.3, 0.3);
    c.advance(50);
    th.move(0.30000001, 0.3); // the same after quantizing
    c.advance(50);
    expect(out).toHaveLength(1);
  });

  it('sends a click at once, after the held move, with rising sequence numbers', () => {
    const { c, out, th } = make();
    th.move(0.1, 0.1);
    th.move(0.4, 0.4);
    th.click(0.4, 0.4);
    expect(out.map((p) => p.kind)).toEqual([KIND.MOVE, KIND.MOVE, KIND.CLICK]);
    expect(out.map((p) => p.seq)).toEqual([1, 2, 3]);
    c.advance(100);
    expect(out).toHaveLength(3);
  });

  it('sends one leave and drops a held move', () => {
    const { c, out, th } = make();
    th.move(0.1, 0.1);
    th.move(0.5, 0.5);
    th.leave();
    th.leave();
    c.advance(100);
    expect(out.map((p) => p.kind)).toEqual([KIND.MOVE, KIND.LEAVE]);
  });

  it('treats a change of laser or pressed as a new position', () => {
    const { c, out, th } = make();
    th.move(0.5, 0.5);
    c.advance(40);
    th.move(0.5, 0.5, { laser: true });
    c.advance(40);
    th.move(0.5, 0.5, { laser: true, pressed: true });
    expect(out.map((p) => [p.laser, p.pressed])).toEqual([
      [false, false],
      [true, false],
      [true, true],
    ]);
  });

  it('wraps the sequence number after 65535', () => {
    const { c, out, th } = make();
    th.seq = 65534;
    th.move(0.1, 0.1);
    c.advance(40);
    th.move(0.2, 0.2);
    expect(out.map((p) => p.seq)).toEqual([65535, 0]);
  });
});

describe('interpolation on the receiving side', () => {
  const move = (seq, x, y, extra = {}) => ({ seq, x, y, kind: KIND.MOVE, laser: false, pressed: false, ...extra });

  it('draws in the past and places the cursor between the two samples around that moment', () => {
    const ip = new CursorInterpolator({ delay: 100 });
    ip.push(move(1, 0, 0), 0);
    ip.push(move(2, 1, 0.5), 100);
    const s = ip.sample(150); // render time 50, halfway
    expect(s.visible).toBe(true);
    expect(s.x).toBeCloseTo(0.5);
    expect(s.y).toBeCloseTo(0.25);
  });

  it('holds the newest sample when render time is past it and the oldest before it', () => {
    const ip = new CursorInterpolator({ delay: 100 });
    ip.push(move(1, 0.2, 0.2), 1000);
    ip.push(move(2, 0.6, 0.6), 1033);
    expect(ip.sample(1050).x).toBeCloseTo(0.2);
    expect(ip.sample(5000 - 1).visible).toBe(true);
    expect(ip.sample(1500).x).toBeCloseTo(0.6);
  });

  it('moves smoothly: positions rise steadily through jittered arrivals', () => {
    const ip = new CursorInterpolator({ delay: 90 });
    const jitter = [0, 7, -5, 12, -8, 3, 9, -4, 0, 6];
    for (let i = 0; i < 10; i++) ip.push(move(i + 1, i / 10, 0.5), i * 33 + jitter[i]);
    let prev = -1;
    for (let t = 120; t < 380; t += 16) {
      const { x } = ip.sample(t);
      expect(x).toBeGreaterThanOrEqual(prev - 1e-9);
      prev = x;
    }
  });

  it('drops late and repeated packets by sequence number, across the wrap', () => {
    const ip = new CursorInterpolator({ delay: 0 });
    expect(ip.push(move(65535, 0.1, 0.1), 0)).toBe(true);
    expect(ip.push(move(0, 0.2, 0.2), 10)).toBe(true);
    expect(ip.push(move(65535, 0.9, 0.9), 20)).toBe(false);
    expect(ip.push(move(0, 0.9, 0.9), 30)).toBe(false);
    expect(ip.sample(40).x).toBeCloseTo(0.2);
  });

  it('jumps instead of gliding across a long pause', () => {
    const ip = new CursorInterpolator({ delay: 0, jumpAfter: 400 });
    ip.push(move(1, 0, 0), 0);
    ip.push(move(2, 1, 1), 2000);
    expect(ip.sample(1000).x).toBe(0);
    expect(ip.sample(2000).x).toBe(1);
  });

  it('hides after a leave and after a silence, and reappears where it is', () => {
    const ip = new CursorInterpolator({ delay: 0, staleAfter: 1000 });
    ip.push(move(1, 0.1, 0.1), 0);
    ip.push({ seq: 2, kind: KIND.LEAVE, x: 0, y: 0 }, 10);
    expect(ip.sample(20).visible).toBe(false);
    ip.push(move(3, 0.8, 0.8), 30);
    expect(ip.sample(31)).toMatchObject({ visible: true, x: 0.8, y: 0.8 });
    expect(ip.sample(2000).visible).toBe(false);
  });

  it('keeps a bounded buffer', () => {
    const ip = new CursorInterpolator({ keep: 5 });
    for (let i = 1; i <= 50; i++) ip.push(move(i, i / 50, 0), i * 10);
    expect(ip.samples).toHaveLength(5);
  });

  it('carries the laser and pressed flags of the newer sample', () => {
    const ip = new CursorInterpolator({ delay: 0 });
    ip.push(move(1, 0, 0), 0);
    ip.push(move(2, 1, 1, { laser: true, pressed: true }), 100);
    expect(ip.sample(50)).toMatchObject({ laser: true, pressed: true });
  });
});

describe('laser trail, colors and labels', () => {
  it('fades points out over their life', () => {
    const tr = new LaserTrail({ life: 100 });
    tr.add(0.1, 0.1, 0);
    tr.add(0.2, 0.2, 50);
    const v = tr.visible(60);
    expect(v).toHaveLength(2);
    expect(v[0].alpha).toBeCloseTo(0.4);
    expect(v[1].alpha).toBeCloseTo(0.9);
    expect(tr.visible(200)).toHaveLength(0);
  });

  it('keeps at most max points and merges a point that did not move', () => {
    const tr = new LaserTrail({ life: 1e9, max: 3 });
    for (let i = 0; i < 10; i++) tr.add(i, i, i);
    tr.add(9, 9, 20);
    expect(tr.points.map((p) => p.x)).toEqual([7, 8, 9]);
    expect(tr.points[2].t).toBe(20);
  });

  it('gives every seat its own color and wraps', () => {
    expect(new Set(SEAT_COLORS).size).toBe(5);
    expect(colorForSlot(5)).toBe(colorForSlot(0));
    expect(colorForSlot(-1)).toBe(colorForSlot(4));
  });

  it('flips a name label that would leave the screen', () => {
    expect(labelPlacement(10, 10, 300, 200, 80, 20)).toMatchObject({ left: 24, top: 24, flipX: false, flipY: false });
    const p = labelPlacement(290, 195, 300, 200, 80, 20);
    expect(p).toMatchObject({ flipX: true, flipY: true, left: 196, top: 161 });
  });
});
