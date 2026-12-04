// Robot screen: runs in the robot's display browser. Receives commands over SSE, speaks, shows a face.
import { state, t, esc, setLang, LANGS, STATIC_SITE, apiUrl, native } from './core.js';
import { robotFace, logoMark } from './mascot.js';
import { say, splitSpeech, stopVoice, unlockAudio } from './voice.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const SPEECH_LANG = { uz: 'uz-UZ', ru: 'ru-RU', en: 'en-US' };
const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

let code = (params.get('code') || localStorage.getItem('sa-robot-code') || '').toUpperCase();
if (!/^[A-Z0-9]{4,8}$/.test(code)) code = [...crypto.getRandomValues(new Uint8Array(6))].map((x) => abc[x % abc.length]).join('');
localStorage.setItem('sa-robot-code', code);
history.replaceState(null, '', `?code=${code}`); // keeps the page's own path (/robot or robot.html)
if (params.get('lang') && ['uz', 'ru', 'en'].includes(params.get('lang'))) state.lang = params.get('lang');

let mood = 'happy', speaking = false, es = null, connected = false, bannerTimer = null;

function setFace(m, cls = '') {
  mood = m;
  $('face').className = `rs-face ${cls}`;
  $('face').innerHTML = robotFace({ mood: m });
}
function setText(html) { $('text').innerHTML = html; }
function banner(text, ms = 3500) {
  const b = $('banner'); b.textContent = text; b.hidden = false;
  clearTimeout(bannerTimer); bannerTimer = setTimeout(() => { b.hidden = true; }, ms);
}
function chrome() {
  document.documentElement.lang = state.lang;
  $('brand').innerHTML = `${logoMark(30)} School Assistant Mini`;
  $('status').className = `rs-status ${connected ? 'on' : ''}`;
  $('status').innerHTML = `<span class="dotc"></span>${esc(STATIC_SITE ? t('rs.static') : connected ? t('rs.connected') : t('rs.offline'))}`;
  if (STATIC_SITE) setText(`<small>${esc(t('rs.staticD'))}</small>`);
  $('codeBox').innerHTML = `<span>${esc(t('rs.code'))}</span><b>${code}</b><span class="faint">${esc(t('rs.waiting'))}</span>`;
  $('askBtn').innerHTML = `🎤 ${esc(t('rs.ask'))}`;
  $('langBtn').textContent = state.lang.toUpperCase();
  $('startBtn').innerHTML = `▶ ${esc(t('rs.tap'))}<small>${esc(t('rs.tapD'))}</small>`;
  $('fsBtn').title = t('rs.fullscreen');
}

// ---------- speech: Muhomor's Gemini voice (voice.js), the device voice only as a fallback ----------
async function speak(text, lang = state.lang, { onSentence } = {}) {
  if (!text) return;
  speaking = true; setFace('think'); beat(); // thinking face while the voice is prepared
  await say(splitSpeech(text, 220, 700), lang, {
    onStart: () => { if (speaking) setFace('talk', 'speaking'); },
    onChunk: (i, list) => onSentence?.(i, list),
  });
  if (speaking) { speaking = false; setFace('happy'); beat(); }
}
function stopSpeaking() { speaking = false; stopVoice(); setFace('happy'); beat(); }
function chime() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [660, 880, 1046].forEach((f, k) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = f; o.type = 'sine'; o.connect(g); g.connect(ctx.destination);
      const at = ctx.currentTime + k * 0.18;
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.25, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.35);
      o.start(at); o.stop(at + 0.4);
    });
  } catch { /* no audio */ }
}

// ---------- commands ----------
async function handle(cmd) {
  const lang = cmd.lang || state.lang;
  switch (cmd.type) {
    case 'say':
      setText(esc(cmd.text)); await speak(cmd.text, lang); break;
    case 'announce':
      chime(); banner(cmd.title || '📢', 6000); setText(`<small>📢 ${esc(cmd.title || '')}</small>${esc(cmd.text)}`);
      await new Promise((r) => setTimeout(r, 900)); await speak(cmd.text, lang); break;
    case 'lecture': {
      const head = cmd.title ? `<small>${esc(t('rs.lecture'))} · ${esc(cmd.title)}</small>` : `<small>${esc(t('rs.lecture'))}</small>`;
      await speak(cmd.text, lang, {
        onSentence: (i, list) => setText(`${head}${list.slice(Math.max(0, i - 1), i + 2).map((s, k) => `<span class="${(i === 0 ? k === 0 : k === 1) ? 'cur' : 'dim'}">${esc(s)} </span>`).join('')}`),
      });
      break;
    }
    case 'question': setFace('think'); setText(`<div class="q">❓ ${esc(cmd.text)}</div>…`); break;
    case 'answer': {
      const q = $('text').querySelector('.q')?.outerHTML || '';
      setText(`${q}${esc(cmd.text)}`); await speak(cmd.text, lang); break;
    }
    case 'face': setFace(cmd.mood || 'happy'); beat(); break;
    case 'stop': stopSpeaking(); setText(''); break;
    case 'clear': setText(''); break;
    case 'move': setFace('happy', 'moving'); banner(t('rs.moving', { dir: t('dir.' + cmd.direction) }), 1800); setTimeout(() => setFace(mood === 'talk' ? 'talk' : 'happy'), 1800); break;
    case 'follow_line': banner(cmd.on ? t('rs.lineOn') : t('rs.lineOff')); break;
    case 'goto_room': setFace('happy', 'moving'); banner(t('rs.goto', { room: cmd.room }), 5000); setText(`🧭 ${esc(t('rs.goto', { room: cmd.room }))}`); break;
    case 'halt': setFace('happy'); banner(t('rs.halt'), 1500); break;
    default: break;
  }
}
// commands play one after another
let queue = Promise.resolve();
const enqueue = (cmd) => {
  if (cmd.type === 'stop') { stopSpeaking(); queue = Promise.resolve(); handle(cmd); return; }
  queue = queue.then(() => handle(cmd)).catch(() => {});
};

function connect() {
  es?.close();
  es = new EventSource(apiUrl(`/api/robot/${code}/stream`));
  es.onopen = () => { connected = true; chrome(); beat(); };
  es.onerror = () => { connected = false; chrome(); };
  es.onmessage = (e) => { try { const cmd = JSON.parse(e.data); if (cmd.type !== 'hello') enqueue(cmd); } catch { /* ignore */ } };
}
function beat() {
  if (STATIC_SITE) return;
  fetch(apiUrl(`/api/robot/${code}/heartbeat`), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ speaking, mood }) }).catch(() => {});
}
setInterval(beat, 10_000);

// ---------- voice question on the robot itself ----------
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const nativeMic = !!native?.listen; // inside the APK the app listens itself (no Google pop-up)
if (!SR && !nativeMic) $('askBtn').hidden = true;
let rec = null;
async function ask(said) {
  $('askBtn').classList.remove('rec'); setFace('happy');
  if (!said.trim()) { setText(''); return; }
  try { // the answer comes back through the stream (and is spoken there)
    const r = await fetch(apiUrl(`/api/robot/${code}/ask`), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: said, lang: state.lang }) });
    if (!r.ok) { const d = await r.json().catch(() => ({})); setText(esc(d.message || t('ai.err.generic'))); setFace('sad'); }
  } catch { setText(esc(t('rs.offline'))); setFace('sad'); }
}
$('askBtn').addEventListener('click', () => {
  if (STATIC_SITE) { setText(`<small>${esc(t('rs.staticD'))}</small>`); return; } // no server to answer here
  if (nativeMic) {
    if ($('askBtn').classList.contains('rec')) { native.stopListening?.(); return; }
    stopSpeaking();
    $('askBtn').classList.add('rec'); setFace('happy', 'listening'); setText(`<div class="q">${esc(t('rs.listening'))}</div>`);
    window.__saSpeechPartial = (said) => setText(`<div class="q">❓ ${esc(said)}</div>`);
    window.__saSpeech = (said) => { window.__saSpeech = window.__saSpeechPartial = null; if (said) setText(`<div class="q">❓ ${esc(said)}</div>`); ask(said || ''); };
    native.listen(SPEECH_LANG[state.lang]);
    return;
  }
  if (rec) { rec.stop(); return; }
  stopSpeaking();
  rec = new SR(); rec.lang = SPEECH_LANG[state.lang]; rec.interimResults = true;
  let said = '';
  $('askBtn').classList.add('rec'); setFace('happy', 'listening'); setText(`<div class="q">${esc(t('rs.listening'))}</div>`);
  rec.onresult = (e) => { said = [...e.results].map((r) => r[0].transcript).join(' '); setText(`<div class="q">❓ ${esc(said)}</div>`); };
  rec.onend = () => { rec = null; ask(said); };
  rec.onerror = () => { $('askBtn').classList.remove('rec'); setFace('happy'); };
  rec.start();
});

// ---------- controls ----------
$('langBtn').addEventListener('click', () => {
  const order = LANGS.map(([c]) => c);
  setLang(order[(order.indexOf(state.lang) + 1) % order.length]);
  chrome();
});
$('fsBtn').addEventListener('click', () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); });
$('startBtn').addEventListener('click', () => {
  $('start').hidden = true;
  unlockAudio(); // browsers keep a page silent until it is tapped once
  try { speechSynthesis.speak(new SpeechSynthesisUtterance(' ')); } catch { /* no device voice */ }
  document.documentElement.requestFullscreen?.().catch(() => {});
});
window.speechSynthesis?.addEventListener?.('voiceschanged', () => {});

setFace('happy');
chrome();
if (!STATIC_SITE) connect(); // GitHub Pages has no server to connect to: the screen says so instead
