// Landing page motion and Voodoo.js start. Voodoo.js runs the theme toggle, the mobile menu and
// the pause button (v-theme-toggle, v-data, @click). This module adds:
//   the hero dance: three colored cursors waltz in the empty parts of the ballroom floor (above
//   the headline and in the margins beside the text), never over the words or the buttons,
//   leaving fading trails and the odd click ripple;
//   scroll reveals, which also set the footprints of the dance steps walking.
// Nothing moves for people who prefer reduced motion, and the hero pauses off screen.

const V = window.V;
V?.start?.();
document.documentElement.classList.add('js');

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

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

// ---------- the hero dance ----------
const svg = document.getElementById('hero-trails');
const layer = document.getElementById('hero-cursors');
const W = 1600;
const H = 900;
// Each dancer keeps to one free zone of the floor: above the headline, or a margin beside the text.
const dancers = [
  { name: 'Ana', color: '#9fb8c8', zone: 'top', fx: 1, fy: 2, phase: 0, speed: 0.00009 },
  { name: 'Bia', color: '#7fb2a8', zone: 'left', fx: 2, fy: 1, phase: 1.7, speed: 0.00008 },
  { name: 'Caio', color: '#c7a0a8', zone: 'right', fx: 1, fy: 2, phase: 3.6, speed: 0.0001 },
];
const NS = 'http://www.w3.org/2000/svg';
// Room the cursor and its name tag need: the tag sits right of and below the arrow.
const TAG_W = 70;
const TAG_H = 40;
const MIN = 60;

/** The free zones, in pixels of the hero, from where the words and buttons really are. */
function freeZones(box) {
  const rel = (el) => {
    const r = el?.getBoundingClientRect();
    return r && r.width ? { l: r.left - box.left, t: r.top - box.top, r: r.right - box.left, b: r.bottom - box.top } : null;
  };
  const kicker = rel(document.querySelector('.floor .kicker'));
  const lineA = rel(document.querySelector('.split-title .line-a'));
  const lineB = rel(document.querySelector('.split-title .line-b'));
  const words = ['.floor .hero-lead', '.floor .hero-cta', '.floor .hero-note'].map((q) => rel(document.querySelector(q))).filter(Boolean);
  const motion = rel(document.querySelector('.motion-btn'));
  if (!lineA || !words.length) return {};
  const pad = 24;
  const left = Math.min(...words.map((w) => w.l));
  const right = Math.max(...words.map((w) => w.r));
  const bottom = box.height - pad;
  // The pause control sits in the top right corner: the top zone stops short of it.
  const topRight = motion && motion.t < lineA.t ? motion.l - pad : box.width - pad;
  const zones = {
    top: { l: pad, t: pad, r: topRight - TAG_W, b: Math.min(kicker ? kicker.t : lineA.t, lineA.t) - pad - TAG_H },
    left: { l: pad, t: lineA.b + pad, r: left - pad - TAG_W, b: bottom - TAG_H },
    right: { l: right + pad, t: (lineB ? lineB.b : lineA.b) + pad, r: box.width - pad - TAG_W, b: bottom - TAG_H },
  };
  for (const [k, z] of Object.entries(zones)) if (z.r - z.l < MIN || z.b - z.t < MIN) delete zones[k];
  return zones;
}

if (svg && layer) {
  for (const d of dancers) {
    d.trail = [];
    d.path = document.createElementNS(NS, 'path');
    d.path.setAttribute('fill', 'none');
    d.path.setAttribute('stroke', d.color);
    d.path.setAttribute('stroke-width', '2');
    d.path.setAttribute('stroke-linecap', 'round');
    d.path.setAttribute('stroke-linejoin', 'round');
    d.path.setAttribute('vector-effect', 'non-scaling-stroke');
    svg.appendChild(d.path);
    d.el = document.createElement('div');
    d.el.className = 'hc';
    d.el.style.setProperty('--c', d.color);
    d.el.innerHTML = `<svg viewBox="0 0 24 24"><path d="M4 2.5 19.5 12l-7 1.6L9 20.5z"/></svg><span>${d.name}</span>`;
    layer.appendChild(d.el);
    d.nextClick = 1500 + Math.random() * 3000;
  }

  let zones = {};
  let zonesAt = -1e9;
  let size = '';

  /** A figure eight inside the dancer's zone, in hero pixels, or null when it has no room. */
  const at = (d, t) => {
    const z = zones[d.zone];
    if (!z) return null;
    const a = t * d.speed * Math.PI * 2 + d.phase;
    const cx = (z.l + z.r) / 2;
    const cy = (z.t + z.b) / 2;
    return { x: cx + ((z.r - z.l) / 2) * Math.sin(a * d.fx) * Math.cos(a * 0.13), y: cy + ((z.b - z.t) / 2) * Math.sin(a * d.fy + d.phase * 0.5) };
  };

  let raf = 0;
  let paused = reduced;
  let visible = true;
  let last = performance.now();
  let clock = 9000;

  function measure(now, box) {
    const key = `${Math.round(box.width)}x${Math.round(box.height)}`;
    if (now - zonesAt < 500 && key === size) return;
    zonesAt = now;
    if (key !== size) for (const d of dancers) d.trail = [];
    size = key;
    zones = freeZones(box);
  }

  function draw(now) {
    raf = 0;
    const dt = Math.min(50, now - last);
    last = now;
    clock += dt;
    const box = layer.getBoundingClientRect();
    measure(now, box);
    const sx = W / (box.width || 1);
    const sy = H / (box.height || 1);
    for (const d of dancers) {
      const p = at(d, clock);
      d.el.hidden = !p;
      if (!p) {
        d.trail = [];
        d.path.setAttribute('d', '');
        continue;
      }
      if (!d.trail.length) for (let i = 0; i < 60; i++) d.trail.push(at(d, clock - (60 - i) * 16));
      d.trail.push(p);
      if (d.trail.length > 60) d.trail.shift();
      d.path.setAttribute('d', d.trail.map((q, i) => `${i ? 'L' : 'M'}${(q.x * sx).toFixed(1)} ${(q.y * sy).toFixed(1)}`).join(''));
      d.path.setAttribute('stroke-opacity', '0.55');
      d.el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
      d.nextClick -= dt;
      if (d.nextClick < 0 && !paused) {
        d.nextClick = 2500 + Math.random() * 3500;
        const r = document.createElement('i');
        r.className = 'hc-ripple';
        r.style.cssText = `left:${p.x}px;top:${p.y}px;--c:${d.color}`;
        layer.appendChild(r);
        setTimeout(() => r.remove(), 900);
      }
    }
    if (!paused && visible) raf = requestAnimationFrame(draw);
  }

  const run = () => {
    if (!raf && !paused && visible) {
      last = performance.now();
      raf = requestAnimationFrame(draw);
    }
  };
  // The first paint, also the still frame for reduced motion: wait for the fonts so the words
  // are where they will stay.
  const first = () =>
    requestAnimationFrame((t) => {
      last = t;
      zonesAt = -1e9;
      draw(t);
    });
  first();
  document.fonts?.ready.then(first);

  document.addEventListener('tt-motion', (e) => {
    paused = !!e.detail?.paused;
    run();
  });
  addEventListener('resize', () => {
    zonesAt = -1e9;
    requestAnimationFrame(draw);
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      run();
    }).observe(layer);
  }
  document.addEventListener('visibilitychange', () => {
    visible = !document.hidden;
    run();
  });
}
