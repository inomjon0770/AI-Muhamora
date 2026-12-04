// SVG charts. Single-series charts use the brand red; text always uses text tokens.
// Every mark has a hover/focus tooltip (data-tip, handled in core.initTooltips).
import { esc } from './core.js';

const fmt1 = (v) => (Math.round(v * 100) / 100).toString();

// Line + area. points: [{label, value, tip}]
export function lineChart(points, { min = 2, max = 5, height = 220, ticks = [2, 3, 4, 5], fmt = fmt1, id = 'lc' + Math.random().toString(36).slice(2, 7), labelLast = true } = {}) {
  if (!points.length) return '<div class="empty">—</div>';
  const W = 640, H = height, pl = 34, pr = 18, pt = 18, pb = 30;
  const iw = W - pl - pr, ih = H - pt - pb;
  const x = (i) => pl + (points.length === 1 ? iw / 2 : (i * iw) / (points.length - 1));
  const y = (v) => pt + ih - ((v - min) / (max - min)) * ih;
  const pts = points.map((p, i) => [x(i), y(p.value)]);
  const line = pts.map((p, i) => {
    if (!i) return `M${p[0]},${p[1]}`;
    const [px, py] = pts[i - 1]; const cx = (px + p[0]) / 2;
    return `C${cx},${py} ${cx},${p[1]} ${p[0]},${p[1]}`;
  }).join(' ');
  const area = `${line} L${pts.at(-1)[0]},${pt + ih} L${pts[0][0]},${pt + ih} Z`;
  const step = iw / Math.max(1, points.length - 1);
  const last = pts.at(-1);
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(points.map((p) => `${p.label}: ${fmt(p.value)}`).join(', '))}">
    <defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--brand)" stop-opacity=".22"/><stop offset="1" stop-color="var(--brand)" stop-opacity="0"/></linearGradient></defs>
    ${ticks.map((tk) => `<line x1="${pl}" x2="${W - pr}" y1="${y(tk)}" y2="${y(tk)}" stroke="var(--chart-grid)" stroke-width="1"/><text x="${pl - 10}" y="${y(tk) + 4}" text-anchor="end" class="ax">${tk}</text>`).join('')}
    <path d="${area}" fill="url(#${id})"/>
    <path d="${line}" fill="none" stroke="var(--brand)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    ${points.map((p, i) => `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" class="ax">${esc(p.label)}</text>`).join('')}
    ${pts.map((p, i) => `<g class="pt" tabindex="0" data-tip="${esc(points[i].tip || `${esc(points[i].label)}: <b>${fmt(points[i].value)}</b>`)}"><rect x="${p[0] - step / 2}" y="${pt}" width="${step}" height="${ih}" fill="transparent"/><line x1="${p[0]}" x2="${p[0]}" y1="${pt}" y2="${pt + ih}" class="guide"/><circle cx="${p[0]}" cy="${p[1]}" r="5" fill="var(--surface)" stroke="var(--brand)" stroke-width="2.5"/></g>`).join('')}
    ${labelLast ? `<text x="${Math.min(last[0], W - pr - 4)}" y="${last[1] - 14}" text-anchor="end" class="lbl">${fmt(points.at(-1).value)}</text>` : ''}
  </svg>`;
}

// Vertical bars. items: [{label, value, tip, highlight}]
export function barChart(items, { min = 0, max, height = 220, width = 640, fmt = fmt1, ticks } = {}) {
  if (!items.length) return '<div class="empty">—</div>';
  max = max ?? Math.max(...items.map((i) => i.value)) * 1.1;
  const W = width, H = height, pl = 34, pr = 10, pt = 22, pb = 30;
  const iw = W - pl - pr, ih = H - pt - pb;
  const slot = iw / items.length, bw = Math.min(46, slot * 0.62);
  const y = (v) => pt + ih - ((v - min) / (max - min)) * ih;
  ticks = ticks || [min, (min + max) / 2, max].map((v) => Math.round(v * 10) / 10);
  const hi = items.reduce((a, b) => (b.value > a.value ? b : a));
  const lo = items.reduce((a, b) => (b.value < a.value ? b : a));
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(items.map((i) => `${i.label}: ${fmt(i.value)}`).join(', '))}">
    ${ticks.map((tk) => `<line x1="${pl}" x2="${W - pr}" y1="${y(tk)}" y2="${y(tk)}" stroke="var(--chart-grid)"/><text x="${pl - 10}" y="${y(tk) + 4}" text-anchor="end" class="ax">${tk}</text>`).join('')}
    ${items.map((it, i) => {
      const cx = pl + slot * i + slot / 2, top = y(it.value), h = Math.max(2, pt + ih - top), r = Math.min(4, bw / 2, h);
      const d = `M${cx - bw / 2},${pt + ih} V${top + r} Q${cx - bw / 2},${top} ${cx - bw / 2 + r},${top} H${cx + bw / 2 - r} Q${cx + bw / 2},${top} ${cx + bw / 2},${top + r} V${pt + ih} Z`;
      const showLbl = it === hi || it === lo || it.highlight;
      return `<g class="bar-g ${it.highlight ? 'hl' : ''}" tabindex="0" data-tip="${esc(it.tip || `${esc(it.label)}: <b>${fmt(it.value)}</b>`)}"><rect x="${cx - slot / 2}" y="${pt}" width="${slot}" height="${ih}" fill="transparent"/><path d="${d}" fill="${it.highlight ? 'var(--brand)' : 'var(--bar-fill, var(--brand))'}"/>${showLbl ? `<text x="${cx}" y="${top - 7}" text-anchor="middle" class="lbl">${fmt(it.value)}</text>` : ''}<text x="${cx}" y="${H - 8}" text-anchor="middle" class="ax">${esc(it.label)}</text></g>`;
    }).join('')}
  </svg>`;
}

// Horizontal bars as HTML rows (good for long labels). items: [{label, value, max, sub, tip}]
export function hBars(items, { max = 5, fmt = fmt1 } = {}) {
  return `<div class="hbars">${items.map((it) => `
    <div class="hbar" tabindex="0" data-tip="${esc(it.tip || `${esc(it.label)}: <b>${fmt(it.value)}</b>`)}">
      <span class="hbar-label">${it.pre || ''}<span>${esc(it.label)}</span></span>
      <span class="hbar-track"><i style="width:${Math.max(2, (it.value / max) * 100)}%"></i></span>
      <b class="tnum">${fmt(it.value)}</b>
    </div>`).join('')}</div>`;
}

// Progress ring (single value)
export function ring(value, { size = 120, stroke = 12, label = '', sub = '', color = 'var(--brand)' } = {}) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, off = c * (1 - Math.min(1, value / 100));
  return `<div class="ring" style="width:${size}px;height:${size}px">
    <svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--surface-3)" stroke-width="${stroke}"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${off}" transform="rotate(-90 ${size / 2} ${size / 2})" style="transition:stroke-dashoffset .8s"/></svg>
    <div class="ring-c"><b>${label}</b>${sub ? `<small>${sub}</small>` : ''}</div></div>`;
}

// Tiny trend line
export function sparkline(values, { w = 80, h = 26, min, max } = {}) {
  if (values.length < 2) return '';
  min = min ?? Math.min(...values); max = max ?? Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => `${(i * (w - 4)) / (values.length - 1) + 2},${h - 2 - ((v - min) / span) * (h - 4)}`).join(' ');
  const up = values.at(-1) >= values[0];
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="${up ? 'var(--good)' : 'var(--bad)'}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

// Segmented distribution bar of grades 5/4/3/2 (status colours + labelled legend)
export function gradeDistribution(counts, labels) {
  const total = Object.values(counts).reduce((a, b) => a + b, 0) || 1;
  const order = [5, 4, 3, 2];
  return `<div class="dist">
    <div class="dist-bar">${order.filter((g) => counts[g]).map((g) => `<i class="d${g}" style="flex:${counts[g]}" tabindex="0" data-tip="${labels.grade} ${g}: <b>${counts[g]}</b> (${Math.round((counts[g] / total) * 100)}%)"></i>`).join('')}</div>
    <div class="dist-legend">${order.map((g) => `<span><i class="d${g}"></i>${g} · <b class="tnum">${Math.round(((counts[g] || 0) / total) * 100)}%</b></span>`).join('')}</div>
  </div>`;
}
