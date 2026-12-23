// Builds every SVG in assets/, README.md and preview.html from config.json + data.json.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { THEMES, Anim, shell, header, rect, f2, esc, wrap } from './lib.mjs';
import { heroSvg } from './hero.mjs';

const root = new URL('../', import.meta.url);
const read = (f) => JSON.parse(readFileSync(new URL(f, root), 'utf8'));
const cfg = read('config.json'), data = read('data.json');
const W = 860;
const fmt = (v) => (v >= 1000 ? (v / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : String(v));
const txt = (x, y, size, fill, s, extra = '') => `<text x="${f2(x)}" y="${f2(y)}" font-size="${size}" fill="${fill}" ${extra}>${esc(s)}</text>`;

// ---------- 2. timeline (git log) ----------
function timeline(T) {
  const a = new Anim(), P = 72, y0 = 92, n = cfg.timeline.length;
  let body = header(T, a, 'Experience');
  cfg.timeline.forEach((e, i) => {
    const y = y0 + i * P;
    const link = i < n - 1 ? `<path d="M40 ${y + 18}V${y + P}" stroke="${T.border}" stroke-width="3"/>` : '';
    const head = e.head ? `<tspan fill="${T.lit}" font-size="20">  (HEAD -> main)</tspan>` : '';
    body += `<g class="${a.cls(0.3 + i * 0.35, true)}">${link}<path fill="${T.lit}" d="${rect(33, y + 2, 14)}"/>` +
      `<text x="64" y="${y + 16}" font-size="26" fill="${T.text}">${esc(e.org)}${head}</text>` +
      txt(64, y + 47, 23, T.dim, `${e.when} · ${e.role}`) + '</g>';
  });
  return shell(T, W, y0 + n * P + 10, 'Experience timeline', body, a);
}

// ---------- 3. tech stack ----------
const ICONS = {
  Vue: (T) => `<path fill="${T.lit}" d="M6 10H22L40 42L58 10H74L40 70Z"/><path fill="${T.shades[1]}" d="M22 10H33L40 22L47 10H58L40 42Z"/>`,
  Nuxt: (T) => `<path fill="${T.shades[1]}" d="M62 40L78 70H46Z"/><path fill="${T.lit}" d="M34 14L66 70H2Z"/>`,
  NestJS: (T) => `<circle cx="40" cy="40" r="30" fill="none" stroke="${T.lit}" stroke-width="6"/>${txt(40, 53, 38, T.lit, 'N', 'text-anchor="middle" font-weight="700"')}`,
  TypeScript: (T) => `<rect x="6" y="6" width="68" height="68" rx="8" fill="${T.lit}"/>${txt(40, 54, 32, T.bg, 'TS', 'text-anchor="middle" font-weight="700"')}`,
  n8n: (T) => `<g stroke="${T.shades[1]}" stroke-width="5"><path d="M14 40L44 22M14 40L44 58M44 22L68 40M44 58L68 40"/></g>` +
    [[14, 40], [44, 22], [44, 58], [68, 40]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="${T.lit}"/>`).join(''),
  Supabase: (T) => `<path fill="${T.lit}" d="M46 6L12 46H38L34 74L68 32H42Z"/>`,
};
function stack(T) {
  const a = new Anim();
  let body = header(T, a, 'Tech stack');
  cfg.stack.forEach((s, i) => {
    const x = 30 + (i % 3) * 270, y = 80 + Math.floor(i / 3) * 130;
    body += `<g class="${a.cls(0.3 + i * 0.3, true)}"><rect x="${x}" y="${y}" width="252" height="104" rx="8" fill="${T.off}"/>` +
      `<g transform="translate(${x + 14} ${y + 12})">${ICONS[s](T)}</g>` + txt(x + 102, y + 61, 24, T.text, s) + '</g>';
  });
  return shell(T, W, 350, 'Tech stack: ' + cfg.stack.join(', '), body, a);
}

// ---------- 4. stats + languages ----------
function alloc(vals, total) { // largest-remainder split of `total` cells
  const sum = vals.reduce((s, v) => s + v, 0);
  if (!sum) return vals.map(() => 0);
  const raw = vals.map((v) => (v / sum) * total), base = raw.map(Math.floor);
  const left = total - base.reduce((s, v) => s + v, 0);
  raw.map((r, i) => [r - base[i], i]).sort((x, y) => y[0] - x[0]).slice(0, left).forEach(([, i]) => base[i]++);
  return base;
}
function langList() {
  const all = data.languages, top = all.slice(0, 4);
  const other = all.slice(4).reduce((s, l) => s + l.bytes, 0);
  const sum = all.reduce((s, l) => s + l.bytes, 0) || 1;
  const items = top.map((l) => ({ name: l.name, color: l.color, v: l.bytes }));
  if (other) items.push({ name: 'Other', color: null, v: other });
  return items.map((i) => ({ ...i, pct: (i.v / sum) * 100 }));
}
function stats(T) {
  const a = new Anim(), S = data.stats;
  const active = data.calendar.flat().filter((d) => d.count > 0).length;
  const bars = [['contribs', S.contribs], ['active days', active], ['repos', S.repos], ['stars', S.stars]];
  const max = Math.max(...bars.map(([, v]) => v), 1), ROWS = 10, base = 390;
  let body = header(T, a, 'Stats · last 12 months');
  bars.forEach(([label, v], i) => {
    const cx = 64 + i * 120, n = v ? Math.max(1, Math.round(ROWS * Math.sqrt(v / max))) : 0; // sqrt scale; exact value is printed above
    for (let j = 0; j < n; j++) {
      const y = base - (j + 1) * 28 + 4;
      body += `<g class="${a.cls(0.3 + i * 0.3 + j * 0.07)}"><path fill="${T.shades[Math.min(4, Math.floor((j / ROWS) * 5))]}" d="${rect(cx - 26, y, 24)}${rect(cx + 2, y, 24)}"/></g>`;
    }
    body += `<g class="${a.cls(0.3 + i * 0.3 + n * 0.07)}">${txt(cx, 98, 26, T.text, fmt(v), 'text-anchor="middle"')}</g>` +
      txt(cx, 424, 20, T.dim, label, 'text-anchor="middle"');
  });
  const langs = langList(), counts = alloc(langs.map((l) => l.v), 40);
  body += txt(500, 98, 22, T.dim, 'languages') +
    `<path fill="${T.off}" d="${Array.from({ length: 40 }, (_, i) => rect(500 + (i % 8) * 36, 114 + Math.floor(i / 8) * 36, 30)).join('')}"/>`;
  let k = 0;
  langs.forEach((l, li) => {
    const color = l.color ?? T.dim;
    for (let c = 0; c < counts[li]; c++, k++) {
      body += `<g class="${a.cls(0.3 + k * 0.045)}"><path fill="${color}" d="${rect(500 + (k % 8) * 36, 114 + Math.floor(k / 8) * 36, 30)}"/></g>`;
    }
  });
  langs.forEach((l, i) => {
    const y = 322 + i * 30, pct = l.pct < 1 ? '<1' : Math.round(l.pct);
    body += `<g class="${a.cls(2.4 + i * 0.12)}"><path fill="${l.color ?? T.dim}" d="${rect(500, y - 15, 16)}"/>${txt(526, y, 22, T.text, `${l.name} ${pct}%`)}</g>`;
  });
  const alt = `Last 12 months: ${S.contribs} contributions on ${active} active days; ${S.stars} stars on ${S.repos} public repos. Top languages: ${langs.map((l) => l.name).join(', ')}`;
  return [shell(T, W, 460, alt, body, a), alt];
}

// ---------- 5. contribution graph + streak ----------
function streaks() {
  const days = data.calendar.flat();
  let cur = 0, i = days.length - 1;
  if (days[i].count === 0) i--; // today may not be done yet
  for (; i >= 0 && days[i].count > 0; i--) cur++;
  let best = 0, run = 0;
  for (const d of days) { run = d.count > 0 ? run + 1 : 0; best = Math.max(best, run); }
  return { cur, best };
}
const rrect = (x, y, s, r) => { // rounded square path, like GitHub's own graph
  const m = f2(s - 2 * r), a = `a${f2(r)} ${f2(r)} 0 0 1`;
  return `M${f2(x + r)} ${f2(y)}h${m}${a} ${f2(r)} ${f2(r)}v${m}${a} ${f2(-r)} ${f2(r)}h${f2(-s + 2 * r)}${a} ${f2(-r)} ${f2(-r)}v${f2(-s + 2 * r)}${a} ${f2(r)} ${f2(-r)}z`;
};
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function contrib(T) {
  const a = new Anim(), weeks = data.calendar, n = weeks.length, gx = 84, gy = 88, pitch = (W - gx - 30) / n, sq = pitch * 0.82, r = sq * 0.2;
  const LV = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };
  let body = header(T, a, 'Contributions · last year');
  // month names + Mon/Wed/Fri, same idea as GitHub's graph
  let labels = '', lastMonth = -1;
  const starts = []; // [column, month] where a new month begins
  weeks.forEach((w, c) => {
    const m = new Date(w[0].date + 'T00:00:00Z').getUTCMonth();
    if (m !== lastMonth) { starts.push([c, m]); lastMonth = m; }
  });
  if (starts.length > 1 && starts[1][0] < 3) starts.shift(); // first month is a sliver: label the next one instead
  starts.forEach(([c, m]) => { labels += txt(gx + c * pitch, gy - 10, 20, T.dim, MONTHS[m]); });
  [['Mon', 1], ['Wed', 3], ['Fri', 5]].forEach(([d, row]) => { labels += txt(30, gy + row * pitch + sq * 0.85, 18, T.dim, d); });
  body += `<g class="${a.cls(0.2)}">${labels}</g>`;
  weeks.forEach((w, c) => {
    const d = ['', '', '', '', ''];
    for (const day of w) d[LV[day.level]] += rrect(gx + c * pitch, gy + new Date(day.date + 'T00:00:00Z').getUTCDay() * pitch, sq, r);
    body += `<g class="${a.cls(0.2 + (c * 2.0) / n)}">` + d.map((p, l) => (p ? `<path fill="${l ? T.shades[l] : T.off}" d="${p}"/>` : '')).join('') + '</g>';
  });
  const gb = gy + 7 * pitch;
  const legend = txt(W - 30 - 5 * 16 - 52 - 6 - 44, gb + 24, 18, T.dim, 'Less') +
    [T.off, ...T.shades.slice(1)].map((c, i) => `<path fill="${c}" d="${rrect(W - 30 - 5 * 16 - 56 + i * 16, gb + 10, 13, 3)}"/>`).join('') + txt(W - 30 - 44, gb + 24, 18, T.dim, 'More');
  body += `<g class="${a.cls(2.2)}">${legend}</g>`;
  const { cur, best } = streaks(), y = gb + 100;
  [[cur, 'current streak (days)'], [best, 'longest streak (days)'], [data.totalContributions, 'contributions']].forEach(([v, label], i) => {
    body += `<g class="${a.cls(2.4 + i * 0.2)}">${txt(30 + i * 290, y, 44, T.text, fmt(v))}${txt(30 + i * 290, y + 30, 20, T.dim, label)}</g>`;
  });
  const alt = `Contributions in the last year: ${data.totalContributions}. Current streak ${cur} days, longest ${best} days`;
  return [shell(T, W, Math.round(y + 50), alt, body, a), alt];
}

// ---------- 6. project cards (one SVG each, wrapped in <a>) ----------
function card(T, i) {
  const c = data.cards[i], a = new Anim(), t = 0.3 + i * 0.45;
  const size = Math.min(24, Math.floor(370 / (c.name.length * 0.6)));
  const desc = wrap(c.description || '(no description yet)', 30, 2);
  const lang = c.language;
  const g = `<rect x="2" y="2" width="416" height="192" rx="12" fill="${T.bg}" stroke="${T.border}"/>` +
    [1, 2, 3].map((k) => `<path fill="${T.shades[k]}" d="${rect(24 + (k - 1) * 16, 24, 12)}"/>`).join('') +
    txt(24, 78, size, T.text, c.name, 'font-weight="700"') +
    desc.map((l, k) => txt(24, 108 + k * 26, 20, T.dim, l)).join('') +
    (lang ? `<path fill="${lang.color ?? T.lit}" d="${rect(24, 157, 16)}"/>${txt(48, 172, 20, T.dim, lang.name)}` : '') +
    txt(396, 172, 20, T.dim, `${c.stars} stars`, 'text-anchor="end"');
  return shell(T, 420, 212, `Repository ${c.name}${c.description ? ': ' + c.description : ''}`, `<g class="${a.cls(t, true)}">${g}</g>`, a, { panel: false });
}

// ---------- 7. links + footer ----------
const LINK_ICON = {
  instagram: (T) => `<rect x="6" y="6" width="36" height="36" rx="10" fill="none" stroke="${T.lit}" stroke-width="4"/><circle cx="24" cy="24" r="8" fill="none" stroke="${T.lit}" stroke-width="4"/><circle cx="35" cy="13" r="2.5" fill="${T.lit}"/>`,
  email: (T) => `<rect x="4" y="10" width="40" height="28" rx="4" fill="none" stroke="${T.lit}" stroke-width="4"/><path d="M6 14L24 28L42 14" fill="none" stroke="${T.lit}" stroke-width="4"/>`,
};
function link(T, i) {
  const l = cfg.links[i], a = new Anim();
  const g = `<rect x="2" y="2" width="${W - 4}" height="68" rx="10" fill="${T.bg}" stroke="${T.border}"/><g transform="translate(26 13)">${LINK_ICON[l.id](T)}</g>` +
    `<text x="94" y="47" font-size="28" fill="${T.dim}">${esc(l.label)}  <tspan fill="${T.text}">${esc(l.text)}</tspan></text>` + txt(W - 30, 48, 30, T.lit, '>', 'text-anchor="end"');
  return shell(T, W, 88, `${l.label}: ${l.text}`, `<g class="${a.cls(0.2 + i * 0.3, true)}">${g}</g>`, a, { panel: false });
}
function footer(T) {
  const a = new Anim(), N = 40;
  let body = txt(30, 58, 28, T.text, '$ git push origin main', '') + `<path fill="${T.off}" d="${Array.from({ length: N }, (_, i) => rect(30 + i * 19.5, 84, 16)).join('')}"/>`;
  for (let i = 0; i < N; i++) body += `<g class="${a.cls(0.6 + i * 0.05)}"><path fill="${T.lit}" d="${rect(30 + i * 19.5, 84, 16)}"/></g>`;
  body += `<g class="${a.cls(2.8)}">${txt(30, 138, 22, T.dim, '100% done · main -> main')}</g>`;
  return shell(T, W, 160, 'git push origin main, 100% done', body, a);
}

// ---------- write everything ----------
const alts = {};
for (const [name, T] of Object.entries(THEMES)) {
  const put = (id, svg) => writeFileSync(new URL(`assets/${id}-${name}.svg`, root), svg);
  put('hero', heroSvg(name));
  put('timeline', timeline(T));
  put('stack', stack(T));
  let [svg, alt] = stats(T); put('stats', svg); alts.stats = alt;
  [svg, alt] = contrib(T); put('contrib', svg); alts.contrib = alt;
  data.cards.forEach((_, i) => put(`card-${i}`, card(T, i)));
  cfg.links.forEach((l, i) => put(`link-${l.id}`, link(T, i)));
  put('footer', footer(T));
}

// ?v=<hash of the file> busts GitHub's image cache whenever an SVG actually changes
const src = (id, theme) => `assets/${id}-${theme}.svg?v=${createHash('md5').update(readFileSync(new URL(`assets/${id}-${theme}.svg`, root))).digest('hex').slice(0, 8)}`;
const pic = (id, alt, w = '100%') =>
  `<picture>\n  <source media="(prefers-color-scheme: dark)" srcset="${src(id, 'dark')}">\n  <img src="${src(id, 'light')}" alt="${esc(alt)}" width="${w}">\n</picture>`;
const readme = [
  pic('hero', `${cfg.name}, Software Developer`),
  pic('timeline', 'Experience: ' + cfg.timeline.map((e) => `${e.org}, ${e.role} (${e.when})`).join('; ')),
  pic('stack', 'Tech stack: ' + cfg.stack.join(', ')),
  pic('stats', alts.stats),
  pic('contrib', alts.contrib),
  data.cards.map((c, i) => `<a href="${c.url}">\n${pic(`card-${i}`, `Repository ${c.name}${c.description ? ': ' + c.description : ''}`, '49%')}\n</a>`).join('\n'),
  cfg.links.map((l) => `<a href="${l.href}">\n${pic(`link-${l.id}`, `${l.label}: ${l.text}`)}\n</a>`).join('\n'),
  pic('footer', 'git push origin main, 100% done'),
].join('\n\n') + '\n';
writeFileSync(new URL('README.md', root), readme);

// preview.html: every section in dark/light, desktop and 360px phone width
const ids = ['hero', 'timeline', 'stack', 'stats', 'contrib', 'card-0', 'card-1', 'card-2', 'card-3', ...cfg.links.map((l) => `link-${l.id}`), 'footer'];
const col = (theme, w) => `<div style="width:${w}">${ids.map((id) => `<img src="assets/${id}-${theme}.svg" alt="${id}" style="${id.startsWith('card') ? 'width:49%;display:inline-block' : 'width:100%;display:block'};margin:0 0 6px">`).join('')}</div>`;
writeFileSync(new URL('preview.html', root), `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Profile preview</title>
<style>body{margin:0;font:13px ui-monospace,Menlo,monospace}.row{display:flex;flex-wrap:wrap;gap:24px;padding:20px;align-items:flex-start}.dark{background:#0d1117;color:#8b949e}.light{background:#fff;color:#57606a}</style>
${['dark', 'light'].map((t) => `<div class="row ${t}">${col(t, '830px')}${col(t, '360px')}</div>`).join('\n')}
`);
console.log('built', ids.length, 'sections x', Object.keys(THEMES).length, 'themes');
