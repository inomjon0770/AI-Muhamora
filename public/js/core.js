// Shared runtime: persisted state, i18n, theme, toasts, modals, tooltips, AI client.
import { DICT } from './i18n.js';
import { icon } from './icons.js';

// Small polyfills for older Android WebViews (the APK runs on whatever WebView the phone has).
// Syntax is kept at Chrome 80 level (?. and ??, no ||=); these cover the newer built-ins we use.
if (typeof window.structuredClone !== 'function') window.structuredClone = (v) => JSON.parse(JSON.stringify(v));
if (!Array.prototype.at) {
  Object.defineProperty(Array.prototype, 'at', { configurable: true, writable: true, value(i) { i = Math.trunc(i) || 0; if (i < 0) i += this.length; return this[i]; } });
}
if (!String.prototype.replaceAll) {
  Object.defineProperty(String.prototype, 'replaceAll', { configurable: true, writable: true, value(a, b) { return a instanceof RegExp ? this.replace(a, b) : this.split(a).join(b); } });
}

const KEY = 'sa-state-v2';
const DEFAULTS = {
  v: 2, lang: null, theme: 'system', role: null, name: '',
  xp: 1240, streak: 7, bestStreak: 9, hearts: 5, lastLessonDate: null,
  hwDone: { h6: true }, learn: { math: 5, eng: 7, phys: 2, chem: 3, bio: 4, hist: 1 },
  quests: { date: null, lessons: 0, xp: 0, ai: 0 },
  chats: [], activeChat: null,
  news: [], readNews: [],
  robotCode: '', notif: true, pro: false,
  emaktab: { mode: 'demo', importedAt: null, grades: null, classGrades: null, fileName: null },
};

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (raw && raw.v === 2) return { ...structuredClone(DEFAULTS), ...raw, emaktab: { ...DEFAULTS.emaktab, ...(raw.emaktab || {}) } };
  } catch { /* corrupted: start fresh */ }
  return structuredClone(DEFAULTS);
}
export const state = load();
if (!state.lang) {
  const nav = (navigator.language || 'uz').slice(0, 2);
  state.lang = ['uz', 'ru', 'en'].includes(nav) ? nav : 'uz';
}
export function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage full */ } }
export function resetState() { localStorage.removeItem(KEY); location.reload(); }

// Listeners on the shared #view element, removed when the page is left. (Not the `signal`
// option of addEventListener: older Android WebViews ignore it and the handlers would pile up.)
export function listeners() {
  const offs = [];
  return {
    on(target, type, handler, capture = false) { target.addEventListener(type, handler, capture); offs.push(() => target.removeEventListener(type, handler, capture)); },
    off() { offs.splice(0).forEach((f) => f()); },
  };
}

// ---------- platform helpers ----------
// Inside the Android APK the page runs in a WebView over plain http, where the
// Clipboard API, blob downloads and window.print() don't work; the app exposes
// window.SAAndroid for those. In a browser the normal web APIs are used.
export const native = window.SAAndroid || null;
export const STANDALONE = !!(native && native.isStandalone && native.isStandalone());
// the copy on GitHub Pages: plain files, no server, so no AI, voice or robot link
export const STATIC_SITE = !native && /\.github\.io$/i.test(location.hostname);
// The robot link (live screen, command queue) always lives on the school server; in the
// standalone APK the pages come from the phone, so robot calls go to the server's address.
export const apiUrl = (p) => (STANDALONE && p.startsWith('/api/robot') ? native.getServer() + p : p);
export const robotScreenBase = () => (STANDALONE ? native.getServer() : location.origin);
export const robotScreenUrl = (code) => (STATIC_SITE
  ? new URL(`robot.html?code=${encodeURIComponent(code)}`, location.href).href
  : `${robotScreenBase()}/robot?code=${encodeURIComponent(code)}`);
// the "open screen" button: inside the APK the screen opens in the app itself (its own copy of the
// page, talking to the server), elsewhere the server's page in a new tab
export const robotScreenHref = (code) => (STANDALONE ? `/robot?code=${encodeURIComponent(code)}` : robotScreenUrl(code));
export function copyText(text) {
  if (native) { native.copy(String(text)); return; }
  const fallback = () => {
    const ta = Object.assign(document.createElement('textarea'), { value: text });
    ta.style.cssText = 'position:fixed;opacity:0'; document.body.append(ta); ta.select();
    try { document.execCommand('copy'); } catch { /* nothing else to try */ }
    ta.remove();
  };
  if (navigator.clipboard) navigator.clipboard.writeText(text).catch(fallback); else fallback();
}
export function saveText(name, text, mime = 'text/csv') {
  if (native) { native.saveFile(name, text, mime); return; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: mime }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
export function printDoc(title, fullHtml) {
  if (native) { native.printHtml(title, fullHtml); return; }
  const w = window.open('', '_blank');
  if (!w) return;
  w.document.write(fullHtml.replace('</body>', '<script>onload=()=>print()<\/script></body>'));
  w.document.close();
}

// keep tabs in sync (e.g. admin posts news in one tab)
window.addEventListener('storage', (e) => { if (e.key === KEY && e.newValue) Object.assign(state, JSON.parse(e.newValue)); });

// ---------- i18n ----------
export const LANGS = [['uz', 'Oʻzbekcha', 'UZ'], ['ru', 'Русский', 'RU'], ['en', 'English', 'EN']];
export const LOCALE = { uz: 'uz-Latn-UZ', ru: 'ru-RU', en: 'en-GB' };
export function t(key, vars) {
  let s = DICT[state.lang]?.[key] ?? DICT.en[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, v);
  return s;
}
export const L = (obj) => (obj && typeof obj === 'object' ? obj[state.lang] ?? obj.en ?? obj.uz : obj ?? '');
export function setLang(lang) {
  state.lang = lang; save();
  document.documentElement.lang = lang;
  applyI18n();
  document.dispatchEvent(new CustomEvent('langchange'));
}
export function applyI18n(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-html]').forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); });
  root.querySelectorAll('[data-i18n-placeholder]').forEach((el) => { el.placeholder = t(el.dataset.i18nPlaceholder); });
  root.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
  document.documentElement.lang = state.lang;
}

// ---------- dates & numbers ----------
const MONTHS = {
  uz: ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'],
  uzShort: ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyun', 'Iyul', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek'],
  uzDays: ['yakshanba', 'dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba'],
  uzDaysShort: ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh'],
};
export function fmtDate(d, kind = 'long') {
  d = d instanceof Date ? d : new Date(d + (String(d).length === 10 ? 'T00:00' : ''));
  if (state.lang === 'uz') { // browsers' Uzbek locale data is uneven, so format by hand
    if (kind === 'long') return `${d.getDate()}-${MONTHS.uz[d.getMonth()]}, ${MONTHS.uzDays[d.getDay()]}`;
    if (kind === 'short') return `${d.getDate()}-${MONTHS.uz[d.getMonth()].slice(0, 3)}`;
    if (kind === 'month') return MONTHS.uzShort[d.getMonth()];
    if (kind === 'weekday') return MONTHS.uzDaysShort[d.getDay()];
    if (kind === 'weekdayLong') return MONTHS.uzDays[d.getDay()];
  }
  const loc = LOCALE[state.lang];
  const opts = {
    long: { day: 'numeric', month: 'long', weekday: 'long' }, short: { day: 'numeric', month: 'short' },
    month: { month: 'short' }, weekday: { weekday: 'short' }, weekdayLong: { weekday: 'long' },
  }[kind];
  const s = new Intl.DateTimeFormat(loc, opts).format(d);
  return kind === 'month' || kind === 'weekday' ? s.replace('.', '').replace(/^./, (c) => c.toUpperCase()) : s;
}
export const num = (n, digits = 0) => new Intl.NumberFormat(LOCALE[state.lang], { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);

// ---------- theme ----------
const mq = matchMedia('(prefers-color-scheme: dark)');
export function resolvedTheme() { return state.theme === 'system' ? (mq.matches ? 'dark' : 'light') : state.theme; }
export function applyTheme() {
  const th = resolvedTheme();
  document.documentElement.dataset.theme = th;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', th === 'dark' ? '#0b0b0d' : '#f6f5f3');
}
export function setTheme(theme) { state.theme = theme; save(); applyTheme(); document.dispatchEvent(new CustomEvent('themechange')); }
mq.addEventListener('change', () => { if (state.theme === 'system') applyTheme(); });

// ---------- html helpers ----------
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const initials = (name) => String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

// ---------- toast ----------
let toastWrap;
export function toast(msg, ic = 'check') {
  if (!toastWrap) { toastWrap = document.createElement('div'); toastWrap.className = 'toast-wrap'; toastWrap.setAttribute('role', 'status'); document.body.append(toastWrap); }
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `${icon(ic, 's')}<span>${esc(msg)}</span>`;
  toastWrap.append(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 260); }, 2600);
}

// ---------- modal ----------
export function openModal(html, { wide = false, onMount, onClose, cls = '' } = {}) {
  const bd = document.createElement('div');
  bd.className = 'modal-backdrop';
  bd.innerHTML = `<div class="modal ${wide ? 'wide' : ''} ${cls}" role="dialog" aria-modal="true"><button class="icon-btn modal-close" data-close aria-label="${esc(t('close'))}">${icon('x')}</button>${html}</div>`;
  const prev = document.activeElement;
  const close = () => { bd.remove(); document.removeEventListener('keydown', onKey); onClose?.(); prev?.focus?.(); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  bd.addEventListener('click', (e) => { if (e.target === bd || e.target.closest('[data-close]')) close(); });
  document.addEventListener('keydown', onKey);
  document.body.append(bd);
  (bd.querySelector('[autofocus]') || bd.querySelector('.modal button:not([data-close]), .modal input, .modal textarea'))?.focus();
  onMount?.(bd.querySelector('.modal'), close);
  return close;
}

// ---------- tooltips: any element with data-tip ----------
export function initTooltips() {
  const tip = document.createElement('div');
  tip.className = 'tooltip'; tip.setAttribute('role', 'tooltip');
  document.body.append(tip);
  let current = null;
  const show = (el, x, y) => {
    current = el; tip.innerHTML = el.dataset.tip; tip.classList.add('show');
    const r = tip.getBoundingClientRect();
    let left = x - r.width / 2, top = y - r.height - 14;
    left = Math.max(8, Math.min(innerWidth - r.width - 8, left));
    if (top < 8) top = y + 18;
    tip.style.left = left + 'px'; tip.style.top = top + 'px';
  };
  const hide = () => { current = null; tip.classList.remove('show'); };
  document.addEventListener('pointerover', (e) => { const el = e.target.closest?.('[data-tip]'); if (el) show(el, e.clientX, e.clientY); });
  document.addEventListener('pointermove', (e) => { const el = e.target.closest?.('[data-tip]'); if (el) show(el, e.clientX, e.clientY); else if (current) hide(); });
  document.addEventListener('pointerout', (e) => { if (!e.relatedTarget?.closest?.('[data-tip]')) hide(); });
  document.addEventListener('focusin', (e) => { const el = e.target.closest?.('[data-tip]'); if (el) { const b = el.getBoundingClientRect(); show(el, b.left + b.width / 2, b.top); } });
  document.addEventListener('focusout', hide);
  addEventListener('scroll', hide, { passive: true });
}

// ---------- AI client ----------
export class AIError extends Error { constructor(code, message) { super(message); this.code = code; } }
// Standalone Android APK: the app runs from files inside the APK and the app itself calls Gemini
// (window.SAAndroid.chat answers through window.__saAI). Everywhere else: the server's /api/chat.
let nativeSeq = 0;
const nativeWaits = new Map();
window.__saAI = (id, result) => { const done = nativeWaits.get(id); if (done) { nativeWaits.delete(id); done(result); } };
function nativeChat(payload) {
  return new Promise((resolve) => {
    const id = 'c' + (++nativeSeq);
    nativeWaits.set(id, resolve);
    native.chat(JSON.stringify(payload), id);
  });
}
async function httpChat(payload) {
  try {
    const res = await fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
    return { status: res.status, data: await res.json().catch(() => ({})) };
  } catch {
    return { status: 0, data: {} };
  }
}
export async function askAI({ messages, system, json = false, temperature }) {
  if (STATIC_SITE) throw new AIError('STATIC', t('ai.err.static'));
  const payload = { messages, system, json, temperature };
  const { status, data } = STANDALONE ? await nativeChat(payload) : await httpChat(payload);
  if (status === 0) throw new AIError('OFFLINE', t('ai.err.offline'));
  if (status < 200 || status >= 300) {
    const code = data.error || 'AI_ERROR';
    const msg = code === 'AI_NOT_CONFIGURED' ? t('ai.err.nokey') : code === 'RATE_LIMIT' || status === 429 ? t('ai.err.rate') : `${t('ai.err.generic')} (${data.message || status})`;
    throw new AIError(code, msg);
  }
  if (json) {
    const raw = data.text.replace(/^```(?:json)?\s*|\s*```$/g, '');
    try { return JSON.parse(raw); } catch { throw new AIError('BAD_JSON', t('ai.err.generic')); }
  }
  return data.text;
}
export const LANG_NAME = { uz: "Uzbek (Latin script, use oʻ and gʻ)", ru: 'Russian', en: 'English' };

// ---------- PWA ----------
export function registerSW() {
  if (native) return; // the APK already has every file on the phone
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
