// Small view helpers shared by all screens.
import { esc, t } from './core.js';
import { icon } from './icons.js';
import { SUBJ } from './data.js';

export const gradeChip = (v, size = '') => `<span class="grade g${v || 0} ${size}" aria-label="${esc(t('grade'))} ${v || '—'}">${v || '—'}</span>`;
export const glyph = (subject, extra = '') => `<span class="glyph ${extra}" aria-hidden="true">${esc(SUBJ[subject]?.glyph || '•')}</span>`;

export function pageHead({ kicker = '', title, sub = '', actions = '' }) {
  return `<div class="page-head"><div>${kicker ? `<div class="kicker">${kicker}</div>` : ''}<h1>${title}</h1>${sub ? `<p class="muted">${sub}</p>` : ''}</div>${actions ? `<div class="page-actions">${actions}</div>` : ''}</div>`;
}

export function kpi({ label, value, unit = '', foot = '', ic = 'chart', tone = 'brand', href = '', tip = '' }) {
  const tag = href ? 'a' : 'div';
  return `<${tag} class="kpi card" ${href ? `href="${href}"` : ''} ${tip ? `data-tip="${esc(tip)}"` : ''}>
    <div class="kpi-top"><span>${esc(label)}</span><span class="kpi-ic tone-${tone}">${icon(ic, 's')}</span></div>
    <div class="kpi-val tnum">${value}${unit ? `<small>${unit}</small>` : ''}</div>
    ${foot ? `<div class="kpi-foot">${foot}</div>` : ''}
  </${tag}>`;
}

export const trendTag = (v, digits = 2) => {
  const r = Math.round(v * 10 ** digits) / 10 ** digits;
  if (Math.abs(r) < 0.01) return `<span class="trend flat">±0</span>`;
  return `<span class="trend ${r > 0 ? 'up' : 'down'}">${icon(r > 0 ? 'trending' : 'trendingDown', 's')}${r > 0 ? '+' : ''}${r}</span>`;
};

export const demoNote = (text) => `<div class="demo-note">${icon('alert', 's')}<span>${esc(text)}</span></div>`;

export function aiBox(id) {
  return `<div class="ai-out" id="${id}" hidden></div>`;
}
export function thinking(label) {
  return `<div class="thinking"><span class="dots"><i></i><i></i><i></i></span>${esc(label)}</div>`;
}
