// One parakeet, drawn from layered shapes: one head and body silhouette with volume shading,
// feather scallops, barring on the crown and nape, rim light from the ballroom spotlights, a
// folded or open wing with coverts and fanned primaries, a sweeping tail, a face mask with throat
// spots and cheek patch, and expressive eyes.
//
// Local coordinates: the bird faces right, its feet stand on (0, 0), the crown is near y -253.
// bird() returns { defs, svg }. Pose options:
//   wing      near wing angle in degrees (0 folded; about -130 raises it forward and up, open)
//   farWing   null, or the far wing angle (drawn behind the body, a little darker)
//   tail      tail angle in degrees (positive sweeps it back)
//   lean      body lean in degrees around the feet
//   eye       'open', 'focus', 'confident', 'soft', 'joy', 'wink', 'surprised', 'closed'
//   beakOpen  true for a little open beak (singing, laughing)
//   legs      'stand', 'step' (one leg back), 'kick' (one leg lifted forward), 'tuck'
//   rim       { left, right } rim light strength 0..1 on the back and front edges

import { SHARED } from './palette.mjs';

const f = (n) => Number(n.toFixed(2));

function scallops(id, color, opacity, scale = 1) {
  const w = 12 * scale;
  const h = 9 * scale;
  return `<pattern id="${id}" width="${f(w)}" height="${f(h * 2)}" patternUnits="userSpaceOnUse">
    <path d="M0 ${f(h * 0.2)}q${f(w / 2)} ${f(h * 0.85)} ${f(w)} 0M${f(-w / 2)} ${f(h * 1.2)}q${f(w / 2)} ${f(h * 0.85)} ${f(w)} 0M${f(w / 2)} ${f(h * 1.2)}q${f(w / 2)} ${f(h * 0.85)} ${f(w)} 0" fill="none" stroke="${color}" stroke-opacity="${opacity}" stroke-width="${f(1.1 * scale)}" stroke-linecap="round"/>
  </pattern>`;
}

const BODY = 'M30 -186C63 -166 70 -112 52 -72C38 -46 8 -34 -18 -40C-45 -48 -53 -100 -45 -142C-39 -178 -2 -206 30 -186Z';
const HEAD = { cx: 14, cy: -208, rx: 44, ry: 43 };
const MASK = 'M6 -253C37 -257 61 -241 64 -214C66 -200 61 -189 57 -179C55 -171 54 -166 48 -158C39 -159 30 -167 25 -179C19 -195 17 -224 6 -253Z';
const SHOULDER = [-4, -168];
const ARM = [-2, -150];
const TAIL_BASE = [-34, -52];

export function feather(len, w, fill, vein) {
  return `<path d="M${-w} 0C${-w - 2} ${f(len * 0.3)} ${f(-w * 0.9)} ${f(len * 0.78)} 0 ${len}C${f(w * 0.9)} ${f(len * 0.78)} ${w + 2} ${f(len * 0.3)} ${w} 0Z" fill="${fill}"/><path d="M0 5V${f(len - 7)}" stroke="${vein}" stroke-opacity=".4" stroke-width="1"/>`;
}

// One slender wing for every pose, relative to the shoulder and pointing down: a smooth leading
// edge, scalloped feather tips along the trailing edge, coverts near the shoulder.
const WING2 = 'M-12 -6C10 2 22 46 18 96C16 122 12 142 6 162C2 152 -1 148 -4 156C-6 144 -9 140 -13 146C-14 132 -17 128 -21 132C-21 118 -24 112 -28 114C-28 98 -31 90 -34 90C-38 56 -32 18 -12 -6Z';
const COVERT = 'M-12 -6C10 2 20 30 16 62C8 70 -10 72 -32 64C-34 36 -28 10 -12 -6Z';

function wingShape(P, id) {
  return `<path d="${WING2}" fill="url(#${id}-wing)"/>
    <path d="M18 96C16 122 12 142 6 162C2 152 -1 148 -4 156C-6 144 -9 140 -13 146C-14 132 -17 128 -21 132C-21 118 -24 112 -28 114C-28 98 -31 90 -34 90C-20 98 2 100 18 96Z" fill="url(#${id}-prim)"/>
    <path d="M10 104C6 130 3 146 1 152M0 104C-4 126 -7 136 -9 142M-10 102C-14 118 -17 124 -19 128M-20 98C-24 108 -26 112 -28 112" fill="none" stroke="${P.tailLight}" stroke-opacity=".45" stroke-width="1.1" stroke-linecap="round"/>
    <path d="${COVERT}" fill="url(#${id}-wingscale)"/>
    <path d="M-10 -4C10 4 20 40 18 80" fill="none" stroke="${P.light}" stroke-opacity=".55" stroke-width="2.2" stroke-linecap="round"/>
    <path d="${WING2}" fill="none" stroke="url(#${id}-rimwing)" stroke-width="3" clip-path="url(#${id}-wclip)"/>`;
}

function wingGroup(P, id, angle, far = false, pivot = SHOULDER) {
  const [sx, sy] = pivot;
  const tone = far ? `filter="url(#${id}-dim)"` : '';
  return `<g transform="translate(${sx} ${sy}) rotate(${f(angle)})" ${tone}>${wingShape(P, id)}</g>`;
}

function tailGroup(P, id, angle) {
  const [tx, ty] = TAIL_BASE;
  const one = (len, w, rot, fill, dx = 0) => `<g transform="translate(${dx} 0) rotate(${f(rot)})">${feather(len, w, fill, P.tailLight)}</g>`;
  return `<g transform="translate(${tx} ${ty}) rotate(${f(angle)})">
    ${one(112, 8, 16, P.deep, -3)}
    ${one(126, 8, -8, P.deep, 5)}
    ${one(186, 9, 5, `url(#${id}-tail)`, 0)}
    ${one(176, 8, -2, `url(#${id}-tail)`, 4)}
  </g>`;
}

function legs(kind) {
  const leg = (x1, x2, y2, c = SHARED.leg) => `<path d="M${x1} -46C${x1} -28 ${x2} -14 ${x2} ${y2}" fill="none" stroke="${c}" stroke-width="6.5" stroke-linecap="round"/>`;
  const foot = (x, y, rot = 0, c = SHARED.leg) => `<g transform="translate(${x} ${y}) rotate(${rot})" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round"><path d="M0 0l13 2M0 0l10 7M0 0l-10 3M0 0l-7 6"/></g>`;
  if (kind === 'step') return `<path d="M12 -46C16 -30 26 -18 38 -6" fill="none" stroke="${SHARED.legShade}" stroke-width="6.5" stroke-linecap="round"/>${foot(38, -6, 20, SHARED.legShade)}${leg(-8, -24, 0)}${foot(-24, 0, -6)}`;
  if (kind === 'kick') return `<path d="M12 -46C26 -42 40 -50 52 -66" fill="none" stroke="${SHARED.legShade}" stroke-width="6.5" stroke-linecap="round"/>${foot(52, -66, -44, SHARED.legShade)}${leg(-6, -8, 0)}${foot(-8, 0)}`;
  if (kind === 'boleo') return `<path d="M-8 -46C-22 -40 -36 -46 -48 -60" fill="none" stroke="${SHARED.legShade}" stroke-width="6.5" stroke-linecap="round"/>${foot(-48, -60, -150, SHARED.legShade)}${leg(8, 6, 0)}${foot(6, 0)}`;
  if (kind === 'tuck') return `${leg(-2, -2, 0)}${foot(-2, 0)}`;
  return `${leg(-6, -10, 0)}${leg(10, 12, 0)}${foot(-10, 0)}${foot(12, 0)}`;
}

function eye(kind, P, id) {
  const ex = 37;
  const ey = -214;
  const R = 11;
  const ring = `<circle cx="${ex}" cy="${ey}" r="${R}" fill="${SHARED.eyeRing}"/><circle cx="${ex}" cy="${ey}" r="${R}" fill="none" stroke="${P.faceShade}" stroke-width="1.2"/>`;
  const iris = (r = 8) =>
    `<circle cx="${ex + 0.8}" cy="${ey + 0.6}" r="${r}" fill="${SHARED.iris}"/><circle cx="${ex + 0.8}" cy="${ey + 0.6}" r="${f(r - 2.4)}" fill="#1c2430"/><circle cx="${ex + 3.6}" cy="${ey - 2.8}" r="3" fill="#fff"/><circle cx="${ex - 2.4}" cy="${ey + 3.6}" r="1.3" fill="#fff" fill-opacity=".75"/>`;
  const lidY = (cover) => ey - R + cover * 2 * R;
  const lid = (cover, tilt = 0) =>
    `<path d="M${ex - 14} ${ey - 14}H${ex + 14}V${f(lidY(cover) - tilt)}C${ex + 6} ${f(lidY(cover) + 3 - tilt / 2)} ${ex - 6} ${f(lidY(cover) + 3 + tilt / 2)} ${ex - 14} ${f(lidY(cover) + tilt)}Z" fill="${P.face}" clip-path="url(#${id}-eyeclip)"/><path d="M${ex - R + 1} ${f(lidY(cover) + 1 + tilt)}C${ex - 4} ${f(lidY(cover) + 4 + tilt / 2)} ${ex + 4} ${f(lidY(cover) + 4 - tilt / 2)} ${ex + R - 1} ${f(lidY(cover) + 1 - tilt)}" fill="none" stroke="${SHARED.iris}" stroke-opacity=".8" stroke-width="1.8" stroke-linecap="round"/>`;
  const brow = (lift, tilt) => `<path d="M${ex - 11} ${f(ey - 15 - lift + tilt)}C${ex - 4} ${f(ey - 19 - lift)} ${ex + 4} ${f(ey - 19 - lift)} ${ex + 11} ${f(ey - 15 - lift - tilt)}" fill="none" stroke="${P.faceShade}" stroke-width="2.4" stroke-linecap="round"/>`;
  const clip = `<clipPath id="${id}-eyeclip"><circle cx="${ex}" cy="${ey}" r="${R + 0.2}"/></clipPath>`;
  const arc = (dy, bend) => `<path d="M${ex - 9} ${ey + dy}C${ex - 4} ${ey + dy + bend} ${ex + 4} ${ey + dy + bend} ${ex + 9} ${ey + dy}" fill="none" stroke="${SHARED.iris}" stroke-width="3" stroke-linecap="round"/>`;
  switch (kind) {
    case 'joy':
      return { defs: '', svg: `${arc(3, -10)}${brow(3, 0)}` };
    case 'closed':
      return { defs: '', svg: `${arc(-1, 7)}<path d="M${ex - 9} ${ey}l-3 3M${ex - 4} ${ey + 4}l-2 4" stroke="${SHARED.iris}" stroke-width="1.6" stroke-linecap="round"/>${brow(1, 0)}` };
    case 'wink':
      return { defs: '', svg: `${arc(1, -6)}${brow(4, 2)}` };
    case 'surprised':
      return { defs: '', svg: `<circle cx="${ex}" cy="${ey}" r="${R + 1.5}" fill="${SHARED.eyeRing}"/>${iris(6.5)}${brow(7, 0)}` };
    case 'confident':
      return { defs: clip, svg: `${ring}${iris()}${lid(0.4, 2.5)}${brow(1, 3)}` };
    case 'soft':
      return { defs: clip, svg: `${ring}${iris()}${lid(0.32, -1)}${brow(3, -1)}` };
    case 'focus':
      return { defs: clip, svg: `${ring}${iris(7.5)}${lid(0.2, 1)}${brow(0, 3.5)}` };
    default:
      return { defs: '', svg: `${ring}${iris()}${brow(2, 0)}` };
  }
}

export function bird(id, P, o = {}) {
  const { wing = 18, farWing = null, detachWing = false, tail = 22, lean = 0, eye: eyeKind = 'open', beakOpen = false, legs: legKind = 'stand', rim = { left: 1, right: 0.4 }, texture = true } = o;
  const e = eye(eyeKind, P, id);
  // A raised wing reaches up from behind the head; a folded one lies over the back.
  const raised = Math.abs(wing) > 40;
  const defs = `
    <radialGradient id="${id}-body" cx=".46" cy=".26" r=".9"><stop offset="0" stop-color="${P.light}"/><stop offset=".42" stop-color="${P.base}"/><stop offset=".86" stop-color="${P.shade}"/><stop offset="1" stop-color="${P.deep}"/></radialGradient>
    <linearGradient id="${id}-face" x1="0" y1="0" x2="1" y2=".25"><stop offset="0" stop-color="${P.face}" stop-opacity="0"/><stop offset=".3" stop-color="${P.face}" stop-opacity=".92"/><stop offset=".5" stop-color="${P.face}"/><stop offset="1" stop-color="${P.faceShade}"/></linearGradient>
    <linearGradient id="${id}-wing" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="${P.base}"/><stop offset=".55" stop-color="${P.shade}"/><stop offset="1" stop-color="${P.deep}"/></linearGradient>
    <linearGradient id="${id}-prim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.shade}"/><stop offset="1" stop-color="${P.tail}"/></linearGradient>
    <linearGradient id="${id}-tail" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.tailLight}"/><stop offset=".5" stop-color="${P.tail}"/><stop offset="1" stop-color="${P.deep}"/></linearGradient>
    <linearGradient id="${id}-rim" x1="0" y1="0" x2="1" y2=".3"><stop offset="0" stop-color="${SHARED.rim}" stop-opacity="${f(0.95 * rim.left)}"/><stop offset=".45" stop-color="${SHARED.rim}" stop-opacity="0"/><stop offset="1" stop-color="${SHARED.rim}" stop-opacity="${f(0.8 * rim.right)}"/></linearGradient>
    <linearGradient id="${id}-rimwing" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${SHARED.rim}" stop-opacity="${f(0.7 * rim.left)}"/><stop offset=".4" stop-color="${SHARED.rim}" stop-opacity="0"/></linearGradient>
    <radialGradient id="${id}-ao" cx=".5" cy="1" r=".7"><stop offset="0" stop-color="#000" stop-opacity=".42"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
    <radialGradient id="${id}-sheen" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    ${scallops(`${id}-scale`, P.deep, 0.1, 0.7)}
    ${scallops(`${id}-wingscale`, P.bar, 0.38, 0.8)}
    ${scallops(`${id}-bars`, P.bar, 0.7, 0.72)}
    <clipPath id="${id}-bodyclip"><path d="${BODY}"/></clipPath>
    <clipPath id="${id}-headclip"><ellipse cx="${HEAD.cx}" cy="${HEAD.cy}" rx="${HEAD.rx}" ry="${HEAD.ry}"/></clipPath>
    <radialGradient id="${id}-head" cx=".58" cy=".38" r=".75"><stop offset="0" stop-color="${P.light}"/><stop offset=".65" stop-color="${P.base}"/><stop offset="1" stop-color="${P.shade}"/></radialGradient>
    <clipPath id="${id}-wclip"><path d="${WING2}"/></clipPath>
    <filter id="${id}-dim"><feColorMatrix type="matrix" values=".7 0 0 0 0  0 .7 0 0 0  0 0 .74 0 0  0 0 0 1 0"/></filter>
    <filter id="${id}-soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.5"/></filter>
    ${e.defs}`;

  const svg = `<g transform="rotate(${f(lean)} 0 0)">
    ${farWing === null ? '' : wingGroup(P, id, farWing, true)}
    ${tailGroup(P, id, tail)}
    ${legs(legKind)}
    <path d="${BODY}" fill="url(#${id}-body)"/>
    <g clip-path="url(#${id}-bodyclip)">
      ${texture ? `<rect x="-60" y="-200" width="140" height="170" fill="url(#${id}-scale)"/>` : ''}
      <rect x="-56" y="-200" width="64" height="60" fill="url(#${id}-bars)" opacity=".75"/>
      <ellipse cx="4" cy="-44" rx="50" ry="26" fill="url(#${id}-ao)"/>
      <ellipse cx="34" cy="-128" rx="24" ry="32" fill="url(#${id}-sheen)"/>
    </g>
    <path d="M44 -146q6 4 11 0M36 -130q6 4 11 0M50 -120q5 4 10 0M42 -106q6 4 11 0M52 -92q5 4 9 0" fill="none" stroke="${P.light}" stroke-opacity=".45" stroke-width="1.4" stroke-linecap="round"/>
    <path d="${BODY}" fill="none" stroke="url(#${id}-rim)" stroke-width="5" clip-path="url(#${id}-bodyclip)" filter="url(#${id}-soft)"/>
    ${raised ? '' : wingGroup(P, id, wing, false, SHOULDER)}
    <ellipse cx="${HEAD.cx}" cy="${HEAD.cy}" rx="${HEAD.rx}" ry="${HEAD.ry}" fill="url(#${id}-head)"/>
    <g clip-path="url(#${id}-headclip)"><rect x="-40" y="-262" width="72" height="96" fill="url(#${id}-bars)"/></g>
    <path d="${MASK}" fill="url(#${id}-face)"/>
    <path d="M10 -251C38 -256 60 -240 64 -216" fill="none" stroke="#fff" stroke-opacity=".38" stroke-width="2.5" stroke-linecap="round"/>
    <ellipse cx="${HEAD.cx}" cy="${HEAD.cy}" rx="${HEAD.rx}" ry="${HEAD.ry}" fill="none" stroke="url(#${id}-rim)" stroke-width="4.5" clip-path="url(#${id}-headclip)" filter="url(#${id}-soft)"/>
    <circle cx="33" cy="-162" r="3" fill="${P.bar}"/><circle cx="42" cy="-164" r="3" fill="${P.bar}"/><circle cx="50" cy="-169" r="2.7" fill="${P.bar}"/>
    <ellipse cx="47" cy="-184" rx="5.5" ry="8" fill="${SHARED.cheek}" transform="rotate(-18 47 -184)"/>
    ${e.svg}
    <ellipse cx="57" cy="-213" rx="7" ry="5" fill="${P.cere}" transform="rotate(-24 57 -213)"/>
    <path d="M54 -208C67 -212 76 -203 72 -189C70 -182 65 -180 62 -182C64 -190 61 -196 52 -198Z" fill="${SHARED.beak}"/>
    <path d="M67 -205C71 -199 71 -191 67 -185" fill="none" stroke="${SHARED.beakShade}" stroke-width="1.6" stroke-linecap="round"/>
    ${beakOpen ? `<path d="M53 -196C59 -193 62 -187 59 -181C55 -184 52 -189 51 -195Z" fill="${SHARED.beakShade}"/><path d="M55 -193C58 -190 59 -187 58 -184" stroke="#8a6f74" stroke-width="2" stroke-linecap="round"/>` : `<path d="M53 -197C59 -195 62 -190 60 -186C56 -188 53 -192 52 -196Z" fill="${SHARED.beakShade}"/>`}
    ${raised && !detachWing ? wingGroup(P, id, wing, false, ARM) : ''}
  </g>`;
  // A detached wing is drawn by the scene on top of another bird (an arm around a partner).
  const wingSvg = raised && detachWing ? `<g transform="rotate(${f(lean)} 0 0)">${wingGroup(P, id, wing, false, ARM)}</g>` : '';
  return { defs, svg, wing: wingSvg };
}

/** A small rose, held in a beak or lying on the floor. The origin is the end of the stem. */
export function rose(_id, angle = 0, scale = 1) {
  return `<g transform="rotate(${angle}) scale(${scale})">
    <path d="M0 0C10 -6 26 -10 40 -8" fill="none" stroke="${SHARED.leaf}" stroke-width="3" stroke-linecap="round"/>
    <path d="M16 -6C18 -16 28 -18 32 -14C26 -12 21 -9 16 -6Z" fill="${SHARED.leaf}"/>
    <g transform="translate(48 -10)">
      <circle r="12" fill="${SHARED.roseDeep}"/>
      <path d="M-11 -2C-9 -13 7 -15 11 -4C7 -10 -4 -10 -7 0Z" fill="${SHARED.rose}"/>
      <path d="M-4 2C-6 -6 4 -8 6 -2C4 -5 -1 -4 -1 0Z" fill="${SHARED.roseLight}"/>
      <path d="M-12 2C-9 11 7 13 12 3C7 8 -4 8 -12 2Z" fill="${SHARED.rose}"/>
    </g>
  </g>`;
}
