// Student screens: home, diary, learn (gamified path + lesson player), stats.
import { state, save, t, L, esc, fmtDate, toast, openModal, askAI, LANG_NAME, num } from './core.js';
import { icon } from './icons.js';
import { mascot } from './mascot.js';
import { lessonsFor, addDays, UNITS, LESSONS_PER_UNIT, localQuestions, WEEK } from './data.js';
import * as R from './records.js';
import { lineChart, hBars, ring, gradeDistribution, sparkline } from './charts.js';
import { gradeChip, glyph, pageHead, kpi, trendTag, demoNote, thinking } from './ui.js';
import { md } from './md.js';

const sname = (id) => t('subj.' + id);
const greet = () => { const h = new Date().getHours(); return h < 12 ? 'greet.morning' : h < 18 ? 'greet.day' : 'greet.evening'; };
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const bump = () => document.dispatchEvent(new CustomEvent('statechange'));

// ============ HOME ============
export function home(el) {
  const stats = R.subjectStats();
  const weakest = [...stats].sort((a, b) => a.avg - b.avg)[0];
  const avg = R.overallAvg();
  const months = R.monthly();
  const delta = months.length > 1 ? months.at(-1).avg - months.at(-2).avg : 0;
  const recent = R.recentGrades(5);
  const hw = R.homework();
  const open = hw.filter((h) => !h.done);
  const rank = R.myRank();
  const lv = R.level();
  const first = (state.name || '').split(' ')[0];
  let dayOffset = 0;

  el.innerHTML = `
  ${pageHead({ kicker: esc(fmtDate(new Date())), title: `${esc(t(greet()))}, ${esc(first)} <span class="wave-hand">👋</span>`, sub: esc(t('home.sub')), actions: `<a class="btn btn-outline btn-sm" href="#/emaktab"><span class="live"></span>eMaktab · ${esc(R.isDemo() ? t('emaktab.demo') : t('emaktab.imported'))}</a>` })}

  <div class="home-grid">
    <section class="hero card">
      <div class="hero-copy">
        <span class="badge badge-brand">${icon('sparkle', 's')} ${esc(t('home.tipTitle'))}</span>
        <h2>${esc(t('home.tip', { subj: sname(weakest?.id || 'phys'), avg: num(weakest?.avg || 0, 2) }))}</h2>
        <div class="hero-actions">
          <button class="btn btn-primary" data-go="ai?q=${encodeURIComponent(t('home.tipPrompt', { subj: sname(weakest?.id || 'phys') }))}">${icon('sparkle', 's')} ${esc(t('home.askMuhomor'))}</button>
          <button class="btn btn-ghost" data-go="learn">${esc(t('home.practice'))} ${icon('arrowR', 's')}</button>
        </div>
      </div>
      <div class="hero-art">${mascot({ size: 170, float: true })}</div>
    </section>

    <div class="kpis">
      ${kpi({ label: t('home.rating'), value: `#${rank}`, foot: `${num(state.xp)} XP · ${esc(t('home.inClass'))}`, ic: 'trophy', tone: 'gold', href: '#/learn' })}
      ${kpi({ label: t('stats.avg'), value: num(avg, 2), unit: '/5', foot: `${trendTag(delta)} ${esc(t('home.vsLastMonth'))}`, ic: 'chart', href: '#/stats' })}
      ${kpi({ label: t('stats.attendance'), value: num(R.attendancePct(), 1), unit: '%', foot: esc(t('home.semester')), ic: 'check', tone: 'good', href: '#/diary' })}
      ${kpi({ label: t('home.streak'), value: state.streak, unit: ' ' + t('days'), foot: `Lv ${lv.level} · <span class="bar thin inline-bar"><i style="width:${(lv.into / lv.need) * 100}%"></i></span>`, ic: 'flame', tone: 'brand', href: '#/learn' })}
    </div>

    <section class="card grades-strip">
      <div class="card-head"><div><div class="kicker">${esc(t('home.recent'))}</div><h3>${esc(t('home.grades'))}</h3></div><a class="link" href="#/stats">${esc(t('all'))} ${icon('chevR', 's')}</a></div>
      <div class="strip">${recent.map((g) => `<div class="strip-item" tabindex="0" data-tip="${esc(sname(g.subject))} · ${esc(fmtDate(g.date, 'short'))}">${gradeChip(g.value, 'lg')}<small>${esc(sname(g.subject))}</small></div>`).join('')}</div>
    </section>

    <section class="card schedule" id="schedule"></section>

    <section class="card">
      <div class="card-head"><div><div class="kicker">${esc(t('home.todo'))}</div><h3>${esc(t('nav.homework'))} <span class="count">${open.length}</span></h3></div><a class="link" href="#/diary">${esc(t('all'))} ${icon('chevR', 's')}</a></div>
      <div class="hw-list" id="hwList">${hwItems(hw.slice(0, 4))}</div>
    </section>

    <section class="card quests">
      <div class="card-head"><div><div class="kicker">${esc(t('quests.kicker'))}</div><h3>${esc(t('quests.title'))}</h3></div><span class="badge badge-brand">+30 XP</span></div>
      ${questList()}
    </section>

    <section class="card news-mini">
      <div class="card-head"><div><div class="kicker">${esc(t('nav.news'))}</div><h3>${esc(t('news.latest'))}</h3></div><a class="link" href="#/news">${esc(t('all'))} ${icon('chevR', 's')}</a></div>
      ${R.newsList().slice(0, 2).map((n) => `<a class="news-row" href="#/news"><span class="news-tag tag-${n.tag}">${icon(n.tag === 'exam' ? 'file' : n.tag === 'event' ? 'calendar' : 'news', 's')}</span><span><b>${esc(n.title)}</b><small>${esc(fmtDate(n.date, 'short'))}</small></span></a>`).join('')}
    </section>
  </div>
  ${R.isDemo() ? demoNote(t('demo.note')) : ''}`;

  const sched = el.querySelector('#schedule');
  const drawSchedule = () => {
    const date = addDays(new Date(), dayOffset);
    const lessons = lessonsFor(date);
    const dayGrades = R.grades().filter((g) => g.date === iso(date));
    const now = new Date(); const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    sched.innerHTML = `
      <div class="card-head"><div><div class="kicker">${esc(dayOffset === 0 ? t('today') : dayOffset === 1 ? t('tomorrow') : dayOffset === -1 ? t('yesterday') : fmtDate(date, 'weekdayLong'))}</div><h3>${esc(t('home.schedule'))}</h3></div>
        <div class="day-nav"><button class="icon-btn" data-d="-1" aria-label="${esc(t('prev'))}">${icon('chevL', 's')}</button><span>${esc(fmtDate(date, 'short'))}</span><button class="icon-btn" data-d="1" aria-label="${esc(t('next'))}">${icon('chevR', 's')}</button></div></div>
      ${lessons.length ? `<div class="lessons">${lessons.map((l) => {
        const g = dayGrades.find((x) => x.subject === l.subject);
        const live = dayOffset === 0 && hm >= l.start && hm <= l.end;
        const past = dayOffset < 0 || (dayOffset === 0 && hm > l.end);
        return `<div class="lesson ${live ? 'live' : ''} ${past ? 'past' : ''}">
          <div class="l-time tnum"><b>${l.start}</b><small>${l.end}</small></div>
          ${glyph(l.subject)}
          <div class="l-body"><b>${esc(sname(l.subject))}</b><small>${esc(t('room'))} ${l.room} · ${esc(l.teacher)}</small></div>
          ${live ? `<span class="badge badge-brand"><span class="live"></span>${esc(t('now'))}</span>` : g ? gradeChip(g.value, 'sm') : ''}
        </div>`;
      }).join('')}</div>` : `<div class="rest">${mascot({ size: 90, mood: 'wink', tablet: false })}<b>${esc(t('home.rest'))}</b></div>`}`;
    sched.querySelectorAll('[data-d]').forEach((b) => b.addEventListener('click', () => { dayOffset += Number(b.dataset.d); drawSchedule(); }));
  };
  drawSchedule();
  bindHomework(el, () => home(el));
}

function hwItems(list) {
  if (!list.length) return `<div class="empty">${esc(t('hw.none'))}</div>`;
  return list.map((h) => {
    const dueTxt = h.done ? t('hw.done') : h.due < 0 ? t('hw.late') : h.due === 0 ? t('today') : h.due === 1 ? t('tomorrow') : fmtDate(h.dueDate, 'short');
    const tone = h.done ? 'good' : h.due <= 0 ? 'bad' : h.due === 1 ? 'warn' : 'info';
    return `<label class="hw ${h.done ? 'done' : ''}">
      <input type="checkbox" data-hw="${h.id}" ${h.done ? 'checked' : ''}><span class="check">${icon('check', 's')}</span>
      <span class="hw-body"><b>${esc(L(h.text))}</b><small>${esc(sname(h.subject))}</small></span>
      <span class="badge badge-${tone}">${esc(dueTxt)}</span></label>`;
  }).join('');
}
function bindHomework(el, rerender) {
  el.querySelectorAll('[data-hw]').forEach((cb) => cb.addEventListener('change', () => {
    state.hwDone[cb.dataset.hw] = cb.checked;
    state.hwXp = state.hwXp || {};
    if (cb.checked && !state.hwXp[cb.dataset.hw]) { // XP once per task, not on every re-tick
      state.hwXp[cb.dataset.hw] = true;
      R.addXP(5); toast(t('hw.toast'), 'zap'); bump();
    }
    save();
    setTimeout(rerender, 250);
  }));
}

function questList() {
  return `<div class="quest-list">${R.quests().map((q) => {
    const pct = Math.min(100, (q.value / q.target) * 100);
    return `<div class="quest ${pct >= 100 ? 'done' : ''}"><span class="q-ic">${icon(pct >= 100 ? 'check' : q.icon, 's')}</span><div><b>${esc(t('quest.' + q.id, { n: q.target }))}</b><div class="bar thin ${pct >= 100 ? 'good' : 'gold'}"><i style="width:${pct}%"></i></div></div><span class="tnum faint">${Math.min(q.value, q.target)}/${q.target}</span></div>`;
  }).join('')}</div>`;
}

// ============ DIARY ============
export function diary(el) {
  const today = new Date();
  const monday = addDays(today, -((today.getDay() + 6) % 7));
  let sel = today.getDay() === 0 ? 1 : today.getDay();
  const stats = R.subjectStats();
  const att = R.attendanceCounts();

  el.innerHTML = `
  ${pageHead({ kicker: esc(t('diary.kicker')), title: esc(t('nav.diary')), sub: esc(t('diary.sub')), actions: `<a class="btn btn-outline btn-sm" href="#/emaktab"><span class="live"></span>eMaktab</a>` })}
  <div class="diary-grid">
    <section class="card">
      <div class="week" role="tablist">${[1, 2, 3, 4, 5, 6].map((d) => { const date = addDays(monday, d - 1); return `<button role="tab" class="wd ${d === sel ? 'active' : ''} ${iso(date) === iso(today) ? 'is-today' : ''}" data-day="${d}"><small>${esc(fmtDate(date, 'weekday'))}</small><b>${date.getDate()}</b></button>`; }).join('')}</div>
      <div id="dayLessons"></div>
    </section>
    <div class="stack">
      <section class="card">
        <div class="card-head"><h3>${esc(t('diary.attendance'))}</h3><span class="badge badge-good">${esc(t('home.semester'))}</span></div>
        <div class="att">${ring(R.attendancePct(), { label: num(R.attendancePct(), 1) + '%', sub: t('stats.attendance'), color: 'var(--good)' })}
          <div class="att-list"><div><span>${esc(t('att.lessons'))}</span><b class="tnum">${att.total}</b></div><div><span>${esc(t('att.absent'))}</span><b class="tnum">${att.absent}</b></div><div><span>${esc(t('att.late'))}</span><b class="tnum">${att.late}</b></div></div></div>
      </section>
      <section class="card">
        <div class="card-head"><h3>${esc(t('diary.bySubject'))}</h3><a class="link" href="#/stats">${esc(t('nav.stats'))} ${icon('chevR', 's')}</a></div>
        <div class="subj-rows">${stats.map((s) => `<div class="subj-row">${glyph(s.id, 'sm')}<span class="sr-name">${esc(sname(s.id))}</span><span class="sr-grades">${s.last.map((v) => gradeChip(v, 'sm')).join('')}</span><b class="tnum">${num(s.avg, 2)}</b></div>`).join('')}</div>
      </section>
    </div>
  </div>`;

  const drawDay = () => {
    const date = addDays(monday, sel - 1);
    const lessons = lessonsFor(date);
    const hw = R.homework();
    const dayGrades = R.grades().filter((g) => g.date === iso(date));
    el.querySelector('#dayLessons').innerHTML = lessons.length ? `<div class="diary-lessons">${lessons.map((l) => {
      const g = dayGrades.find((x) => x.subject === l.subject);
      const task = hw.find((h) => h.subject === l.subject && !h.done);
      return `<div class="d-lesson"><span class="d-n tnum">${l.n}</span><div class="l-time tnum"><b>${l.start}</b><small>${l.end}</small></div>${glyph(l.subject)}
        <div class="l-body"><b>${esc(sname(l.subject))}</b><small>${esc(t('room'))} ${l.room} · ${esc(l.teacher)}</small>${task ? `<span class="d-task">${icon('book', 's')} ${esc(L(task.text))}</span>` : ''}</div>
        ${g ? gradeChip(g.value) : '<span class="grade g0">—</span>'}</div>`;
    }).join('')}</div>` : `<div class="empty">${esc(t('home.rest'))}</div>`;
    el.querySelectorAll('.wd').forEach((b) => b.classList.toggle('active', Number(b.dataset.day) === sel));
  };
  el.querySelectorAll('.wd').forEach((b) => b.addEventListener('click', () => { sel = Number(b.dataset.day); drawDay(); }));
  drawDay();

  // homework list under schedule
  const hwSec = document.createElement('section');
  hwSec.className = 'card';
  hwSec.innerHTML = `<div class="card-head"><h3>${esc(t('nav.homework'))}</h3></div><div class="hw-list">${hwItems(R.homework())}</div>`;
  el.querySelector('.diary-grid > section.card').after(hwSec);
  bindHomework(hwSec, () => diary(el));
}

// ============ LEARN (gamified) ============
export function learn(el, params) {
  const subjects = Object.keys(UNITS);
  let subj = params.get('s') && UNITS[params.get('s')] ? params.get('s') : 'math';
  const lv = R.level();

  const draw = () => {
    const done = state.learn[subj] || 0;
    const units = UNITS[subj];
    let idx = 0;
    const path = units.map((u, ui) => {
      const nodes = Array.from({ length: LESSONS_PER_UNIT }, (_, li) => {
        const n = idx++;
        const status = n < done ? 'done' : n === done ? 'current' : 'locked';
        const offset = [0, 1, 0, -1][li % 4];
        return `<div class="node-wrap" style="--x:${offset}">
          ${status === 'current' ? `<div class="node-pop">${esc(t('learn.start'))}</div>` : ''}
          <button class="node ${status}" data-unit="${ui}" data-lesson="${li}" ${status === 'locked' ? 'disabled' : ''} aria-label="${esc(L(u))} · ${li + 1}">
            ${icon(status === 'done' ? 'check' : status === 'locked' ? 'lock' : li === LESSONS_PER_UNIT - 1 ? 'trophy' : 'star', 'l')}
          </button>
          ${status === 'current' ? `<div class="node-mascot">${mascot({ size: 92, mood: 'happy', tablet: false })}</div>` : ''}
        </div>`;
      }).join('');
      return `<div class="unit ${ui * LESSONS_PER_UNIT > done ? 'locked' : ''}"><div class="unit-head"><div><small>${esc(t('learn.unit', { n: ui + 1 }))}</small><b>${esc(L(u))}</b></div><button class="btn btn-sm unit-btn" data-guide="${ui}">${icon('bookOpen', 's')} ${esc(t('learn.guide'))}</button></div><div class="path">${nodes}</div></div>`;
    }).join('');

    const board = R.leaderboard().slice(0, 7);
    el.innerHTML = `
    <div class="learn-top">
      <div class="learn-stats">
        <span class="ls" data-tip="${esc(t('home.streak'))}">${icon('flame')}<b class="tnum">${state.streak}</b></span>
        <span class="ls xp" data-tip="XP">${icon('zap')}<b class="tnum">${num(state.xp)}</b></span>
        <span class="ls hearts" data-tip="${esc(t('learn.hearts'))}">${icon('heart')}<b class="tnum">${state.hearts}</b></span>
        <span class="ls lv" data-tip="${esc(t('learn.level'))}">Lv <b>${lv.level}</b></span>
      </div>
      <div class="subj-tabs" role="tablist">${subjects.map((s) => `<button class="chip ${s === subj ? 'active' : ''}" data-subj="${s}" role="tab" aria-selected="${s === subj}">${esc(sname(s))}</button>`).join('')}</div>
    </div>
    <div class="learn-grid">
      <section class="learn-path">${path}</section>
      <aside class="stack">
        <section class="card">
          <div class="card-head"><div><div class="kicker">${esc(t('league.kicker'))}</div><h3>${esc(t('league.title'))}</h3></div>${icon('trophy')}</div>
          <ol class="board">${board.map((p) => `<li class="${p.me ? 'me' : ''}"><span class="rk tnum ${p.rank <= 3 ? 'top' + p.rank : ''}">${p.rank}</span><span class="avatar sm ${p.me ? '' : 'ink'}">${esc(p.name.split(' ').map((w) => w[0]).join('').slice(0, 2))}</span><span class="bn-name">${esc(p.me ? `${p.name} (${t('you')})` : p.name)}</span><b class="tnum">${num(p.xp)} XP</b></li>`).join('')}</ol>
          <p class="faint small-note">${esc(t('league.note'))}</p>
        </section>
        <section class="card quests"><div class="card-head"><h3>${esc(t('quests.title'))}</h3></div>${questList()}</section>
        <section class="card">
          <div class="card-head"><h3>${esc(t('badges.title'))}</h3></div>
          <div class="badges">${badges().map((b) => `<div class="bdg ${b.on ? 'on' : ''}" tabindex="0" data-tip="${esc(t('badge.' + b.id + '.d'))}"><span>${icon(b.ic)}</span><small>${esc(t('badge.' + b.id))}</small></div>`).join('')}</div>
        </section>
      </aside>
    </div>`;

    el.querySelectorAll('[data-subj]').forEach((b) => b.addEventListener('click', () => { subj = b.dataset.subj; history.replaceState(null, '', `#/learn?s=${subj}`); draw(); }));
    el.querySelectorAll('.node:not(.locked)').forEach((b) => b.addEventListener('click', () => {
      startLesson({ subject: subj, unit: Number(b.dataset.unit), lesson: Number(b.dataset.lesson), onDone: draw });
    }));
    el.querySelectorAll('[data-guide]').forEach((b) => b.addEventListener('click', () => {
      const topic = L(UNITS[subj][Number(b.dataset.guide)]);
      location.hash = `#/ai?q=${encodeURIComponent(t('learn.guidePrompt', { topic, subj: sname(subj) }))}`;
    }));
    el.querySelector('.node.current')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  };
  draw();
}

function badges() {
  return [
    { id: 'streak7', ic: 'flame', on: state.bestStreak >= 7 },
    { id: 'xp1000', ic: 'zap', on: state.xp >= 1000 },
    { id: 'perfect', ic: 'star', on: !!state.perfect },
    { id: 'ai', ic: 'sparkle', on: state.chats.length > 0 },
    { id: 'hw', ic: 'listCheck', on: Object.values(state.hwDone).filter(Boolean).length >= 3 },
    { id: 'top3', ic: 'trophy', on: R.myRank() <= 3 },
  ];
}

// Lesson player: 5 questions from AI (fallback: offline bank)
export async function startLesson({ subject, unit, lesson, onDone }) {
  const topic = L(UNITS[subject][unit]);
  let questions = null, i = 0, correct = 0, hearts = state.hearts, picked = null, checked = false;
  const started = Date.now();
  const total = 5;

  const close = openModal(`<div class="lesson-player" id="lp"><div class="lp-loading">${mascot({ size: 130, mood: 'think' })}<b>${esc(t('learn.preparing'))}</b>${thinking(topic)}</div></div>`, { wide: true, cls: 'lp-modal', onClose: () => onDone?.() });
  const root = document.getElementById('lp');

  try {
    const data = await Promise.race([
      askAI({
        json: true, temperature: 0.9,
        system: `You create short multiple-choice practice quizzes for Uzbek school students (grade 11). Write everything in ${LANG_NAME[state.lang]}. Return ONLY JSON: {"questions":[{"q":"question","options":["a","b","c","d"],"answer":0,"explain":"one-sentence explanation"}]}. Exactly ${total} questions, 4 options each, "answer" is the 0-based index of the correct option. Vary difficulty from easy to medium. No markdown. Write maths with plain Unicode symbols (×, ÷, √, ², ½, ≤), never LaTeX or $ signs.`,
        messages: [{ role: 'user', content: `Subject: ${sname(subject)}. Topic: ${topic}. Lesson ${lesson + 1} of ${LESSONS_PER_UNIT}.` }],
      }),
      new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 25000)),
    ]);
    questions = (data.questions || []).map((q) => ({ ...q, answer: Number(q?.answer) })) // models sometimes send "0"
      .filter((q) => q && Array.isArray(q.options) && q.options.length >= 2 && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length).slice(0, total);
  } catch { /* fall back below */ }
  if (!questions || questions.length < 3) { questions = localQuestions(subject, total); toast(t('learn.offline'), 'wifi'); }
  if (!document.body.contains(root)) return; // closed while loading

  const drawQ = () => {
    const q = questions[i]; picked = null; checked = false;
    root.innerHTML = `
      <div class="lp-top"><div class="bar"><i style="width:${(i / questions.length) * 100}%"></i></div><span class="lp-hearts">${icon('heart')}<b>${hearts}</b></span></div>
      <div class="lp-body">
        <div class="lp-q"><div class="lp-mascot">${mascot({ size: 84, mood: 'talk', tablet: false, wave: false })}</div><div class="lp-bubble"><small>${esc(sname(subject))} · ${esc(topic)}</small><b>${esc(q.q)}</b></div></div>
        <div class="lp-opts">${q.options.map((o, k) => `<button class="opt" data-k="${k}"><kbd>${k + 1}</kbd><span>${esc(o)}</span></button>`).join('')}</div>
      </div>
      <div class="lp-foot" id="lpFoot"><button class="btn btn-ghost" id="lpSkip">${esc(t('learn.skip'))}</button><button class="btn btn-primary btn-lg" id="lpCheck" disabled>${esc(t('learn.check'))}</button></div>`;
    root.querySelectorAll('.opt').forEach((b) => b.addEventListener('click', () => pick(Number(b.dataset.k))));
    root.querySelector('#lpCheck').addEventListener('click', check);
    root.querySelector('#lpSkip').addEventListener('click', () => { picked = -1; check(); });
  };
  const pick = (k) => {
    if (checked) return;
    picked = k;
    root.querySelectorAll('.opt').forEach((b) => b.classList.toggle('sel', Number(b.dataset.k) === k));
    root.querySelector('#lpCheck').disabled = false;
  };
  const check = () => {
    if (checked) { next(); return; }
    checked = true;
    const q = questions[i];
    const ok = picked === q.answer;
    if (ok) correct++; else hearts = Math.max(0, hearts - 1);
    root.querySelectorAll('.opt').forEach((b) => {
      const k = Number(b.dataset.k); b.disabled = true;
      if (k === q.answer) b.classList.add('right'); else if (k === picked) b.classList.add('wrong');
    });
    const foot = root.querySelector('#lpFoot');
    foot.className = `lp-foot ${ok ? 'ok' : 'bad'}`;
    foot.innerHTML = `<div class="lp-fb">${icon(ok ? 'check' : 'x', 'l')}<div><b>${esc(ok ? t('learn.right') : t('learn.wrong'))}</b>${!ok ? `<small>${esc(t('learn.answer'))}: ${esc(q.options[q.answer])}</small>` : ''}${q.explain ? `<small>${esc(q.explain)}</small>` : ''}</div></div><button class="btn btn-lg ${ok ? 'btn-good' : 'btn-primary'}" id="lpNext" autofocus>${esc(t('next'))}</button>`;
    foot.querySelector('#lpNext').addEventListener('click', next);
    foot.querySelector('#lpNext').focus();
  };
  const next = () => {
    i++;
    if (i >= questions.length || hearts === 0) finish(); else drawQ();
  };
  const finish = () => {
    const passed = hearts > 0 && correct >= Math.ceil(questions.length * 0.6);
    const xp = passed ? 10 + correct * 4 + (correct === questions.length ? 10 : 0) : 5;
    const mins = Math.max(1, Math.round((Date.now() - started) / 60000));
    if (correct === questions.length) state.perfect = true;
    state.hearts = passed ? Math.min(5, hearts + 1) : Math.max(1, hearts); // a passed lesson earns a heart back
    if (passed) {
      const doneIdx = unit * LESSONS_PER_UNIT + lesson;
      if ((state.learn[subject] || 0) <= doneIdx) state.learn[subject] = doneIdx + 1;
    }
    R.addXP(xp, 'lesson'); bump();
    root.innerHTML = `<div class="lp-end">
      ${mascot({ size: 170, mood: passed ? 'celebrate' : 'sad' })}
      <h2>${esc(passed ? t('learn.done') : t('learn.retry'))}</h2>
      <div class="lp-stats">
        <div class="lps gold"><small>XP</small><b>+${xp}</b></div>
        <div class="lps good"><small>${esc(t('learn.accuracy'))}</small><b>${Math.round((correct / questions.length) * 100)}%</b></div>
        <div class="lps"><small>${esc(t('learn.time'))}</small><b>${mins} ${esc(t('min'))}</b></div>
      </div>
      <p class="muted">${icon('flame', 's')} ${esc(t('streak.days', { n: state.streak }))}</p>
      <button class="btn btn-primary btn-lg" id="lpDone" autofocus>${esc(t('continue'))}</button></div>`;
    root.querySelector('#lpDone').addEventListener('click', close);
  };
  root.addEventListener('keydown', (e) => {
    if (/^[1-4]$/.test(e.key) && !checked) pick(Number(e.key) - 1);
    if (e.key === 'Enter' && root.querySelector('#lpCheck:not([disabled])') && !checked) { e.preventDefault(); check(); }
  });
  root.tabIndex = -1; root.focus();
  drawQ();
}

// ============ STATS ============
export function stats(el) {
  const s = R.subjectStats();
  const m = R.monthly();
  const avg = R.overallAvg();
  const delta = m.length > 1 ? m.at(-1).avg - m[0].avg : 0;
  const best = s[0], worst = s.at(-1);
  const total = R.grades().length;
  const sorted = [...s].sort((a, b) => b.trend - a.trend);

  el.innerHTML = `
  ${pageHead({ kicker: esc(t('stats.kicker')), title: esc(t('nav.stats')), sub: esc(t('stats.sub')), actions: `<button class="btn btn-primary btn-sm" id="aiAnalyze">${icon('sparkle', 's')} ${esc(t('stats.aiBtn'))}</button>` })}
  <div class="kpis">
    ${kpi({ label: t('stats.avg'), value: num(avg, 2), unit: '/5', foot: `${trendTag(delta)} ${esc(t('stats.sinceSep'))}`, ic: 'chart' })}
    ${kpi({ label: t('stats.attendance'), value: num(R.attendancePct(), 1), unit: '%', foot: esc(t('home.semester')), ic: 'check', tone: 'good' })}
    ${kpi({ label: t('stats.total'), value: total, foot: esc(t('stats.grades')), ic: 'listCheck', tone: 'info' })}
    ${kpi({ label: t('home.rating'), value: '#' + R.myRank(), foot: `${num(state.xp)} XP`, ic: 'trophy', tone: 'gold' })}
  </div>
  <div class="ai-out card" id="aiOut" hidden></div>
  <div class="stats-grid">
    <section class="card span-2">
      <div class="card-head"><div><div class="kicker">${esc(t('stats.dynamics'))}</div><h3>${esc(t('stats.byMonth'))}</h3></div>${trendTag(delta)}</div>
      ${lineChart(m.map((x) => ({ label: fmtDate(x.date, 'month'), value: Math.round(x.avg * 100) / 100, tip: `${fmtDate(x.date, 'month')}: <b>${x.avg.toFixed(2)}</b> · ${x.count} ${t('grades.count')}` })), { min: 3, max: 5, ticks: [3, 3.5, 4, 4.5, 5] })}
    </section>
    <section class="card">
      <div class="card-head"><h3>${esc(t('stats.distribution'))}</h3></div>
      ${gradeDistribution(R.distribution(), { grade: t('grade') })}
      <hr class="divider">
      <div class="sw">
        <div class="sw-item good">${icon('trending', 's')}<span><small>${esc(t('stats.strong'))}</small><b>${esc(sname(best.id))} · ${num(best.avg, 2)}</b></span></div>
        <div class="sw-item bad">${icon('alert', 's')}<span><small>${esc(t('stats.weak'))}</small><b>${esc(sname(worst.id))} · ${num(worst.avg, 2)}</b></span></div>
        <div class="sw-item info">${icon('zap', 's')}<span><small>${esc(t('stats.growing'))}</small><b>${esc(sname(sorted[0].id))} ${trendTag(sorted[0].trend)}</b></span></div>
      </div>
    </section>
    <section class="card span-2">
      <div class="card-head"><div><div class="kicker">${esc(t('stats.subjects'))}</div><h3>${esc(t('diary.bySubject'))}</h3></div><span class="faint">${esc(t('stats.of5'))}</span></div>
      ${hBars(s.map((x) => ({ label: sname(x.id), value: Math.round(x.avg * 100) / 100, tip: `${sname(x.id)}: <b>${x.avg.toFixed(2)}</b> · ${x.count} ${t('grades.count')}` })), { max: 5 })}
    </section>
    <section class="card">
      <div class="card-head"><h3>${esc(t('stats.trends'))}</h3></div>
      <div class="trend-list">${s.map((x) => `<div class="tr-row"><span>${esc(sname(x.id))}</span>${sparkline(x.last, { min: 2, max: 5 })}${trendTag(x.trend)}</div>`).join('')}</div>
    </section>
  </div>
  <details class="card table-view"><summary>${esc(t('stats.table'))}</summary>
    <div class="tbl-wrap"><table class="tbl"><thead><tr><th>${esc(t('subject'))}</th><th>${esc(t('stats.avg'))}</th><th>${esc(t('stats.grades'))}</th><th>${esc(t('stats.trend'))}</th></tr></thead>
    <tbody>${s.map((x) => `<tr><td>${esc(sname(x.id))}</td><td class="tnum">${x.avg.toFixed(2)}</td><td class="tnum">${x.count}</td><td class="tnum">${x.trend >= 0 ? '+' : ''}${x.trend.toFixed(2)}</td></tr>`).join('')}</tbody></table></div>
  </details>
  ${R.isDemo() ? demoNote(t('demo.note')) : ''}`;

  el.querySelector('#aiAnalyze').addEventListener('click', async (e) => {
    const out = el.querySelector('#aiOut'); const btn = e.currentTarget;
    btn.disabled = true; out.hidden = false;
    out.innerHTML = `<div class="ai-out-head">${mascot({ size: 54, mood: 'think', tablet: false, wave: false })}<b>${esc(t('stats.aiTitle'))}</b></div>${thinking(t('ai.thinking'))}`;
    try {
      const text = await askAI({
        system: `You are Muhomor, a wise and kind mushroom mentor in the "School Assistant AI" app. Answer in ${LANG_NAME[state.lang]}. Use short markdown: a 1-sentence summary, then "strengths", "to improve", and a concrete 7-day plan (bullets). Be encouraging and specific to the numbers.`,
        messages: [{ role: 'user', content: `Analyse my academic statistics and give me a personal plan.\n\n${R.studentContext()}` }],
      });
      out.innerHTML = `<div class="ai-out-head">${mascot({ size: 54, mood: 'happy', tablet: false, wave: false })}<b>${esc(t('stats.aiTitle'))}</b></div><div class="md">${md(text)}</div>`;
      R.addXP(5, 'ai'); bump();
    } catch (err) {
      out.innerHTML = `<div class="ai-err">${icon('alert', 's')} ${esc(err.message)}</div>`;
    }
    btn.disabled = false;
  });
}
export { WEEK };
