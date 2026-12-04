// Teacher & admin screens.
import { state, save, t, esc, fmtDate, toast, openModal, askAI, LANG_NAME, num, initials, copyText, saveText, printDoc, listeners } from './core.js';
import { icon } from './icons.js';
import { mascot } from './mascot.js';
import { SCHOOL, TIMES } from './data.js';
import * as R from './records.js';
import { barChart, lineChart, hBars, sparkline } from './charts.js';
import { pageHead, kpi, trendTag, demoNote, thinking } from './ui.js';
import { md } from './md.js';
import { sendToRobot } from './aipage.js';

const avgOf = (arr, k) => { const v = arr.map((x) => x[k]).filter((x) => x != null); return v.reduce((s, x) => s + x, 0) / (v.length || 1); };
const statusOf = (s) => (s.avg < 3.5 || (s.att != null && s.att < 85) ? 'risk' : s.avg >= 4.5 ? 'top' : 'ok');
const attTxt = (s) => (s.att == null ? '—' : s.att + '%');
// imported eMaktab journals carry no attendance: show "—" instead of 0%
const attKpi = (arr) => (arr.some((x) => x.att != null) ? { value: num(avgOf(arr, 'att'), 1), unit: '%' } : { value: '—', unit: '' });
const statusBadge = (s) => ({ risk: `<span class="badge badge-bad">${esc(t('st.risk'))}</span>`, top: `<span class="badge badge-good">${esc(t('st.top'))}</span>`, ok: `<span class="badge badge-info">${esc(t('st.ok'))}</span>` })[statusOf(s)];

function aiOutput(target, title, text) {
  target.hidden = false;
  target.innerHTML = `<div class="ai-out-head">${mascot({ size: 48, tablet: false, wave: false })}<b>${esc(title)}</b>
    <div class="ai-out-actions"><button class="btn btn-ghost btn-sm" data-act="copy">${icon('copy', 's')} ${esc(t('copy'))}</button><button class="btn btn-ghost btn-sm" data-act="print">${icon('printer', 's')} ${esc(t('print'))}</button>${state.robotCode ? `<button class="btn btn-ghost btn-sm" data-act="robot">${icon('robot', 's')} ${esc(t('ai.toRobot'))}</button>` : ''}</div></div>
    <div class="md printable">${md(text)}</div>`;
  target.querySelector('[data-act="copy"]').onclick = () => { copyText(text); toast(t('copied')); };
  target.querySelector('[data-act="print"]').onclick = () => printHtml(title, target.querySelector('.printable').innerHTML);
  const rb = target.querySelector('[data-act="robot"]'); if (rb) rb.onclick = () => sendToRobot(text, 'lecture');
}
export function printHtml(title, html) {
  printDoc(title, `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>body{font-family:Inter,system-ui,sans-serif;max-width:760px;margin:32px auto;padding:0 20px;line-height:1.55;color:#141416}h1{font-size:22px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:6px 10px;text-align:left}.ans{color:#18864b;font-weight:600}</style></head><body><h1>${esc(title)}</h1>${html}</body></html>`);
}
async function runAI(btn, out, title, opts) {
  btn.disabled = true; out.hidden = false;
  out.innerHTML = `<div class="ai-out-head">${mascot({ size: 48, mood: 'think', tablet: false, wave: false })}<b>${esc(title)}</b></div>${thinking(t('ai.thinking'))}`;
  try { const text = await askAI(opts); aiOutput(out, title, text); } catch (e) { out.innerHTML = `<div class="ai-err">${icon('alert', 's')} ${esc(e.message)}</div>`; }
  btn.disabled = false;
}

// ============ TEACHER HOME ============
export function teacherHome(el) {
  const classes = R.teacherClasses();
  const all = classes.flatMap((c) => c.students.map((s) => ({ ...s, cls: c.id })));
  const risk = all.filter((s) => statusOf(s) === 'risk').sort((a, b) => a.avg - b.avg);
  const lessons = [['11A', 0], ['10A', 1], ['11B', 2], ['9B', 4]];
  el.innerHTML = `
  ${pageHead({ kicker: esc(fmtDate(new Date())), title: `${esc(t('greet.day'))}, ${esc(state.name.split(' ')[0])} 👋`, sub: esc(t('teacher.sub')), actions: `<a class="btn btn-primary btn-sm" href="#/tools">${icon('wand', 's')} ${esc(t('nav.tools'))}</a>` })}
  <div class="kpis">
    ${kpi({ label: t('teacher.classes'), value: classes.length, foot: esc(t('subj.math')), ic: 'users' })}
    ${kpi({ label: t('admin.students'), value: all.length, foot: `${risk.length} ${esc(t('st.risk').toLowerCase())}`, ic: 'graduation', tone: 'info' })}
    ${kpi({ label: t('stats.avg'), value: num(avgOf(all, 'avg'), 2), unit: '/5', foot: `${trendTag(avgOf(all, 'trend'))}`, ic: 'chart' })}
    ${kpi({ label: t('stats.attendance'), ...attKpi(all), foot: esc(t('home.semester')), ic: 'check', tone: 'good' })}
  </div>
  <div class="stats-grid">
    <section class="card span-2">
      <div class="card-head"><div><div class="kicker">${esc(t('teacher.byClass'))}</div><h3>${esc(t('teacher.classAvg'))}</h3></div><a class="link" href="#/class">${esc(t('nav.class'))} ${icon('chevR', 's')}</a></div>
      ${barChart(classes.map((c) => ({ label: c.id, value: Math.round(avgOf(c.students, 'avg') * 100) / 100 })), { min: 3, max: 5, ticks: [3, 4, 5], height: 200 })}
    </section>
    <section class="card">
      <div class="card-head"><div><div class="kicker">${esc(t('today'))}</div><h3>${esc(t('home.schedule'))}</h3></div></div>
      <div class="lessons">${lessons.map(([c, i]) => `<div class="lesson"><div class="l-time tnum"><b>${TIMES[i][0]}</b><small>${TIMES[i][1]}</small></div><span class="glyph" aria-hidden="true">∑</span><div class="l-body"><b>${esc(t('subj.math'))} · ${c}</b><small>${esc(t('room'))} 214</small></div></div>`).join('')}</div>
    </section>
    <section class="card span-2">
      <div class="card-head"><div><div class="kicker">${esc(t('teacher.attention'))}</div><h3>${esc(t('teacher.risk'))} <span class="count">${risk.length}</span></h3></div></div>
      <div class="risk-grid">${risk.slice(0, 6).map((s) => `<button class="risk" data-student="${s.id}"><span class="avatar sm ink">${esc(initials(s.name))}</span><span><b>${esc(s.name)}</b><small>${s.cls} · ${esc(t('stats.avg'))} ${s.avg} · ${attTxt(s)}</small></span>${sparkline(s.history, { min: 2, max: 5 })}</button>`).join('')}</div>
    </section>
    <section class="card">
      <div class="card-head"><h3>${esc(t('teacher.quick'))}</h3></div>
      <div class="quick-tools">${['test', 'lesson', 'material', 'report'].map((k) => `<a class="qt" href="#/tools?tab=${k}">${icon({ test: 'listCheck', lesson: 'bookOpen', material: 'file', report: 'chart' }[k])}<span>${esc(t('tools.' + k))}</span>${icon('chevR', 's')}</a>`).join('')}</div>
    </section>
  </div>
  ${demoNote(t('demo.teacher'))}`;
  el.querySelectorAll('[data-student]').forEach((b) => b.addEventListener('click', () => studentModal(all.find((s) => s.id === b.dataset.student))));
}

function studentModal(s) {
  openModal(`<div class="stu-modal">
    <div class="stu-head"><span class="avatar lg">${esc(initials(s.name))}</span><div><h2>${esc(s.name)}</h2><p class="muted">${esc(s.id.split('-')[0])} · ${statusBadge(s)}</p></div></div>
    <div class="kpis kpis-3">${kpi({ label: t('stats.avg'), value: s.avg, ic: 'chart' })}${kpi({ label: t('stats.attendance'), value: s.att ?? '—', unit: s.att == null ? '' : '%', ic: 'check', tone: 'good' })}${kpi({ label: t('stats.trend'), value: (s.trend >= 0 ? '+' : '') + s.trend, ic: 'trending', tone: 'info' })}</div>
    <h3 class="mt">${esc(t('stats.byMonth'))}</h3>
    ${lineChart(s.history.map((v, i) => ({ label: fmtDate(new Date(new Date().getFullYear(), new Date().getMonth() - (s.history.length - 1) + i, 1), 'month'), value: v })), { min: 2, max: 5, height: 180 })}
    <h3 class="mt">${esc(t('diary.bySubject'))}</h3>
    ${hBars(Object.entries(s.subjects).map(([k, v]) => ({ label: t('subj.' + k), value: v })), { max: 5 })}
    <button class="btn btn-primary btn-block mt" id="recBtn">${icon('sparkle', 's')} ${esc(t('teacher.aiRec'))}</button>
    <div class="ai-out" id="recOut" hidden></div>
  </div>`, {
    wide: true,
    onMount: (m) => {
      m.querySelector('#recBtn').addEventListener('click', (e) => runAI(e.currentTarget, m.querySelector('#recOut'), t('teacher.aiRec'), {
        system: `You are an experienced Uzbek school methodologist. Answer in ${LANG_NAME[state.lang]}, concise markdown.`,
        messages: [{ role: 'user', content: `Student ${s.name}: average ${s.avg}/5, attendance ${attTxt(s)}, trend ${s.trend}, subject averages ${JSON.stringify(s.subjects)}. Give the teacher: 1) diagnosis in 2 sentences, 2) 4 concrete actions for the next 2 weeks, 3) a short polite message to parents.` }],
      }));
    },
  });
}

// ============ TEACHER: CLASS ============
export function teacherClass(el, params) {
  const classes = R.teacherClasses();
  let cid = classes.some((c) => c.id === params.get('c')) ? params.get('c') : classes[0].id;
  const ls = listeners(); // listeners on the shared #view element must go away with the page
  let sort = { k: 'name', dir: 1 }, q = '';
  el.innerHTML = `
  ${pageHead({ kicker: esc(t('teacher.journal')), title: esc(t('nav.class')), sub: esc(t('teacher.classSub')), actions: `<button class="btn btn-outline btn-sm" id="csvBtn">${icon('download', 's')} CSV</button>` })}
  <div class="toolbar"><div class="segmented" id="clsSeg">${classes.map((c) => `<button data-c="${c.id}">${c.id}</button>`).join('')}</div>
    <label class="search inline">${icon('search', 's')}<input id="stuSearch" type="search" placeholder="${esc(t('teacher.searchStu'))}"></label></div>
  <div class="kpis" id="clsKpis"></div>
  <section class="card table-card"><div class="tbl-wrap"><table class="tbl sortable" id="stuTbl"></table></div></section>
  ${demoNote(t('demo.teacher'))}`;

  const draw = () => {
    const c = classes.find((x) => x.id === cid);
    el.querySelectorAll('#clsSeg button').forEach((b) => b.classList.toggle('active', b.dataset.c === cid));
    const list = c.students.filter((s) => s.name.toLowerCase().includes(q)).sort((a, b) => (a[sort.k] > b[sort.k] ? 1 : a[sort.k] < b[sort.k] ? -1 : 0) * sort.dir);
    el.querySelector('#clsKpis').innerHTML = `
      ${kpi({ label: t('admin.students'), value: c.students.length, ic: 'users' })}
      ${kpi({ label: t('stats.avg'), value: num(avgOf(c.students, 'avg'), 2), unit: '/5', ic: 'chart' })}
      ${kpi({ label: t('stats.attendance'), ...attKpi(c.students), ic: 'check', tone: 'good' })}
      ${kpi({ label: t('st.risk'), value: c.students.filter((s) => statusOf(s) === 'risk').length, ic: 'alert', tone: 'brand' })}`;
    const th = (k, label) => `<th><button data-sort="${k}" aria-sort="${sort.k === k ? (sort.dir > 0 ? 'ascending' : 'descending') : 'none'}">${esc(label)}${sort.k === k ? icon(sort.dir > 0 ? 'arrowUp' : 'arrowDown', 's') : ''}</button></th>`;
    el.querySelector('#stuTbl').innerHTML = `<thead><tr>${th('name', t('teacher.student'))}${th('avg', t('stats.avg'))}${th('att', t('stats.attendance'))}${th('trend', t('stats.trend'))}<th>${esc(t('teacher.status'))}</th></tr></thead>
      <tbody>${list.map((s) => `<tr data-student="${s.id}" tabindex="0"><td><span class="cell-name"><span class="avatar sm ink">${esc(initials(s.name))}</span>${esc(s.name)}</span></td><td class="tnum"><b>${s.avg.toFixed(1)}</b></td><td class="tnum">${attTxt(s)}</td><td>${sparkline(s.history, { min: 2, max: 5, w: 70 })}</td><td>${statusBadge(s)}</td></tr>`).join('')}</tbody>`;
  };
  ls.on(el, 'click', (e) => {
    const cb = e.target.closest('[data-c]'); if (cb) { cid = cb.dataset.c; draw(); return; }
    const sb = e.target.closest('[data-sort]'); if (sb) { sort = { k: sb.dataset.sort, dir: sort.k === sb.dataset.sort ? -sort.dir : 1 }; draw(); return; }
    const row = e.target.closest('tr[data-student]'); if (row) studentModal(classes.flatMap((c) => c.students).find((s) => s.id === row.dataset.student));
  });
  ls.on(el, 'keydown', (e) => { const row = e.target.closest?.('tr[data-student]'); if (row && e.key === 'Enter') row.click(); });
  el.querySelector('#stuSearch').addEventListener('input', (e) => { q = e.target.value.toLowerCase(); draw(); });
  el.querySelector('#csvBtn').addEventListener('click', () => {
    const c = classes.find((x) => x.id === cid);
    const csv = ['name,average,attendance,trend', ...c.students.map((s) => `"${s.name}",${s.avg},${s.att ?? ''},${s.trend}`)].join('\n');
    saveText(`class-${cid}.csv`, '﻿' + csv);
  });
  draw();
  return () => ls.off();
}

// ============ TEACHER: AI TOOLS ============
export function teacherTools(el, params) {
  let tab = params.get('tab') || 'test';
  const subjects = ['math', 'phys', 'eng', 'bio', 'chem', 'hist', 'lit', 'inf', 'rus'];
  const subjSel = `<label class="field"><span>${esc(t('subject'))}</span><select class="select" name="subject">${subjects.map((s) => `<option value="${s}">${esc(t('subj.' + s))}</option>`).join('')}</select></label>`;
  const gradeSel = `<label class="field"><span>${esc(t('tools.grade'))}</span><select class="select" name="grade">${[5, 6, 7, 8, 9, 10, 11].map((g) => `<option ${g === 11 ? 'selected' : ''}>${g}</option>`).join('')}</select></label>`;
  const topic = `<label class="field span-2"><span>${esc(t('tools.topic'))}</span><input class="input" name="topic" required placeholder="${esc(t('tools.topicPh'))}"></label>`;
  const forms = {
    test: `${subjSel}${gradeSel}${topic}<label class="field"><span>${esc(t('tools.count'))}</span><select class="select" name="count"><option>5</option><option selected>10</option><option>15</option></select></label><label class="field"><span>${esc(t('tools.level'))}</span><select class="select" name="level"><option value="easy">${esc(t('lvl.easy'))}</option><option value="medium" selected>${esc(t('lvl.medium'))}</option><option value="hard">${esc(t('lvl.hard'))}</option></select></label>`,
    lesson: `${subjSel}${gradeSel}${topic}<label class="field"><span>${esc(t('tools.duration'))}</span><select class="select" name="duration"><option>45</option><option>80</option></select></label>`,
    material: `${subjSel}${gradeSel}${topic}<label class="field"><span>${esc(t('tools.type'))}</span><select class="select" name="type"><option value="summary">${esc(t('mat.summary'))}</option><option value="flashcards">${esc(t('mat.flashcards'))}</option><option value="worksheet">${esc(t('mat.worksheet'))}</option></select></label>`,
    report: `<label class="field"><span>${esc(t('nav.class'))}</span><select class="select" name="cls">${R.teacherClasses().map((c) => `<option>${c.id}</option>`).join('')}</select></label><label class="field"><span>${esc(t('tools.period'))}</span><select class="select" name="period"><option value="week">${esc(t('per.week'))}</option><option value="month" selected>${esc(t('per.month'))}</option><option value="term">${esc(t('per.term'))}</option></select></label>`,
  };
  const draw = () => {
    el.innerHTML = `
    ${pageHead({ kicker: 'TEACHER AI', title: esc(t('nav.tools')), sub: esc(t('tools.sub')) })}
    <div class="tabs" role="tablist">${Object.keys(forms).map((k) => `<button role="tab" class="tab ${k === tab ? 'active' : ''}" aria-selected="${k === tab}" data-tab="${k}">${icon({ test: 'listCheck', lesson: 'bookOpen', material: 'file', report: 'chart' }[k], 's')} ${esc(t('tools.' + k))}</button>`).join('')}</div>
    <div class="tools-grid">
      <form class="card tool-form" id="toolForm"><div class="form-grid">${forms[tab]}</div><button class="btn btn-primary btn-block" id="genBtn">${icon('sparkle', 's')} ${esc(t('tools.generate'))}</button>
        <p class="faint small-note">${icon('shield', 's')} ${esc(t('tools.note'))}</p></form>
      <div class="tool-out"><div class="ai-out card" id="toolOut" hidden></div><div class="tool-empty card" id="toolEmpty">${mascot({ size: 120, mood: 'think' })}<p class="muted">${esc(t('tools.empty'))}</p></div></div>
    </div>`;
    el.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; history.replaceState(null, '', `#/tools?tab=${tab}`); draw(); }));
    el.querySelector('#toolForm').addEventListener('submit', (e) => { e.preventDefault(); generate(Object.fromEntries(new FormData(e.target))); });
  };
  const generate = async (f) => {
    const out = el.querySelector('#toolOut'), btn = el.querySelector('#genBtn');
    el.querySelector('#toolEmpty').hidden = true;
    const lang = LANG_NAME[state.lang];
    const sys = `You are an expert teacher-methodologist for Uzbek schools (national curriculum, 5-point grading). Write in ${lang}.`;
    const sname = f.subject ? t('subj.' + f.subject) : '';
    if (tab === 'test') {
      btn.disabled = true; out.hidden = false;
      out.innerHTML = `<div class="ai-out-head">${mascot({ size: 48, mood: 'think', tablet: false, wave: false })}<b>${esc(t('tools.test'))}</b></div>${thinking(t('ai.thinking'))}`;
      try {
        const data = await askAI({ json: true, system: `${sys} Write maths with plain Unicode symbols (×, ÷, √, ², ½, ≤), never LaTeX or $ signs. Return ONLY JSON: {"title":"...","questions":[{"q":"...","options":["...","...","...","..."],"answer":0,"explain":"..."}]}`, messages: [{ role: 'user', content: `Create a ${f.level} multiple-choice test: subject ${sname}, grade ${f.grade}, topic "${f.topic}", ${f.count} questions, 4 options each, answer = 0-based index.` }] });
        renderTest(out, data);
      } catch (err) { out.innerHTML = `<div class="ai-err">${icon('alert', 's')} ${esc(err.message)}</div>`; }
      btn.disabled = false;
      return;
    }
    // built lazily: only the selected tab's form fields exist (the report one needs f.cls)
    const prompts = {
      lesson: () => `Create a ${f.duration}-minute lesson plan: subject ${sname}, grade ${f.grade}, topic "${f.topic}". Include: objectives, materials, timed stages table (stage | minutes | teacher | students), differentiation for weak/strong students, homework, assessment criteria.`,
      material: () => `Create a ${f.type === 'flashcards' ? 'set of 12 flashcards (term — definition table)' : f.type === 'worksheet' ? 'printable worksheet with 8 varied tasks and an answer key at the end' : 'clear one-page study summary with key formulas/facts and 3 check questions'} for subject ${sname}, grade ${f.grade}, topic "${f.topic}".`,
      report: () => {
        const c = R.teacherClasses().find((x) => x.id === f.cls) || R.teacherClasses()[0];
        const rows = c.students.map((s) => `${s.name}: avg ${s.avg}, attendance ${attTxt(s)}, trend ${s.trend}`).join('\n');
        return `Write a ${f.period} performance report for class ${c.id} (mathematics) for the school administration. Include summary metrics, a table of top 5 and bottom 5 students, attendance issues, and 5 recommendations.\nData:\n${rows}`;
      },
    };
    runAI(btn, out, t('tools.' + tab), { system: sys + ' Use clean markdown with headings and tables. Never use LaTeX or $ signs; write maths with plain Unicode symbols (×, ÷, √, ²).', messages: [{ role: 'user', content: prompts[tab]() }] });
  };
  draw();
}

function renderTest(out, data) {
  const qs = (data.questions || []).filter((q) => Array.isArray(q.options));
  const letters = 'ABCD';
  const html = (withKey) => `<ol class="test-list">${qs.map((q) => `<li><b>${esc(q.q)}</b><ol type="A">${q.options.map((o, k) => `<li class="${withKey && k === q.answer ? 'ans' : ''}">${esc(o)}</li>`).join('')}</ol>${withKey && q.explain ? `<small class="faint">${esc(q.explain)}</small>` : ''}</li>`).join('')}</ol>`;
  out.hidden = false;
  out.innerHTML = `<div class="ai-out-head">${mascot({ size: 48, mood: 'celebrate', tablet: false, wave: false })}<b>${esc(data.title || t('tools.test'))}</b>
    <div class="ai-out-actions"><label class="key-toggle"><span class="switch"><input type="checkbox" id="keyT"><i></i></span>${esc(t('tools.key'))}</label><button class="btn btn-ghost btn-sm" id="prT">${icon('printer', 's')} ${esc(t('print'))}</button><button class="btn btn-ghost btn-sm" id="cpT">${icon('copy', 's')} ${esc(t('copy'))}</button></div></div>
    <div id="testBody">${html(false)}</div>`;
  const body = out.querySelector('#testBody');
  out.querySelector('#keyT').addEventListener('change', (e) => { body.innerHTML = html(e.target.checked); });
  out.querySelector('#prT').addEventListener('click', () => printHtml(data.title || 'Test', html(false) + `<h2 style="page-break-before:always">${esc(t('tools.key'))}</h2><p>${qs.map((q, i) => `${i + 1}-${letters[q.answer]}`).join(', ')}</p>`));
  out.querySelector('#cpT').addEventListener('click', () => { copyText(qs.map((q, i) => `${i + 1}. ${q.q}\n${q.options.map((o, k) => `   ${letters[k]}) ${o}`).join('\n')}`).join('\n\n') + `\n\n${t('tools.key')}: ${qs.map((q, i) => `${i + 1}-${letters[q.answer]}`).join(', ')}`); toast(t('copied')); });
}

// ============ ADMIN HOME ============
export function adminHome(el) {
  const low = SCHOOL.classAvg.filter(([, v]) => v < 4);
  const days = ['', t('wd.1'), t('wd.2'), t('wd.3'), t('wd.4'), t('wd.5'), t('wd.6')];
  el.innerHTML = `
  ${pageHead({ kicker: esc(fmtDate(new Date())), title: esc(t('admin.title')), sub: esc(t('admin.sub')), actions: `<button class="btn btn-primary btn-sm" id="repBtn">${icon('sparkle', 's')} ${esc(t('admin.aiReport'))}</button>` })}
  <div class="kpis">
    ${kpi({ label: t('admin.students'), value: num(SCHOOL.students), foot: `${SCHOOL.classes} ${esc(t('admin.classesN'))}`, ic: 'graduation' })}
    ${kpi({ label: t('admin.teachers'), value: SCHOOL.teachers, foot: esc(t('admin.staff')), ic: 'users', tone: 'info' })}
    ${kpi({ label: t('stats.avg'), value: '4.19', unit: '/5', foot: trendTag(0.17) + ' ' + esc(t('stats.sinceSep')), ic: 'chart' })}
    ${kpi({ label: t('stats.attendance'), value: '92.7', unit: '%', foot: esc(t('admin.thisWeek')), ic: 'check', tone: 'good' })}
  </div>
  <div class="ai-out card" id="repOut" hidden></div>
  <div class="stats-grid">
    <section class="card span-3">
      <div class="card-head"><div><div class="kicker">${esc(t('admin.results'))}</div><h3>${esc(t('admin.classAvg'))}</h3></div><span class="faint">${esc(t('stats.of5'))}</span></div>
      ${barChart(SCHOOL.classAvg.map(([c, v]) => ({ label: c, value: v })), { min: 3, max: 5, ticks: [3, 3.5, 4, 4.5, 5], height: 260, width: 1060 })}
    </section>
    <section class="card span-2">
      <div class="card-head"><div><div class="kicker">${esc(t('stats.attendance'))}</div><h3>${esc(t('admin.attWeek'))}</h3></div></div>
      ${barChart(SCHOOL.attendanceWeek.map(([d, v]) => ({ label: days[d], value: v, tip: `${days[d]}: <b>${v}%</b>` })), { min: 80, max: 100, ticks: [80, 90, 100], height: 200, fmt: (v) => v + '%' })}
    </section>
    <section class="card">
      <div class="card-head"><h3>${esc(t('admin.alerts'))}</h3><span class="badge badge-bad">${low.length + 1}</span></div>
      <div class="alerts">
        ${low.map(([c, v]) => `<div class="alert-row">${icon('alert', 's')}<span><b>${c} · ${v}</b><small>${esc(t('admin.lowAvg'))}</small></span></div>`).join('')}
        <div class="alert-row">${icon('users', 's')}<span><b>${esc(t('wd.6'))} · 89.7%</b><small>${esc(t('admin.lowAtt'))}</small></span></div>
      </div>
    </section>
  </div>
  ${demoNote(t('demo.admin'))}`;
  el.querySelector('#repBtn').addEventListener('click', (e) => runAI(e.currentTarget, el.querySelector('#repOut'), t('admin.aiReport'), {
    system: `You are an analyst for a school administration in Uzbekistan. Write in ${LANG_NAME[state.lang]}, concise markdown with headings, a table and recommendations.`,
    messages: [{ role: 'user', content: `Write a weekly school report. Students ${SCHOOL.students}, teachers ${SCHOOL.teachers}. Class averages: ${SCHOOL.classAvg.map(([c, v]) => `${c}=${v}`).join(', ')}. Attendance Mon–Sat: ${SCHOOL.attendanceWeek.map(([, v]) => v).join(', ')}%. Average by month Sep–Dec: ${SCHOOL.monthly.map(([, v]) => v).join(', ')}.` }],
  }));
}

// ============ ADMIN: SCHOOL ============
export function adminSchool(el) {
  const teacherNames = ['Dilnoza Karimova', 'Sardor Rahimov', 'Madina Yusupova', 'Umida Nazarova', 'Jasur Tursunov', 'Bahodir Aliyev', 'Nilufar Saidova', 'Aziz Qodirov', 'Elena Petrova', 'Gulnora Ahmedova', 'Shavkat Mirzayev', 'Kamola Ergasheva', 'Farhod Jo‘rayev'];
  el.innerHTML = `
  ${pageHead({ kicker: esc(SCHOOL.name), title: esc(t('nav.school')), sub: esc(t('admin.schoolSub')) })}
  <div class="stats-grid">
    <section class="card span-2 table-card">
      <div class="card-head"><h3>${esc(t('admin.classes'))}</h3></div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>${esc(t('nav.class'))}</th><th>${esc(t('admin.classTeacher'))}</th><th>${esc(t('admin.students'))}</th><th>${esc(t('stats.avg'))}</th><th>${esc(t('stats.attendance'))}</th></tr></thead>
      <tbody>${SCHOOL.classAvg.map(([c, v], i) => `<tr><td><b>${c}</b></td><td>${esc(teacherNames[i % teacherNames.length])}</td><td class="tnum">${24 + (i * 7) % 8}</td><td><span class="avg-cell"><span class="bar thin"><i style="width:${((v - 3) / 2) * 100}%"></i></span><b class="tnum">${v}</b></span></td><td class="tnum">${(95 - (i * 3) % 7).toFixed(1)}%</td></tr>`).join('')}</tbody></table></div>
    </section>
    <section class="card">
      <div class="card-head"><h3>${esc(t('admin.trend'))}</h3></div>
      ${lineChart(SCHOOL.monthly.map(([m, v]) => ({ label: fmtDate(new Date(2026, Number(m) - 1, 1), 'month'), value: v })), { min: 3.8, max: 4.4, ticks: [3.8, 4, 4.2, 4.4], height: 200 })}
      <hr class="divider">
      <div class="ar-rows"><div><span>${esc(t('admin.teachers'))}</span><b>${SCHOOL.teachers}</b></div><div><span>${esc(t('admin.classesN'))}</span><b>${SCHOOL.classes}</b></div><div><span>eMaktab</span><b class="txt-good">${esc(t('emaktab.demo'))}</b></div></div>
    </section>
    <section class="card span-3">
      <div class="card-head"><h3>${esc(t('admin.teacherList'))}</h3></div>
      <div class="people">${teacherNames.map((n, i) => `<div class="person"><span class="avatar sm ink">${esc(initials(n))}</span><span><b>${esc(n)}</b><small>${esc(t('subj.' + ['math', 'phys', 'eng', 'bio', 'chem', 'hist', 'lit', 'inf', 'rus'][i % 9]))}</small></span></div>`).join('')}</div>
    </section>
  </div>
  ${demoNote(t('demo.admin'))}`;
}

// ============ ADMIN: ANNOUNCEMENTS ============
export function adminAnnounce(el) {
  const draw = () => {
    el.innerHTML = `
    ${pageHead({ kicker: esc(t('admin.comms')), title: esc(t('nav.announce')), sub: esc(t('admin.announceSub')) })}
    <div class="tools-grid">
      <form class="card tool-form" id="annForm">
        <div class="form-grid">
          <label class="field span-2"><span>${esc(t('ann.title'))}</span><input class="input" name="title" required maxlength="120"></label>
          <label class="field span-2"><span>${esc(t('ann.body'))}</span><textarea class="textarea" name="body" required maxlength="2000" rows="5"></textarea></label>
          <label class="field"><span>${esc(t('ann.tag'))}</span><select class="select" name="tag"><option value="info">${esc(t('tag.info'))}</option><option value="event">${esc(t('tag.event'))}</option><option value="exam">${esc(t('tag.exam'))}</option></select></label>
          <label class="field"><span>${esc(t('ann.audience'))}</span><select class="select" name="aud"><option value="all">${esc(t('aud.all'))}</option><option value="students">${esc(t('aud.students'))}</option><option value="teachers">${esc(t('aud.teachers'))}</option></select></label>
          <label class="check-row span-2"><span class="switch"><input type="checkbox" name="robot"><i></i></span>${icon('robot', 's')} ${esc(t('ann.robot'))}</label>
        </div>
        <div class="btn-row"><button type="button" class="btn btn-soft" id="draftBtn">${icon('sparkle', 's')} ${esc(t('ann.draft'))}</button><button class="btn btn-primary">${icon('send', 's')} ${esc(t('ann.publish'))}</button></div>
      </form>
      <section class="card">
        <div class="card-head"><h3>${esc(t('ann.published'))}</h3></div>
        <div class="ann-list">${state.news.length ? state.news.map((n) => `<div class="ann"><span class="news-tag tag-${n.tag}">${icon('megaphone', 's')}</span><span><b>${esc(n.title)}</b><small>${esc(fmtDate(n.date, 'short'))} · ${esc(t('aud.' + n.aud))}</small></span><button class="icon-btn" data-del="${n.id}" aria-label="${esc(t('delete'))}">${icon('trash', 's')}</button></div>`).join('') : `<div class="empty">${esc(t('ann.none'))}</div>`}</div>
      </section>
    </div>`;
    const form = el.querySelector('#annForm');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(form));
      const item = { id: 'p' + Date.now(), date: new Date().toISOString(), title: f.title.trim(), body: f.body.trim(), tag: f.tag, aud: f.aud };
      state.news.unshift(item); save();
      if (f.robot) sendToRobot(`${item.title}. ${item.body}`, 'announce');
      toast(t('ann.done'), 'megaphone');
      document.dispatchEvent(new CustomEvent('statechange'));
      draw();
    });
    el.querySelector('#draftBtn').addEventListener('click', async (e) => {
      const title = form.title.value.trim();
      if (!title) { form.title.focus(); toast(t('ann.needTitle'), 'edit'); return; }
      const btn = e.currentTarget; btn.disabled = true; const old = btn.innerHTML; btn.innerHTML = `${icon('sparkle', 's')} …`;
      try {
        form.body.value = await askAI({ system: `You write short, friendly, clear school announcements in ${LANG_NAME[state.lang]}. Plain text, max 80 words, no markdown.`, messages: [{ role: 'user', content: `Announcement title: ${title}. Audience: ${form.aud.value}.` }] });
      } catch (err) { toast(err.message, 'alert'); }
      btn.disabled = false; btn.innerHTML = old;
    });
    el.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => { state.news = state.news.filter((n) => n.id !== b.dataset.del); save(); draw(); }));
  };
  draw();
}
