/**
 * Procedurally drawn headstock for any string count (pegs split left/right, low strings outermost).
 * Everything lives in one 400-wide coordinate space so the HTML note buttons can be
 * positioned in percentages and scale together with the SVG.
 */
export const HS_WIDTH = 400;

export interface PegLayout {
  index: number;
  side: 'left' | 'right';
  y: number;
}

export interface HeadstockLayout {
  height: number;
  nutY: number;
  pegs: PegLayout[];
}

const Y0 = 112;
const SPACING = 74;
const POST_X = 148;
const KEY_X = 86;
export const BUTTON_X = 36;

export function layoutHeadstock(strings: number): HeadstockLayout {
  const left = Math.ceil(strings / 2);
  const rows = Math.max(left, strings - left);
  const lastY = Y0 + (rows - 1) * SPACING;
  const nutY = lastY + 122;
  const pegs: PegLayout[] = [];
  for (let i = 0; i < left; i++) pegs.push({ index: left - 1 - i, side: 'left', y: Y0 + i * SPACING });
  for (let j = 0; j < strings - left; j++) pegs.push({ index: left + j, side: 'right', y: Y0 + j * SPACING });
  return { height: nutY + 70, nutY, pegs };
}

type Pt = [number, number];
interface Seg {
  c1: Pt;
  c2: Pt;
  to: Pt;
}

function bodyPath(lastY: number, nutY: number): string {
  const start: Pt = [154, nutY];
  const left: Seg[] = [
    { c1: [154, nutY - 40], c2: [114, lastY + 76], to: [111, lastY + 28] },
    { c1: [109, lastY - 20], c2: [106, Y0 - 10], to: [106, Y0 - 46] },
    { c1: [106, Y0 - 66], c2: [112, 52], to: [128, 47] },
    { c1: [152, 40], c2: [172, 46], to: [186, 30] },
    { c1: [191, 25], c2: [196, 22], to: [200, 22] },
  ];
  const m = ([x, y]: Pt): Pt => [HS_WIDTH - x, y];
  let d = `M${start}`;
  for (const s of left) d += ` C${s.c1} ${s.c2} ${s.to}`;
  // Mirror back down the right side.
  for (let i = left.length - 1; i >= 0; i--) {
    const prev = i === 0 ? start : left[i - 1].to;
    d += ` C${m(left[i].c2)} ${m(left[i].c1)} ${m(prev)}`;
  }
  return d + ' Z';
}

export function nutX(index: number, strings: number): number {
  const spread = Math.min(72, 14 * (strings - 1));
  return strings === 1 ? 200 : 200 - spread / 2 + (spread * index) / (strings - 1);
}

export interface StringPath {
  index: number;
  d: string;
  width: number;
}

/** Geometry of each string from its peg post, over the nut, down the neck. */
export function stringPaths(strings: number): StringPath[] {
  const L = layoutHeadstock(strings);
  return L.pegs.map(({ index, side, y }) => {
    const px = side === 'left' ? POST_X : HS_WIDTH - POST_X;
    const nx = nutX(index, strings);
    return { index, d: `M${px} ${y} L${nx} ${L.nutY} L${nx} ${L.height}`, width: 2.6 - (1.5 * index) / Math.max(1, strings - 1) };
  });
}

export interface HeadstockOptions {
  /** Draw strings into the SVG (the web app styles them with CSS). */
  strings?: boolean;
  /** Procedural wood grain; needs feTurbulence, which react-native-svg lacks. */
  grain?: boolean;
}

export function headstockSvg(strings: number, opts: HeadstockOptions = {}): string {
  const { strings: withStrings = true, grain = true } = opts;
  const L = layoutHeadstock(strings);
  const lastY = Math.max(...L.pegs.map((p) => p.y));
  const body = bodyPath(lastY, L.nutY);
  const H = L.height;

  const keys = L.pegs
    .map(({ side, y }) => {
      const kx = side === 'left' ? KEY_X : HS_WIDTH - KEY_X;
      const px = side === 'left' ? POST_X : HS_WIDTH - POST_X;
      const sx = side === 'left' ? kx + 12 : kx - 26;
      return `
      <rect x="${sx}" y="${y - 4.5}" width="14" height="9" rx="2" fill="url(#shaft)"/>
      <g transform="translate(${kx} ${y})">
        <ellipse rx="18" ry="27" fill="#0d0d0f" opacity=".45" transform="translate(${side === 'left' ? -2 : 2} 3)"/>
        <ellipse rx="18" ry="27" fill="url(#chrome)"/>
        <ellipse rx="18" ry="27" fill="none" stroke="#1a1a1c" stroke-opacity=".6" stroke-width="1"/>
        <ellipse rx="9" ry="20" cx="${side === 'left' ? -4 : 4}" cy="-2" fill="#fff" opacity=".35"/>
      </g>
      <circle cx="${px}" cy="${y + 2}" r="12" fill="#000" opacity=".35"/>
      <circle cx="${px}" cy="${y}" r="12" fill="url(#bushing)"/>
      <circle cx="${px}" cy="${y}" r="5.5" fill="url(#post)"/>`;
    })
    .join('');

  const stringsSvg = withStrings
    ? stringPaths(strings)
        .map((p) => `<path class="hs-string" data-string="${p.index}" d="${p.d}" stroke-width="${p.width.toFixed(2)}"/>`)
        .join('')
    : '';

  return `
<svg viewBox="0 0 ${HS_WIDTH} ${H}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <defs>
    <linearGradient id="wood" x1="0" x2="1">
      <stop offset="0" stop-color="#4e1d0c"/>
      <stop offset=".25" stop-color="#7f3818"/>
      <stop offset=".5" stop-color="#9c4a22"/>
      <stop offset=".75" stop-color="#7f3818"/>
      <stop offset="1" stop-color="#4e1d0c"/>
    </linearGradient>
    <linearGradient id="woodShade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#000" stop-opacity=".25"/>
      <stop offset=".35" stop-color="#000" stop-opacity="0"/>
      <stop offset="1" stop-color="#000" stop-opacity=".3"/>
    </linearGradient>
    <linearGradient id="fretboard" x1="0" x2="1">
      <stop offset="0" stop-color="#24150e"/>
      <stop offset=".5" stop-color="#3d2518"/>
      <stop offset="1" stop-color="#24150e"/>
    </linearGradient>
    <linearGradient id="chrome" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#fdfdfd"/>
      <stop offset=".35" stop-color="#b9bcc2"/>
      <stop offset=".55" stop-color="#6d7178"/>
      <stop offset=".75" stop-color="#d4d7db"/>
      <stop offset="1" stop-color="#5b5e64"/>
    </linearGradient>
    <linearGradient id="shaft" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#f2f2f2"/>
      <stop offset=".5" stop-color="#8d9096"/>
      <stop offset="1" stop-color="#4a4c50"/>
    </linearGradient>
    <radialGradient id="bushing" cx=".35" cy=".35" r=".75">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset=".45" stop-color="#c4c7cc"/>
      <stop offset="1" stop-color="#6a6d73"/>
    </radialGradient>
    <radialGradient id="post" cx=".4" cy=".4" r=".7">
      <stop offset="0" stop-color="#e9e9e9"/>
      <stop offset="1" stop-color="#7c7f85"/>
    </radialGradient>
    <linearGradient id="truss" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#2a1209"/>
      <stop offset="1" stop-color="#150905"/>
    </linearGradient>
    ${
      grain
        ? `<filter id="grain" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.55 0.008" numOctaves="3" seed="11"/>
      <feColorMatrix type="matrix" values="0 0 0 0 0.16  0 0 0 0 0.05  0 0 0 0 0.02  0.9 0 0 0 -0.3"/>
    </filter>`
        : ''
    }
    ${
      withStrings
        ? `<filter id="glow" x="-50%" y="-10%" width="200%" height="120%">
      <feGaussianBlur stdDeviation="2.4" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>`
        : ''
    }
    <clipPath id="bodyClip"><path d="${body}"/></clipPath>
  </defs>

  <rect x="154" y="${L.nutY}" width="92" height="${H - L.nutY}" fill="url(#fretboard)"/>
  <rect x="152" y="${L.nutY}" width="3" height="${H - L.nutY}" fill="#e8dcc0" opacity=".85"/>
  <rect x="245" y="${L.nutY}" width="3" height="${H - L.nutY}" fill="#e8dcc0" opacity=".85"/>
  <rect x="155" y="${L.nutY + 52}" width="90" height="3" fill="#b8bcc2"/>

  <path d="${body}" fill="#000" opacity=".4" transform="translate(0 6)"/>
  <path d="${body}" fill="url(#wood)"/>
  <g clip-path="url(#bodyClip)">
    ${grain ? `<rect width="${HS_WIDTH}" height="${H}" filter="url(#grain)"/>` : ''}
    <rect width="${HS_WIDTH}" height="${H}" fill="url(#woodShade)"/>
    <path d="${body}" fill="none" stroke="#1d0c05" stroke-width="22" stroke-opacity=".9"/>
    <path d="${body}" fill="none" stroke="#efe3c6" stroke-width="15"/>
    <path d="M200 ${L.nutY - 118} C214 ${L.nutY - 118} 218 ${L.nutY - 80} 222 ${L.nutY - 40} C224 ${L.nutY - 22} 224 ${L.nutY - 8} 224 ${L.nutY} L176 ${L.nutY} C176 ${L.nutY - 8} 176 ${L.nutY - 22} 178 ${L.nutY - 40} C182 ${L.nutY - 80} 186 ${L.nutY - 118} 200 ${L.nutY - 118} Z" fill="url(#truss)"/>
    <circle cx="200" cy="${L.nutY - 102}" r="3" fill="#8f8f93"/>
    <circle cx="200" cy="${L.nutY - 16}" r="3" fill="#8f8f93"/>
  </g>
  <path d="${body}" fill="none" stroke="#f7eedb" stroke-width="1.5" stroke-opacity=".7"/>
  <rect x="152" y="${L.nutY - 5}" width="96" height="10" rx="1.5" fill="#f1e8d2"/>
  ${keys}
  <g class="hs-strings" fill="none" stroke-linecap="round">${stringsSvg}</g>
</svg>`;
}
