// Hero: pixelated avatar assembling cell by cell + name lighting up left to right.
import { PNG } from 'pngjs';
import { readFileSync } from 'node:fs';
import { THEMES, Anim, shell, rect, f2, rng } from './lib.mjs';

const BUILD = 2.0;
const COLS = 30;
const W = 860, H = 520;
const NAME = 'AMMARIN';

const FONT5 = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  N: ['10001', '11001', '10101', '10101', '10011', '10001', '10001'],
};

// ---- read avatar, turn into a COLS-wide grid of shade levels ----
const png = PNG.sync.read(readFileSync(new URL('../avatar.png', import.meta.url)));
const { width: iw, height: ih, data } = png;
const px = (x, y) => (y * iw + x) * 4;
// "lit" pixel = opaque and not the dark gap between the source's own squares
const isLit = (i) => data[i + 3] > 128 && data[i + 1] > 60;

let x0 = iw, x1 = 0, y0 = ih, y1 = 0;
for (let y = 0; y < ih; y++) for (let x = 0; x < iw; x++) {
  if (isLit(px(x, y))) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
}
const B = (x1 - x0 + 1) / COLS;
const ROWS = Math.ceil((y1 - y0 + 1) / B);
const cells = [];
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
  let n = 0, g = 0;
  const ya = Math.floor(y0 + r * B), yb = Math.min(ih, Math.floor(y0 + (r + 1) * B));
  const xa = Math.floor(x0 + c * B), xb = Math.min(iw, Math.floor(x0 + (c + 1) * B));
  for (let y = ya; y < yb; y++) for (let x = xa; x < xb; x++) {
    const i = px(x, y);
    if (isLit(i)) { n++; g += data[i + 1]; }
  }
  if (n / ((yb - ya) * (xb - xa)) > 0.35) cells.push({ r, c, g: g / n });
}
const sorted = cells.map((k) => k.g).sort((a, b) => a - b);
const q = [0.2, 0.4, 0.6, 0.8].map((p) => sorted[Math.floor(p * sorted.length)]);
for (const k of cells) k.s = q.filter((t) => k.g >= t).length;

const rand = rng(7);
const BUCKETS = 36;
const order = cells.map((_, i) => i).sort(() => rand() - 0.5);
order.forEach((ci, n) => { cells[ci].b = Math.floor((n / cells.length) * BUCKETS); });

const FIG_H = 480, p = FIG_H / ROWS, fx = 40, fy = (H - FIG_H) / 2, gap = Math.max(1, p * 0.14);
const NP = 12, NS = 11, nameCols = NAME.length * 6 - 1, nx = 300, ny = 205;

export function heroSvg(name) {
  const T = THEMES[name], a = new Anim();
  let figure = '';
  for (let b = 0; b < BUCKETS; b++) {
    let paths = '';
    for (let s = 0; s < 5; s++) {
      const d = cells.filter((k) => k.b === b && k.s === s).map((k) => rect(fx + k.c * p, fy + k.r * p, p - gap)).join('');
      if (d) paths += `<path fill="${T.shades[s]}" d="${d}"/>`;
    }
    figure += `<g class="${a.cls(0.1 + (b * BUILD) / BUCKETS)}">${paths}</g>`;
  }
  let off = '', lit = '';
  const litCols = Array.from({ length: nameCols }, () => '');
  for (let L = 0; L < NAME.length; L++) {
    const g = FONT5[NAME[L]];
    for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) {
      const col = L * 6 + c, d = rect(nx + col * NP, ny + r * NP, NS);
      off += d;
      if (g[r][c] === '1') litCols[col] += d;
    }
  }
  litCols.forEach((d, col) => {
    if (d) lit += `<g class="${a.cls(0.4 + (col * 1.8) / nameCols)}"><path fill="${T.lit}" d="${d}"/></g>`;
  });
  const sy = ny + 7 * NP + 56;
  const body = `<g>${figure}</g><path fill="${T.off}" d="${off}"/>${lit}` +
    `<g class="${a.cls(0.2)}"><text x="${nx}" y="${ny - 28}" font-size="24" fill="${T.text}">$ whoami</text></g>` +
    `<g class="${a.cls(2.6)}"><text x="${nx}" y="${sy}" font-size="28" fill="${T.dim}">Software Developer</text>` +
    `<rect class="cur" x="${f2(nx + 19 * 16.9 + 6)}" y="${sy - 22}" width="14" height="26" fill="${T.text}"/></g>`;
  return shell(T, W, H, 'AMMARIN, Software Developer', body, a, { extra: '.cur{animation:cur 1s steps(1) infinite}@keyframes cur{50%{opacity:0}}' });
}
