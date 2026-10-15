// Overlay positioning on the real tab, and the plain script copy of the cursor module.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { beforeAll, describe, expect, it } from 'vitest';

let M;
let C;
beforeAll(() => {
  const ctx = vm.createContext({ performance, Math, Number, Set, Map, Object, Uint8Array, ArrayBuffer, setTimeout, clearTimeout });
  ctx.globalThis = ctx;
  vm.runInContext(readFileSync(new URL('../extension/lib/overlay-math.js', import.meta.url), 'utf8'), ctx);
  vm.runInContext(readFileSync(new URL('../extension/lib/cursor.js', import.meta.url), 'utf8'), ctx);
  M = ctx.tabtangoOverlayMath;
  C = ctx.tabtangoCursor;
});

describe('overlay positioning', () => {
  it('maps the frame straight onto the viewport when the shapes match', () => {
    const view = { w: 1440, h: 900 };
    expect(M.toViewport(0, 0, { w: 2880, h: 1800 }, view)).toEqual({ left: 0, top: 0, inside: true });
    expect(M.toViewport(1, 1, { w: 2880, h: 1800 }, view)).toEqual({ left: 1440, top: 900, inside: true });
    expect(M.toViewport(0.25, 0.5, { w: 2880, h: 1800 }, view)).toEqual({ left: 360, top: 450, inside: true });
  });

  it('uses the viewport as the frame when the frame size is unknown', () => {
    expect(M.toViewport(0.5, 0.5, { w: 0, h: 0 }, { w: 1000, h: 500 })).toEqual({ left: 500, top: 250, inside: true });
    expect(M.toViewport(0.5, 0.5, null, { w: 1000, h: 500 })).toEqual({ left: 500, top: 250, inside: true });
  });

  it('removes letterbox bars when the capture was scaled to another shape', () => {
    // A 1000 x 500 page captured into a 1280 x 720 frame: bars above and below.
    const view = { w: 1000, h: 500 };
    const frame = { w: 1280, h: 720 };
    const c = M.contain(1280, 720, 1000, 500);
    expect(c.width).toBe(1280);
    expect(c.height).toBe(640);
    expect(c.top).toBe(40);
    const top = M.toViewport(0.5, 40 / 720, frame, view);
    expect(top.top).toBeCloseTo(0);
    expect(top.inside).toBe(true);
    const mid = M.toViewport(0.5, 0.5, frame, view);
    expect(mid.left).toBeCloseTo(500);
    expect(mid.top).toBeCloseTo(250);
    const bar = M.toViewport(0.5, 0.01, frame, view);
    expect(bar.inside).toBe(false);
    expect(bar.top).toBe(0);
  });

  it('handles bars on the sides for a tall page', () => {
    const view = { w: 400, h: 800 };
    const frame = { w: 1280, h: 720 };
    const left = M.toViewport(0.5 - 180 / 1280, 0.5, frame, view);
    expect(left.left).toBeCloseTo(0);
    expect(M.toViewport(0.05, 0.5, frame, view).inside).toBe(false);
  });

  it('keeps labels and ripples on screen', () => {
    const view = { w: 800, h: 600 };
    expect(M.label(100, 100, view, 80, 22, 14)).toMatchObject({ left: 114, top: 114, flipX: false, flipY: false });
    expect(M.label(790, 590, view, 80, 22, 14)).toMatchObject({ left: 696, top: 554, flipX: true, flipY: true });
    expect(M.ripple(400, 300, view, 20)).toEqual({ left: 380, top: 280, size: 40 });
    expect(M.ripple(-50, 900, view, 20)).toEqual({ left: -20, top: 580, size: 40 });
  });
});

describe('cursor module copy for the overlay', () => {
  it('exposes the same interpolation as the app', () => {
    const ip = new C.CursorInterpolator({ delay: 0 });
    ip.push({ seq: 1, x: 0, y: 0, kind: C.KIND.MOVE }, 0);
    ip.push({ seq: 2, x: 1, y: 1, kind: C.KIND.MOVE }, 100);
    expect(ip.sample(50).x).toBeCloseTo(0.5);
    expect(typeof C.LaserTrail).toBe('function');
    expect(C.colorForSlot(1)).toMatch(/^#/);
  });
});
