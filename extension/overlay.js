// The overlay, drawn on top of the tab the host shares, after the host asked for it in the popup.
// It shows guests' cursors, name labels, click ripples and laser trails. It is inert: pointer
// events pass through it, it reads nothing from the page and it cannot click, type or scroll.
// It reports the page address when it changes, so the host can send it to guests.

(function () {
  if (window.__tabtangoOverlay) {
    window.__tabtangoOverlay.wake();
    return;
  }
  const C = globalThis.tabtangoCursor;
  const M = globalThis.tabtangoOverlayMath;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const host = document.createElement('tabtango-stage');
  host.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none;contain:strict;';
  const shadow = host.attachShadow({ mode: 'closed' });
  shadow.innerHTML = `<style>
    :host { all: initial; }
    .layer { position: fixed; inset: 0; pointer-events: none; overflow: hidden; font: 600 12px/1.2 system-ui, sans-serif; }
    canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
    .cur { position: absolute; left: 0; top: 0; will-change: transform; transition: opacity .2s; }
    .cur svg { position: absolute; left: -3px; top: -2px; width: 22px; height: 22px; filter: drop-shadow(0 1px 2px rgba(0,0,0,.45)); }
    .cur .name { position: absolute; white-space: nowrap; padding: 3px 8px; border-radius: 999px; color: #0b0f17; letter-spacing: .01em; }
    .cur.hidden { opacity: 0; }
    .cur.pressed svg { transform: scale(.88); }
    .ripple { position: absolute; border-radius: 50%; border: 2px solid currentColor; opacity: .9; animation: ripple .65s ease-out forwards; }
    @keyframes ripple { from { transform: scale(.2); opacity: .95; } to { transform: scale(1.6); opacity: 0; } }
    .flash { position: absolute; width: 0; height: 0; color: var(--c); }
    .flash i { position: absolute; left: -28px; top: -28px; width: 56px; height: 56px; border-radius: 50%; border: 2px solid currentColor; animation: ring 1.2s ease-out 3 both; }
    .flash i + i { animation-delay: .35s; }
    .flash span { position: absolute; left: 26px; top: -15px; white-space: nowrap; max-width: 280px; overflow: hidden; text-overflow: ellipsis; padding: 5px 11px; border-radius: 999px; background: currentColor; box-shadow: 0 6px 20px rgba(0,0,0,.35); }
    .flash span b { color: #0b0f17; font-weight: 600; }
    .flash.flip span { left: auto; right: 26px; }
    @keyframes ring { from { transform: scale(.3); opacity: 1; } to { transform: scale(1.6); opacity: 0; } }
    .badge { position: fixed; right: 12px; bottom: 12px; padding: 6px 10px; border-radius: 999px; background: rgba(11,15,23,.82); color: #c9d2dc; border: 1px solid rgba(255,255,255,.12); font: 600 11px/1 system-ui, sans-serif; letter-spacing: .04em; }
    @media (prefers-reduced-motion: reduce) { .ripple { animation-duration: .01s; } .cur { transition: none; } }
  </style><div class="layer"><canvas></canvas><div class="badge">tabtango</div></div>`;
  const layer = shadow.querySelector('.layer');
  const canvas = shadow.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  (document.body || document.documentElement).appendChild(host);

  const seats = new Map(); // slot -> { el, nameEl, ip, trail, color, name, fw, fh }
  const view = () => ({ w: innerWidth, h: innerHeight });

  function seat(slot) {
    let s = seats.get(slot);
    if (s) return s;
    const el = document.createElement('div');
    el.className = 'cur hidden';
    el.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 2.5 19.5 12l-7 1.6L9 20.5z" stroke="#0b0f17" stroke-width="1.5" stroke-linejoin="round"/></svg><span class="name"></span>';
    layer.appendChild(el);
    s = { el, nameEl: el.querySelector('.name'), ip: new C.CursorInterpolator({ delay: 70 }), trail: new C.LaserTrail(), color: C.colorForSlot(slot), name: `Guest ${slot}`, fw: 0, fh: 0 };
    paint(s);
    seats.set(slot, s);
    return s;
  }

  function paint(s) {
    s.el.querySelector('path').setAttribute('fill', s.color);
    s.el.style.color = s.color;
    s.nameEl.style.background = s.color;
    s.nameEl.textContent = s.name;
  }

  function ripple(s, x, y) {
    const p = M.toViewport(x, y, { w: s.fw, h: s.fh }, view());
    if (!p.inside) return;
    const r = M.ripple(p.left, p.top, view(), 22);
    const el = document.createElement('div');
    el.className = 'ripple';
    el.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.size}px;height:${r.size}px;color:${s.color}`;
    layer.appendChild(el);
    setTimeout(() => el.remove(), 700);
  }

  let raf = 0;
  function frame() {
    raf = 0;
    const now = performance.now();
    const v = view();
    const dpr = devicePixelRatio || 1;
    if (canvas.width !== Math.round(v.w * dpr) || canvas.height !== Math.round(v.h * dpr)) {
      canvas.width = Math.round(v.w * dpr);
      canvas.height = Math.round(v.h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, v.w, v.h);
    let active = false;
    for (const s of seats.values()) {
      const p = s.ip.sample(now);
      const at = p.visible ? M.toViewport(p.x, p.y, { w: s.fw, h: s.fh }, v) : null;
      const show = !!(at && at.inside);
      s.el.classList.toggle('hidden', !show);
      s.el.classList.toggle('pressed', show && p.pressed);
      if (show) {
        active = true;
        s.el.style.transform = `translate(${at.left}px, ${at.top}px)`;
        const lw = s.nameEl.offsetWidth || 60;
        const lh = s.nameEl.offsetHeight || 20;
        const pl = M.label(at.left, at.top, v, lw, lh, 14);
        s.nameEl.style.left = `${pl.left - at.left}px`;
        s.nameEl.style.top = `${pl.top - at.top}px`;
        if (p.laser && !reduced) s.trail.add(at.left, at.top, now);
      }
      const pts = s.trail.visible(now);
      if (pts.length > 1) {
        active = true;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 1; i < pts.length; i++) {
          ctx.strokeStyle = s.color;
          ctx.globalAlpha = pts[i].alpha * 0.85;
          ctx.lineWidth = 2 + 4 * pts[i].alpha;
          ctx.beginPath();
          ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
          ctx.lineTo(pts[i].x, pts[i].y);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    }
    if (active) schedule();
  }
  const schedule = () => {
    if (!raf) raf = requestAnimationFrame(frame);
  };

  function onMessage(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'cursor') {
      const s = seat(msg.slot);
      if (msg.fw && msg.fh) {
        s.fw = msg.fw;
        s.fh = msg.fh;
      }
      if (s.ip.push(msg, performance.now()) && msg.kind === C.KIND.CLICK) ripple(s, msg.x, msg.y);
      schedule();
    } else if (msg.type === 'people') {
      const live = new Set();
      for (const p of msg.people) {
        const s = seat(p.slot);
        s.name = p.name;
        s.color = p.color;
        paint(s);
        live.add(p.slot);
      }
      for (const [slot, s] of seats) {
        if (!live.has(slot)) {
          s.el.remove();
          seats.delete(slot);
        }
      }
      schedule();
    } else if (msg.type === 'flash') {
      const p = M.toViewport(msg.x, msg.y, { w: msg.fw, h: msg.fh }, view());
      if (!p.inside) return;
      const el = document.createElement('div');
      el.className = 'flash';
      if (p.left > innerWidth - 180) el.classList.add('flip');
      el.style.cssText = `left:${p.left}px;top:${p.top}px;--c:${C.colorForSlot(msg.slot)};color:${C.colorForSlot(msg.slot)}`;
      el.innerHTML = '<i></i><i></i><span><b></b></span>';
      el.querySelector('b').textContent = msg.text || '';
      layer.appendChild(el);
      setTimeout(() => el.remove(), 3400);
    } else if (msg.type === 'clear') {
      for (const s of seats.values()) s.el.remove();
      seats.clear();
      schedule();
    } else if (msg.type === 'handle') {
      // Lets the app check that this is the tab it is capturing (capture handle).
      try {
        navigator.mediaDevices?.setCaptureHandleConfig?.({ handle: `tabtango:${msg.handle}`, exposeOrigin: false, permittedOrigins: ['*'] });
      } catch {}
    } else if (msg.type === 'remove') {
      stop();
    }
  }

  // Same document address changes (single page apps). A full page load ends this script; the
  // service worker notices and, with the optional site access, draws a new overlay.
  let lastUrl = '';
  function reportLocation() {
    if (location.href === lastUrl) return;
    lastUrl = location.href;
    chrome.runtime.sendMessage({ type: 'location', url: location.href, title: document.title }).catch(() => {});
  }
  const poll = setInterval(reportLocation, 800);
  addEventListener('popstate', reportLocation);
  addEventListener('hashchange', reportLocation);

  function stop() {
    clearInterval(poll);
    removeEventListener('popstate', reportLocation);
    removeEventListener('hashchange', reportLocation);
    chrome.runtime.onMessage.removeListener(listener);
    document.removeEventListener('visibilitychange', onShow);
    if (raf) cancelAnimationFrame(raf);
    host.remove();
    delete window.__tabtangoOverlay;
  }

  // A tab in the background does not paint; draw again as soon as it is shown.
  const onShow = () => {
    if (document.hidden) return;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    schedule();
  };
  document.addEventListener('visibilitychange', onShow);

  const listener = (msg, _sender, reply) => {
    if (msg?.type === 'ping') reply({ type: 'pong' });
    else onMessage(msg);
    return false;
  };
  chrome.runtime.onMessage.addListener(listener);
  window.__tabtangoOverlay = { wake: () => (host.isConnected || (document.body || document.documentElement).appendChild(host), reportLocation()) };
  chrome.runtime.sendMessage({ type: 'ready' }).catch(() => {});
  reportLocation();
})();
