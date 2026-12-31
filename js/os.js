// Test OS: a desktop like Windows 11 on top of the site. Each tab is an app: a window with its own copy of the site that only shows that tab
// (index.html?app=games, see "app" in js/prefs.js). The browser is made here and uses the links in js/links.js.
import { $, el, store } from './util.js';
import { gameNames } from './arcade.js';
import { LINKS } from './links.js';

const APPS = { main: ['Main', '🏠', '#7cc4ff,#2f6fe0'], games: ['Games', '🎮', '#ffe08a,#f09a2a'], browser: ['Browser', '🌐', '#7ff0d2,#1583d8'], tools: ['Tools', '🧮', '#a7d8ff,#3b7bd6'], proxies: ['Proxies', '🛰️', '#ffc79b,#e0672f'], ai: ['AI', '🤖', '#aef3c0,#2a9d6a'], chat: ['Chat', '💬', '#ffb9cb,#d94f83'], settings: ['Settings', '⚙️', '#d9c9ff,#7a5cd0'] };
const icon = k => { const i = el('i', { className: 'oicon', textContent: APPS[k][1] }); i.style.background = `linear-gradient(145deg,${APPS[k][2]})`; i.setAttribute('aria-hidden', 'true'); return i; };
const btn = (className, label, onclick, ...kids) => { const b = el('button', { type: 'button', className, title: label, onclick }, ...kids); b.setAttribute('aria-label', label); return b; };
const DRAW = { min: 'M2 6h8', max: 'M2.500 2.500h7v7h-7z', back: 'M2 4h6v6H2zM4 4V2h6v6H8', close: 'M2.500 2.500l7 7M9.500 2.500l-7 7' };
const svg = k => { const s = el('span', { className: 'osvg' }); s.innerHTML = `<svg viewBox="0 0 12 12" aria-hidden="true"><path d="${DRAW[k]}" fill="none" stroke="currentColor"/></svg>`; return s; };
const BAR = 48, small = () => innerWidth < 700;

let root = null, desk, dock, start, time, wins = new Map(), top = 1, front = null, active = null, ticking, onexit;
export const running = () => !!root;

// ---- windows ----
function place(w) {
  const all = w.max || small(), s = w.box.style; w.box.classList.toggle('max', all); w.maxb.replaceChildren(svg(all ? 'back' : 'max'));
  if (all) { s.left = s.top = 0; s.width = '100%'; s.height = '100%'; return; }
  w.w = Math.max(320, Math.min(w.w, innerWidth)); w.h = Math.max(240, Math.min(w.h, innerHeight - BAR)); w.x = Math.max(80 - w.w, Math.min(innerWidth - 80, w.x)); w.y = Math.max(0, Math.min(innerHeight - BAR - 36, w.y));
  s.left = `${w.x}px`; s.top = `${w.y}px`; s.width = `${w.w}px`; s.height = `${w.h}px`;
}
function focus(w) {
  menu(false); if (!w) { front = null; } else { w.min = false; w.box.hidden = false; if (front !== w) w.box.style.zIndex = ++top; front = w; }
  for (const o of wins.values()) o.box.classList.toggle('front', o === front); tasks();
}
const next = () => focus([...wins.values()].filter(w => !w.min).sort((a, b) => b.box.style.zIndex - a.box.style.zIndex)[0]);
const inside = w => { try { return w.frame.contentWindow.document && w.app !== 'browser' ? w.frame.contentWindow : null; } catch { return null; } };
const tell = (w, type, detail) => { const f = inside(w); if (f) f.dispatchEvent(new f.CustomEvent(type, { detail })); };
function minimize(w) { tell(w, 'sic', { type: 'pause' }); w.min = true; w.box.hidden = true; next(); }
function close(w) { w.stop?.(); w.box.remove(); wins.delete(w.app); next(); }
const toggle = w => { w.max = !w.max; place(w); };

export function openApp(app, { game, at } = {}) {
  if (!root || !APPS[app]) return; const had = wins.get(app);
  if (had) { focus(had); if (game) inside(had)?.sicPlay?.(game); return keyboard(had); }
  const n = wins.size % 6, w = { app, w: Math.min(1000, innerWidth * .74), h: Math.min(700, (innerHeight - BAR) * .84), max: false, min: false, ...at }; w.x ??= (innerWidth - w.w) / 2 - 60 + n * 28; w.y ??= Math.max(0, Math.min(innerHeight - BAR - w.h - 4, (innerHeight - BAR - w.h) / 2 - 40 + n * 28));
  const name = APPS[app][0], bar = el('div', { className: 'otitle' }), grip = el('div', { className: 'ogrip' });
  w.maxb = btn('octl', 'Maximize or restore', () => toggle(w)); w.box = el('section', { className: 'owin' }); w.box.setAttribute('aria-label', name);
  bar.append(icon(app), el('span', { textContent: name }), btn('octl', 'Minimize', () => minimize(w), svg('min')), w.maxb, btn('octl oclose', 'Close', () => close(w), svg('close')));
  w.frame = el('iframe', { title: name, allow: 'fullscreen; autoplay; clipboard-write; gamepad', allowFullscreen: true }); w.box.append(bar);
  if (app === 'browser') browser(w); else {
    w.frame.src = `index.html?app=${app}${game ? `&game=${encodeURIComponent(game)}` : ''}#/${app}`; w.box.append(w.frame);
    w.frame.onload = () => { inside(w)?.addEventListener('pointerdown', () => { if (front !== w || !start.hidden) focus(w); }, true); keyboard(w); };
  }
  w.box.append(grip); w.box.addEventListener('pointerdown', () => { if (front !== w) focus(w); });
  bar.ondblclick = e => { if (!e.target.closest('button')) toggle(w); }; drag(bar, w, false); drag(grip, w, true);
  wins.set(app, w); desk.append(w.box); place(w); focus(w); if (w.minned) minimize(w);
}
// Moving and resizing. Dropped on the top edge it fills the screen, on a side it fills that half.
function drag(handle, w, size) {
  let g = null; const hint = v => { let h = desk.querySelector('.osnap'); if (!v) return h?.remove(); h ||= desk.appendChild(el('div', { className: 'osnap' })); h.className = `osnap ${v}`; };
  handle.onpointerdown = e => { if (e.button || e.target.closest('button') || small()) return; g = { x: e.clientX, y: e.clientY, wx: w.x, wy: w.y, ww: w.w, wh: w.h, moved: false, snap: '' }; handle.setPointerCapture(e.pointerId); };
  handle.onpointermove = e => {
    if (!g) return; const dx = e.clientX - g.x, dy = e.clientY - g.y; if (!g.moved && Math.hypot(dx, dy) < 5) return;
    if (!g.moved) { g.moved = true; root.classList.add('odrag'); if (w.max && !size) { w.max = false; g.wx = e.clientX - w.w * (e.clientX / innerWidth); g.wy = 0; } } // the frames would swallow the pointer
    if (size) { if (w.max) return; w.w = g.ww + dx; w.h = g.wh + dy; } else { w.x = g.wx + dx; w.y = g.wy + dy; g.snap = e.clientY < 6 ? 'full' : e.clientX < 6 ? 'left' : e.clientX > innerWidth - 7 ? 'right' : ''; hint(g.snap); }
    place(w);
  };
  handle.onpointerup = handle.onpointercancel = () => {
    if (!g) return; root.classList.remove('odrag'); hint(''); if (g.snap === 'full') { w.max = true; w.x = g.wx; w.y = Math.max(20, g.wy); } else if (g.snap) { w.w = innerWidth / 2; w.h = innerHeight - BAR; w.y = 0; w.x = g.snap === 'left' ? 0 : innerWidth / 2; } g = null; place(w);
  };
}

// ---- the browser ----
// Another website's page can't be read from here, so "works" means: the site answers, and the page loads in time. For anything else there's the Next link button.
const ALL = Object.values(LINKS).flat().map(h => 'https://' + h), GROUP = Object.fromEntries(Object.entries(LINKS).flatMap(([g, l]) => l.map(h => ['https://' + h, g])));
const alive = (url, ms = 7000) => fetch(url, { mode: 'no-cors', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(ms) }).then(() => url);
function browser(w) {
  const bad = new Set(); let url = '', turn = 0, late = 0;
  const addr = el('input', { type: 'text', placeholder: 'Web address', autocomplete: 'off', autocapitalize: 'none', spellcheck: false }), said = el('p', { className: 'osaid' }), cover = el('div', { className: 'ocover' }), pick = el('select'); addr.setAttribute('aria-label', 'Web address'); pick.setAttribute('aria-label', 'Choose a link'); said.setAttribute('role', 'status');
  pick.append(new Option('Pick a link', ''), ...Object.entries(LINKS).map(([g, l]) => el('optgroup', { label: g }, ...l.map(h => new Option(h, 'https://' + h)))));
  w.frame.referrerPolicy = 'no-referrer'; w.frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-pointer-lock allow-modals allow-orientation-lock');
  const say = t => said.textContent = t, host = u => u.replace(/^https?:\/\//, '');
  function show(u, auto) {
    const mine = ++turn; url = u; addr.value = u; pick.value = GROUP[u] ? u : ''; cover.hidden = false; cover.replaceChildren(el('div', { className: 'ospin' }), el('p', { textContent: `Opening ${host(u)}…` })); say(GROUP[u] ? `Link: ${GROUP[u]}` : '');
    clearTimeout(late); w.frame.onload = () => { if (mine !== turn) return; clearTimeout(late); cover.hidden = true; if (GROUP[u]) store.set('osweb', u); say(`${GROUP[u] ? `Link: ${GROUP[u]}. ` : ''}Blank or an error? Press Next link.`); };
    w.frame.src = u; late = setTimeout(() => { if (mine !== turn) return; if (auto || GROUP[u]) { bad.add(u); say(`${host(u)} took too long. Trying another one…`); find(); } else { cover.hidden = true; say('That\'s taking a while. It may not allow being opened here.'); } }, 15000);
  }
  // Asks a few links at once and opens the first that answers.
  async function find() {
    const mine = ++turn; clearTimeout(late); w.frame.onload = null; w.frame.src = 'about:blank'; cover.hidden = false; const p = el('p', { textContent: 'Looking for a link that works…' }); cover.replaceChildren(el('div', { className: 'ospin' }), p);
    const from = url ? ALL.indexOf(url) + 1 : 0, last = store.get('osweb', ''), order = [...(ALL.includes(last) ? [last] : []), ...ALL.slice(from), ...ALL.slice(0, from)].filter((u, i, a) => !bad.has(u) && a.indexOf(u) === i);
    for (let i = 0; i < order.length; i += 6) {
      const some = order.slice(i, i + 6); p.textContent = `Looking for a link that works… ${i} of ${order.length} tried`;
      const good = await Promise.any(some.map(u => alive(u))).catch(() => ''); if (mine !== turn) return; if (good) return show(good, true);
    }
    url = ''; addr.value = ''; say('None of the links answered.'); cover.replaceChildren(el('h2', { textContent: 'Can\'t connect' }), el('p', { textContent: 'None of the links answered. You could be offline, or your network blocks them.' }), btn('btn main', 'Try again', () => { bad.clear(); find(); }, 'Try again'));
  }
  const skip = () => { if (url) bad.add(url); if (store.get('osweb', '') === url) store.set('osweb', ''); find(); };
  pick.onchange = () => { if (pick.value) { bad.delete(pick.value); show(pick.value); } };
  const form = el('form', { className: 'oaddr', onsubmit: e => { e.preventDefault(); const t = addr.value.trim(); if (/^https:\/\/\S+$/i.test(t) || /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(t)) return show(/^https:/i.test(t) ? t : `https://${t}`); say('Type an address like example.com. To search, use the box on the page below.'); } }, addr);
  w.box.append(el('div', { className: 'oweb' }, btn('octl', 'Reload', () => url && show(url), '⟳'), form, btn('octl', 'Open in a new tab', () => url && open(url, '_blank', 'noopener'), '↗'), pick, btn('btn', 'Not working? Try the next link', skip, 'Next link')), el('div', { className: 'oview' }, w.frame, cover), said);
  w.keep = () => url; w.stop = () => { turn++; clearTimeout(late); };
  if (w.url && /^https:/.test(w.url)) show(w.url); else find();
}

// ---- start menu, taskbar, desktop ----
const menu = v => { if (start.hidden === !v) return; start.hidden = !v; $('ostart').setAttribute('aria-expanded', v); if (v) { const q = start.querySelector('input'); q.value = ''; fill(''); q.focus(); } };
const run = (k, o) => { menu(false); openApp(k, o); };
function fill(q) {
  q = q.trim().toLowerCase(); const list = start.querySelector('.olist'), games = gameNames(), row = (k, t, note, o) => btn('orow', t, () => run(k, o), icon(k), el('span', {}, t, el('small', { textContent: note })));
  const grid = el('div', { className: 'ogrid' }, ...Object.keys(APPS).map(k => btn('otile', APPS[k][0], () => run(k), icon(k), el('span', { textContent: APPS[k][0] }))));
  if (!q) { const recent = store.get('recent', []).filter(n => games.includes(n)).slice(0, 6); return list.replaceChildren(el('h2', { textContent: 'Pinned' }), grid, el('h2', { textContent: 'Recommended' }), el('div', { className: 'orows' }, ...(recent.length ? recent : games.slice(0, 6)).map(n => row('games', n, recent.length ? 'Played recently' : 'Game', { game: n })))); }
  const found = [...Object.keys(APPS).filter(k => APPS[k][0].toLowerCase().includes(q)).map(k => row(k, APPS[k][0], 'App')), ...games.filter(n => n.toLowerCase().includes(q)).slice(0, 14).map(n => row('games', n, 'Game', { game: n }))];
  list.replaceChildren(found.length ? el('div', { className: 'orows' }, ...found) : el('p', { textContent: 'Nothing found.' }));
}
function tasks() {
  for (const b of dock.querySelectorAll('[data-app]')) { const w = wins.get(b.dataset.app); b.classList.toggle('on', !!w); b.classList.toggle('front', !!w && w === front); }
}
const tick = () => { const d = new Date(); time.replaceChildren(d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }), el('br'), d.toLocaleDateString()); };
const keys = e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' || e.key === '/' && !e.target.closest?.('input,textarea,select,dialog')) { if (document.querySelector('dialog[open]')) return; e.preventDefault(); e.stopImmediatePropagation(); menu(start.hidden); }
  else if (e.key === 'Escape' && !start.hidden) { menu(false); $('ostart').focus(); }
};
const fit = () => { for (const w of wins.values()) place(w); };
// Clicking in a frame doesn't reach this page, so it's noticed by where the keyboard went.
const watch = () => { const f = document.activeElement; if (f === active) return; active = f; if (f?.tagName === 'IFRAME') for (const w of wins.values()) if (w.frame === f && !w.min) focus(w); };
const keyboard = w => { if (w === front && start.hidden) { w.frame.focus(); active = document.activeElement; } }; // so a game can be played right away

export function startOS({ exit, windows } = {}) {
  if (root) return; onexit = exit; top = 1;
  desk = el('div', { className: 'odesk' }); time = el('span'); start = el('div', { id: 'omenu', hidden: true }); dock = el('div', { className: 'odock' });
  const four = el('i', { className: 'ofour' }, el('b'), el('b'), el('b'), el('b')), go = btn('otask', 'Start', () => menu(start.hidden), four); go.id = 'ostart'; go.setAttribute('aria-expanded', 'false');
  dock.append(go, ...Object.keys(APPS).map(k => { const b = btn('otask', APPS[k][0], () => { const w = wins.get(k); if (w && w === front) minimize(w); else openApp(k); }, icon(k)); b.dataset.app = k; return b; }));
  start.append(el('input', { type: 'search', placeholder: 'Search for apps and games', autocomplete: 'off', oninput: e => fill(e.target.value), onkeydown: e => { if (e.key === 'Enter') start.querySelector('.orow')?.click(); } }), el('div', { className: 'olist' }), el('div', { className: 'ofoot' }, el('span', { textContent: store.get('account', null)?.user || 'Guest' }), btn('btn', 'Leave Test OS', stopOS, '⏻ Leave Test OS')));
  start.querySelector('input').setAttribute('aria-label', 'Search for apps and games');
  desk.append(el('div', { className: 'oicons' }, ...Object.keys(APPS).map(k => btn('oshort', `Open ${APPS[k][0]}`, () => openApp(k), icon(k), el('span', { textContent: APPS[k][0] })))));
  root = el('div', { id: 'os' }, desk, start, el('div', { className: 'obar' }, dock, btn('otime', 'Show the desktop', () => { for (const w of [...wins.values()]) if (!w.min) minimize(w); }, time)));
  desk.addEventListener('pointerdown', e => { if (e.target === desk || e.target.className === 'oicons') focus(null); });
  document.body.append(root); document.body.classList.add('os'); if (document.activeElement !== document.body) document.activeElement?.blur();
  if (!windows) { const b = el('div', { className: 'oboot' }, four.cloneNode(true), el('div', { className: 'ospin' }), el('p', { textContent: 'Test OS' })); root.append(b); setTimeout(() => b.classList.add('gone'), 1300); setTimeout(() => b.remove(), 1800); }
  tick(); ticking = [setInterval(tick, 1000), setInterval(watch, 250)]; addEventListener('keydown', keys, true); addEventListener('resize', fit); tasks(); window.sicOpen = openApp;
  for (const at of windows || []) openApp(at.app, { at });
}
export function stopOS() {
  if (!root) return; for (const w of wins.values()) w.stop?.(); wins.clear(); front = null; ticking.forEach(clearInterval); removeEventListener('keydown', keys, true); removeEventListener('resize', fit); root.remove(); root = null; document.body.classList.remove('os'); delete window.sicOpen; onexit?.();
}
// The owner refreshed everyone: the same windows open again, each where it was.
addEventListener('sic-keep', e => {
  if (!root) return;
  e.detail.os = [...wins.values()].sort((a, b) => a.box.style.zIndex - b.box.style.zIndex).map(w => {
    const f = inside(w), keep = {}; if (f) { keep.y = f.scrollY; tell(w, 'sic-keep', keep); try { sessionStorage.setItem(`sic_back_${w.app}`, JSON.stringify(keep)); } catch {} }
    return { app: w.app, x: w.x, y: w.y, w: w.w, h: w.h, max: w.max, minned: w.min, url: w.keep?.() };
  });
});
