// Where to draw a guest's cursor on the real tab. A plain script (no import or export) so the
// extension can inject it next to the overlay; tests read it from globalThis.
//
// Guests send coordinates normalized to the captured video frame. A captured tab fills its frame
// unless the capture was scaled to another shape, in which case the page sits letterboxed inside
// the frame. So: frame coordinates, minus the bars, scaled to the page's viewport.

(function (root) {
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

  /** Where content of contentW x contentH sits inside a frame of frameW x frameH (contain). */
  function contain(frameW, frameH, contentW, contentH) {
    if (!(frameW > 0 && frameH > 0 && contentW > 0 && contentH > 0)) return { left: 0, top: 0, width: frameW || 0, height: frameH || 0 };
    const scale = Math.min(frameW / contentW, frameH / contentH);
    const width = contentW * scale;
    const height = contentH * scale;
    return { left: (frameW - width) / 2, top: (frameH - height) / 2, width, height };
  }

  /**
   * Normalized frame point to viewport pixels.
   * frame: { w, h } of the captured video (0 when unknown: the frame is the viewport).
   * view: { w, h } of the page's viewport (innerWidth, innerHeight).
   * Returns { left, top, inside }. A point on the letterbox bars is clamped and inside is false.
   */
  function toViewport(x, y, frame, view) {
    const fw = frame && frame.w > 0 ? frame.w : view.w;
    const fh = frame && frame.h > 0 ? frame.h : view.h;
    const c = contain(fw, fh, view.w, view.h);
    if (!c.width || !c.height) return { left: 0, top: 0, inside: false };
    const rx = (x * fw - c.left) / c.width;
    const ry = (y * fh - c.top) / c.height;
    const inside = rx >= 0 && rx <= 1 && ry >= 0 && ry <= 1;
    return { left: clamp(rx, 0, 1) * view.w, top: clamp(ry, 0, 1) * view.h, inside };
  }

  /** Name label next to a cursor, flipped so it stays inside the viewport. */
  function label(left, top, view, labelW, labelH, gap) {
    const g = gap == null ? 14 : gap;
    const flipX = left + g + labelW > view.w;
    const flipY = top + g + labelH > view.h;
    return {
      left: flipX ? Math.max(0, left - g - labelW) : left + g,
      top: flipY ? Math.max(0, top - g - labelH) : top + g,
      flipX: flipX,
      flipY: flipY,
    };
  }

  /** A click ripple: a circle centered on the point, kept fully on screen when it can be. */
  function ripple(left, top, view, radius) {
    const r = radius || 22;
    return {
      left: clamp(left, 0, view.w) - r,
      top: clamp(top, 0, view.h) - r,
      size: r * 2,
    };
  }

  root.tabtangoOverlayMath = { contain: contain, toViewport: toViewport, label: label, ripple: ripple };
})(globalThis);
