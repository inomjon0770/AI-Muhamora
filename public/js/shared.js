// Screens for every role: profile/settings, news, eMaktab connection, robot control, Pro.
import { state, save, t, L, esc, fmtDate, toast, openModal, askAI, LANG_NAME, num, initials, setLang, setTheme, LANGS, resetState, saveText, native, apiUrl, robotScreenUrl, robotScreenHref, STATIC_SITE } from './core.js';
import { icon } from './icons.js';
import { mascot, robotFace } from './mascot.js';
import { PORTFOLIO, SUBJECTS } from './data.js';
import { DICT } from './i18n.js';
import * as R from './records.js';
import { pageHead, kpi, gradeChip, thinking } from './ui.js';
import { printHtml } from './staff.js';
import { md } from './md.js';

// ============ PROFILE + SETTINGS ============
export function profile(el) {
  const isStudent = state.role === 'student';
  const lv = R.level();
  el.innerHTML = `
  ${pageHead({ kicker: esc(t('profile.kicker')), title: esc(t('nav.profile')), actions: isStudent ? `<button class="btn btn-outline btn-sm" id="exportBtn">${icon('printer', 's')} ${esc(t('profile.export'))}</button>` : '' })}
  <div class="profile-grid">
    <div class="stack">
      <section class="card profile-card">
        <div class="pc-top"><span class="avatar lg">${esc(initials(state.name))}</span>
          <div><h2>${esc(state.name)}</h2><p class="muted">${esc(isStudent ? '11 «A» · Mehr maktabi' : t('role.' + state.role) + ' · Mehr maktabi')}</p>
          <div class="pc-badges"><span class="badge ${R.isDemo() ? 'badge-warn' : 'badge-good'}">${icon(R.isDemo() ? 'alert' : 'shield', 's')} eMaktab · ${esc(R.isDemo() ? t('emaktab.demo') : t('emaktab.imported'))}</span>${state.pro ? '<span class="badge badge-ink">Pro</span>' : ''}</div></div></div>
        ${isStudent ? `<div class="pc-stats"><div><b class="tnum">${num(R.overallAvg(), 2)}</b><small>${esc(t('stats.avg'))}</small></div><div><b class="tnum">${num(state.xp)}</b><small>XP</small></div><div><b class="tnum">${state.streak}</b><small>${esc(t('home.streak'))}</small></div><div><b class="tnum">#${R.myRank()}</b><small>${esc(t('home.rating'))}</small></div></div>
        <div class="pc-level"><span>Lv ${lv.level}</span><div class="bar"><i style="width:${(lv.into / lv.need) * 100}%"></i></div><small class="tnum">${lv.into}/${lv.need} XP</small></div>` : ''}
      </section>
      ${isStudent ? portfolioHtml() : ''}
    </div>

    <section class="card settings">
      <div class="card-head"><h3>${esc(t('settings.title'))}</h3>${icon('settings')}</div>
      <div class="set-row"><span><b>${esc(t('settings.lang'))}</b><small>${esc(t('settings.langD'))}</small></span><div class="segmented">${LANGS.map(([c, , s]) => `<button data-lang="${c}" class="${state.lang === c ? 'active' : ''}">${s}</button>`).join('')}</div></div>
      <div class="set-row"><span><b>${esc(t('settings.theme'))}</b><small>${esc(t('settings.themeD'))}</small></span><div class="segmented">
        <button data-theme-set="light" class="${state.theme === 'light' ? 'active' : ''}">${icon('sun', 's')}<span class="only-desktop">${esc(t('theme.light'))}</span></button>
        <button data-theme-set="dark" class="${state.theme === 'dark' ? 'active' : ''}">${icon('moon', 's')}<span class="only-desktop">${esc(t('theme.dark'))}</span></button>
        <button data-theme-set="system" class="${state.theme === 'system' ? 'active' : ''}">${icon('monitor', 's')}<span class="only-desktop">${esc(t('theme.system'))}</span></button></div></div>
      <div class="set-row"><span><b>${esc(t('settings.role'))}</b><small>${esc(t('settings.roleD'))}</small></span><select class="select role-select" id="roleSel">${['student', 'teacher', 'admin'].map((r) => `<option value="${r}" ${state.role === r ? 'selected' : ''}>${esc(t('role.' + r))}</option>`).join('')}</select></div>
      <div class="set-row"><span><b>${esc(t('settings.notif'))}</b><small>${esc(t('settings.notifD'))}</small></span><span class="switch"><input type="checkbox" id="notifT" ${state.notif ? 'checked' : ''} aria-label="${esc(t('settings.notif'))}"><i></i></span></div>
      <a class="set-row link-row" href="#/emaktab"><span><b>eMaktab</b><small>${esc(t('settings.emaktabD'))}</small></span>${icon('chevR', 's')}</a>
      <a class="set-row link-row" href="#/robot"><span><b>${esc(t('nav.robot'))}</b><small>${state.robotCode ? `${esc(t('robot.code'))}: ${esc(state.robotCode)}` : esc(t('robot.notPaired'))}</small></span>${icon('chevR', 's')}</a>
      <a class="set-row link-row" href="./"><span><b>${esc(t('nav.website'))}</b><small>${esc(t('settings.siteD'))}</small></span>${icon('external', 's')}</a>
      ${native ? `<a class="set-row link-row" href="#/profile" id="serverBtn"><span><b>${esc(t('settings.server'))}</b><small>${esc(native.getServer())}</small></span>${icon('chevR', 's')}</a>` : ''}
      <div class="set-actions"><button class="btn btn-ghost btn-sm" id="logoutBtn">${icon('logout', 's')} ${esc(t('settings.logout'))}</button><button class="btn btn-ghost btn-sm txt-bad" id="resetBtn">${icon('refresh', 's')} ${esc(t('settings.reset'))}</button></div>
    </section>
  </div>`;

  el.querySelector('#roleSel').addEventListener('change', (e) => { state.role = e.target.value; save(); location.hash = '#/home'; });
  el.querySelector('#notifT').addEventListener('change', async (e) => {
    state.notif = e.target.checked; save();
    if (state.notif && 'Notification' in window && Notification.permission === 'default') await Notification.requestPermission();
    toast(state.notif ? t('settings.notifOn') : t('settings.notifOff'), 'bell');
  });
  el.querySelector('#logoutBtn').addEventListener('click', () => { state.role = null; save(); location.hash = ''; location.reload(); });
  // the app's own dialog, not confirm(): the Android WebView's system box looks foreign and some block it
  el.querySelector('#resetBtn').addEventListener('click', () => openModal(`<h2 class="modal-title">${esc(t('settings.reset'))}</h2><p class="muted">${esc(t('settings.resetQ'))}</p>
    <div class="btn-row modal-btns"><button class="btn btn-ghost" data-close>${esc(t('close'))}</button><button class="btn btn-primary" id="resetYes">${icon('refresh', 's')} ${esc(t('settings.reset'))}</button></div>`,
    { onMount: (m) => m.querySelector('#resetYes').addEventListener('click', resetState) }));
  el.querySelector('#serverBtn')?.addEventListener('click', (e) => { e.preventDefault(); native.changeServer(); });
  el.querySelector('#exportBtn')?.addEventListener('click', () => printHtml(`${state.name} — ${t('profile.portfolio')}`, el.querySelector('.portfolio').innerHTML + `<p style="color:#777;font-size:12px">School Assistant AI · ${new Date().toLocaleDateString()}</p>`));
}

function portfolioHtml() {
  const s = R.subjectStats();
  const langName = { uz: t('lang.uz'), ru: t('lang.ru'), en: t('lang.en') };
  return `<section class="card portfolio">
    <div class="card-head"><div><div class="kicker">${esc(t('profile.portfolio'))}</div><h3>${esc(t('profile.record'))}</h3></div><span class="badge ${R.isDemo() ? 'badge-warn' : 'badge-good'}">${esc(R.isDemo() ? t('emaktab.demo') : t('profile.verified'))}</span></div>
    <div class="pf-grades">${s.map((x) => `<div class="pf-g"><span>${esc(t('subj.' + x.id))}</span>${gradeChip(Math.round(x.avg), 'sm')}<b class="tnum">${x.avg.toFixed(2)}</b></div>`).join('')}</div>
    <h4>${icon('award', 's')} ${esc(t('profile.certs'))}</h4>
    <div class="pf-list">${PORTFOLIO.certificates.map((c) => `<div class="pf-item"><b>${esc(c.name)}</b><small>${esc(c.org)} · ${c.year}</small>${c.verified ? `<span class="badge badge-good">${icon('check', 's')} ${esc(t('profile.checked'))}</span>` : `<span class="badge badge-warn">${esc(t('profile.pending'))}</span>`}</div>`).join('')}</div>
    <h4>${icon('trophy', 's')} ${esc(t('profile.olymp'))}</h4>
    <div class="pf-list">${PORTFOLIO.olympiads.map((o) => `<div class="pf-item"><b>${esc(L(o.name))}</b><small>${o.year}</small><span class="badge badge-brand">${o.place}-${esc(t('place'))}</span></div>`).join('')}</div>
    <h4>${icon('layers', 's')} ${esc(t('profile.projects'))}</h4>
    <div class="pf-list">${PORTFOLIO.projects.map((p) => `<div class="pf-item"><b>${esc(L(p.name))}</b></div>`).join('')}</div>
    <h4>${icon('globe', 's')} ${esc(t('profile.langs'))}</h4>
    <div class="pf-tags">${PORTFOLIO.languages.map(([l, lvl]) => `<span class="chip">${esc(langName[l])} · ${lvl}</span>`).join('')}</div>
  </section>`;
}

// ============ NEWS ============
export function news(el) {
  const list = R.newsList().filter((n) => !n.aud || n.aud === 'all' || n.aud === state.role + 's');
  el.innerHTML = `
  ${pageHead({ kicker: 'Mehr maktabi', title: esc(t('nav.news')), sub: esc(t('news.sub')) })}
  <div class="news-list">${list.map((n) => `
    <article class="card news-card ${state.readNews.includes(n.id) ? '' : 'unread'}">
      <span class="news-tag tag-${n.tag}">${icon(n.tag === 'exam' ? 'file' : n.tag === 'event' ? 'calendar' : 'news')}</span>
      <div><div class="news-meta"><span class="badge badge-${n.tag === 'exam' ? 'warn' : n.tag === 'event' ? 'brand' : 'info'}">${esc(t('tag.' + n.tag))}</span><small class="faint">${esc(fmtDate(n.date, 'short'))}</small></div>
      <h3>${esc(n.title)}</h3><p class="muted">${esc(n.body)}</p></div>
    </article>`).join('')}</div>`;
  state.readNews = [...new Set([...state.readNews, ...list.map((n) => n.id)])]; save();
  setTimeout(() => document.dispatchEvent(new CustomEvent('statechange')), 400);
}

// ============ eMAKTAB ============
const HEADER_ALIASES = {
  date: ['date', 'sana', 'дата', 'kun'],
  subject: ['subject', 'fan', 'предмет', 'dars'],
  grade: ['grade', 'baho', 'оценка', 'mark', 'ball'],
  student: ['student', "o'quvchi", 'oʻquvchi', 'oquvchi', 'ученик', 'fio', 'ism', 'name', 'ф.и.о.'],
  cls: ['class', 'sinf', 'класс'],
};
function parseCsv(text) {
  text = text.replace(/^﻿/, '');
  const first = text.split(/\r?\n/)[0] || '';
  const delim = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : first.includes('\t') ? '\t' : ',';
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; continue; }
    if (c === '"') q = true; else if (c === delim) { row.push(cell); cell = ''; } else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}
function subjectId(name) {
  const n = String(name || '').trim().toLowerCase();
  for (const s of SUBJECTS) {
    const names = [s.id, ...['uz', 'ru', 'en'].map((l) => (DICT[l]['subj.' + s.id] || '').toLowerCase())];
    if (names.some((x) => x && (x === n || n.startsWith(x.slice(0, 5))))) return s.id;
  }
  return null;
}
function normDate(v) {
  v = String(v || '').trim();
  let m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = v.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})/); if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return null;
}
export function importGrades(text) {
  const rows = parseCsv(text);
  if (rows.length < 2) throw new Error(t('emaktab.errEmpty'));
  const head = rows[0].map((h) => h.trim().toLowerCase());
  const col = Object.fromEntries(Object.entries(HEADER_ALIASES).map(([k, al]) => [k, head.findIndex((h) => al.includes(h))]));
  if (col.date < 0 || col.subject < 0 || col.grade < 0) throw new Error(t('emaktab.errCols'));
  const out = []; let skipped = 0;
  for (const r of rows.slice(1)) {
    const date = normDate(r[col.date]), subject = subjectId(r[col.subject]), value = Number(String(r[col.grade]).trim());
    if (!date || !subject || !(value >= 2 && value <= 5)) { skipped++; continue; }
    const g = { date, subject, value: Math.round(value), type: 'class' };
    if (col.student >= 0) g.student = r[col.student].trim();
    if (col.cls >= 0) g.cls = r[col.cls].trim();
    out.push(g);
  }
  if (!out.length) throw new Error(t('emaktab.errNone'));
  return { grades: out, skipped, hasStudents: col.student >= 0 };
}

export function emaktab(el) {
  let parsed = null;
  const isTeacher = state.role !== 'student';
  const template = isTeacher
    ? 'class,student,date,subject,grade\n11A,Aziz Karimov,2026-12-01,Matematika,5\n11A,Barno Saidova,2026-12-01,Matematika,4\n'
    : 'date,subject,grade\n2026-12-01,Matematika,5\n2026-12-01,Ingliz tili,5\n2026-12-02,Fizika,4\n';
  el.innerHTML = `
  ${pageHead({ kicker: esc(t('emaktab.kicker')), title: 'eMaktab', sub: esc(isTeacher ? t('emaktab.subTeacher') : t('emaktab.sub')) })}
  <section class="card flow">
    <div class="flow-node em">eMaktab<small>${esc(isTeacher ? t('emaktab.journal') : t('emaktab.diary'))}</small></div>
    <div class="flow-line"><span>${icon('shield', 's')} ${esc(t('emaktab.consent'))}</span></div>
    <div class="flow-node sa">${mascot({ size: 44, tablet: false, wave: false })}School Assistant AI</div>
    <div class="flow-items">${['grades', 'attendance', 'schedule', 'homework', 'news'].map((k) => `<span class="chip">${esc(t('emaktab.item.' + k))}</span>`).join('')}</div>
  </section>
  <div class="em-grid">
    <section class="card em-method ${state.emaktab.mode === 'demo' ? 'on' : ''}">
      <div class="em-ic">${icon('layers')}</div><h3>${esc(t('emaktab.m.demo'))}</h3><p class="muted">${esc(t('emaktab.m.demoD'))}</p>
      <button class="btn ${state.emaktab.mode === 'demo' ? 'btn-ink' : 'btn-outline'} btn-sm" id="useDemo">${state.emaktab.mode === 'demo' ? icon('check', 's') + ' ' + esc(t('emaktab.active')) : esc(t('emaktab.use'))}</button>
    </section>
    <section class="card em-method ${state.emaktab.mode === 'import' ? 'on' : ''}">
      <div class="em-ic">${icon('upload')}</div><h3>${esc(t('emaktab.m.file'))}</h3><p class="muted">${esc(t('emaktab.m.fileD'))}</p>
      <label class="drop" id="drop"><input type="file" accept=".csv,.txt,text/csv" id="fileIn" hidden>${icon('upload', 'l')}<b>${esc(t('emaktab.drop'))}</b><small>CSV · UTF-8 · , ;</small></label>
      <div class="btn-row"><button class="btn btn-ghost btn-sm" id="tplBtn">${icon('download', 's')} ${esc(t('emaktab.template'))}</button>${state.emaktab.mode === 'import' ? `<span class="badge badge-good">${icon('check', 's')} ${esc(state.emaktab.fileName || '')}</span>` : ''}</div>
      <div id="preview"></div>
    </section>
    <section class="card em-method" id="apiCard">
      <div class="em-ic">${icon('link')}</div><h3>${esc(t('emaktab.m.api'))}</h3><p class="muted">${esc(t('emaktab.m.apiD'))}</p>
      <div id="apiStatus">${thinking(t('loading'))}</div>
    </section>
  </div>
  <section class="card">
    <div class="card-head"><h3>${icon('shield', 's')} ${esc(t('emaktab.rules'))}</h3></div>
    <ul class="rules">${['r1', 'r2', 'r3', 'r4'].map((k) => `<li>${icon('check', 's')} ${esc(t('emaktab.' + k))}</li>`).join('')}</ul>
  </section>`;

  const apiStatus = el.querySelector('#apiStatus'); // write to this node only: the user may have left the page
  (STATIC_SITE ? Promise.resolve({ officialApi: false }) : fetch('/api/emaktab/status').then((r) => r.json())).then((d) => {
    apiStatus.innerHTML = d.officialApi
      ? `<span class="badge badge-good">${icon('check', 's')} ${esc(t('emaktab.apiOn'))}</span>`
      : `<span class="badge badge-warn">${icon('clock', 's')} ${esc(t('emaktab.apiOff'))}</span><p class="faint small-note">${esc(t('emaktab.apiHow'))}</p>`;
  }).catch(() => { apiStatus.innerHTML = `<span class="badge badge-bad">${esc(t('ai.err.offline'))}</span>`; });

  el.querySelector('#useDemo').addEventListener('click', () => { state.emaktab = { ...state.emaktab, mode: 'demo' }; save(); toast(t('emaktab.demoOn'), 'layers'); emaktab(el); });
  el.querySelector('#tplBtn').addEventListener('click', () => {
    saveText(isTeacher ? 'emaktab-journal-template.csv' : 'emaktab-grades-template.csv', '﻿' + template);
  });
  const handle = async (file) => {
    const prev = el.querySelector('#preview');
    try {
      parsed = importGrades(await file.text());
      parsed.fileName = file.name;
      const sample = parsed.grades.slice(0, 5);
      prev.innerHTML = `<div class="preview"><b>${esc(t('emaktab.found', { n: parsed.grades.length }))}</b>${parsed.skipped ? `<small class="faint"> · ${esc(t('emaktab.skipped', { n: parsed.skipped }))}</small>` : ''}
        <div class="tbl-wrap"><table class="tbl compact"><tbody>${sample.map((g) => `<tr>${g.student ? `<td>${esc(g.student)}</td>` : ''}<td>${esc(fmtDate(g.date, 'short'))}</td><td>${esc(t('subj.' + g.subject))}</td><td>${gradeChip(g.value, 'sm')}</td></tr>`).join('')}</tbody></table></div>
        <button class="btn btn-primary btn-sm" id="applyBtn">${icon('check', 's')} ${esc(t('emaktab.apply'))}</button></div>`;
      prev.querySelector('#applyBtn').addEventListener('click', () => {
        const mine = parsed.hasStudents && !isTeacher ? parsed.grades.filter((g) => g.student?.toLowerCase() === state.name.toLowerCase()) : parsed.grades;
        if (isTeacher) state.emaktab.classGrades = parsed.grades; else state.emaktab.grades = mine.length ? mine : parsed.grades;
        state.emaktab = { ...state.emaktab, mode: 'import', importedAt: Date.now(), fileName: parsed.fileName };
        save(); toast(t('emaktab.importOk'), 'check'); emaktab(el);
      });
    } catch (err) { prev.innerHTML = `<div class="ai-err">${icon('alert', 's')} ${esc(err.message)}</div>`; }
  };
  const drop = el.querySelector('#drop');
  el.querySelector('#fileIn').addEventListener('change', (e) => e.target.files[0] && handle(e.target.files[0]));
  drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); e.dataTransfer.files[0] && handle(e.dataTransfer.files[0]); });
}

// ============ ROBOT ============
const MOODS = ['happy', 'talk', 'think', 'celebrate', 'wink', 'sad'];
// fetch() rejects with a TypeError ("Failed to fetch") when the robot server can't be reached
const netMsg = (e) => (e instanceof TypeError || !e?.message ? t('robot.unreachable') : e.message);
let robotTimer = null; // one status poller at a time, even when the page redraws itself
export function robot(el) {
  clearInterval(robotTimer);
  const code = state.robotCode;
  el.innerHTML = `
  ${pageHead({ kicker: esc(t('robot.kicker')), title: 'School Assistant Mini', sub: esc(t('robot.sub')) })}
  <div class="robot-grid">
    <section class="card robot-pair">
      <div class="robot-preview" id="rPreview">${robotFace({ mood: 'happy' })}</div>
      <div class="pair-row">
        <label class="field"><span>${esc(t('robot.code'))}</span><input class="input code-input" id="codeIn" value="${esc(code)}" maxlength="8" placeholder="ABC123" autocomplete="off" spellcheck="false"></label>
        <button class="btn btn-ink" id="pairBtn">${icon('link', 's')} ${esc(t('robot.pair'))}</button>
      </div>
      <div class="pair-help">
        <p class="muted">${esc(t('robot.how'))}</p>
        <div class="btn-row"><button class="btn btn-outline btn-sm" id="newCode">${icon('refresh', 's')} ${esc(t('robot.newCode'))}</button>${code ? `<a class="btn btn-soft btn-sm" href="${esc(robotScreenHref(code))}"${native ? '' : ' target="_blank" rel="noopener"'}>${icon('monitor', 's')} ${esc(t('robot.openScreen'))}</a>` : ''}</div>
        ${code ? `<code class="url">${esc(robotScreenUrl(code))}</code>` : ''}
      </div>
      <div class="r-status" id="rStatus"></div>
    </section>

    <section class="card ${code ? '' : 'disabled-card'}" id="ctrl">
      <div class="tabs" role="tablist">${['say', 'lecture', 'ask', 'move'].map((k, i) => `<button class="tab ${i === 0 ? 'active' : ''}" data-rtab="${k}">${icon({ say: 'volume', lecture: 'bookOpen', ask: 'message', move: 'route' }[k], 's')} ${esc(t('robot.tab.' + k))}</button>`).join('')}</div>
      <div id="rPanel"></div>
    </section>

    <section class="card">
      <div class="card-head"><h3>${esc(t('robot.face'))}</h3></div>
      <div class="moods">${MOODS.map((m) => `<button class="mood-btn" data-mood="${m}">${robotFace({ mood: m })}<small>${esc(t('mood.' + m))}</small></button>`).join('')}</div>
      <hr class="divider">
      <div class="card-head"><h3>${esc(t('robot.log'))}</h3></div>
      <div class="r-log" id="rLog"><div class="empty">—</div></div>
    </section>

    <section class="card">
      <div class="card-head"><h3>${icon('zap', 's')} ${esc(t('robot.hw'))}</h3></div>
      <p class="muted">${esc(t('robot.hwD'))}</p>
      <pre class="code-block"><code>GET  /api/robot/${esc(code || 'CODE')}/poll
→ {"commands":[{"type":"move","direction":"forward"},
               {"type":"follow_line","on":true},
               {"type":"goto_room","room":"214"},
               {"type":"halt"}]}</code></pre>
      <p class="faint small-note">${esc(t('robot.hwNote'))}</p>
    </section>
  </div>`;

  const send = async (body, okMsg) => {
    if (!state.robotCode) { toast(t('robot.notPaired'), 'robot'); return null; }
    try {
      const r = await fetch(apiUrl(`/api/robot/${state.robotCode}/command`), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ lang: state.lang, ...body }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.message || d.error);
      toast(d.delivered ? okMsg || t('robot.sent') : t('robot.queuedOffline'), 'robot');
      poll();
      return d;
    } catch (e) { toast(netMsg(e), 'alert'); return null; }
  };

  const panels = {
    say: () => `<label class="field"><span>${esc(t('robot.sayLabel'))}</span><textarea class="textarea" id="sayText" rows="4" placeholder="${esc(t('robot.sayPh'))}"></textarea></label>
      <div class="btn-row"><button class="btn btn-primary" id="sayBtn">${icon('volume', 's')} ${esc(t('robot.sayBtn'))}</button><button class="btn btn-outline" id="annBtn">${icon('megaphone', 's')} ${esc(t('robot.annBtn'))}</button><button class="btn btn-ghost" id="stopBtn">${icon('stop', 's')} ${esc(t('robot.stop'))}</button></div>`,
    lecture: () => `<div class="form-grid"><label class="field span-2"><span>${esc(t('tools.topic'))}</span><input class="input" id="lecTopic" placeholder="${esc(t('robot.lecPh'))}"></label></div>
      <div class="btn-row"><button class="btn btn-soft" id="lecGen">${icon('sparkle', 's')} ${esc(t('robot.lecGen'))}</button></div>
      <label class="field mt"><span>${esc(t('robot.lecText'))}</span><textarea class="textarea" id="lecText" rows="8"></textarea></label>
      <div class="btn-row"><button class="btn btn-primary" id="lecSend">${icon('play', 's')} ${esc(t('robot.lecSend'))}</button></div>`,
    ask: () => `<p class="muted">${esc(t('robot.askD'))}</p><label class="field"><span>${esc(t('robot.question'))}</span><input class="input" id="askText" placeholder="${esc(t('robot.askPh'))}"></label>
      <div class="btn-row"><button class="btn btn-primary" id="askBtn">${icon('sparkle', 's')} ${esc(t('robot.askBtn'))}</button></div><div class="ai-out" id="askOut" hidden></div>`,
    move: () => `<div class="dpad">
        <span></span><button class="pad" data-move="forward" aria-label="${esc(t('robot.fwd'))}">${icon('arrowUp', 'l')}</button><span></span>
        <button class="pad" data-move="left" aria-label="${esc(t('robot.left'))}">${icon('arrowLeft', 'l')}</button><button class="pad stop" data-halt aria-label="${esc(t('robot.stop'))}">${icon('stop', 'l')}</button><button class="pad" data-move="right" aria-label="${esc(t('robot.right'))}">${icon('arrowR', 'l')}</button>
        <span></span><button class="pad" data-move="back" aria-label="${esc(t('robot.back'))}">${icon('arrowDown', 'l')}</button><span></span></div>
      <label class="check-row"><span class="switch"><input type="checkbox" id="lineT"><i></i></span>${icon('route', 's')} ${esc(t('robot.line'))}</label>
      <div class="pair-row"><label class="field"><span>${esc(t('robot.room'))}</span><input class="input" id="roomIn" placeholder="214" maxlength="10"></label><button class="btn btn-ink" id="gotoBtn">${icon('route', 's')} ${esc(t('robot.goto'))}</button></div>`,
  };
  const panel = el.querySelector('#rPanel');
  const showTab = (k) => {
    el.querySelectorAll('[data-rtab]').forEach((b) => b.classList.toggle('active', b.dataset.rtab === k));
    panel.innerHTML = panels[k]();
    if (k === 'say') {
      panel.querySelector('#sayBtn').onclick = () => { const v = panel.querySelector('#sayText').value.trim(); if (v) send({ type: 'say', text: v }); };
      panel.querySelector('#annBtn').onclick = () => { const v = panel.querySelector('#sayText').value.trim(); if (v) send({ type: 'announce', text: v, title: t('robot.annTitle') }); };
      panel.querySelector('#stopBtn').onclick = () => send({ type: 'stop' });
    }
    if (k === 'lecture') {
      panel.querySelector('#lecGen').onclick = async (e) => {
        const topic = panel.querySelector('#lecTopic').value.trim(); if (!topic) return panel.querySelector('#lecTopic').focus();
        const b = e.currentTarget; b.disabled = true;
        try {
          panel.querySelector('#lecText').value = await askAI({ system: `You write short spoken mini-lectures for a school robot to read aloud, in ${LANG_NAME[state.lang]}. 150–220 words, 4–6 short paragraphs, simple sentences, no markdown, no lists, no emoji.`, messages: [{ role: 'user', content: `Topic: ${topic}` }] });
        } catch (err) { toast(err.message, 'alert'); }
        b.disabled = false;
      };
      panel.querySelector('#lecSend').onclick = () => { const v = panel.querySelector('#lecText').value.trim(); if (v) send({ type: 'lecture', text: v, title: panel.querySelector('#lecTopic').value.trim() }); };
    }
    if (k === 'ask') {
      panel.querySelector('#askBtn').onclick = async (e) => {
        const q = panel.querySelector('#askText').value.trim(); if (!q || !state.robotCode) return;
        const b = e.currentTarget, out = panel.querySelector('#askOut'); b.disabled = true; out.hidden = false; out.innerHTML = thinking(t('ai.thinking'));
        try {
          const r = await fetch(apiUrl(`/api/robot/${state.robotCode}/ask`), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: q, lang: state.lang, context: 'School: Mehr maktabi. Library open 08:00-17:00. Assembly hall on floor 1. Canteen on floor 1. Computer lab room 301.' }) });
          const d = await r.json(); if (!r.ok) throw new Error(d.message || d.error);
          out.innerHTML = `<div class="md">${md(d.text)}</div>`; poll();
        } catch (err) { out.innerHTML = `<div class="ai-err">${icon('alert', 's')} ${esc(netMsg(err))}</div>`; }
        b.disabled = false;
      };
    }
    if (k === 'move') {
      panel.querySelectorAll('[data-move]').forEach((b) => b.onclick = () => send({ type: 'move', direction: b.dataset.move }, t('robot.moveSent')));
      panel.querySelector('[data-halt]').onclick = () => send({ type: 'halt' }, t('robot.moveSent'));
      panel.querySelector('#lineT').onchange = (e) => send({ type: 'follow_line', on: e.target.checked }, t('robot.moveSent'));
      panel.querySelector('#gotoBtn').onclick = () => { const v = panel.querySelector('#roomIn').value.trim(); if (v) send({ type: 'goto_room', room: v }, t('robot.moveSent')); };
    }
  };
  el.querySelectorAll('[data-rtab]').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.rtab)));
  showTab('say');

  el.querySelectorAll('[data-mood]').forEach((b) => b.addEventListener('click', () => {
    el.querySelector('#rPreview').innerHTML = robotFace({ mood: b.dataset.mood });
    send({ type: 'face', mood: b.dataset.mood }, t('robot.faceSent'));
  }));
  const setCode = (c) => { state.robotCode = c; save(); robot(el); };
  el.querySelector('#pairBtn').addEventListener('click', () => {
    const c = el.querySelector('#codeIn').value.trim().toUpperCase();
    if (!/^[A-Z0-9]{4,8}$/.test(c)) { toast(t('robot.badCode'), 'alert'); return; }
    setCode(c); toast(t('robot.paired'), 'link');
  });
  el.querySelector('#newCode').addEventListener('click', () => {
    const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const arr = crypto.getRandomValues(new Uint8Array(6));
    setCode([...arr].map((x) => abc[x % abc.length]).join(''));
  });

  const poll = async () => {
    const status = el.querySelector('#rStatus');
    if (!status) { clearInterval(robotTimer); return; } // page was left
    if (!state.robotCode) { status.innerHTML = `<span class="badge badge-warn">${esc(t('robot.notPaired'))}</span>`; return; }
    try {
      const d = await (await fetch(apiUrl(`/api/robot/${state.robotCode}/status`))).json();
      if (!el.querySelector('#rStatus')) return;
      el.querySelector('#rStatus').innerHTML = `
        <span class="badge ${d.screenOnline ? 'badge-good' : 'badge-bad'}">${d.screenOnline ? '<span class="live"></span>' : ''}${esc(t('robot.screen'))}: ${esc(d.screenOnline ? t('online') : t('offline'))}</span>
        <span class="badge ${d.hardwareOnline ? 'badge-good' : 'badge-info'}">${esc(t('robot.wheels'))}: ${esc(d.hardwareOnline ? t('online') : t('robot.hwWait'))}</span>
        ${d.queued ? `<span class="badge badge-warn">${d.queued} ${esc(t('robot.queued'))}</span>` : ''}`;
      el.querySelector('#rLog').innerHTML = d.log.length ? d.log.map((l) => `<div class="log-row"><span class="badge badge-ink">${esc(l.type)}</span><span>${esc(l.text || '')}</span><small class="faint">${new Date(l.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</small></div>`).join('') : '<div class="empty">—</div>';
    } catch { const s = el.querySelector('#rStatus'); if (s) s.innerHTML = `<span class="badge badge-bad">${esc(t('ai.err.offline'))}</span>`; }
  };
  poll(); robotTimer = setInterval(poll, 4000);
  return () => clearInterval(robotTimer);
}

// ============ PRO ============
export function proModal() {
  openModal(`<div class="pro">
    ${mascot({ size: 120, mood: 'celebrate' })}
    <h2>School Assistant <span class="txt-brand">Pro</span></h2>
    <p class="muted">${esc(t('pro.sub'))}</p>
    <ul class="pro-list">${['f1', 'f2', 'f3', 'f4', 'f5'].map((k) => `<li>${icon('check', 's')} ${esc(t('pro.' + k))}</li>`).join('')}</ul>
    <button class="btn btn-primary btn-lg btn-block" id="proBtn">${esc(state.pro ? t('pro.active') : t('pro.try'))}</button>
    <p class="faint small-note">${esc(t('pro.note'))}</p>
  </div>`, { onMount: (m, close) => m.querySelector('#proBtn').addEventListener('click', () => { state.pro = !state.pro; save(); document.dispatchEvent(new CustomEvent('statechange')); toast(state.pro ? t('pro.on') : t('pro.off'), 'crown'); close(); }) });
}
