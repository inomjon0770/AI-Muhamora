// Derived data: grades, averages, attendance, XP/streak/quests. Uses imported eMaktab data if present.
import { state, save, t, L } from './core.js';
import { buildStudentRecords, HOMEWORK, NEWS, SUBJECTS, CLASSMATES, addDays, todayISO, lessonsFor, buildClasses } from './data.js';

let demo;
const demoRecords = () => demo || (demo = buildStudentRecords(new Date()));

export function grades() {
  const imported = state.emaktab.mode === 'import' && state.emaktab.grades?.length ? state.emaktab.grades : null;
  return imported || demoRecords().grades;
}
export const attendance = () => demoRecords().attendance;
export const isDemo = () => !(state.emaktab.mode === 'import' && state.emaktab.grades?.length);

const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
export const round1 = (v) => Math.round(v * 10) / 10;
export const round2 = (v) => Math.round(v * 100) / 100;

export function overallAvg() { return avg(grades().map((g) => g.value)); }

export function subjectStats() {
  const by = {};
  for (const g of grades()) (by[g.subject] = by[g.subject] || []).push(g);
  return Object.entries(by).map(([id, list]) => {
    list.sort((a, b) => a.date.localeCompare(b.date));
    const values = list.map((g) => g.value);
    const half = Math.max(1, Math.floor(values.length / 2));
    const trend = avg(values.slice(half)) - avg(values.slice(0, half));
    return { id, avg: avg(values), count: values.length, last: values.slice(-6), trend };
  }).sort((a, b) => b.avg - a.avg);
}

export function monthly() {
  const by = new Map();
  for (const g of grades()) { const k = g.date.slice(0, 7); if (!by.has(k)) by.set(k, []); by.get(k).push(g.value); }
  return [...by.entries()].sort().map(([k, v]) => ({ key: k, date: new Date(k + '-01T00:00'), avg: avg(v), count: v.length }));
}

export function recentGrades(n = 5) { return [...grades()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, n); }

export function distribution() {
  const c = { 5: 0, 4: 0, 3: 0, 2: 0 };
  for (const g of grades()) c[g.value] = (c[g.value] || 0) + 1;
  return c;
}

export function attendancePct() {
  const a = attendance();
  return a.length ? (a.filter((x) => x.status !== 'absent').length / a.length) * 100 : 100;
}
export function attendanceCounts() {
  const a = attendance();
  return { absent: a.filter((x) => x.status === 'absent').length, late: a.filter((x) => x.status === 'late').length, total: a.length };
}

export function homework() {
  const today = new Date();
  return HOMEWORK.map((h) => ({ ...h, dueDate: addDays(today, h.due), done: !!state.hwDone[h.id] }))
    .sort((a, b) => (a.done - b.done) || (a.due - b.due));
}

export function newsList() {
  const today = new Date();
  const base = NEWS.map((n) => ({ ...n, date: addDays(today, n.days).toISOString(), title: L(n.title), body: L(n.body) }));
  const posted = state.news.map((n) => ({ ...n }));
  return [...posted, ...base].sort((a, b) => b.date.localeCompare(a.date));
}
export const unreadNews = () => newsList().filter((n) => !state.readNews.includes(n.id)).length;

// ---- XP, level, streak, quests ----
export function level(xp = state.xp) {
  const per = 300;
  return { level: Math.floor(xp / per) + 1, into: xp % per, need: per };
}
export function quests() {
  if (state.quests.date !== todayISO()) { // new day: fresh quests and full hearts
    state.quests = { date: todayISO(), lessons: 0, xp: 0, ai: 0 };
    state.hearts = 5;
    save();
  }
  return [
    { id: 'lessons', icon: 'target', target: 2, value: state.quests.lessons },
    { id: 'xp', icon: 'zap', target: 50, value: state.quests.xp },
    { id: 'ai', icon: 'sparkle', target: 1, value: state.quests.ai },
  ];
}
export function addXP(n, kind) {
  quests();
  state.xp += n; state.quests.xp += n;
  if (kind === 'lesson') {
    state.quests.lessons += 1;
    const today = todayISO();
    const y = addDays(new Date(), -1);
    const yIso = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
    const last = state.lastLessonDate || yIso; // demo streak counts as "practised yesterday"
    if (last !== today) {
      state.streak = last === yIso ? state.streak + 1 : 1;
      state.bestStreak = Math.max(state.bestStreak, state.streak);
      state.lastLessonDate = today;
    }
  }
  if (kind === 'ai') state.quests.ai += 1;
  save();
}

export function leaderboard() {
  const me = { name: state.name || t('you'), xp: state.xp, me: true };
  return [...CLASSMATES.map(([name, xp]) => ({ name, xp })), me].sort((a, b) => b.xp - a.xp).map((p, i) => ({ ...p, rank: i + 1 }));
}
export const myRank = () => leaderboard().find((p) => p.me).rank;

// ---- AI context ----
export function studentContext() {
  const subj = subjectStats().map((s) => `${t('subj.' + s.id)}: ${round2(s.avg)} (${s.count} ${t('grades.count')}, trend ${s.trend >= 0 ? '+' : ''}${round2(s.trend)})`).join('; ');
  const today = lessonsFor(new Date()).map((l) => `${l.start} ${t('subj.' + l.subject)}`).join(', ') || '—';
  const hw = homework().filter((h) => !h.done).map((h) => `${t('subj.' + h.subject)}: ${L(h.text)} (${h.due === 0 ? 'today' : `in ${h.due} days`})`).join('; ');
  return [
    `Student: ${state.name || 'Student'}, grade 11, school "Mehr maktabi" (Uzbekistan, 5-point grading: 5 = excellent, 2 = fail).`,
    `Overall average: ${round2(overallAvg())}. Attendance: ${round1(attendancePct())}%.`,
    `Subjects: ${subj}.`,
    `Today's lessons: ${today}.`,
    `Open homework: ${hw || 'none'}.`,
    `Gamification: ${state.xp} XP, ${state.streak}-day streak, class rank #${myRank()}.`,
    isDemo() ? 'Note: these are demo data until the school connects eMaktab.' : 'Data imported from eMaktab export.',
  ].join('\n');
}

let classes;
// Teacher classes: from an imported eMaktab journal if present, otherwise demo classes.
export function teacherClasses() {
  const cg = state.emaktab.mode === 'import' && state.emaktab.classGrades?.length ? state.emaktab.classGrades : null;
  if (!cg) return classes || (classes = buildClasses());
  const byCls = {};
  for (const g of cg) { const c = g.cls || 'Import'; const s = g.student || '—'; const cls = byCls[c] = byCls[c] || {}; (cls[s] = cls[s] || []).push(g); }
  return Object.entries(byCls).map(([id, studs]) => ({
    id,
    students: Object.entries(studs).map(([name, list], i) => {
      list.sort((a, b) => a.date.localeCompare(b.date));
      const vals = list.map((g) => g.value);
      const half = Math.max(1, Math.floor(vals.length / 2));
      const bySubj = {};
      for (const g of list) (bySubj[g.subject] = bySubj[g.subject] || []).push(g.value);
      return {
        id: `${id}-${i}`, name, avg: round1(avg(vals)), att: null,
        trend: round1(avg(vals.slice(half)) - avg(vals.slice(0, half))),
        history: vals.length > 1 ? vals.slice(-6) : [vals[0], vals[0]],
        subjects: Object.fromEntries(Object.entries(bySubj).map(([k, v]) => [k, round1(avg(v))])),
      };
    }).sort((a, b) => a.name.localeCompare(b.name)),
  }));
}

export { SUBJECTS };
