// Builds public/presentation.html — one self-contained file — from presentation/deck.html.
// It inlines the mascot SVGs (public/js/mascot.js), the app screenshots (presentation/img/*.jpg)
// and Uzbek texts from public/js/i18n.js, so the deck also works offline or as a single upload.
//
//   node scripts/build-presentation.mjs                      # live links = the site it is opened from
//   node scripts/build-presentation.mjs --url https://...    # bake in a public demo address (QR code)
//
// Placeholders in deck.html: {{MASCOT mood size [float] [notablet] [nowave]}}, {{LOGO size}},
// {{IMG name}}, {{T i18n.key}}, {{URL}}
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const { mascot, logoMark } = await import(pathToFileURL(path.join(root, 'public/js/mascot.js')).href);
const { DICT } = await import(pathToFileURL(path.join(root, 'public/js/i18n.js')).href);

const i = process.argv.indexOf('--url');
const url = i > 0 ? (process.argv[i + 1] || '').replace(/\/+$/, '') : '';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const src = readFileSync(path.join(root, 'presentation/deck.html'), 'utf8');
const html = src.replace(/\{\{([A-Z]+)(?: ([^}]*))?\}\}/g, (m, kind, arg = '') => {
  const a = arg.trim().split(/\s+/);
  switch (kind) {
    case 'MASCOT': return mascot({ mood: a[0], size: Number(a[1]) || 200, float: a.includes('float'), tablet: !a.includes('notablet'), wave: !a.includes('nowave') });
    case 'LOGO': return logoMark(Number(a[0]) || 32);
    case 'IMG': return 'data:image/jpeg;base64,' + readFileSync(path.join(root, 'presentation/img', a[0] + '.jpg')).toString('base64');
    case 'T': {
      const v = DICT.uz[a[0]];
      if (v == null) throw new Error('No Uzbek text for ' + a[0]);
      return esc(v.replace(/<[^>]+>/g, ''));
    }
    case 'URL': return esc(url);
    default: return m;
  }
});
writeFileSync(path.join(root, 'public/presentation.html'), html);
console.log(`public/presentation.html  ${Math.round(html.length / 1024)} KB${url ? '  (demo: ' + url + ')' : ''}`);
