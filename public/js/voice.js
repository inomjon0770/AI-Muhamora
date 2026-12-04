// Muhomor's voice: Gemini speech (natural Uzbek/Russian/English) through the server's /api/tts, or
// straight from the phone in the Android app (SAAndroid.voice). Long text is spoken in chunks: the
// first one is short so the voice starts quickly, and the next chunk is fetched while one plays.
// If the voice service can't be reached, the device's own voice takes over.
import { native, STATIC_SITE } from './core.js';

const SPEECH_LANG = { uz: 'uz-UZ', ru: 'ru-RU', en: 'en-US' };
const cache = new Map(); // "lang|text" -> Promise<audio url>
let token = 0;
let audio = null;
let seq = 0;
const waits = new Map();

// Android answers through here: { ok, mime, b64 } or { ok: false, message }
window.__saVoice = (id, res) => {
  const w = waits.get(id); if (!w) return;
  waits.delete(id); clearTimeout(w.timer);
  if (res && res.ok && res.b64) w.ok(`data:${res.mime || 'audio/wav'};base64,${res.b64}`);
  else w.fail(new Error(res?.message || 'Voice failed'));
};

// The free voice quota is small (about 10 requests a day per model), so chunks are big: most
// answers take one or two requests. The first chunk stays short enough to start in a few seconds.
export function splitSpeech(text, first = 220, rest = 1400) {
  const sentences = String(text).replace(/\s+/g, ' ').match(/[^.!?…]+[.!?…]*["»”)]*\s*/g) || [String(text)];
  const out = [];
  const max = (i) => (i === 0 ? first : rest); // limit for chunk number i
  for (let s of sentences) {
    s = s.trim(); if (!s) continue;
    if (out.length && (out.at(-1) + ' ' + s).length <= max(out.length - 1)) { out[out.length - 1] += ' ' + s; continue; }
    // a sentence too long for one chunk is cut at a comma or a space
    while (s.length > max(out.length)) {
      const lim = max(out.length);
      const cut = Math.max(s.lastIndexOf(', ', lim), s.lastIndexOf(' ', lim));
      const at = cut > lim / 3 ? cut + 1 : lim;
      out.push(s.slice(0, at).trim()); s = s.slice(at).trim();
    }
    if (s) out.push(s);
  }
  return out;
}

function fetchVoice(text, lang) {
  const key = `${lang}|${text}`;
  if (cache.has(key)) return cache.get(key);
  let p;
  if (native?.voice) {
    p = new Promise((ok, fail) => {
      const id = 'v' + (++seq);
      waits.set(id, { ok, fail, timer: setTimeout(() => { waits.delete(id); fail(new Error('Voice timeout')); }, 60_000) });
      native.voice(text, lang, id);
    });
  } else if (STATIC_SITE) {
    p = Promise.reject(new Error('No voice server on GitHub Pages')); // the device voice takes over
  } else {
    p = fetch('/api/tts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, lang }) })
      .then((r) => { if (!r.ok) throw new Error('Voice ' + r.status); return r.blob(); })
      .then((b) => URL.createObjectURL(b));
  }
  p.catch(() => cache.delete(key));
  cache.set(key, p);
  while (cache.size > 40) { // forget the oldest audio (blob urls free their memory)
    const [k, old] = cache.entries().next().value;
    cache.delete(k);
    old.then((u) => { if (u.startsWith('blob:')) setTimeout(() => URL.revokeObjectURL(u), 60_000); }).catch(() => {});
  }
  return p;
}

function play(url, my) {
  return new Promise((resolve) => {
    if (my !== token) { resolve(true); return; }
    audio = audio || new Audio();
    audio.onended = () => resolve(true);
    audio.onerror = () => resolve(false);
    audio.src = url;
    audio.play().catch(() => resolve(false));
  });
}

// ---------- the device's own voice (fallback) ----------
// Browsers load their voice list late, and phones almost never have an Uzbek voice: a request for
// "uz-UZ" with no such voice is simply silent on many phones. So wait for the list, then take the
// closest voice there is (Turkish reads Latin Uzbek reasonably), and at worst any voice at all.
function deviceVoices() {
  return new Promise((resolve) => {
    const now = speechSynthesis.getVoices();
    if (now.length) { resolve(now); return; }
    const done = () => { clearTimeout(timer); resolve(speechSynthesis.getVoices()); };
    const timer = setTimeout(done, 1500);
    speechSynthesis.addEventListener?.('voiceschanged', done, { once: true });
  });
}
function deviceVoice(voices, lang) {
  const by = (code) => voices.find((v) => (v.lang || '').toLowerCase().replace('_', '-').startsWith(code));
  return by(SPEECH_LANG[lang].slice(0, 2))
    || (lang === 'uz' ? by('tr') || by('az') || by('kk') : null)
    || voices.find((v) => v.default) || voices[0] || null;
}
async function deviceSpeak(chunks, lang, my, onChunk, offset) {
  if (native?.speak) { onChunk?.(offset); native.speak(chunks.join(' ').slice(0, 3900), SPEECH_LANG[lang]); return true; }
  if (!window.speechSynthesis) return false;
  const voice = deviceVoice(await deviceVoices(), lang);
  if (my !== token) return true;
  return new Promise((resolve) => {
    let i = 0;
    const next = () => {
      if (my !== token || i >= chunks.length) { resolve(true); return; }
      onChunk?.(offset + i);
      const u = new SpeechSynthesisUtterance(chunks[i++]);
      if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = SPEECH_LANG[lang];
      u.rate = 0.98;
      u.onend = next; u.onerror = next;
      speechSynthesis.speak(u);
    };
    speechSynthesis.cancel();
    next();
  });
}

/**
 * Speak text (a string, or chunks already split). Resolves when finished or stopped.
 * hooks.onChunk(i, chunks) fires as each chunk starts; hooks.onStart() when sound begins.
 * Returns { ok, device } — device: true when the fallback voice was used.
 */
export async function say(text, lang = 'uz', { onChunk, onStart, onDevice } = {}) {
  stopVoice();
  // still inside the tap: Safari only lets an audio element play later if it played during a tap
  if (!audio) unlockAudio();
  const my = ++token;
  const chunks = Array.isArray(text) ? text : splitSpeech(text);
  if (!chunks.length) return { ok: true };
  let started = false;
  const begin = () => { if (!started) { started = true; onStart?.(); } };
  let next = fetchVoice(chunks[0], lang);
  for (let i = 0; i < chunks.length; i++) {
    let url;
    try { url = await next; } catch {
      if (my !== token) return { ok: true };
      begin(); onDevice?.();
      const ok = await deviceSpeak(chunks.slice(i), lang, my, (k) => onChunk?.(k, chunks), i);
      return { ok, device: true };
    }
    if (my !== token) return { ok: true };
    if (i + 1 < chunks.length) { next = fetchVoice(chunks[i + 1], lang); next.catch(() => {}); }
    begin();
    onChunk?.(i, chunks);
    const ok = await play(url, my);
    if (my !== token) return { ok: true };
    if (!ok) { onDevice?.(); const r = await deviceSpeak(chunks.slice(i), lang, my, (k) => onChunk?.(k, chunks), i); return { ok: r, device: true }; }
  }
  return { ok: true };
}

export function stopVoice() {
  token++;
  if (audio) { audio.onended = audio.onerror = null; audio.pause(); }
  window.speechSynthesis?.cancel();
  native?.stopSpeaking?.();
}

export const isSpeaking = () => !!(audio && !audio.paused && !audio.ended);

// a tap unlocks audio on browsers that block sound until the user interacts (robot screen)
export function unlockAudio() {
  audio = audio || new Audio();
  audio.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAwF0AAIC7AAACABAAZGF0YQAAAAA=';
  audio.play().catch(() => {});
}
