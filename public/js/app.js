// App shell: router, navigation, top bar, search, onboarding.
import { state, save, t, setLang, setTheme, applyTheme, applyI18n, esc, initials, initTooltips, registerSW, LANGS, resolvedTheme, L } from './core.js';
import { icon } from './icons.js';
import { mascot, logoMark } from './mascot.js';
import { unreadNews, homework, subjectStats, level } from './records.js';
import * as student from './student.js';
import * as staff from './staff.js';
import * as shared from './shared.js';
import { aiPage } from './aipage.js';

const ROUTES = {
  student: { home: student.home, diary: student.diary, ai: aiPage, learn: student.learn, stats: student.stats },
  teacher: { home: staff.teacherHome, class: staff.teacherClass, ai: aiPage, tools: staff.teacherTools },
  admin: { home: staff.adminHome, school: staff.adminSchool, ai: aiPage, announce: staff.adminAnnounce },
};
const COMMON = { profile: shared.profile, news: shared.news, emaktab: shared.emaktab, robot: shared.robot };
const ICONS = { home: 'home', diary: 'book', ai: 'sparkle', learn: 'target', stats: 'chart', class: 'users', tools: 'wand', school: 'building', announce: 'megaphone', emaktab: 'link', robot: 'robot', news: 'news', profile: 'user' };
const BOTTOM = { student: ['home', 'diary', 'ai', 'learn', 'profile'], teacher: ['home', 'class', 'ai', 'tools', 'profile'], admin: ['home', 'school', 'ai', 'announce', 'profile'] };
const MORE = ['emaktab', 'robot', 'news', 'profile'];

const app = document.getElementById('app');
let cleanup = null;

export function go(route, params) {
  const q = params ? '?' + new URLSearchParams(params) : '';
  const target = `#/${route}${q}`;
  if (location.hash === target) render(); else location.hash = target;
}
function current() {
  const [path, query] = location.hash.replace(/^#\/?/, '').split('?');
  return { route: path || 'home', params: new URLSearchParams(query || '') };
}

// ---------- onboarding ----------
function onboarding() {
  const role = state._pickRole || 'student';
  app.innerHTML = `
  <div class="onboard">
    <div class="onboard-card">
      <div class="onboard-art">${mascot({ size: 190, float: true })}<div class="onboard-bubble">${esc(t('onb.bubble'))}</div></div>
      <div class="onboard-form">
        <div class="brand-row">${logoMark(36)}<b>School Assistant <span>AI</span></b></div>
        <h1>${esc(t('onb.title'))}</h1>
        <p class="muted">${esc(t('onb.sub'))}</p>
        <div class="onb-row">
          <div class="segmented" role="group" aria-label="${esc(t('settings.lang'))}">${LANGS.map(([c, n]) => `<button data-lang="${c}" class="${state.lang === c ? 'active' : ''}">${n}</button>`).join('')}</div>
          <div class="segmented" role="group" aria-label="${esc(t('settings.theme'))}">
            <button data-theme-set="light" class="${state.theme === 'light' ? 'active' : ''}" aria-label="${esc(t('theme.light'))}">${icon('sun', 's')}</button>
            <button data-theme-set="dark" class="${state.theme === 'dark' ? 'active' : ''}" aria-label="${esc(t('theme.dark'))}">${icon('moon', 's')}</button>
            <button data-theme-set="system" class="${state.theme === 'system' ? 'active' : ''}" aria-label="${esc(t('theme.system'))}">${icon('monitor', 's')}</button>
          </div>
        </div>
        <div class="field"><span>${esc(t('onb.role'))}</span>
          <div class="role-grid">${[['student', 'graduation'], ['teacher', 'bookOpen'], ['admin', 'building']].map(([r, ic]) => `
            <button class="role-card ${role === r ? 'active' : ''}" data-role="${r}" aria-pressed="${role === r}">${icon(ic, 'l')}<b>${esc(t('role.' + r))}</b><small>${esc(t('role.' + r + '.d'))}</small></button>`).join('')}
          </div>
        </div>
        <label class="field"><span>${esc(t('onb.name'))}</span><input class="input" id="onbName" value="${esc(state.name || (role === 'student' ? 'Samira Azizova' : role === 'teacher' ? 'Dilnoza Karimova' : 'Rustam Sobirov'))}" maxlength="40" autocomplete="name"></label>
        <button class="btn btn-primary btn-lg btn-block" id="onbGo">${esc(t('onb.start'))} ${icon('arrowR')}</button>
        <p class="faint small-note">${icon('shield', 's')} ${esc(t('onb.note'))}</p>
      </div>
    </div>
  </div>`;
  app.querySelectorAll('[data-role]').forEach((b) => b.addEventListener('click', () => {
    const typed = app.querySelector('#onbName').value;
    state._pickRole = b.dataset.role;
    const defaults = ['Samira Azizova', 'Dilnoza Karimova', 'Rustam Sobirov'];
    if (defaults.includes(typed)) state.name = '';
    else state.name = typed;
    onboarding();
  }));
  app.querySelector('#onbGo').addEventListener('click', () => {
    state.name = app.querySelector('#onbName').value.trim() || 'Samira Azizova';
    state.role = state._pickRole || 'student';
    delete state._pickRole; // temporary onboarding choice, never persisted
    save();
    location.hash = '#/home';
    render();
  });
}

// ---------- shell ----------
function navItem(r, cls = 'nav-item') {
  const badge = r === 'news' && unreadNews() ? `<span class="nav-badge">${unreadNews()}</span>` : r === 'ai' ? '<span class="nav-pill">AI</span>' : '';
  return `<a class="${cls}" href="#/${r}" data-route="${r}">${icon(ICONS[r])}<span>${esc(t('nav.' + r))}</span>${badge}</a>`;
}

function shell() {
  const role = state.role;
  const main = Object.keys(ROUTES[role]);
  const lv = level();
  app.innerHTML = `
  <div class="shell">
    <aside class="side" id="side">
      <a class="brand" href="./" title="${esc(t('nav.website'))}">${logoMark(36)}<span><b>School Assistant</b><small>AI · ${esc(t('brand.tag'))}</small></span></a>
      <div class="side-school"><span class="school-dot">M</span><span><b>Mehr maktabi</b><small>${esc(t('role.' + role))}</small></span></div>
      <nav class="side-nav" aria-label="${esc(t('nav.main'))}">${main.map((r) => navItem(r)).join('')}</nav>
      <div class="side-label">${esc(t('nav.more'))}</div>
      <nav class="side-nav">${MORE.map((r) => navItem(r)).join('')}</nav>
      <div class="side-foot">
        ${role === 'student' ? `<a class="streak-card" href="#/learn">${icon('flame', 'l')}<span><b>${esc(t('streak.days', { n: state.streak }))}</b><small>${esc(t('streak.keep'))}</small></span><span class="lvl">Lv ${lv.level}</span></a>` : `<a class="streak-card" href="#/robot">${icon('robot', 'l')}<span><b>School Assistant Mini</b><small>${esc(t('robot.side'))}</small></span></a>`}
        <a class="side-user" href="#/profile"><span class="avatar sm">${esc(initials(state.name))}</span><span><b>${esc(state.name)}</b><small>${esc(role === 'student' ? '11 «A»' : t('role.' + role))}</small></span>${icon('chevR', 's')}</a>
      </div>
    </aside>
    <div class="side-scrim" id="scrim"></div>
    <div class="main">
      <header class="top">
        <button class="icon-btn only-mobile" id="menuBtn" aria-label="${esc(t('nav.menu'))}">${icon('menu')}</button>
        <a class="top-user only-mobile" href="#/profile"><span class="avatar sm">${esc(initials(state.name))}</span><span><b>${esc(state.name.split(' ')[0])}</b><small>${esc(role === 'student' ? '11 «A» · Mehr' : t('role.' + role))}</small></span></a>
        <div class="search" id="search">
          ${icon('search', 's')}
          <input id="searchInput" type="search" placeholder="${esc(t('search.ph'))}" autocomplete="off" aria-label="${esc(t('search.ph'))}">
          <kbd class="only-desktop">/</kbd>
          <div class="search-pop" id="searchPop" hidden></div>
        </div>
        <div class="top-actions">
          ${role === 'student' ? `<button class="pro-chip ${state.pro ? 'on' : ''}" data-pro>${icon('crown', 's')}<span>${state.pro ? 'Pro' : esc(t('pro.short'))}</span></button>` : ''}
          <div class="lang-wrap only-desktop">
            <button class="icon-btn lang-btn" id="langBtn" aria-haspopup="menu" aria-label="${esc(t('settings.lang'))}">${icon('globe', 's')}<span>${state.lang.toUpperCase()}</span></button>
            <div class="menu" id="langMenu" role="menu" hidden>${LANGS.map(([c, n, s]) => `<button role="menuitemradio" aria-checked="${state.lang === c}" data-lang="${c}"><span class="menu-code">${s}</span>${n}${state.lang === c ? icon('check', 's') : ''}</button>`).join('')}</div>
          </div>
          <button class="icon-btn" id="themeBtn" aria-label="${esc(t('settings.theme'))}" data-tip="${esc(t('settings.theme'))}">${icon(resolvedTheme() === 'dark' ? 'sun' : 'moon')}</button>
          <a class="icon-btn" href="#/news" aria-label="${esc(t('nav.news'))}">${icon('bell')}${unreadNews() ? '<i class="dot"></i>' : ''}</a>
          <a class="avatar sm only-desktop" href="#/profile" aria-label="${esc(t('nav.profile'))}">${esc(initials(state.name))}</a>
        </div>
      </header>
      <main id="view" class="view" tabindex="-1"></main>
    </div>
    <nav class="bottom-nav" aria-label="${esc(t('nav.main'))}">
      ${BOTTOM[role].map((r) => r === 'ai'
        ? `<a class="bn-ai" href="#/ai" data-route="ai" aria-label="${esc(t('nav.ai'))}"><span class="bn-ai-btn">${mascotMini()}</span><small>${esc(t('nav.aiShort'))}</small></a>`
        : `<a class="bn" href="#/${r}" data-route="${r}">${icon(ICONS[r])}<small>${esc(t('nav.' + r))}</small></a>`).join('')}
    </nav>
  </div>`;
  bindShell();
}
const mascotMini = () => `<svg viewBox="0 0 48 48" width="34" height="34" aria-hidden="true"><path d="M5 25C5 14 13 7 24 7s19 7 19 18c0 2-1.4 3-3.2 3H8.2C6.4 28 5 27 5 25Z" fill="#fff"/><g fill="#e5262e"><ellipse cx="24" cy="13" rx="3.4" ry="2.2"/><ellipse cx="14" cy="19" rx="2.6" ry="2"/><ellipse cx="34" cy="19" rx="2.6" ry="2"/></g><path d="M17 29h14l-1.3 11a2 2 0 0 1-2 1.8h-7.4a2 2 0 0 1-2-1.8z" fill="#fff" opacity=".9"/></svg>`;

function bindShell() {
  const side = app.querySelector('#side'), scrim = app.querySelector('#scrim');
  const closeSide = () => { side.classList.remove('open'); scrim.classList.remove('open'); };
  app.querySelector('#menuBtn').addEventListener('click', () => { side.classList.add('open'); scrim.classList.add('open'); });
  scrim.addEventListener('click', closeSide);
  side.addEventListener('click', (e) => { if (e.target.closest('a')) closeSide(); });

  const langBtn = app.querySelector('#langBtn'), langMenu = app.querySelector('#langMenu');
  langBtn?.addEventListener('click', (e) => { e.stopPropagation(); langMenu.hidden = !langMenu.hidden; });
  // closing the menu on outside clicks is handled by the single global click handler below

  app.querySelector('#themeBtn').addEventListener('click', () => setTheme(resolvedTheme() === 'dark' ? 'light' : 'dark'));

  // search
  const input = app.querySelector('#searchInput'), pop = app.querySelector('#searchPop');
  input.addEventListener('input', () => renderSearch(input.value, pop));
  input.addEventListener('focus', () => renderSearch(input.value, pop));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && input.value.trim()) { pop.hidden = true; go('ai', { q: input.value.trim() }); input.value = ''; input.blur(); }
    if (e.key === 'Escape') { pop.hidden = true; input.blur(); }
  });
  input.addEventListener('blur', () => setTimeout(() => { pop.hidden = true; }, 150));
}

function renderSearch(q, pop) {
  q = q.trim().toLowerCase();
  const routes = [...Object.keys(ROUTES[state.role]), ...MORE];
  const items = [];
  for (const r of routes) { const label = t('nav.' + r); if (!q || label.toLowerCase().includes(q)) items.push({ ic: ICONS[r], label, sub: t('search.page'), href: `#/${r}` }); }
  if (state.role === 'student' && q) {
    for (const s of subjectStats()) { const label = t('subj.' + s.id); if (label.toLowerCase().includes(q)) items.push({ ic: 'chart', label, sub: `${t('stats.avg')}: ${s.avg.toFixed(2)}`, href: '#/stats' }); }
    for (const h of homework()) { const label = L(h.text); if (label.toLowerCase().includes(q)) items.push({ ic: 'book', label, sub: t('subj.' + h.subject), href: '#/diary' }); }
  }
  const list = items.slice(0, 7);
  pop.innerHTML = `${list.map((i) => `<a class="sr" href="${i.href}">${icon(i.ic, 's')}<span><b>${esc(i.label)}</b><small>${esc(i.sub)}</small></span></a>`).join('')}
    ${q ? `<a class="sr sr-ai" href="#/ai?q=${encodeURIComponent(q)}">${icon('sparkle', 's')}<span><b>${esc(t('search.ask'))}</b><small>“${esc(q)}”</small></span><kbd>Enter</kbd></a>` : ''}`;
  pop.hidden = false;
}

// ---------- render ----------
export function render() {
  // a page that fails to clean up or to draw must never stop navigation: show the error instead
  try { cleanup?.(); } catch (err) { console.error(err); }
  cleanup = null;
  applyTheme();
  if (!state.role) { onboarding(); return; }
  const { route, params } = current();
  const table = { ...ROUTES[state.role], ...COMMON };
  const view = table[route] ? route : 'home';
  // remember what the shell was built for. Not data-lang: the global click handler treats any
  // [data-lang] ancestor as a language button, so that name would turn every click into a re-render.
  if (!app.querySelector('.shell') || app.dataset.shellLang !== state.lang || app.dataset.shellRole !== state.role) {
    shell(); app.dataset.shellLang = state.lang; app.dataset.shellRole = state.role;
  }
  refreshChrome();
  app.querySelectorAll('[data-route]').forEach((a) => {
    const on = a.dataset.route === view;
    a.classList.toggle('active', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  document.body.dataset.view = view;
  document.title = `${t('nav.' + view)} · School Assistant AI`;
  const el = app.querySelector('#view');
  el.classList.remove('enter'); void el.offsetWidth; el.classList.add('enter');
  try {
    cleanup = table[view](el, params) || null;
  } catch (err) {
    console.error(err);
    el.innerHTML = `<div class="card page-error">${mascot({ size: 110, mood: 'think', tablet: false, wave: false })}
      <h2>${esc(t('err.page'))}</h2><p class="muted">${esc(err && err.message ? err.message : String(err))}</p>
      <a class="btn btn-primary" href="#/home">${esc(t('nav.home'))}</a></div>`;
  }
  applyI18n(el);
  window.scrollTo({ top: 0 });
}

// small things that change without a full shell rebuild
export function refreshChrome() {
  const bell = app.querySelector('.top-actions a[href="#/news"]');
  if (bell) bell.innerHTML = icon('bell') + (unreadNews() ? '<i class="dot"></i>' : '');
  const sc = app.querySelector('.streak-card[href="#/learn"]');
  if (sc) sc.innerHTML = `${icon('flame', 'l')}<span><b>${esc(t('streak.days', { n: state.streak }))}</b><small>${esc(t('streak.keep'))}</small></span><span class="lvl">Lv ${level().level}</span>`;
  const nb = app.querySelector('.side-nav [data-route="news"]');
  if (nb) nb.outerHTML = navItem('news');
  const tb = app.querySelector('#themeBtn');
  if (tb) tb.innerHTML = icon(resolvedTheme() === 'dark' ? 'sun' : 'moon');
  const pro = app.querySelector('[data-pro]');
  if (pro) { pro.classList.toggle('on', state.pro); pro.querySelector('span').textContent = state.pro ? 'Pro' : t('pro.short'); }
}

// ---------- global events ----------
document.addEventListener('click', (e) => {
  const menu = app.querySelector('#langMenu'); if (menu) menu.hidden = true;
  const lang = e.target.closest('[data-lang]');
  if (lang) { setLang(lang.dataset.lang); render(); return; }
  const th = e.target.closest('[data-theme-set]');
  if (th) { setTheme(th.dataset.themeSet); if (!state.role) onboarding(); else render(); return; }
  const g = e.target.closest('[data-go]');
  if (g) { e.preventDefault(); const [r, q] = g.dataset.go.split('?'); go(r, q ? Object.fromEntries(new URLSearchParams(q)) : undefined); return; }
  if (e.target.closest('[data-pro]')) shared.proModal();
});
document.addEventListener('keydown', (e) => {
  if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) { e.preventDefault(); app.querySelector('#searchInput')?.focus(); }
});
// Android back button (the APK calls this first): close whatever is open on top before leaving the page
window.__saBack = () => {
  const close = document.querySelector('.modal-backdrop:last-of-type [data-close]');
  if (close) { close.click(); return true; }
  const side = app.querySelector('#side.open');
  if (side) { side.classList.remove('open'); app.querySelector('#scrim')?.classList.remove('open'); return true; }
  const drawer = app.querySelector('.ai-left.open');
  if (drawer) { drawer.classList.remove('open'); return true; }
  const pop = app.querySelector('#searchPop:not([hidden])');
  if (pop) { pop.hidden = true; return true; }
  return false;
};
// phone keyboard: hide the bottom bar while typing so the field and the chat keep their room.
// Removal waits a moment: dropping the class during the tap on "send" would move the button under the finger.
const isTyping = (n) => n && (n.tagName === 'TEXTAREA' || (n.tagName === 'INPUT' && !/^(checkbox|radio|range|button|submit|file|color)$/.test(n.type)) || n.isContentEditable);
const narrow = matchMedia('(max-width: 960px)');
document.addEventListener('focusin', (e) => { if (narrow.matches && isTyping(e.target)) document.body.classList.add('kb'); });
document.addEventListener('focusout', () => setTimeout(() => { if (!isTyping(document.activeElement)) document.body.classList.remove('kb'); }, 300));
document.addEventListener('themechange', () => refreshChrome());
document.addEventListener('statechange', () => refreshChrome());
window.addEventListener('hashchange', render);

applyTheme();
initTooltips();
registerSW();
render();
