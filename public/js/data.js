// Demo school data (generated deterministically). Replaced by imported eMaktab data when available.
export const SUBJECTS = [
  { id: 'math', glyph: '∑', mean: 4.45 },
  { id: 'phys', glyph: 'ƒ', mean: 3.85 },
  { id: 'eng', glyph: 'Aa', mean: 4.8 },
  { id: 'bio', glyph: '❀', mean: 4.55 },
  { id: 'chem', glyph: '⚗', mean: 4.05 },
  { id: 'hist', glyph: '⌛', mean: 4.3 },
  { id: 'lit', glyph: '✎', mean: 4.4 },
  { id: 'inf', glyph: '</>', mean: 4.85 },
  { id: 'rus', glyph: 'Яз', mean: 4.2 },
];
export const SUBJ = Object.fromEntries(SUBJECTS.map((s) => [s.id, s]));

export const TEACHERS = {
  math: 'Dilnoza Karimova', phys: 'Sardor Rahimov', eng: 'Madina Yusupova', bio: 'Umida Nazarova', chem: 'Jasur Tursunov',
  hist: 'Bahodir Aliyev', lit: 'Nilufar Saidova', inf: 'Aziz Qodirov', rus: 'Elena Petrova',
};
export const ROOMS = { math: '214', phys: '108', eng: '306', bio: '115', chem: '110', hist: '205', lit: '202', inf: '301', rus: '207' };
export const TIMES = [['08:30', '09:15'], ['09:25', '10:10'], ['10:20', '11:05'], ['11:15', '12:00'], ['12:10', '12:55'], ['13:05', '13:50']];
// weekday (1=Mon … 6=Sat) -> subjects
export const WEEK = {
  1: ['math', 'eng', 'phys', 'lit', 'hist'],
  2: ['chem', 'math', 'rus', 'bio', 'inf'],
  3: ['math', 'phys', 'eng', 'hist', 'lit'],
  4: ['lit', 'math', 'bio', 'eng', 'chem'],
  5: ['inf', 'phys', 'math', 'rus', 'hist'],
  6: ['eng', 'bio', 'lit', 'math'],
};

// seeded random
function rng(seed) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const todayISO = () => iso(new Date());
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export function schoolYearStart(now = new Date()) {
  const y = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  return new Date(y, 8, 2);
}

export function lessonsFor(date) {
  const wd = date.getDay();
  return (WEEK[wd] || []).map((subject, i) => ({ subject, start: TIMES[i][0], end: TIMES[i][1], room: ROOMS[subject], teacher: TEACHERS[subject], n: i + 1 }));
}

function sampleGrade(r, mean) {
  const x = mean + (r() + r() + r() - 1.5) * 1.15;
  return Math.max(2, Math.min(5, Math.round(x)));
}

// student grades + attendance for the school year up to today
export function buildStudentRecords(now = new Date()) {
  const r = rng(20261203);
  const start = schoolYearStart(now);
  const grades = []; const attendance = [];
  const total = Math.max(1, (now - start) / 864e5);
  for (let d = new Date(start); d <= now; d = addDays(d, 1)) {
    const lessons = lessonsFor(d);
    const progress = (d - start) / 864e5 / total; // 0 → 1, student improves over time
    for (const l of lessons) {
      const roll = r();
      const status = roll < 0.03 ? 'absent' : roll < 0.05 ? 'late' : 'present';
      attendance.push({ date: iso(d), subject: l.subject, status });
      if (status !== 'absent' && r() < 0.36) {
        const mean = SUBJ[l.subject].mean - 0.35 + progress * 0.55;
        grades.push({ date: iso(d), subject: l.subject, value: sampleGrade(r, mean), type: r() < 0.15 ? 'test' : 'class' });
      }
    }
  }
  return { grades, attendance };
}

export const HOMEWORK = [
  { id: 'h1', subject: 'math', due: 0, text: { uz: 'Kasrli tenglamalar — 24–28-mashqlar', ru: 'Дробные уравнения — упр. 24–28', en: 'Fractional equations — ex. 24–28' } },
  { id: 'h2', subject: 'lit', due: 1, text: { uz: 'Abdulla Qodiriy, «Oʻtkan kunlar» — 5-bobni oʻqish', ru: 'Абдулла Кадыри, «Минувшие дни» — прочитать 5 главу', en: 'Abdulla Qodiriy, “Days Gone By” — read chapter 5' } },
  { id: 'h3', subject: 'phys', due: 1, text: { uz: 'Nyuton qonunlari — 3 ta masala', ru: 'Законы Ньютона — 3 задачи', en: "Newton's laws — 3 problems" } },
  { id: 'h4', subject: 'eng', due: 2, text: { uz: 'Esse: My future profession (200 soʻz)', ru: 'Эссе: My future profession (200 слов)', en: 'Essay: My future profession (200 words)' } },
  { id: 'h5', subject: 'chem', due: 4, text: { uz: 'Oksidlanish-qaytarilish reaksiyalari — 5 ta misol', ru: 'Окислительно-восстановительные реакции — 5 примеров', en: 'Redox reactions — 5 examples' } },
  { id: 'h6', subject: 'hist', due: -1, done: true, text: { uz: 'Amir Temur davri — konspekt', ru: 'Эпоха Амира Темура — конспект', en: 'The Timurid era — summary notes' } },
];

export const NEWS = [
  { id: 'n1', days: 0, tag: 'event', title: { uz: 'Fan oyligi: matematika haftaligi boshlandi', ru: 'Месячник науки: стартовала неделя математики', en: 'Science month: Maths week has started' }, body: { uz: 'Dushanbadan juma kunigacha har kuni 3-tanaffusda aktovoy zalda matematik viktorina. Gʻoliblarga +200 XP!', ru: 'С понедельника по пятницу на 3-й перемене — математическая викторина в актовом зале. Победителям +200 XP!', en: 'Monday to Friday, 3rd break, maths quiz in the assembly hall. Winners get +200 XP!' } },
  { id: 'n2', days: -1, tag: 'exam', title: { uz: 'Choraklik nazorat ishlari jadvali eʼlon qilindi', ru: 'Опубликовано расписание четвертных контрольных', en: 'Term test schedule published' }, body: { uz: '11-sinflar uchun nazorat ishlari 15–20-dekabr kunlari oʻtkaziladi. Jadval «Kundalik» boʻlimida.', ru: 'Контрольные для 11-х классов пройдут 15–20 декабря. Расписание — в разделе «Дневник».', en: 'Grade 11 tests run 15–20 December. See the schedule in the Diary.' } },
  { id: 'n3', days: -3, tag: 'info', title: { uz: 'Kutubxona yangi kitoblar bilan boyidi', ru: 'В библиотеку поступили новые книги', en: 'New books arrived at the library' }, body: { uz: 'IELTS va olimpiadaga tayyorlov uchun 120 ta yangi kitob. Kutubxona 08:00–17:00 ochiq.', ru: '120 новых книг для подготовки к IELTS и олимпиадам. Библиотека открыта 08:00–17:00.', en: '120 new books for IELTS and olympiad prep. Library open 08:00–17:00.' } },
  { id: 'n4', days: -6, tag: 'event', title: { uz: 'Robot-yordamchi School Assistant Mini maktabda!', ru: 'Робот-помощник School Assistant Mini в школе!', en: 'School Assistant Mini robot is at school!' }, body: { uz: 'Robot 1-qavat koridorida yuradi, savollarga javob beradi va eʼlonlarni oʻqiydi.', ru: 'Робот ездит по коридору 1-го этажа, отвечает на вопросы и читает объявления.', en: 'The robot patrols the 1st-floor hallway, answers questions and reads announcements.' } },
];

export const CLASSMATES = [
  ['Jahongir Ergashev', 1610], ['Malika Xasanova', 1480], ['Bekzod Ismoilov', 1335], ['Shahzoda Rahimova', 1190], ['Otabek Murodov', 1105],
  ['Zarina Tojiyeva', 980], ['Sherzod Valiyev', 920], ['Kamola Usmonova', 860], ['Diyor Abdullayev', 745], ['Laylo Hakimova', 690],
];

export const PORTFOLIO = {
  certificates: [
    { name: 'IELTS Academic — 7.0', org: 'British Council', year: 2026, verified: true },
    { name: 'Python Basics', org: 'IT Park Uzbekistan', year: 2025, verified: true },
    { name: 'Rus tili — B2', org: 'Pushkin Institute test', year: 2025, verified: false },
  ],
  olympiads: [
    { name: { uz: 'Matematika olimpiadasi — tuman bosqichi', ru: 'Олимпиада по математике — районный этап', en: 'Maths olympiad — district stage' }, place: 2, year: 2026 },
    { name: { uz: 'Informatika olimpiadasi — viloyat bosqichi', ru: 'Олимпиада по информатике — областной этап', en: 'Informatics olympiad — regional stage' }, place: 3, year: 2025 },
  ],
  projects: [
    { name: { uz: 'School Assistant AI — loyiha muallifi', ru: 'School Assistant AI — автор проекта', en: 'School Assistant AI — project author' } },
    { name: { uz: 'Ekologik volontyorlik — 40 soat', ru: 'Экологическое волонтёрство — 40 часов', en: 'Eco volunteering — 40 hours' } },
    { name: { uz: 'Robototexnika toʻgaragi', ru: 'Кружок робототехники', en: 'Robotics club' } },
  ],
  languages: [['uz', 'C2'], ['ru', 'B2'], ['en', 'C1']],
};

// Learning path topics (Duolingo-style units)
export const UNITS = {
  math: [{ uz: 'Kasrlar va tenglamalar', ru: 'Дроби и уравнения', en: 'Fractions & equations' }, { uz: 'Kvadrat tenglamalar', ru: 'Квадратные уравнения', en: 'Quadratic equations' }, { uz: 'Trigonometriya asoslari', ru: 'Основы тригонометрии', en: 'Trigonometry basics' }],
  eng: [{ uz: 'Present & Past tenses', ru: 'Present & Past tenses', en: 'Present & Past tenses' }, { uz: 'Conditionals', ru: 'Conditionals', en: 'Conditionals' }, { uz: 'IELTS Reading', ru: 'IELTS Reading', en: 'IELTS Reading' }],
  phys: [{ uz: 'Nyuton qonunlari', ru: 'Законы Ньютона', en: "Newton's laws" }, { uz: 'Energiya va ish', ru: 'Энергия и работа', en: 'Energy & work' }, { uz: 'Elektr toki', ru: 'Электрический ток', en: 'Electric current' }],
  chem: [{ uz: 'Davriy jadval', ru: 'Периодическая таблица', en: 'Periodic table' }, { uz: 'Kimyoviy bogʻlanish', ru: 'Химическая связь', en: 'Chemical bonding' }, { uz: 'Oksidlanish-qaytarilish', ru: 'Окисление-восстановление', en: 'Redox reactions' }],
  bio: [{ uz: 'Hujayra tuzilishi', ru: 'Строение клетки', en: 'Cell structure' }, { uz: 'Fotosintez', ru: 'Фотосинтез', en: 'Photosynthesis' }, { uz: 'Genetika', ru: 'Генетика', en: 'Genetics' }],
  hist: [{ uz: 'Amir Temur davri', ru: 'Эпоха Амира Темура', en: 'The Timurid era' }, { uz: 'Buyuk Ipak yoʻli', ru: 'Великий шёлковый путь', en: 'The Great Silk Road' }, { uz: 'Mustaqillik yillari', ru: 'Годы независимости', en: 'Years of independence' }],
};
export const LESSONS_PER_UNIT = 4;

// Offline question bank (used when AI is unavailable)
export function localQuestions(subject, count = 5) {
  const r = Math.random;
  if (subject === 'eng') {
    const bank = [
      ['She ___ to school every day.', ['go', 'goes', 'going', 'gone'], 1],
      ['If I ___ rich, I would travel the world.', ['am', 'was', 'were', 'be'], 2],
      ['They ___ football when it started to rain.', ['played', 'were playing', 'play', 'have played'], 1],
      ['I have lived here ___ 2019.', ['for', 'since', 'from', 'during'], 1],
      ['Choose the synonym of “rapid”.', ['slow', 'quick', 'calm', 'heavy'], 1],
      ['By next year, she ___ her degree.', ['finishes', 'will have finished', 'finished', 'has finished'], 1],
      ['Which word is an adverb?', ['careful', 'carefully', 'care', 'careless'], 1],
      ['He suggested ___ a break.', ['to take', 'take', 'taking', 'took'], 2],
    ];
    return shuffle(bank).slice(0, count).map(([q, options, answer]) => ({ q, options, answer, explain: '' }));
  }
  const qs = [];
  for (let i = 0; i < count; i++) {
    const kind = i % 3;
    if (kind === 0) {
      const a = 2 + Math.floor(r() * 7), b = 2 + Math.floor(r() * 9), x = 1 + Math.floor(r() * 9);
      const c = a * x + b, ans = x;
      qs.push(mc(`${a}x + ${b} = ${c},  x = ?`, ans, [ans + 1, ans - 1, ans + 2].filter((v) => v !== ans)));
    } else if (kind === 1) {
      // n1/d + 1/2 = (2·n1 + d) / 2d
      const d = [3, 4, 5, 6][Math.floor(r() * 4)], n1 = 1 + Math.floor(r() * (d - 1));
      const top = n1 * 2 + d, den = d * 2, g = gcd(top, den);
      const ans = `${top / g}/${den / g}`;
      qs.push(mc(`${n1}/${d} + 1/2 = ?`, ans, [`${n1 + 1}/${d + 2}`, `${top + 1}/${den}`, `${n1 + 1}/${d}`].filter((v) => v !== ans)));
    } else {
      const a = 2 + Math.floor(r() * 8), b = 2 + Math.floor(r() * 8);
      qs.push(mc(`(${a} + ${b})² = ?`, (a + b) ** 2, [a * a + b * b, (a + b) * 2, (a + b) ** 2 + a]));
    }
  }
  return qs;
}
function mc(q, ans, wrong) {
  const opts = [String(ans), ...[...new Set(wrong.map(String))].filter((w) => w !== String(ans)).slice(0, 3)];
  for (let k = 1; opts.length < 4; k++) {
    const extra = Number.isFinite(Number(ans)) ? String(Number(ans) + k * 3) : `${k + 1}/${k + 4}`;
    if (!opts.includes(extra)) opts.push(extra);
  }
  const mixed = shuffle(opts); // shuffle after padding so the filler is not always last
  return { q, options: mixed, answer: mixed.indexOf(String(ans)), explain: '' };
}
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
export function shuffle(arr) { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ---- Teacher & admin demo data ----
const FIRST = ['Aziz', 'Bekzod', 'Dilshod', 'Elyor', 'Farrux', 'Gʻayrat', 'Hasan', 'Islom', 'Javohir', 'Kamron', 'Laziz', 'Mirjalol', 'Nodir', 'Oybek', 'Rustam', 'Sanjar', 'Temur', 'Ulugʻbek', 'Aziza', 'Barno', 'Dildora', 'Feruza', 'Gulnoza', 'Hilola', 'Iroda', 'Jasmina', 'Komila', 'Lola', 'Madina', 'Nargiza', 'Oydin', 'Robiya', 'Sevara', 'Tamanno', 'Umida', 'Zuhra'];
const LAST = ['Aliyev', 'Karimov', 'Rahimov', 'Tursunov', 'Yusupov', 'Nazarov', 'Saidov', 'Qodirov', 'Ergashev', 'Ismoilov', 'Murodov', 'Valiyev', 'Hakimov', 'Usmonov', 'Tojiyev', 'Xasanov'];
export function buildClasses() {
  const r = rng(77);
  const ids = ['11A', '11B', '10A', '9B'];
  return ids.map((id, ci) => {
    const students = [];
    const n = 22 + Math.floor(r() * 6);
    for (let i = 0; i < n; i++) {
      const f = FIRST[Math.floor(r() * FIRST.length)];
      const female = FIRST.indexOf(f) >= 18;
      const l = LAST[Math.floor(r() * LAST.length)] + (female ? 'a' : '');
      const base = 3.2 + r() * 1.8 - ci * 0.05;
      const avg = Math.min(5, Math.round(base * 10) / 10);
      const att = Math.min(100, Math.round(80 + r() * 20));
      const trend = Math.round((r() - 0.45) * 6) / 10;
      const history = Array.from({ length: 6 }, (_, k) => Math.max(2, Math.min(5, Math.round((avg - trend * (5 - k) / 2 + (r() - 0.5) * 0.4) * 10) / 10)));
      const subjects = Object.fromEntries(['math', 'phys', 'eng', 'chem', 'bio'].map((s) => [s, Math.max(2, Math.min(5, Math.round((avg + (r() - 0.5) * 1.2) * 10) / 10))]));
      students.push({ id: `${id}-${i}`, name: `${f} ${l}`, avg, att, trend, history, subjects });
    }
    students.sort((a, b) => a.name.localeCompare(b.name));
    return { id, students };
  });
}

export const SCHOOL = {
  name: 'Mehr maktabi',
  students: 1240, teachers: 86, classes: 42,
  classAvg: [['5A', 4.1], ['5B', 4.3], ['6A', 4.0], ['6B', 4.4], ['7A', 4.2], ['7B', 4.5], ['8A', 3.9], ['8B', 4.1], ['9A', 4.0], ['9B', 3.8], ['10A', 4.2], ['11A', 4.4], ['11B', 4.1]],
  attendanceWeek: [['1', 95.2], ['2', 94.1], ['3', 93.6], ['4', 92.8], ['5', 90.9], ['6', 89.7]],
  monthly: [['9', 4.02], ['10', 4.08], ['11', 4.15], ['12', 4.19]],
};
