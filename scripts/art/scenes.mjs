// Scenes built from the two parakeets: the tango pose, the ballroom around it, the head mark.
import { bird, rose } from './bird.mjs';
import { INK, LINO, LUA } from './palette.mjs';

/** The two dancers in the tango pose. Returns { defs, svg } in a 640 x 560 frame, floor at y 470. */
export function tango(prefix = 'tg', { light = false } = {}) {
  // The promenade: both face the same way, cheek to cheek, joined wings reaching ahead.
  const rim = light ? 0.55 : 1;
  const lino = bird(`${prefix}-lino`, LINO, { lean: 2, wing: -52, detachWing: true, tail: 62, legs: 'step', eye: 'focus', rim: { left: rim, right: 0.25 * rim } });
  const lua = bird(`${prefix}-lua`, LUA, { lean: 9, wing: -86, tail: 74, legs: 'boleo', eye: 'joy', rim: { left: rim, right: 0.3 * rim } });
  const svg = `<g transform="translate(26 0)">
    <g transform="translate(258 466) scale(1.1)">${lino.svg}</g>
    <g transform="translate(346 472)">${lua.svg}</g>
    <g transform="translate(258 466) scale(1.1)">${lino.wing}<g transform="rotate(2) translate(66 -194)">${rose(prefix, -22, 1.3)}</g></g></g>`;
  return { defs: lino.defs + lua.defs, svg };
}

/** Light beams from two spotlights crossing over the floor. */
export function spotlights(prefix, { w = 640, h = 560, opacity = 0.16, animate = false } = {}) {
  const beam = (id, x, rot, delay) => `<g transform="translate(${x} -40)"><path d="M-26 0L26 0L170 ${h + 60}L-170 ${h + 60}Z" fill="url(#${prefix}-beam)" transform="rotate(${rot})">${
    animate ? `<animateTransform attributeName="transform" type="rotate" values="${rot};${rot + (rot > 0 ? -8 : 8)};${rot}" dur="14s" begin="${delay}s" repeatCount="indefinite" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1"/>` : ''
  }</path></g>`;
  return {
    defs: `<linearGradient id="${prefix}-beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe6a8" stop-opacity="${opacity * 1.6}"/><stop offset=".7" stop-color="#ffe6a8" stop-opacity="${opacity * 0.5}"/><stop offset="1" stop-color="#ffe6a8" stop-opacity="0"/></linearGradient>`,
    svg: `<g style="mix-blend-mode:screen">${beam('l', w * 0.12, -22, 0)}${beam('r', w * 0.88, 22, -7)}</g>`,
  };
}

/** The ballroom floor: a pool of light, faint parquet lines and the dancers' reflection. */
export function floor(prefix, { cx = 320, y = 470, rx = 270, ry = 46, reflect = '', light = false } = {}) {
  const lines = [];
  for (let i = -8; i <= 8; i++) lines.push(`M${cx + i * 14} ${y}L${cx + i * 60} ${y + ry * 2}`);
  return {
    defs: `<radialGradient id="${prefix}-pool" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="${light ? '#e0b04a' : '#ffd36b'}" stop-opacity="${light ? 0.32 : 0.2}"/><stop offset="1" stop-color="#ffd36b" stop-opacity="0"/></radialGradient>
      <linearGradient id="${prefix}-fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <mask id="${prefix}-refmask"><rect x="0" y="${y}" width="${cx * 2}" height="200" fill="url(#${prefix}-fade)"/></mask>
      <clipPath id="${prefix}-floorclip"><ellipse cx="${cx}" cy="${y + 4}" rx="${rx}" ry="${ry}"/></clipPath>`,
    svg: `<ellipse cx="${cx}" cy="${y + 4}" rx="${rx}" ry="${ry}" fill="url(#${prefix}-pool)"/>
      <path d="${lines.join('')}" stroke="${light ? '#7a5a3a' : '#f4e7da'}" stroke-opacity="${light ? 0.12 : 0.06}" stroke-width="1" clip-path="url(#${prefix}-floorclip)"/>
      ${reflect ? `<g mask="url(#${prefix}-refmask)" opacity="${light ? 0.35 : 0.5}"><g transform="translate(0 ${y * 2}) scale(1 -1)">${reflect}</g></g>` : ''}
      <ellipse cx="${cx}" cy="${y + 2}" rx="${rx * 0.42}" ry="7" fill="#000" fill-opacity="${light ? 0.18 : 0.4}"/>`,
  };
}

/** The mascot on its own: dancers, rim light, floor and reflection. Transparent around it. */
export function mascot({ dark = true } = {}) {
  const p = dark ? 'md' : 'ml';
  const t = tango(p, { light: !dark });
  const fl = floor(p, { reflect: t.svg, light: !dark });
  const sp = spotlights(p, { opacity: dark ? 0.075 : 0.06 });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 560" width="640" height="560" role="img">
<title>Lino and Lua, two parakeets dancing tango: Lino leads with a rose in his beak, Lua leans back in a dip</title>
<defs>${t.defs}${fl.defs}${sp.defs}</defs>
${sp.svg}${fl.svg}${t.svg}
</svg>
`;
}

export { INK };
