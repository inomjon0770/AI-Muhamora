// Verifies every translation key used in the code exists in en, uz and ru.
import { readFileSync, readdirSync } from 'node:fs';
import { DICT } from '../public/js/i18n.js';

const dir = new URL('../public/', import.meta.url);
const files = [
  ...readdirSync(new URL('js/', dir)).filter((f) => f.endsWith('.js')).map((f) => new URL('js/' + f, dir)),
  new URL('index.html', dir),
];
const used = new Set();
for (const f of files) {
  const src = readFileSync(f, 'utf8');
  for (const m of src.matchAll(/\bt\('([a-zA-Z0-9_.]+)'/g)) if (!m[1].endsWith('.')) used.add(m[1]);
  for (const m of src.matchAll(/data-i18n(?:-html|-placeholder|-aria)?="([^"]+)"/g)) used.add(m[1]);
}
// keys built dynamically in code
const dyn = {
  'subj.': ['math', 'phys', 'eng', 'bio', 'chem', 'hist', 'lit', 'inf', 'rus'],
  'nav.': ['home', 'diary', 'ai', 'learn', 'stats', 'class', 'tools', 'school', 'announce', 'emaktab', 'robot', 'news', 'profile'],
  'role.': ['student', 'teacher', 'admin', 'student.d', 'teacher.d', 'admin.d'],
  'greet.': ['morning', 'day', 'evening'],
  'quest.': ['lessons', 'xp', 'ai'],
  'badge.': ['streak7', 'xp1000', 'perfect', 'ai', 'hw', 'top3'].flatMap((b) => [b, b + '.d']),
  'tool.student.': ['explain', 'homework', 'quiz', 'plan', 'exam', 'essay'].flatMap((k) => [k, k + '.p']),
  'tool.teacher.': ['test', 'lesson', 'parents', 'report', 'differ', 'ideas'].flatMap((k) => [k, k + '.p']),
  'tool.admin.': ['announce', 'report', 'attendance', 'meeting', 'plan', 'letter'].flatMap((k) => [k, k + '.p']),
  'tools.': ['test', 'lesson', 'material', 'report'],
  'tag.': ['event', 'exam', 'info'], 'aud.': ['all', 'students', 'teachers'],
  'mood.': ['happy', 'talk', 'think', 'celebrate', 'wink', 'sad'],
  'robot.tab.': ['say', 'lecture', 'ask', 'move'],
  'emaktab.item.': ['grades', 'attendance', 'schedule', 'homework', 'news'],
  'emaktab.': ['r1', 'r2', 'r3', 'r4'], 'pro.': ['f1', 'f2', 'f3', 'f4', 'f5'],
  'ai.helloSub.': ['student', 'teacher', 'admin'], 'dir.': ['forward', 'back', 'left', 'right'],
  'l.f.': ['s1', 's2', 's3', 's4', 't1', 't2', 't3', 't4', 'a1', 'a2', 'a3', 'a4'].flatMap((k) => [k, k + 'd']),
};
for (const [p, list] of Object.entries(dyn)) for (const k of list) used.add(p + k);

let missing = 0;
for (const lang of ['en', 'uz', 'ru']) {
  const miss = [...used].filter((k) => !(k in DICT[lang]));
  if (miss.length) { missing += miss.length; console.log(`✗ ${lang}: ${miss.length} missing →`, miss.join(', ')); }
  else console.log(`✓ ${lang}: all ${used.size} keys present`);
}
const enKeys = Object.keys(DICT.en);
for (const lang of ['uz', 'ru']) {
  const extra = enKeys.filter((k) => !(k in DICT[lang]));
  if (extra.length) { missing += extra.length; console.log(`✗ ${lang} lacks keys that en has:`, extra.join(', ')); }
}
process.exit(missing ? 1 : 0);
