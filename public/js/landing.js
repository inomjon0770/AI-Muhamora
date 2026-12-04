// Website: i18n, theme, role tabs, phone mock-up, mascots, install prompt, scroll reveal.
import { state, t, esc, applyI18n, setLang, setTheme, applyTheme, resolvedTheme, LANGS, registerSW, initTooltips, askAI, LANG_NAME } from './core.js';
import { md } from './md.js';
import { mascot, logoMark, robotFace } from './mascot.js';
import { icon } from './icons.js';

const $ = (s) => document.querySelector(s);
let role = 's';

function phone() {
  return `<div class="ph-notch"></div>
  <div class="ph-screen">
    <div class="ph-top"><span class="avatar sm">SA</span><span class="ph-name"><b>${esc(t('l.phone.hello'))}</b><small>11 «A»</small></span><span class="ph-pro">${icon('crown', 's')}Pro</span><span class="ph-bell">${icon('bell', 's')}<i></i></span></div>
    <div class="ph-row">
      <div class="ph-card"><small>${esc(t('l.phone.rating'))}</small><b>#3</b><span class="ph-sub">1 240 XP</span></div>
      <div class="ph-card red"><small>${esc(t('home.streak'))}</small><b>7 🔥</b><span class="ph-sub">Lv 5</span></div>
    </div>
    <div class="ph-card wide"><small>${esc(t('l.phone.grades'))}</small><div class="ph-grades">${[5, 4, 5, 4, 3].map((g) => `<span class="grade g${g} sm">${g}</span>`).join('')}</div></div>
    <div class="ph-card wide"><div class="ph-sched-h"><small>${esc(t('home.schedule'))}</small><span>‹ ›</span></div>
      ${[['08:30', 'math', '∑', true], ['09:25', 'phys', 'ƒ'], ['10:20', 'eng', 'Aa']].map(([tm, s, g, live]) => `<div class="ph-lesson ${live ? 'live' : ''}"><span class="tnum">${tm}</span><span class="glyph sm">${g}</span><b>${esc(t('subj.' + s))}</b></div>`).join('')}
    </div>
    <div class="ph-nav"><span>${icon('home', 's')}</span><span>${icon('book', 's')}</span><span class="ph-ai">${mascotMini()}</span><span>${icon('target', 's')}</span><span>${icon('user', 's')}</span></div>
  </div>`;
}
const mascotMini = () => `<svg viewBox="0 0 48 48" width="24" height="24" aria-hidden="true"><path d="M5 25C5 14 13 7 24 7s19 7 19 18c0 2-1.4 3-3.2 3H8.2C6.4 28 5 27 5 25Z" fill="#fff"/><g fill="#e5262e"><ellipse cx="24" cy="13" rx="3.4" ry="2.2"/><ellipse cx="14" cy="19" rx="2.6" ry="2"/><ellipse cx="34" cy="19" rx="2.6" ry="2"/></g><path d="M17 29h14l-1.3 11a2 2 0 0 1-2 1.8h-7.4a2 2 0 0 1-2-1.8z" fill="#fff" opacity=".9"/></svg>`;

const FEATURES = {
  s: [['chart', 's1'], ['sparkle', 's2'], ['calendar', 's3'], ['award', 's4']],
  t: [['listCheck', 't1'], ['bookOpen', 't2'], ['users', 't3'], ['file', 't4']],
  a: [['building', 'a1'], ['check', 'a2'], ['megaphone', 'a3'], ['trending', 'a4']],
};
function features() {
  $('#featureGrid').innerHTML = FEATURES[role].map(([ic, k], i) => `<article class="f-card" style="--d:${i * 60}ms"><span class="f-ic">${icon(ic, 'l')}</span><h3>${esc(t('l.f.' + k))}</h3><p>${esc(t('l.f.' + k + 'd'))}</p></article>`).join('');
  document.querySelectorAll('#roleTabs button').forEach((b) => { const on = b.dataset.r === role; b.classList.toggle('active', on); b.setAttribute('aria-selected', on); });
}

// ---------- live AI chat (same /api/chat as the app; the key stays on the server) ----------
const chat = { msgs: [], busy: false };
const chatSystem = () => `You are Muhomor, the friendly red-mushroom mascot of "School Assistant AI", an app for Uzbek schools (students, teachers, administration) connected to eMaktab. You are chatting with a visitor on the project's website.
Reply in ${LANG_NAME[state.lang]}. Keep answers short: at most about 120 words, simple Markdown (bold, lists). Never use LaTeX: write maths as plain text (x², √, ×, ÷).
Help with school subjects by teaching step by step rather than just giving answers. If asked about the app, explain: grades and schedule from eMaktab, AI tutor, lessons with XP, streaks and leagues, teacher tools (tests, lesson plans, class analytics), admin dashboards, and a robot with a screen.
You cannot see this visitor's grades here; for personal analysis suggest opening the app. Politely decline topics unrelated to school or learning.`;

function chatDemo() {
  const bold = (s) => esc(s).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\*([^*]+)\*/g, '<em>$1</em>');
  return `<div class="cd-head"><span class="cd-ava">${mascot({ size: 36, tablet: false, wave: false })}</span><span><b>Muhomor</b><small><span class="live"></span> online</small></span>
      <button class="cd-reset" id="cdReset" type="button" ${chat.msgs.length ? '' : 'hidden'}>${icon('refresh', 's')}<span>${esc(t('l.ai.reset'))}</span></button></div>
    <div class="cd-body" id="cdBody" aria-live="polite">
      <div class="cd-sample" id="cdSample">
        <span class="cd-tag">${esc(t('l.ai.demoTag'))}</span>
        <div class="cd-msg me">${esc(t('l.ai.m1'))}</div>
        <div class="cd-msg bot">${bold(t('l.ai.m2'))}
          <div class="cd-bars">${[['math', 4.5], ['eng', 4.8], ['phys', 3.9]].map(([s, v]) => `<div><span>${esc(t('subj.' + s))}</span><i style="--w:${(v / 5) * 100}%"></i><b>${v}</b></div>`).join('')}</div>
        </div>
      </div>
      <div id="cdLive"></div>
    </div>
    <div class="cd-chips" id="cdChips"><small>${esc(t('l.ai.try'))}</small>${['q1', 'q2', 'q3'].map((k) => `<button type="button" data-q="${k}">${esc(t('l.ai.' + k))}</button>`).join('')}</div>
    <form class="cd-input" id="cdForm" autocomplete="off">
      <input id="cdInput" maxlength="1000" placeholder="${esc(t('ai.placeholder'))}" aria-label="${esc(t('ai.placeholder'))}">
      <button class="cd-send" type="submit" aria-label="${esc(t('ai.send'))}">${icon('send', 's')}</button>
    </form>`;
}

function drawChat() {
  const live = $('#cdLive');
  if (!live) return;
  const started = chat.msgs.length > 0;
  $('#cdSample').hidden = started;
  $('#cdChips').hidden = started;
  $('#cdReset').hidden = !started;
  live.innerHTML = chat.msgs.map((m) => m.role === 'user'
    ? `<div class="cd-msg me">${esc(m.content)}</div>`
    : `<div class="cd-msg bot ${m.error ? 'err' : ''}">${m.error ? `${icon('alert', 's')} ${esc(m.content)}` : `<div class="md">${md(m.content)}</div>`}</div>`).join('')
    + (chat.busy ? '<div class="cd-typing"><span class="dots"><i></i><i></i><i></i></span></div>' : '')
    + (started && !chat.busy && chat.msgs.length >= 4 ? `<a class="cd-more" href="app.html#/ai">${esc(t('l.ai.more'))} →</a>` : '');
  $('#cdForm button').disabled = chat.busy;
  const body = $('#cdBody');
  body.scrollTop = body.scrollHeight;
}

async function askMuhomor(text) {
  text = text.trim();
  if (!text || chat.busy) return;
  chat.msgs.push({ role: 'user', content: text });
  chat.busy = true; drawChat();
  // last few turns of the real conversation (errors are not sent), starting with a user turn
  const history = chat.msgs.filter((m) => !m.error).slice(-10);
  while (history.length && history[0].role !== 'user') history.shift();
  try {
    const reply = await askAI({ messages: history, system: chatSystem(), temperature: 0.6 });
    chat.msgs.push({ role: 'assistant', content: reply });
  } catch (e) {
    chat.msgs.push({ role: 'assistant', content: e.message, error: true });
  }
  chat.busy = false; drawChat();
}

function robotIllustration() {
  return `<svg viewBox="0 0 420 380" class="robot-svg" role="img" aria-label="School Assistant Mini">
    <line x1="20" y1="360" x2="400" y2="360" stroke="#fff" stroke-opacity=".9" stroke-width="10" stroke-linecap="round"/>
    <g class="rb-wheels"><circle cx="150" cy="336" r="22" fill="#0b0b0d" stroke="#3a3a44" stroke-width="6"/><circle cx="150" cy="336" r="6" fill="#f0373e"/><circle cx="290" cy="336" r="22" fill="#0b0b0d" stroke="#3a3a44" stroke-width="6"/><circle cx="290" cy="336" r="6" fill="#f0373e"/></g>
    <path d="M206 318 l14 -24 l14 24z" fill="#f0373e"/>
    <rect x="110" y="190" width="220" height="140" rx="34" fill="#1c1c22" stroke="#34343c" stroke-width="5"/>
    <rect x="110" y="250" width="220" height="12" fill="#f0373e"/>
    <rect x="132" y="208" width="58" height="32" rx="9" fill="#f3f3f5"/><text x="161" y="231" text-anchor="middle" font-family="Unbounded,Inter,sans-serif" font-weight="800" font-size="18" fill="#141416">AI</text>
    <circle cx="300" cy="222" r="8" fill="#f0373e"/>
    <g fill="#5a5a66">${Array.from({ length: 30 }, (_, i) => `<circle cx="${150 + (i % 10) * 16}" cy="${282 + Math.floor(i / 10) * 13}" r="3"/>`).join('')}</g>
    <path d="M206 190 l8 -58 h12 l8 58z" fill="#34343c"/>
    <circle cx="220" cy="128" r="12" fill="#f0373e"/>
    <g transform="rotate(-16 220 92)" class="rb-screen">
      <rect x="92" y="40" width="256" height="104" rx="24" fill="#f3f3f5"/>
      <rect x="104" y="52" width="232" height="80" rx="16" fill="#10131c"/>
      <g transform="translate(148 53) scale(.36)">${robotFace({ mood: 'happy' }).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g>
    </g>
    <path class="rb-wave w1" d="M70 230 q-18 30 0 60" stroke="#f0373e" stroke-width="8" fill="none" stroke-linecap="round"/>
    <path class="rb-wave w2" d="M48 214 q-28 46 0 92" stroke="#f0373e" stroke-width="8" fill="none" stroke-linecap="round" opacity=".6"/>
    <path class="rb-wave w1" d="M370 230 q18 30 0 60" stroke="#f0373e" stroke-width="8" fill="none" stroke-linecap="round"/>
    <path class="rb-wave w2" d="M392 214 q28 46 0 92" stroke="#f0373e" stroke-width="8" fill="none" stroke-linecap="round" opacity=".6"/>
  </svg>`;
}

function render() {
  applyI18n();
  document.title = `School Assistant AI — ${t('l.m.title')}`;
  $('#logo').innerHTML = `${logoMark(34)}<span>School Assistant <b>AI</b></span>`;
  $('#footLogo').innerHTML = `${logoMark(26)}<b>School Assistant AI</b>`;
  $('#langSeg').innerHTML = LANGS.map(([c, , s]) => `<button data-lang="${c}" class="${state.lang === c ? 'active' : ''}" aria-pressed="${state.lang === c}">${s}</button>`).join('');
  $('#themeBtn').innerHTML = icon(resolvedTheme() === 'dark' ? 'sun' : 'moon');
  $('#phone').innerHTML = phone();
  $('#chatDemo').innerHTML = chatDemo();
  drawChat(); // keep the live conversation across language switches
  $('#robotIllus').innerHTML = robotIllustration();
  $('#emfMain').innerHTML = `${mascot({ size: 40, tablet: false, wave: false })}<span>School Assistant AI</span>`;
  $('#moodsRow').innerHTML = [['happy', 'mood.happy'], ['think', 'mood.think'], ['talk', 'mood.talk'], ['celebrate', 'mood.celebrate'], ['wink', 'mood.wink']]
    .map(([m, k], i) => `<figure class="mood-card" style="--d:${i * 80}ms">${mascot({ size: 150, mood: m, wave: m === 'happy' })}<figcaption>${esc(t(k))}</figcaption></figure>`).join('');
  document.querySelectorAll('[data-mascot]').forEach((el) => { const [m, s] = el.dataset.mascot.split(':'); el.innerHTML = mascot({ size: Number(s), mood: m, float: true }); });
  features();
}

// events
document.addEventListener('click', (e) => {
  const l = e.target.closest('[data-lang]'); if (l) { setLang(l.dataset.lang); render(); return; }
  const r = e.target.closest('#roleTabs [data-r]'); if (r) { role = r.dataset.r; features(); }
  const q = e.target.closest('#cdChips [data-q]'); if (q) askMuhomor(t('l.ai.' + q.dataset.q));
  if (e.target.closest('#cdReset') && !chat.busy) { chat.msgs = []; drawChat(); $('#cdInput').focus(); }
});
document.addEventListener('submit', (e) => {
  if (e.target.id !== 'cdForm') return;
  e.preventDefault();
  const input = $('#cdInput');
  if (chat.busy || !input.value.trim()) return;
  const text = input.value; input.value = '';
  askMuhomor(text).then(() => $('#cdInput')?.focus({ preventScroll: true }));
});
$('#themeBtn').addEventListener('click', () => { setTheme(resolvedTheme() === 'dark' ? 'light' : 'dark'); $('#themeBtn').innerHTML = icon(resolvedTheme() === 'dark' ? 'sun' : 'moon'); });
addEventListener('scroll', () => $('#nav').classList.toggle('scrolled', scrollY > 10), { passive: true });

// install as app (PWA)
let deferred = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; });
$('#installBtn').addEventListener('click', async () => {
  if (deferred) { deferred.prompt(); await deferred.userChoice; deferred = null; return; }
  if (/iphone|ipad|ipod/i.test(navigator.userAgent)) { $('#iosHint').hidden = false; return; }
  location.href = 'app.html';
});

// reveal on scroll
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver((entries) => entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  document.querySelectorAll('.reveal').forEach((el) => io.observe(el));
} else document.querySelectorAll('.reveal').forEach((el) => el.classList.add('in'));

applyTheme();
initTooltips();
registerSW();
render();
