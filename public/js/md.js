// Tiny, safe markdown renderer for AI answers (escapes HTML first).
import { esc } from './core.js';

// The prompts ask for plain-text maths, but models still slip into LaTeX now and then:
// turn short inline $…$ / \( … \) into readable text (x², √, ×, a/b). "$5 and $10" is left alone.
const TEX = [
  [/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, '($1)/($2)'], [/\\sqrt\{([^{}]*)\}/g, '√($1)'], [/\\(times)\b/g, '×'], [/\\(cdot)\b/g, '·'],
  [/\\(div)\b/g, '÷'], [/\\(pm)\b/g, '±'], [/\\(le|leq)\b/g, '≤'], [/\\(ge|geq)\b/g, '≥'], [/\\(neq|ne)\b/g, '≠'], [/\\(pi)\b/g, 'π'],
  [/\\(approx)\b/g, '≈'], [/\\(infty)\b/g, '∞'], [/\\(alpha)\b/g, 'α'], [/\\(beta)\b/g, 'β'], [/\\(Delta)\b/g, 'Δ'], [/\\(circ)\b/g, '°'],
  [/\^\{?2\}?/g, '²'], [/\^\{?3\}?/g, '³'], [/\\text\{([^{}]*)\}/g, '$1'], [/\\[,;!]|\\(left|right)\b/g, ''], [/[{}]/g, ''],
];
const texToText = (s) => TEX.reduce((acc, [re, to]) => acc.replace(re, to), s).replace(/\\/g, '').replace(/\s{2,}/g, ' ').trim();
const plainMath = (s) => s
  .replace(/\$\$([^$]{1,200})\$\$/g, (_, m) => texToText(m))
  .replace(/\\\((.{1,120}?)\\\)/g, (_, m) => texToText(m))
  .replace(/\$(?=\S)([^$\n]{1,80}?)(?<=\S)\$(?!\d)/g, (_, m) => texToText(m));

function inline(s) {
  return plainMath(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener" class="link">$1</a>');
}

export function md(src) {
  const lines = esc(src || '').replace(/\r/g, '').split('\n');
  const out = [];
  let list = null, para = [], code = null, table = null;
  const flushPara = () => { if (para.length) { out.push(`<p>${inline(para.join('<br>'))}</p>`); para = []; } };
  const flushList = () => { if (list) { out.push(`<${list.type}>${list.items.map((i) => `<li>${inline(i)}</li>`).join('')}</${list.type}>`); list = null; } };
  const flushTable = () => {
    if (!table) return;
    const rows = table.filter((r) => !/^\s*\|?\s*:?-{2,}/.test(r));
    const cells = (r) => r.replace(/^\s*\||\|\s*$/g, '').split('|').map((c) => inline(c.trim()));
    const [head, ...body] = rows;
    out.push(`<table><thead><tr>${cells(head).map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${body.map((r) => `<tr>${cells(r).map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
    table = null;
  };
  const flushAll = () => { flushPara(); flushList(); flushTable(); };

  for (const line of lines) {
    if (code !== null) {
      if (/^```/.test(line)) { out.push(`<pre><code>${code.join('\n')}</code></pre>`); code = null; } else code.push(line);
      continue;
    }
    if (/^```/.test(line)) { flushAll(); code = []; continue; }
    if (/^\s*\|.*\|\s*$/.test(line)) { flushPara(); flushList(); (table = table || []).push(line); continue; } else flushTable();
    let m;
    if ((m = line.match(/^(#{1,4})\s+(.*)/))) { flushAll(); out.push(`<h${Math.min(4, m[1].length + 1)}>${inline(m[2])}</h${Math.min(4, m[1].length + 1)}>`); continue; }
    if ((m = line.match(/^\s*[-*•]\s+(.*)/))) { flushPara(); if (list?.type !== 'ul') { flushList(); list = { type: 'ul', items: [] }; } list.items.push(m[1]); continue; }
    if ((m = line.match(/^\s*\d+[.)]\s+(.*)/))) { flushPara(); if (list?.type !== 'ol') { flushList(); list = { type: 'ol', items: [] }; } list.items.push(m[1]); continue; }
    if ((m = line.match(/^&gt;\s?(.*)/))) { flushAll(); out.push(`<blockquote>${inline(m[1])}</blockquote>`); continue; }
    if (!line.trim()) { flushPara(); flushList(); continue; }
    flushList(); para.push(line);
  }
  if (code !== null) out.push(`<pre><code>${code.join('\n')}</code></pre>`);
  flushAll();
  return out.join('');
}
