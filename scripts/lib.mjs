// Shared bits: themes, animation keyframe registry, SVG shell, outlined text.
import { readFileSync } from 'node:fs';
import opentype from 'opentype.js';
export const CYCLE = 4; // seconds; every animated element shares this duration and plays once
export const FONT = "'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace";

export const THEMES = {
  dark: {
    bg: '#0d1117', border: '#30363d', off: '#161b22', lit: '#39d353', text: '#7ee787', dim: '#8b949e',
    shades: ['#0e4429', '#006d32', '#26a641', '#39d353', '#7ee787'],
  },
  light: {
    bg: '#ffffff', border: '#d0d7de', off: '#ebedf0', lit: '#1a7f37', text: '#116329', dim: '#57606a',
    shades: ['#b7ecc2', '#7dd88f', '#3fbf5f', '#1a9a3c', '#116329'],
  },
};

export const f2 = (n) => +n.toFixed(2);
export const rect = (x, y, s) => `M${f2(x)} ${f2(y)}h${f2(s)}v${f2(s)}h${f2(-s)}z`;
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function rng(seed) { // mulberry32: same seed -> same SVG bytes, so Actions only commits real changes
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Each distinct start time gets one @keyframes. The "delay" lives in the percentages, so all
// elements share one duration; the scene plays once and stays assembled.
export class Anim {
  m = new Map();
  cls(t, rise = false) {
    const k = (rise ? 'r' : 'f') + f2(t);
    if (!this.m.has(k)) this.m.set(k, 'a' + this.m.size);
    return this.m.get(k);
  }
  css() {
    let s = `[class^=a]{animation-duration:${CYCLE}s;animation-timing-function:linear;animation-iteration-count:1;animation-fill-mode:both}`;
    for (const [k, n] of this.m) {
      const rise = k[0] === 'r', p = f2((+k.slice(1) / CYCLE) * 100);
      const from = rise ? ';transform:translateY(16px)' : '', to = rise ? ';transform:none' : '';
      s += `.${n}{animation-name:${n}}@keyframes ${n}{0%,${p}%{opacity:0${from}}${f2(p + (rise ? 2 : 1.2))}%,100%{opacity:1${to}}}`;
    }
    return s;
  }
}

export function shell(T, w, h, title, body, a, { panel = true, extra = '' } = {}) {
  const bg = panel ? `<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="12" fill="${T.bg}" stroke="${T.border}"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-labelledby="t"><title id="t">${esc(title)}</title>` +
    `<style>text{font-family:${FONT}}${a.css()}${extra}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>${flushDefs()}${bg}${body}</svg>`;
}

export function header(T, a, label) {
  const cells = [1, 2, 3].map((i) => `<path fill="${T.shades[i]}" d="${rect(30 + (i - 1) * 16, 26, 12)}"/>`).join('');
  return `<g class="${a.cls(0.1)}">${cells}${txt(86, 38, 20, T.text, label, 'font-weight="700"')}</g>`;
}

const mark = /[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/; // Thai combining marks take no width
const vis = (c) => (mark.test(c) ? 0 : 1);
export function wrap(text, max, maxLines) {
  const cs = [...text.replace(/\s+/g, ' ').trim()], out = [];
  let i = 0;
  while (i < cs.length && out.length < maxLines) {
    let w = 0, j = i, sp = -1;
    while (j < cs.length && w + vis(cs[j]) <= max) { if (cs[j] === ' ') sp = j; w += vis(cs[j]); j++; }
    if (j < cs.length && sp > i) j = sp;
    out.push(cs.slice(i, j).join('').trim());
    i = j; while (cs[i] === ' ') i++;
  }
  if (i < cs.length) out[out.length - 1] = out[out.length - 1].replace(/.$/u, '') + '…';
  return out;
}

// ---- text as outlines (JetBrains Mono, OFL): looks the same everywhere, no font loading in the SVG ----
const load = (w) => {
  const b = readFileSync(new URL(`../node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-${w}-normal.woff`, import.meta.url));
  return opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
};
const FONTS = { 400: load(400), 700: load(700) };
const glyphs = new Map(); // glyph paths are defined once per SVG and referenced with <use>
const glyphId = (ch, bold) => {
  const k = (bold ? 'b' : 'r') + ch.codePointAt(0);
  if (!glyphs.has(k)) glyphs.set(k, { id: 'g' + glyphs.size, d: FONTS[bold ? 700 : 400].charToGlyph(ch).getPath(0, 0, 100).toPathData(0) });
  return glyphs.get(k).id;
};
const flushDefs = () => {
  const d = [...glyphs.values()].map((g) => `<path id="${g.id}" d="${g.d}"/>`).join('');
  glyphs.clear();
  return d ? `<defs>${d}</defs>` : '';
};
export function txt(x, y, size, fill, s, extra = '') {
  const bold = /font-weight="700"/.test(extra), anchor = (extra.match(/text-anchor="(\w+)"/) || [])[1] || 'start';
  const f = FONTS[bold ? 700 : 400], chars = [...s];
  // glyph missing in the font (e.g. Thai): fall back to a normal <text> so the system font draws it
  if (chars.some((c) => c !== ' ' && !f.charToGlyphIndex(c))) return `<text x="${f2(x)}" y="${f2(y)}" font-size="${size}" fill="${fill}" ${extra}>${esc(s)}</text>`;
  const adv = 60, w = chars.length * adv * (size / 100);
  const x0 = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x;
  const uses = chars.map((c, i) => (c === ' ' ? '' : `<use href="#${glyphId(c, bold)}" x="${i * adv}"/>`)).join('');
  return `<g transform="translate(${f2(x0)} ${f2(y)}) scale(${size / 100})" fill="${fill}">${uses}</g>`;
}
export const textWidth = (s, size) => [...s].length * 0.6 * size;
