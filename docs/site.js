// Landing page motion and Voodoo.js start. Voodoo.js runs the theme toggle, the mobile menu and
// the pause button (v-theme-toggle, v-data, @click). This module adds:
//   the hero dance: three colored cursors waltz around the headline on the ballroom floor, on
//   figure eight paths, leaving fading trails and the odd click ripple;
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
const dancers = [
  { name: 'Ana', color: '#9fb8c8', ax: 640, ay: 300, fx: 1, fy: 2, phase: 0, cx: 800, cy: 430, speed: 0.00011 },
  { name: 'Bia', color: '#7fb2a8', ax: 600, ay: 330, fx: 2, fy: 1, phase: 1.7, cx: 780, cy: 450, speed: 0.000095 },
  { name: 'Caio', color: '#c7a0a8', ax: 680, ay: 280, fx: 1, fy: 2, phase: 3.6, cx: 820, cy: 440, speed: 0.00013 },
];
const NS = 'http://www.w3.org/2000/svg';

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

  const at = (d, t) => {
    // A figure eight that drifts, like dancers crossing the floor.
    const a = t * d.speed * Math.PI * 2 + d.phase;
    return { x: d.cx + d.ax * Math.sin(a * d.fx) * Math.cos(a * 0.13), y: d.cy + d.ay * Math.sin(a * d.fy + d.phase * 0.5) };
  };

  let raf = 0;
  let paused = reduced;
  let visible = true;
  let last = performance.now();
  let clock = 9000;

  function draw(now) {
    raf = 0;
    const dt = Math.min(50, now - last);
    last = now;
    clock += dt;
    const box = layer.getBoundingClientRect();
    const sx = box.width / W;
    const sy = box.height / H;
    for (const d of dancers) {
      const p = at(d, clock);
      d.trail.push(p);
      if (d.trail.length > 60) d.trail.shift();
      d.path.setAttribute('d', d.trail.map((q, i) => `${i ? 'L' : 'M'}${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join(''));
      d.path.setAttribute('stroke-opacity', '0.55');
      d.el.style.transform = `translate(${(p.x * sx).toFixed(1)}px, ${(p.y * sy).toFixed(1)}px)`;
      d.nextClick -= dt;
      if (d.nextClick < 0 && !paused) {
        d.nextClick = 2500 + Math.random() * 3500;
        const r = document.createElement('i');
        r.className = 'hc-ripple';
        r.style.cssText = `left:${p.x * sx}px;top:${p.y * sy}px;--c:${d.color}`;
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
  // A still frame with full trails for reduced motion and for the first paint.
  for (let i = 0; i < 60; i++) {
    clock += 16;
    for (const d of dancers) d.trail.push(at(d, clock));
  }
  requestAnimationFrame((t) => {
    last = t;
    draw(t);
  });

  document.addEventListener('tt-motion', (e) => {
    paused = !!e.detail?.paused;
    run();
  });
  addEventListener('resize', () => requestAnimationFrame(draw));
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
