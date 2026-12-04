// AI page: history | chat | my data, quick tools below (matches the desktop wireframe).
import { state, save, t, esc, fmtDate, toast, askAI, LANG_NAME, num, copyText, native, apiUrl, listeners } from './core.js';
import { icon } from './icons.js';
import { mascot } from './mascot.js';
import { md } from './md.js';
import * as R from './records.js';
import { ring } from './charts.js';
import { SCHOOL } from './data.js';
import { thinking } from './ui.js';
import { say, stopVoice } from './voice.js';

const SPEECH_LANG = { uz: 'uz-UZ', ru: 'ru-RU', en: 'en-US' };

function tools() {
  const k = {
    student: [['explain', 'bulb'], ['homework', 'book'], ['quiz', 'target'], ['plan', 'calendar'], ['exam', 'graduation'], ['essay', 'edit']],
    teacher: [['test', 'listCheck'], ['lesson', 'bookOpen'], ['parents', 'message'], ['report', 'file'], ['differ', 'layers'], ['ideas', 'bulb']],
    admin: [['announce', 'megaphone'], ['report', 'file'], ['attendance', 'users'], ['meeting', 'calendar'], ['plan', 'trending'], ['letter', 'edit']],
  }[state.role];
  return k.map(([id, ic]) => ({ id, ic, title: t(`tool.${state.role}.${id}`), prompt: t(`tool.${state.role}.${id}.p`) }));
}

function systemPrompt() {
  const base = `You are Muhomor, the mushroom mentor of "School Assistant AI" — a school platform in Uzbekistan connected to eMaktab. Personality: wise, calm, warm, a little playful; you hold a tablet with charts. Always answer in ${LANG_NAME[state.lang]} unless the user clearly writes in another language. Use clear markdown (short paragraphs, bullet lists, tables when useful). Write maths with plain Unicode symbols (×, ÷, √, ², ½, ≤), never LaTeX or $ signs. For school subjects, teach step by step and check understanding; never just hand over homework answers without explaining. Grades in Uzbekistan use a 5-point scale (5 excellent, 2 fail). The platform does not connect to universities; it only works with school data. Keep it concise.`;
  if (state.role === 'student') return `${base}\nYou are talking to a student. Their data:\n${R.studentContext()}`;
  if (state.role === 'teacher') {
    const cls = R.teacherClasses().map((c) => {
      const a = c.students.reduce((s, x) => s + x.avg, 0) / c.students.length;
      const risk = c.students.filter((x) => x.avg < 3.5 || (x.att != null && x.att < 85)).map((x) => x.name).slice(0, 5).join(', ');
      return `${c.id}: ${c.students.length} students, average ${a.toFixed(2)}, at risk: ${risk || 'none'}`;
    }).join('\n');
    return `${base}\nYou are talking to a teacher (${state.name}, mathematics). Help with tests, lesson plans, materials, reports and parent communication. Their classes (demo data):\n${cls}`;
  }
  return `${base}\nYou are talking to the school administration (${state.name}). School "${SCHOOL.name}": ${SCHOOL.students} students, ${SCHOOL.teachers} teachers, ${SCHOOL.classes} classes. Class averages: ${SCHOOL.classAvg.map(([c, v]) => `${c} ${v}`).join(', ')}. Attendance Mon–Sat: ${SCHOOL.attendanceWeek.map(([, v]) => v + '%').join(', ')}.`;
}

function activeChat() {
  let c = state.chats.find((x) => x.id === state.activeChat);
  if (!c) { c = { id: 'c' + Date.now(), title: '', at: Date.now(), messages: [] }; state.chats.unshift(c); state.activeChat = c.id; }
  return c;
}

export function aiPage(el, params) {
  let busy = false;
  let recog = null;
  const ls = listeners(); // #view is reused by every page: its listeners must be removed on leave

  el.innerHTML = `
  <div class="ai-page">
    <aside class="ai-left card">
      <button class="btn btn-ink btn-block" id="newChat">${icon('plus', 's')} ${esc(t('ai.new'))}</button>
      <div class="side-label">${esc(t('ai.history'))}</div>
      <div class="chat-list" id="chatList"></div>
    </aside>

    <section class="ai-chat card">
      <header class="chat-head">
        <span class="chat-ava">${mascot({ size: 40, tablet: false, wave: false })}</span>
        <div><b>Muhomor</b><small><span class="live"></span> ${esc(t('ai.online'))}</small></div>
        <div class="chat-head-actions">
          <button class="icon-btn only-mobile" id="historyBtn" aria-label="${esc(t('ai.history'))}">${icon('history')}</button>
          <button class="icon-btn" id="clearChat" aria-label="${esc(t('ai.clear'))}" data-tip="${esc(t('ai.clear'))}">${icon('trash')}</button>
        </div>
      </header>
      <div class="msgs" id="msgs" aria-live="polite"></div>
      <div class="chips-row" id="chipsRow">${tools().slice(0, 4).map((x) => `<button class="chip" data-tool="${x.id}">${icon(x.ic, 's')} ${esc(x.title)}</button>`).join('')}</div>
      <form class="composer" id="composer">
        <button type="button" class="icon-btn" id="micBtn" aria-label="${esc(t('ai.voice'))}" data-tip="${esc(t('ai.voice'))}">${icon('mic')}</button>
        <textarea id="input" rows="1" placeholder="${esc(t('ai.placeholder'))}" aria-label="${esc(t('ai.placeholder'))}"></textarea>
        <button class="send" id="sendBtn" aria-label="${esc(t('ai.send'))}">${icon('send')}</button>
      </form>
      <p class="ai-foot">${esc(t('ai.disclaimer'))}</p>
    </section>

    <aside class="ai-right card" id="aiRight"></aside>

    <section class="ai-bottom">
      ${tools().map((x) => `<button class="tool card" data-tool="${x.id}"><span class="tool-ic">${icon(x.ic)}</span><b>${esc(x.title)}</b><small>${esc(x.prompt.replace('""', '«…»').slice(0, 64))}…</small></button>`).join('')}
    </section>
  </div>`;

  const msgsEl = el.querySelector('#msgs'), input = el.querySelector('#input'), listEl = el.querySelector('#chatList');

  // right panel: "my data"
  const right = el.querySelector('#aiRight');
  if (state.role === 'student') {
    const s = R.subjectStats(); const weak = s.at(-1), strong = s[0];
    right.innerHTML = `<div class="kicker">${esc(t('ai.myData'))}</div><h3>${esc(t('ai.dataTitle'))}</h3>
      <div class="ar-ring">${ring((R.overallAvg() / 5) * 100, { size: 110, label: num(R.overallAvg(), 2), sub: t('stats.avg') })}</div>
      <div class="ar-rows">
        <div><span>${esc(t('stats.attendance'))}</span><b class="tnum">${num(R.attendancePct(), 1)}%</b></div>
        <div><span>${esc(t('stats.strong'))}</span><b>${esc(t('subj.' + strong.id))}</b></div>
        <div><span>${esc(t('stats.weak'))}</span><b class="txt-bad">${esc(t('subj.' + weak.id))}</b></div>
        <div><span>${esc(t('nav.homework'))}</span><b class="tnum">${R.homework().filter((h) => !h.done).length}</b></div>
        <div><span>${esc(t('home.streak'))}</span><b class="tnum">${state.streak} ${esc(t('days'))}</b></div>
      </div>
      <button class="btn btn-soft btn-block" data-ask="${esc(t('ai.analyzePrompt'))}">${icon('chart', 's')} ${esc(t('stats.aiBtn'))}</button>
      <p class="faint small-note">${icon('shield', 's')} ${esc(t('ai.privacy'))}</p>`;
  } else if (state.role === 'teacher') {
    const all = R.teacherClasses().flatMap((c) => c.students.map((s) => ({ ...s, cls: c.id })));
    const risk = all.filter((s) => s.avg < 3.5 || (s.att != null && s.att < 85)).slice(0, 5);
    right.innerHTML = `<div class="kicker">${esc(t('ai.myData'))}</div><h3>${esc(t('teacher.risk'))}</h3>
      <div class="risk-list">${risk.map((s) => `<button class="risk" data-ask="${esc(t('teacher.helpPrompt', { name: s.name, avg: s.avg, att: s.att ?? '—' }))}"><span class="avatar sm ink">${esc(s.name.split(' ').map((w) => w[0]).join(''))}</span><span><b>${esc(s.name)}</b><small>${s.cls} · ${s.avg} · ${s.att == null ? '—' : s.att + '%'}</small></span>${icon('chevR', 's')}</button>`).join('')}</div>
      <p class="faint small-note">${esc(t('teacher.riskNote'))}</p>`;
  } else {
    right.innerHTML = `<div class="kicker">${esc(t('ai.myData'))}</div><h3>${esc(SCHOOL.name)}</h3>
      <div class="ar-rows"><div><span>${esc(t('admin.students'))}</span><b class="tnum">${num(SCHOOL.students)}</b></div><div><span>${esc(t('admin.teachers'))}</span><b class="tnum">${SCHOOL.teachers}</b></div><div><span>${esc(t('stats.avg'))}</span><b class="tnum">4.19</b></div><div><span>${esc(t('stats.attendance'))}</span><b class="tnum">92.7%</b></div></div>
      <button class="btn btn-soft btn-block" data-ask="${esc(t('tool.admin.report.p'))}">${icon('file', 's')} ${esc(t('tool.admin.report'))}</button>`;
  }

  const drawList = () => {
    listEl.innerHTML = state.chats.filter((c) => c.messages.length).map((c) => `<button class="chat-item ${c.id === state.activeChat ? 'active' : ''}" data-chat="${c.id}">${icon('message', 's')}<span><b>${esc(c.title || t('ai.new'))}</b><small>${esc(fmtDate(new Date(c.at), 'short'))}</small></span></button>`).join('') || `<div class="empty">${esc(t('ai.noHistory'))}</div>`;
    listEl.querySelectorAll('[data-chat]').forEach((b) => b.addEventListener('click', () => { state.activeChat = b.dataset.chat; save(); drawList(); drawMsgs(); el.querySelector('.ai-left').classList.remove('open'); }));
  };

  const msgHtml = (m, idx) => m.role === 'user'
    ? `<div class="msg me"><div class="bubble">${esc(m.content).replace(/\n/g, '<br>')}</div></div>`
    : `<div class="msg bot"><span class="msg-ava">${mascot({ size: 30, tablet: false, wave: false })}</span><div class="bubble"><div class="md">${md(m.content)}</div>
        <div class="msg-actions"><button class="icon-btn" data-copy="${idx}" aria-label="${esc(t('copy'))}" data-tip="${esc(t('copy'))}">${icon('copy', 's')}</button><button class="icon-btn" data-speak="${idx}" aria-label="${esc(t('ai.speak'))}" data-tip="${esc(t('ai.speak'))}">${icon('volume', 's')}</button>${state.robotCode ? `<button class="icon-btn" data-robot="${idx}" aria-label="${esc(t('ai.toRobot'))}" data-tip="${esc(t('ai.toRobot'))}">${icon('robot', 's')}</button>` : ''}</div></div></div>`;

  const drawMsgs = () => {
    const c = activeChat();
    msgsEl.innerHTML = c.messages.length ? c.messages.map(msgHtml).join('') : `
      <div class="chat-empty">${mascot({ size: 150, float: true })}
        <h2>${esc(t('ai.hello', { name: (state.name || '').split(' ')[0] }))}</h2>
        <p class="muted">${esc(t('ai.helloSub.' + state.role))}</p>
        <div class="starter">${tools().slice(0, 4).map((x) => `<button class="starter-btn" data-tool="${x.id}">${icon(x.ic, 's')}<span>${esc(x.title)}</span></button>`).join('')}</div>
      </div>`;
    el.querySelector('#chipsRow').hidden = !c.messages.length;
    msgsEl.scrollTop = msgsEl.scrollHeight;
  };

  const send = async (text) => {
    text = (text ?? input.value).trim();
    if (!text || busy) return;
    busy = true; input.value = ''; autosize();
    const c = activeChat();
    c.messages.push({ role: 'user', content: text });
    if (!c.title) c.title = text.slice(0, 48);
    c.at = Date.now();
    save(); drawMsgs(); drawList();
    const wait = document.createElement('div');
    wait.className = 'msg bot';
    wait.innerHTML = `<span class="msg-ava">${mascot({ size: 30, mood: 'think', tablet: false, wave: false })}</span><div class="bubble">${thinking(t('ai.thinking'))}</div>`;
    msgsEl.append(wait); msgsEl.scrollTop = msgsEl.scrollHeight;
    el.querySelector('#sendBtn').disabled = true;
    try {
      const answer = await askAI({ system: systemPrompt(), messages: c.messages.slice(-20) });
      c.messages.push({ role: 'assistant', content: answer });
      if (c.messages.length > 60) c.messages.splice(0, c.messages.length - 60);
      if (state.role === 'student') { R.addXP(2, 'ai'); document.dispatchEvent(new CustomEvent('statechange')); }
    } catch (err) {
      c.messages.push({ role: 'assistant', content: `⚠️ ${err.message}` });
    }
    state.chats = state.chats.slice(0, 20);
    save(); busy = false; el.querySelector('#sendBtn').disabled = false;
    drawMsgs(); input.focus();
  };

  // events
  el.querySelector('#composer').addEventListener('submit', (e) => { e.preventDefault(); send(); });
  const autosize = () => { input.style.height = 'auto'; input.style.height = Math.min(160, input.scrollHeight) + 'px'; };
  input.addEventListener('input', autosize);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
  ls.on(el, 'click', (e) => {
    const tool = e.target.closest('[data-tool]');
    if (tool) { const x = tools().find((k) => k.id === tool.dataset.tool); input.value = x.prompt; autosize(); input.focus(); const q = x.prompt.indexOf('""'); const pos = q >= 0 ? q + 1 : input.value.length; input.setSelectionRange(pos, pos); return; }
    const ask = e.target.closest('[data-ask]');
    if (ask) { send(ask.dataset.ask); return; }
    const c = activeChat();
    const cp = e.target.closest('[data-copy]');
    if (cp) { copyText(c.messages[cp.dataset.copy].content); toast(t('copied')); return; }
    const sp = e.target.closest('[data-speak]');
    if (sp) { speak(c.messages[sp.dataset.speak].content, sp); return; }
    const rb = e.target.closest('[data-robot]');
    if (rb) { sendToRobot(c.messages[rb.dataset.robot].content); }
  });
  el.querySelector('#newChat').addEventListener('click', () => { state.activeChat = null; activeChat(); save(); drawMsgs(); drawList(); el.querySelector('.ai-left').classList.remove('open'); input.focus(); });
  el.querySelector('#clearChat').addEventListener('click', () => {
    state.chats = state.chats.filter((c) => c.id !== state.activeChat); state.activeChat = null; save(); drawMsgs(); drawList();
  });
  const drawer = el.querySelector('.ai-left');
  el.querySelector('#historyBtn').addEventListener('click', () => drawer.classList.toggle('open'));
  // phone: the chat history slides over the chat; a tap anywhere else only closes it
  ls.on(el, 'click', (e) => {
    if (!drawer.classList.contains('open') || drawer.contains(e.target) || e.target.closest('#historyBtn')) return;
    e.preventDefault(); e.stopPropagation(); drawer.classList.remove('open');
  }, true);

  // voice input
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const mic = el.querySelector('#micBtn');
  const nativeMic = !!native?.listen; // the APK listens itself: WebView's own recogniser doesn't work
  if (!SR && !nativeMic) mic.hidden = true;
  mic.addEventListener('click', () => {
    if (nativeMic) { // Android APK: heard inside the app, words appear in the box as they are spoken
      if (mic.classList.contains('rec')) { native.stopListening?.(); return; } // second tap: done talking
      stopVoice();
      mic.classList.add('rec');
      window.__saSpeechPartial = (text) => { if (el.isConnected) { input.value = text; autosize(); } };
      window.__saSpeech = (text, err) => {
        window.__saSpeech = window.__saSpeechPartial = null; mic.classList.remove('rec');
        if (!el.isConnected) return;
        if (text) { input.value = text; autosize(); send(); }
        else if (err && err !== 5) toast(t('ai.voiceErr'), 'mic'); // 5 = stopped by us
      };
      native.listen(SPEECH_LANG[state.lang]);
      return;
    }
    if (recog) { recog.stop(); return; }
    recog = new SR(); recog.lang = SPEECH_LANG[state.lang]; recog.interimResults = true;
    mic.classList.add('rec');
    recog.onresult = (e) => { input.value = [...e.results].map((r) => r[0].transcript).join(' '); autosize(); };
    recog.onend = () => { mic.classList.remove('rec'); recog = null; if (input.value.trim()) send(); };
    recog.onerror = () => { toast(t('ai.voiceErr'), 'mic'); };
    recog.start();
  });

  drawList(); drawMsgs();
  const q = params.get('q');
  if (q) { history.replaceState(null, '', '#/ai'); state.activeChat = null; activeChat(); drawMsgs(); send(q); }
  // stopVoice uses window.speechSynthesis?. (Android WebView has none): an error here would break
  // every later page change, because render() runs this cleanup first
  return () => { ls.off(); recog?.stop(); if (mic.classList.contains('rec')) native?.stopListening?.(); speakingBtn = null; stopVoice(); };
}

// text for the voice: no markdown, no emoji, table rows read as phrases
const plain = (s) => s.replace(/```[\s\S]*?```/g, '').replace(/^\s*\|?[-:| ]+\|?\s*$/gm, '').replace(/\|/g, ', ')
  .replace(/[#*_`>]/g, '').replace(/\p{Extended_Pictographic}️?/gu, '').replace(/\n{2,}/g, '. ').replace(/\s+/g, ' ').trim();

// the speaker button: "busy" while the voice is prepared, a stop button while speaking
let speakingBtn = null;
function speakBtn(b, mode) {
  if (!b?.isConnected) return;
  b.classList.toggle('busy', mode === 'busy');
  b.classList.toggle('on', mode === 'on');
  b.innerHTML = icon(mode ? 'stop' : 'volume', 's');
}
export async function speak(text, btn = null) {
  if (speakingBtn) { const was = speakingBtn; speakingBtn = null; stopVoice(); speakBtn(was, null); if (was === btn) return; }
  speakingBtn = btn;
  speakBtn(btn, 'busy');
  const r = await say(plain(text).slice(0, 6000), state.lang, {
    onStart: () => speakBtn(btn, 'on'),
    onDevice: () => { if (!deviceNoted) { deviceNoted = true; toast(t('ai.voiceDevice'), 'volume'); } },
  });
  if (speakingBtn === btn) { speakingBtn = null; speakBtn(btn, null); }
  if (!r.ok) toast(t('ai.noTts'), 'volume');
}
let deviceNoted = false; // tell once per visit why the voice sounds different
export async function sendToRobot(text, type = 'say') {
  if (!state.robotCode) { toast(t('robot.notPaired'), 'robot'); return false; }
  try {
    const r = await fetch(apiUrl(`/api/robot/${state.robotCode}/command`), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type, text: plain(text), lang: state.lang }) });
    const d = await r.json();
    toast(d.delivered ? t('robot.sent') : t('robot.queuedOffline'), 'robot');
    return true;
  } catch { toast(t('ai.err.offline'), 'wifi'); return false; }
}
