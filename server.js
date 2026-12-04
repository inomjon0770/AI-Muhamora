// School Assistant AI — local server (no dependencies, Node 20.12+)
// - serves the website (/), the app (/app) and the robot screen (/robot)
// - /api/chat     : proxies AI requests to Google Gemini (key stays on the server)
// - /api/robot/*  : live link between the app and the robot with a screen
// - /api/emaktab/*: eMaktab connection status
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const ENV_FILE = path.join(ROOT, '.env');
if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const AI_KEY = (process.env.GEMINI_API_KEY || '').trim();
const MODELS = [...new Set([process.env.GEMINI_MODEL, 'gemini-2.5-flash', 'gemini-flash-latest'].filter(Boolean))];
const PUBLIC = path.join(ROOT, 'public');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.csv': 'text/csv; charset=utf-8',
  '.apk': 'application/vnd.android.package-archive',
  '.txt': 'text/plain; charset=utf-8',
};
const PAGES = { '/': 'index.html', '/app': 'app.html', '/robot': 'robot.html', '/presentation': 'presentation.html' };

// ---------- helpers ----------
const sendJson = (res, status, obj) => {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(obj));
};
class HttpError extends Error { constructor(status, code, message) { super(message || code); this.status = status; this.code = code; } }

async function readJson(req, limit = 256 * 1024) {
  let size = 0; const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new HttpError(413, 'TOO_LARGE');
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw new HttpError(400, 'BAD_JSON'); }
}

// very small per-IP rate limit for AI calls
const hits = new Map();
function rateLimit(ip, max = 40, windowMs = 60_000) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < windowMs);
  if (list.length >= max) throw new HttpError(429, 'RATE_LIMIT', 'Too many requests, wait a minute.');
  list.push(now); hits.set(ip, list);
}

// ---------- AI (Gemini) ----------
// Works with both key types: Gemini API keys (generativelanguage) and Vertex AI express keys.
let preferredRoute = null;
const routes = () => {
  const all = [];
  for (const provider of ['gl', 'vertex']) for (const model of MODELS) all.push({ provider, model });
  if (!preferredRoute) return all;
  return [preferredRoute, ...all.filter((r) => r.provider !== preferredRoute.provider || r.model !== preferredRoute.model)];
};

// 2.5-family models "think" before answering and those tokens count against maxOutputTokens:
// without a cap a long answer (flashcards, worksheets) can come back empty.
const THINKING_BUDGET = 1024;
const canThink = (model) => /2\.5|latest/.test(model);

async function askGemini({ system, messages, json = false, temperature = 0.7, maxTokens = 8192 }) {
  if (!AI_KEY) throw new HttpError(503, 'AI_NOT_CONFIGURED', 'Set GEMINI_API_KEY in .env');
  const contents = (messages || [])
    .filter((m) => m && typeof m.content === 'string' && m.content.trim())
    .slice(-24)
    .map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content.slice(0, 16000) }] }));
  if (!contents.length) throw new HttpError(400, 'EMPTY');
  const body = {
    contents,
    generationConfig: { temperature, maxOutputTokens: maxTokens, ...(json ? { responseMimeType: 'application/json' } : {}) },
  };
  if (system) body.systemInstruction = { parts: [{ text: String(system).slice(0, 20000) }] };

  // A failure is "real" (overloaded, quota, timeout) or "config" (this key/model can't use this
  // route: 400/401/403/404). A config error from a fallback route must not hide the real one,
  // e.g. Google being briefly overloaded must not be reported as "Vertex API not enabled".
  let last = null;
  const remember = (err) => { if (!last || last.config || !err.config) last = err; };
  for (const route of routes()) {
    const url = route.provider === 'gl'
      ? `https://generativelanguage.googleapis.com/v1beta/models/${route.model}:generateContent`
      : `https://aiplatform.googleapis.com/v1/publishers/google/models/${route.model}:generateContent`;
    const payload = JSON.stringify(canThink(route.model)
      ? { ...body, generationConfig: { ...body.generationConfig, thinkingConfig: { thinkingBudget: THINKING_BUDGET } } }
      : body);
    for (let attempt = 0; attempt < 2; attempt++) { // one retry for a busy (500/503) answer
      let r, data;
      try {
        r = await fetch(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-goog-api-key': AI_KEY },
          body: payload,
          signal: AbortSignal.timeout(60_000),
        });
        data = await r.json().catch(() => ({}));
      } catch (err) {
        remember({ status: 504, message: err.name === 'TimeoutError' ? 'AI timeout' : 'Network error: ' + err.message });
        break;
      }
      if (r.ok) {
        const cand = data.candidates?.[0];
        const text = (cand?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join('').trim();
        preferredRoute = route;
        if (!text) throw new HttpError(422, 'AI_EMPTY', cand?.finishReason === 'SAFETY' ? 'Blocked by safety filter' : 'Empty answer');
        return text;
      }
      const message = data.error?.message || r.statusText;
      console.warn(`  AI ${route.provider}/${route.model}: ${r.status} ${String(message).slice(0, 120)}`);
      remember({ status: r.status, message, config: [400, 401, 403, 404].includes(r.status) });
      if (r.status === 429) throw new HttpError(429, 'RATE_LIMIT', message); // quota: no point trying more routes
      if ((r.status === 500 || r.status === 503) && attempt === 0) { await new Promise((ok) => setTimeout(ok, 1200)); continue; }
      break;
    }
  }
  throw new HttpError(502, 'AI_ERROR', last?.message || 'AI request failed');
}

// ---------- Muhomor's voice (Gemini TTS) ----------
// Phones and PCs rarely have an Uzbek voice (the old fallback was Turkish), so Muhomor speaks with
// Gemini's speech models: native-sounding Uzbek, Russian and English on the same free key.
// Each model has its own free quota, so a 429 just moves on to the next one.
const TTS_MODELS = ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts', 'gemini-2.5-flash-preview-tts', 'gemini-3.1-flash-tts-preview'];
const TTS_VOICE = 'Charon';
// The text goes in as it is: tested, any style instruction in front of it made the models read the
// instruction aloud (English) or add long pauses (Uzbek, Russian). The language is detected itself.
const ttsCache = new Map(); // "lang|text" -> wav Buffer (most recent last)
let ttsModelAt = 0; // index of the last model that worked
// The free tier allows about 10 voice requests a day per model. A model that answered 429 is
// skipped until Google says it resets (RetryInfo), so no one waits ~6 s for a known "no".
const ttsBlockedUntil = new Map();
const retryMs = (data) => {
  const d = (data.error?.details || []).find((x) => x.retryDelay)?.retryDelay;
  const s = d ? parseFloat(d) : NaN;
  return Number.isFinite(s) ? Math.min(s * 1000, 6 * 3600_000) : 10 * 60_000;
};

function wavFromPcm(pcm, rate = 24000) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

async function speakGemini(text, lang) {
  if (!AI_KEY) throw new HttpError(503, 'AI_NOT_CONFIGURED', 'Set GEMINI_API_KEY in .env');
  const key = `${lang}|${text}`;
  if (ttsCache.has(key)) { const b = ttsCache.get(key); ttsCache.delete(key); ttsCache.set(key, b); return b; }
  const body = JSON.stringify({
    contents: [{ parts: [{ text }] }],
    generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: TTS_VOICE } } } },
  });
  let last = null;
  for (let k = 0; k < TTS_MODELS.length; k++) {
    const i = (ttsModelAt + k) % TTS_MODELS.length;
    if ((ttsBlockedUntil.get(TTS_MODELS[i]) || 0) > Date.now()) {
      last ||= new HttpError(429, 'RATE_LIMIT', 'Voice quota used up for today');
      continue;
    }
    let r, data;
    try {
      r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${TTS_MODELS[i]}:generateContent`, {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': AI_KEY }, body, signal: AbortSignal.timeout(45_000),
      });
      data = await r.json().catch(() => ({}));
    } catch (err) { last = new HttpError(504, 'TTS_ERROR', err.name === 'TimeoutError' ? 'Voice timeout' : 'Network error: ' + err.message); continue; }
    const part = r.ok && data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
    if (!part) {
      const message = data.error?.message || (r.ok ? 'No audio' : r.statusText);
      console.warn(`  Voice ${TTS_MODELS[i]}: ${r.status} ${String(message).slice(0, 100)}`);
      if (r.status === 429) ttsBlockedUntil.set(TTS_MODELS[i], Date.now() + retryMs(data));
      last = new HttpError(r.status === 429 ? 429 : 502, r.status === 429 ? 'RATE_LIMIT' : 'TTS_ERROR', message);
      continue;
    }
    ttsModelAt = i;
    const raw = Buffer.from(part.inlineData.data, 'base64');
    const mime = String(part.inlineData.mimeType || '');
    const wav = /wav/i.test(mime) ? raw : wavFromPcm(raw, Number(mime.match(/rate=(\d+)/)?.[1]) || 24000);
    ttsCache.set(key, wav);
    while (ttsCache.size > 80) ttsCache.delete(ttsCache.keys().next().value);
    return wav;
  }
  throw last || new HttpError(502, 'TTS_ERROR', 'Voice failed');
}

// ---------- Robot link ----------
// The robot's screen opens /robot?code=XXXXXX (keeps an SSE stream open).
// A microcontroller (ESP32/Arduino with Wi-Fi) can poll GET /api/robot/CODE/poll for movement commands.
const robots = new Map();
const CODE_RE = /^[A-Z0-9]{4,8}$/;
const SCREEN_TYPES = new Set(['say', 'lecture', 'announce', 'face', 'stop', 'answer', 'question', 'clear', 'ping']);
const MOVE_TYPES = new Set(['move', 'follow_line', 'goto_room', 'halt']);

function robotFor(code) {
  code = String(code || '').toUpperCase();
  if (!CODE_RE.test(code)) throw new HttpError(400, 'BAD_CODE');
  if (!robots.has(code)) robots.set(code, { code, clients: new Set(), queue: [], screen: {}, hwSeen: 0, screenSeen: 0, log: [] });
  return robots.get(code);
}
function broadcast(rb, cmd) {
  const line = `data: ${JSON.stringify(cmd)}\n\n`;
  for (const res of rb.clients) res.write(line);
  rb.log.unshift({ type: cmd.type, text: (cmd.text || cmd.direction || cmd.room || cmd.mood || '').toString().slice(0, 120), at: cmd.at });
  rb.log.length = Math.min(rb.log.length, 20);
}
setInterval(() => { for (const rb of robots.values()) for (const res of rb.clients) res.write(': ping\n\n'); }, 20_000).unref();

async function handleRobot(req, res, code, action) {
  const rb = robotFor(code);
  if (action === 'stream' && req.method === 'GET') {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
    res.write(`data: ${JSON.stringify({ type: 'hello', code: rb.code })}\n\n`);
    rb.clients.add(res); rb.screenSeen = Date.now();
    req.on('close', () => { rb.clients.delete(res); rb.screenSeen = Date.now(); });
    return;
  }
  if (action === 'command' && req.method === 'POST') {
    const b = await readJson(req);
    const type = String(b.type || '');
    if (!SCREEN_TYPES.has(type) && !MOVE_TYPES.has(type)) throw new HttpError(400, 'BAD_TYPE');
    const cmd = {
      id: crypto.randomUUID(), type, at: Date.now(),
      text: typeof b.text === 'string' ? b.text.slice(0, 20000) : undefined,
      title: typeof b.title === 'string' ? b.title.slice(0, 200) : undefined,
      lang: ['uz', 'ru', 'en'].includes(b.lang) ? b.lang : 'uz',
      mood: typeof b.mood === 'string' ? b.mood.slice(0, 20) : undefined,
      direction: ['forward', 'back', 'left', 'right'].includes(b.direction) ? b.direction : undefined,
      room: typeof b.room === 'string' ? b.room.slice(0, 20) : undefined,
      on: typeof b.on === 'boolean' ? b.on : undefined,
    };
    if (MOVE_TYPES.has(type)) { rb.queue.push(cmd); if (rb.queue.length > 50) rb.queue.shift(); }
    broadcast(rb, cmd); // the screen shows movement status too
    return sendJson(res, 200, { ok: true, delivered: rb.clients.size, id: cmd.id });
  }
  if (action === 'poll' && req.method === 'GET') { // for the robot's microcontroller
    rb.hwSeen = Date.now();
    return sendJson(res, 200, { commands: rb.queue.splice(0) });
  }
  if (action === 'heartbeat' && req.method === 'POST') {
    const b = await readJson(req, 8 * 1024);
    rb.screen = { speaking: !!b.speaking, mood: String(b.mood || '').slice(0, 20), battery: Number.isFinite(b.battery) ? b.battery : null };
    rb.screenSeen = Date.now();
    return sendJson(res, 200, { ok: true });
  }
  if (action === 'status' && req.method === 'GET') {
    const now = Date.now();
    return sendJson(res, 200, {
      code: rb.code, screenOnline: rb.clients.size > 0, hardwareOnline: now - rb.hwSeen < 15_000,
      screen: rb.screen, queued: rb.queue.length, log: rb.log.slice(0, 8),
    });
  }
  if (action === 'ask' && req.method === 'POST') {
    rateLimit(req.socket.remoteAddress || 'robot');
    const b = await readJson(req);
    const question = String(b.text || '').trim().slice(0, 1000);
    if (!question) throw new HttpError(400, 'EMPTY');
    const lang = ['uz', 'ru', 'en'].includes(b.lang) ? b.lang : 'uz';
    broadcast(rb, { type: 'question', text: question, lang, at: Date.now() });
    const langName = { uz: "o'zbek (lotin)", ru: 'русский', en: 'English' }[lang];
    let text;
    try {
      text = await askGemini({
        system: `You are Muhomor, the friendly mushroom mascot of "School Assistant AI", speaking through a small school robot with a screen and a speaker. Answer in ${langName}. Your words will be read aloud: keep answers short (2-4 sentences), simple, warm, no markdown, no emoji, no lists.` + (b.context ? `\nSchool context: ${String(b.context).slice(0, 3000)}` : ''),
        messages: [{ role: 'user', content: question }],
        temperature: 0.6, maxTokens: 2048,
      });
    } catch (err) { // don't leave the robot screen stuck on "thinking"
      broadcast(rb, { type: 'clear', at: Date.now() });
      broadcast(rb, { type: 'face', mood: 'sad', at: Date.now() });
      throw err;
    }
    broadcast(rb, { type: 'answer', text, lang, at: Date.now() });
    return sendJson(res, 200, { text });
  }
  throw new HttpError(404, 'NOT_FOUND');
}

// ---------- HTTP ----------
async function serveStatic(req, res, pathname) {
  let rel = PAGES[pathname];
  if (!rel) {
    try { rel = decodeURIComponent(pathname).replace(/^\/+/, ''); } catch { throw new HttpError(400, 'BAD_PATH'); }
  }
  const file = path.normalize(path.join(PUBLIC, rel));
  if (file !== PUBLIC && !file.startsWith(PUBLIC + path.sep)) throw new HttpError(403, 'FORBIDDEN');
  let info;
  try { info = await stat(file); } catch { info = null; }
  if (!info || !info.isFile()) {
    if (!path.extname(rel)) return serveStatic(req, res, '/'); // unknown page -> website
    throw new HttpError(404, 'NOT_FOUND');
  }
  const ext = path.extname(file).toLowerCase();
  res.writeHead(200, {
    'content-type': MIME[ext] || 'application/octet-stream',
    'cache-control': ['.html', '.js', '.css', '.webmanifest'].includes(ext) ? 'no-cache' : 'public, max-age=86400',
    'x-content-type-options': 'nosniff',
  });
  res.end(await readFile(file));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname;
  try {
    if (p === '/api/health') return sendJson(res, 200, { ok: true, ai: !!AI_KEY, model: preferredRoute?.model || MODELS[0] });

    if (p === '/api/chat' && req.method === 'POST') {
      rateLimit(req.socket.remoteAddress || 'x');
      const b = await readJson(req);
      const text = await askGemini({
        system: b.system, messages: b.messages, json: !!b.json,
        temperature: typeof b.temperature === 'number' ? Math.min(Math.max(b.temperature, 0), 1.5) : 0.7,
      });
      return sendJson(res, 200, { text });
    }

    if (p === '/api/tts' && req.method === 'POST') {
      rateLimit((req.socket.remoteAddress || 'x') + '|tts', 60);
      const b = await readJson(req, 64 * 1024);
      const text = String(b.text || '').replace(/\s+/g, ' ').trim().slice(0, 1500);
      if (!text) throw new HttpError(400, 'EMPTY');
      const wav = await speakGemini(text, ['uz', 'ru', 'en'].includes(b.lang) ? b.lang : 'uz');
      res.writeHead(200, { 'content-type': 'audio/wav', 'content-length': wav.length, 'cache-control': 'no-store' });
      return res.end(wav);
    }

    if (p === '/api/emaktab/status') {
      return sendJson(res, 200, {
        officialApi: !!process.env.EMAKTAB_API_URL,
        note: process.env.EMAKTAB_API_URL ? 'Official API configured by school administrator.' : 'Official eMaktab API access has not been granted to this server yet. Use file import.',
      });
    }

    const m = p.match(/^\/api\/robot\/([^/]+)\/([a-z]+)$/i);
    if (m) {
      // the standalone Android app runs from its own origin and calls the robot link here
      res.setHeader('access-control-allow-origin', '*');
      if (req.method === 'OPTIONS') {
        res.writeHead(204, { 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' });
        return res.end();
      }
      return await handleRobot(req, res, m[1], m[2]);
    }

    if (p.startsWith('/api/')) throw new HttpError(404, 'NOT_FOUND');
    if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'METHOD');
    return await serveStatic(req, res, p);
  } catch (err) {
    const status = err instanceof HttpError ? err.status : 500;
    if (status === 500) console.error(err);
    if (!res.headersSent) sendJson(res, status, { error: err.code || 'SERVER_ERROR', message: err.message });
    else res.end();
  }
});

server.listen(PORT, HOST, () => {
  const lan = Object.values(os.networkInterfaces()).flat().find((i) => i && i.family === 'IPv4' && !i.internal)?.address;
  console.log('\n  🍄 School Assistant AI');
  console.log(`  Website : http://localhost:${PORT}`);
  console.log(`  App     : http://localhost:${PORT}/app`);
  console.log(`  Robot   : http://localhost:${PORT}/robot`);
  if (lan) console.log(`  Phone / robot on the same Wi-Fi: http://${lan}:${PORT}`);  console.log(`  AI      : ${AI_KEY ? 'key loaded (' + MODELS[0] + ')' : 'NO KEY — add GEMINI_API_KEY to .env'}\n`);
});
