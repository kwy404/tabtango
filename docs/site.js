// Site behavior. Voodoo.js runs the theme toggle, the menu, the FAQ, the pause button and the
// practice controls. This module adds:
//   tg-slider, the one control Voodoo.js has no ready-made component for;
//   the hero floor: three guests dance across it leaving footprints, and so does your pointer;
//   the practice floor: guests move in a pretend shared tab, with your pointer, laser and seat;
//   the stepping chart (current section), language change, copy button, reveals.
// Nothing moves for people who prefer reduced motion, and animation pauses off screen.

const V = window.V;
const root = document.documentElement;
root.classList.add('js');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (q, el = document) => el.querySelector(q);

// ---------- tg-slider ----------
V?.component('tg-slider', {
  props: {
    min: { type: 'number', default: 0 },
    max: { type: 'number', default: 100 },
    step: { type: 'number', default: 1 },
    value: { type: 'number', default: 0 },
    label: { type: 'string', default: '' },
  },
  state(props) {
    return { now: Number(props.value) || 0, dragging: false };
  },
  computed: {
    pct() {
      const span = Number(this.max) - Number(this.min) || 1;
      return Math.max(0, Math.min(100, ((this.now - Number(this.min)) / span) * 100));
    },
    fillStyle() {
      return `width:${this.pct}%`;
    },
    thumbStyle() {
      return `left:${this.pct}%`;
    },
  },
  methods: {
    put(next) {
      const min = Number(this.min);
      const max = Number(this.max);
      const step = Number(this.step) || 1;
      let n = Math.round((Number(next) - min) / step) * step + min;
      n = Math.max(min, Math.min(max, Number(n.toFixed(4))));
      if (n === this.now) return;
      this.now = n;
      this.emit('slide', n);
    },
    onKey(e) {
      const step = Number(this.step) || 1;
      const big = Math.max(step, (Number(this.max) - Number(this.min)) / 5);
      const moves = { ArrowRight: step, ArrowUp: step, ArrowLeft: -step, ArrowDown: -step, PageUp: big, PageDown: -big };
      if (e.key in moves) this.put(this.now + moves[e.key]);
      else if (e.key === 'Home') this.put(Number(this.min));
      else if (e.key === 'End') this.put(Number(this.max));
      else return;
      e.preventDefault();
    },
    fromPointer(e) {
      const box = e.currentTarget.getBoundingClientRect();
      const t = box.width ? (e.clientX - box.left) / box.width : 0;
      this.put(Number(this.min) + t * (Number(this.max) - Number(this.min)));
    },
    onDown(e) {
      if (e.button > 0) return;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      e.currentTarget.focus();
      this.dragging = true;
      this.fromPointer(e);
    },
    onMove(e) {
      if (this.dragging) this.fromPointer(e);
    },
    onUp() {
      this.dragging = false;
    },
  },
  template: `<div class="tg-slider" role="slider" tabindex="0" :aria-label="label || null" :aria-valuemin="min" :aria-valuemax="max" :aria-valuenow="now" :data-dragging="dragging" @keydown="onKey" @pointerdown="onDown" @pointermove="onMove" @pointerup="onUp" @pointercancel="onUp"><span class="tg-slider-track"><span class="tg-slider-fill" :style="fillStyle"></span></span><span class="tg-slider-thumb" :style="thumbStyle"></span></div>`,
});
V?.start?.();

// The select trigger is a button inside the component: give it the name its host has.
function labelTriggers() {
  for (const host of document.querySelectorAll('v-select[aria-label]')) {
    const b = host.querySelector('.v-select-trigger, button');
    if (b && !b.getAttribute('aria-label')) b.setAttribute('aria-label', host.getAttribute('aria-label'));
  }
}
labelTriggers();
requestAnimationFrame(() => requestAnimationFrame(labelTriggers));
new MutationObserver(labelTriggers).observe(document.body, { childList: true, subtree: true });

// ---------- people on the floor ----------
const NS = 'http://www.w3.org/2000/svg';
const GUESTS = [
  { name: 'Ana', color: '#7a5cf0', on: '#ffffff' },
  { name: 'Bia', color: '#14a5c2', on: '#10152b' },
  { name: 'Caio', color: '#e8742c', on: '#10152b' },
];
const SEATS = {
  rose: ['#e0306f', '#ffffff'],
  green: ['#1f9d6a', '#ffffff'],
  blue: ['#3b7be0', '#ffffff'],
  butter: ['#f2c14e', '#10152b'],
};
const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 2.5 19.5 12l-7 1.6L9 20.5z"/></svg>';

function cursorEl(name, color, on) {
  const el = document.createElement('div');
  el.className = 'tg-cur';
  el.style.setProperty('--c', color);
  el.style.setProperty('--on', on);
  el.innerHTML = `${ARROW}<span></span>`;
  $('span', el).textContent = name;
  return el;
}

function ripple(layer, x, y, color) {
  const r = document.createElement('i');
  r.className = 'tg-ripple';
  r.style.cssText = `left:${x}px;top:${y}px;--c:${color}`;
  layer.appendChild(r);
  setTimeout(() => r.remove(), 900);
}

/** A walking figure: the point on a looping path at time t, in the pixels of a box. */
function walk(d, t, w, h) {
  const a = t * d.speed + d.phase;
  const cx = w * d.cx;
  const cy = h * d.cy;
  return { x: cx + w * d.rx * Math.sin(a * d.fx) * Math.cos(a * 0.17), y: cy + h * d.ry * Math.sin(a * d.fy + d.phase * 0.6) };
}

// ---------- the hero floor ----------
const floor = $('#tg-floor');
if (floor) {
  const dancers = [
    { ...GUESTS[0], cx: 0.34, cy: 0.5, rx: 0.28, ry: 0.3, fx: 1, fy: 2, phase: 0, speed: 0.00055 },
    { ...GUESTS[1], cx: 0.66, cy: 0.44, rx: 0.28, ry: 0.28, fx: 2, fy: 1, phase: 2.1, speed: 0.00048 },
    { ...GUESTS[2], cx: 0.5, cy: 0.64, rx: 0.4, ry: 0.22, fx: 1, fy: 3, phase: 4.2, speed: 0.0005 },
  ];
  const you = floor.dataset.you || 'You';
  const mine = { name: you, color: SEATS.rose[0], on: SEATS.rose[1], at: null, last: null, side: 1 };
  let live = 0;
  const stamp = (d, x, y, ang) => {
    if (live > 70) return;
    d.side *= -1;
    const f = document.createElement('i');
    f.className = 'tg-fp';
    const ox = Math.cos(ang + Math.PI / 2) * 7 * d.side;
    const oy = Math.sin(ang + Math.PI / 2) * 7 * d.side;
    f.style.cssText = `left:${(x + ox).toFixed(1)}px;top:${(y + oy).toFixed(1)}px;--c:${d.color};transform:rotate(${((ang * 180) / Math.PI + 90).toFixed(0)}deg)`;
    floor.appendChild(f);
    live++;
    if (reduced) f.classList.add('is-still');
    else
      setTimeout(() => {
        f.remove();
        live--;
      }, 3500);
  };
  for (const d of dancers) {
    d.side = 1;
    d.el = cursorEl(d.name, d.color, d.on);
    floor.appendChild(d.el);
  }
  mine.el = cursorEl(you, mine.color, mine.on);
  mine.el.classList.add('is-off');
  floor.appendChild(mine.el);

  let raf = 0;
  let paused = reduced;
  let visible = true;
  let clock = 3000;
  let last = performance.now();
  const frame = (now) => {
    raf = 0;
    const dt = Math.min(50, now - last);
    last = now;
    clock += dt;
    const w = floor.clientWidth;
    const h = floor.clientHeight;
    for (const d of dancers) {
      const p = walk(d, clock, w, h);
      d.el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
      if (d.prev) {
        const dx = p.x - d.prev.x;
        const dy = p.y - d.prev.y;
        d.run = (d.run || 0) + Math.hypot(dx, dy);
        if (d.run > 34 && !paused) {
          d.run = 0;
          stamp(d, p.x, p.y, Math.atan2(dy, dx));
        }
      }
      d.prev = p;
    }
    if (!paused && visible) raf = requestAnimationFrame(frame);
  };
  const run = () => {
    if (!raf && !paused && visible) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  };
  // The still frame (reduced motion, or paused): the dancers stand where they are and a short
  // trail of footprints shows where they came from.
  const stillFrame = () => {
    const w = floor.clientWidth;
    const h = floor.clientHeight;
    for (const d of dancers) {
      let prev = walk(d, clock - 1600, w, h);
      for (let i = 1; i <= 24; i++) {
        const p = walk(d, clock - 1600 + i * 66, w, h);
        d.run = (d.run || 0) + Math.hypot(p.x - prev.x, p.y - prev.y);
        if (d.run > 34) {
          d.run = 0;
          stamp(d, p.x, p.y, Math.atan2(p.y - prev.y, p.x - prev.x));
        }
        prev = p;
      }
      const p = walk(d, clock, w, h);
      d.el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
    }
  };
  if (reduced) {
    stillFrame();
    document.fonts?.ready.then(() => {
      for (const f of floor.querySelectorAll('.tg-fp')) f.remove();
      live = 0;
      stillFrame();
    });
  } else {
    requestAnimationFrame(frame);
  }
  document.addEventListener('tg-motion', (e) => {
    paused = !!e.detail?.paused;
    if (paused) {
      for (const f of floor.querySelectorAll('.tg-fp')) f.classList.add('is-still');
    } else {
      for (const f of floor.querySelectorAll('.tg-fp.is-still')) f.remove();
      live = floor.querySelectorAll('.tg-fp').length;
      run();
    }
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      run();
    }).observe(floor);
  }
  document.addEventListener('visibilitychange', () => {
    visible = !document.hidden;
    run();
  });
  // Your pointer leaves footprints too.
  floor.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const box = floor.getBoundingClientRect();
    const x = e.clientX - box.left;
    const y = e.clientY - box.top;
    mine.el.classList.remove('is-off');
    mine.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    if (mine.last) {
      mine.run = (mine.run || 0) + Math.hypot(x - mine.last.x, y - mine.last.y);
      if (mine.run > 34 && !reduced) {
        mine.run = 0;
        stamp(mine, x, y, Math.atan2(y - mine.last.y, x - mine.last.x));
      }
    }
    mine.last = { x, y };
  });
  floor.addEventListener('pointerleave', () => {
    mine.el.classList.add('is-off');
    mine.last = null;
  });
}

// ---------- the practice floor ----------
const stage = $('#tg-stage');
const board = $('#tg-practice');
if (stage && board) {
  const layer = $('#tg-cursors');
  const laser = $('#tg-laser');
  const status = $('#tg-status');
  const names = (stage.dataset.names || '').split(',');
  const toolNames = (stage.dataset.toolNames || '').split('|');
  const toolIds = ['pointer', 'laser', 'hidden'];
  let seatList = [];
  try {
    seatList = JSON.parse($('#tg-seat')?.getAttribute('options') || '[]');
  } catch {
    seatList = [];
  }
  const guests = GUESTS.map((g, i) => ({
    ...g,
    name: names[i] || g.name,
    cx: [0.3, 0.55, 0.72][i],
    cy: [0.55, 0.42, 0.6][i],
    rx: [0.24, 0.2, 0.2][i],
    ry: [0.3, 0.32, 0.28][i],
    fx: [1, 2, 1][i],
    fy: [2, 1, 3][i],
    phase: [0, 2.3, 4.4][i],
    speed: [0.00042, 0.00036, 0.00046][i],
    shown: { x: 0, y: 0 },
    target: { x: 0, y: 0 },
    el: null,
  }));
  for (const g of guests) {
    g.el = cursorEl(g.name, g.color, g.on);
    layer.appendChild(g.el);
  }
  const you = stage.dataset.you || 'You';
  const own = cursorEl(you, SEATS.rose[0], SEATS.rose[1]);
  own.classList.add('is-off');
  layer.appendChild(own);
  const dot = document.createElementNS(NS, 'circle');
  dot.setAttribute('r', '6');
  laser.appendChild(dot);
  const line = document.createElementNS(NS, 'path');
  laser.insertBefore(line, dot);

  const pos = { x: 0, y: 0, inside: false };
  let trail = [];
  let paused = false;
  let visible = true;
  let raf = 0;
  let clock = 5000;
  let last = performance.now();
  let nextTick = 0;
  let size = '';

  const state = () => {
    const d = board.dataset;
    return { tool: d.tool || 'pointer', seat: d.seat || 'rose', smooth: Number(d.smooth ?? 6) };
  };
  const frame = (now) => {
    raf = 0;
    const dt = Math.min(60, now - last);
    last = now;
    clock += dt;
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    const s = state();
    const key = `${w}x${h}`;
    if (key !== size) {
      size = key;
      laser.setAttribute('viewBox', `0 0 ${w} ${h}`);
    }
    // A guest's position arrives in packets. Low smoothing shows each packet as it lands; high
    // smoothing eases between them.
    const tickMs = 430 - s.smooth * 35;
    const k = s.smooth === 0 ? 1 : 1 - s.smooth * 0.092;
    const ease = 1 - Math.pow(1 - k, dt / 16);
    nextTick -= dt;
    for (const g of guests) {
      if (nextTick <= 0) g.target = walk(g, clock, w, h);
      g.shown.x += (g.target.x - g.shown.x) * ease;
      g.shown.y += (g.target.y - g.shown.y) * ease;
      g.el.style.transform = `translate(${g.shown.x.toFixed(1)}px, ${g.shown.y.toFixed(1)}px)`;
    }
    if (nextTick <= 0) nextTick = tickMs;
    // Your own pointer and laser.
    const [c, on] = SEATS[s.seat] || SEATS.rose;
    own.style.setProperty('--c', c);
    own.style.setProperty('--on', on);
    const showOwn = s.tool === 'pointer' && pos.inside;
    own.classList.toggle('is-off', !showOwn);
    stage.classList.toggle('is-own', showOwn);
    if (showOwn) own.style.transform = `translate(${pos.x.toFixed(1)}px, ${pos.y.toFixed(1)}px)`;
    const cutoff = now - 900;
    trail = trail.filter((p) => p.t > cutoff);
    if (s.tool === 'laser' && pos.inside) trail.push({ x: pos.x, y: pos.y, t: now });
    if (s.tool !== 'laser') trail = [];
    line.setAttribute('d', trail.length > 1 ? trail.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('') : '');
    line.setAttribute('stroke', c);
    line.style.color = c;
    const head = trail.at(-1);
    dot.setAttribute('cx', head ? head.x.toFixed(1) : '0');
    dot.setAttribute('cy', head ? head.y.toFixed(1) : '0');
    dot.setAttribute('fill', c);
    dot.style.display = head && s.tool === 'laser' ? '' : 'none';
    if (!paused && visible) raf = requestAnimationFrame(frame);
  };
  const run = () => {
    if (!raf && !paused && visible) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  };
  const place = (e) => {
    const box = stage.getBoundingClientRect();
    pos.x = Math.max(0, Math.min(box.width, e.clientX - box.left));
    pos.y = Math.max(0, Math.min(box.height, e.clientY - box.top));
    pos.inside = true;
    if (reduced) {
      if (!raf) requestAnimationFrame(frame);
    }
  };
  stage.addEventListener('pointermove', place);
  stage.addEventListener('pointerdown', (e) => {
    place(e);
    stage.focus({ preventScroll: true });
    const s = state();
    if (s.tool === 'pointer') ripple(layer, pos.x, pos.y, (SEATS[s.seat] || SEATS.rose)[0]);
  });
  stage.addEventListener('pointerleave', () => {
    pos.inside = false;
    if (reduced && !raf) requestAnimationFrame(frame);
  });
  stage.addEventListener('keydown', (e) => {
    const step = e.shiftKey ? 48 : 16;
    const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (e.key in moves) {
      if (!pos.inside) {
        pos.x = stage.clientWidth / 2;
        pos.y = stage.clientHeight / 2;
      }
      pos.inside = true;
      pos.x = Math.max(0, Math.min(stage.clientWidth, pos.x + moves[e.key][0]));
      pos.y = Math.max(0, Math.min(stage.clientHeight, pos.y + moves[e.key][1]));
      if (reduced && !raf) requestAnimationFrame(frame);
      e.preventDefault();
    } else if ((e.key === 'Enter' || e.key === ' ') && pos.inside) {
      const s = state();
      if (s.tool === 'pointer') ripple(layer, pos.x, pos.y, (SEATS[s.seat] || SEATS.rose)[0]);
      e.preventDefault();
    }
  });
  stage.addEventListener('blur', () => {
    pos.inside = false;
  });

  // First placement and the still frame for reduced motion.
  const prime = () => {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    for (const g of guests) {
      g.target = walk(g, clock, w, h);
      g.shown = { ...g.target };
    }
    requestAnimationFrame(frame);
  };
  prime();
  if (!reduced) run();
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      run();
    }).observe(stage);
  }
  document.addEventListener('visibilitychange', () => {
    visible = !document.hidden;
    run();
  });
  addEventListener('resize', () => requestAnimationFrame(frame));

  // The status line for screen readers, after the tool or the seat changes.
  let said = '';
  let timer = 0;
  const say = () => {
    const s = state();
    const seat = seatList.find((x) => x.value === s.seat)?.label || s.seat;
    const tool = toolNames[toolIds.indexOf(s.tool)] || s.tool;
    const text = (stage.dataset.status || '').replace('%s', seat).replace('%s', tool);
    if (text && text !== said) {
      said = text;
      if (status) status.textContent = text;
    }
  };
  new MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(say, 350);
  }).observe(board, { attributes: true, attributeFilter: ['data-tool', 'data-seat'] });
  said = '-';

  // Arrow keys move between the tools, like any radio group.
  const group = $('.tg-seg', board);
  group?.addEventListener('keydown', (e) => {
    const keys = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
    if (!(e.key in keys)) return;
    const items = [...group.querySelectorAll('[role=radio]')];
    const i = items.indexOf(document.activeElement);
    if (i < 0) return;
    const next = items[(i + keys[e.key] + items.length) % items.length];
    next.click();
    setTimeout(() => next.focus(), 0);
    e.preventDefault();
  });
}

// ---------- language ----------
const lang = $('#tg-lang');
lang?.addEventListener('change', (e) => {
  const url = e.detail?.value ?? e.detail ?? lang.getAttribute('value');
  if (typeof url !== 'string' || !url) return;
  const here = location.pathname.replace(/index\.html$/, '');
  const next = new URL(url, location.href);
  if (next.pathname === here) return;
  const m = next.pathname.match(/\/(pt|es|ja)\/$/);
  try {
    localStorage.setItem('tabtango:site-lang', m ? m[1] : 'en');
  } catch {
    // Private mode: the choice is simply not remembered.
  }
  location.href = next.pathname + location.hash;
});

// ---------- the stepping chart ----------
const steps = [...document.querySelectorAll('[data-step]')];
const links = new Map(steps.map((a) => [a.dataset.step, a]));
if ('IntersectionObserver' in window && links.size) {
  const seen = new Map();
  const mark = () => {
    let best = null;
    for (const [id, ratio] of seen) if (ratio > 0 && (!best || ratio > seen.get(best))) best = id;
    for (const [id, a] of links) {
      if (id === best) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    }
  };
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) seen.set(e.target.id, e.isIntersecting ? e.intersectionRatio : 0);
      mark();
    },
    { rootMargin: '-72px 0px -45% 0px', threshold: [0, 0.1, 0.3, 0.6, 1] },
  );
  for (const id of links.keys()) {
    const sec = document.getElementById(id);
    if (sec) io.observe(sec);
  }
}

// ---------- copy the checksum ----------
for (const b of document.querySelectorAll('[data-copy]')) {
  b.addEventListener('click', async () => {
    const text = b.dataset.copy;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const code = b.parentElement?.querySelector('code');
      if (code) {
        const r = document.createRange();
        r.selectNodeContents(code);
        const s = getSelection();
        s.removeAllRanges();
        s.addRange(r);
      }
      return;
    }
    b.classList.add('is-done');
    const old = b.getAttribute('aria-label');
    b.setAttribute('aria-label', b.dataset.copied || old);
    b.setAttribute('title', b.dataset.copied || old);
    setTimeout(() => {
      b.classList.remove('is-done');
      b.setAttribute('aria-label', old);
      b.setAttribute('title', old);
    }, 1800);
  });
}

// ---------- reveals ----------
const reveals = [...document.querySelectorAll('.reveal')];
if (reduced || !('IntersectionObserver' in window)) reveals.forEach((el) => el.classList.add('is-in'));
else {
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add('is-in');
          io.unobserve(e.target);
        }
      }
    },
    { rootMargin: '0px 0px -8% 0px' },
  );
  reveals.forEach((el) => io.observe(el));
}
