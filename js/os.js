// Test OS: a desktop like Windows 11 on top of the site. Each tab is an app: a window with its own copy of the site that only shows that tab
// (index.html?app=games, see "app" in js/prefs.js). The browser is made here and uses the links in js/links.js.
import { $, el, store, calm } from './util.js';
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

// ---- movement ---- (only transforms and opacity, so the pages in the windows aren't laid out again on every frame)
const still = () => calm.matches || !prefs.motion, OUT = 'cubic-bezier(.16,1,.3,1)', IN = 'cubic-bezier(.5,0,.75,.2)';
function anim(w, frames, duration, easing, done) {
  w.anim?.cancel(); w.anim = null; if (still()) return done?.();
  const a = w.anim = w.box.animate(frames, { duration, easing, fill: 'both' }); a.onfinish = () => { if (w.anim !== a) return; done?.(); a.cancel(); w.anim = null; };
}
// Changes where a window is, then plays it as one glide from where it was.
function glide(w, change, ms = 320) {
  const a = w.box.getBoundingClientRect(); w.anim?.cancel(); w.box.style.transform = ''; change(); const b = w.box.getBoundingClientRect(); if (!a.width || !b.width) return;
  if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.width - b.width) + Math.abs(a.height - b.height) < 1) return;
  anim(w, [{ transformOrigin: '0 0', transform: `translate(${a.x - b.x}px,${a.y - b.y}px) scale(${a.width / b.width},${a.height / b.height})` }, { transformOrigin: '0 0', transform: 'none' }], ms, OUT);
}
// Small and see-through, on top of the window's taskbar button.
function docked(w) {
  const t = dock.querySelector(`[data-app=${w.app}]`).getBoundingClientRect(), b = w.box; return { opacity: 0, transform: `translate(${t.x + t.width / 2 - b.offsetLeft - b.offsetWidth / 2}px,${t.y + t.height / 2 - b.offsetTop - b.offsetHeight / 2}px) scale(.12)` };
}
const REST = { opacity: 1, transform: 'none' };
const hop = k => { if (!still()) dock.querySelector(`[data-app=${k}] .oicon`).animate([{ transform: 'none' }, { transform: 'scale(.78)' }, { transform: 'translateY(-5px) scale(1.06)' }, { transform: 'none' }], { duration: 420, easing: 'ease-out' }); };

// ---- windows ----
function place(w) {
  const all = w.max || small(), s = w.box.style; w.box.classList.toggle('max', all); w.maxb.replaceChildren(svg(all ? 'back' : 'max'));
  if (all) { s.left = s.top = 0; s.width = '100%'; s.height = '100%'; return; }
  w.w = Math.max(320, Math.min(w.w, innerWidth)); w.h = Math.max(240, Math.min(w.h, innerHeight - BAR)); w.x = Math.max(80 - w.w, Math.min(innerWidth - 80, w.x)); w.y = Math.max(0, Math.min(innerHeight - BAR - 36, w.y));
  s.left = `${w.x}px`; s.top = `${w.y}px`; s.width = `${w.w}px`; s.height = `${w.h}px`;
}
function focus(w) {
  menu(false); if (!w) { front = null; } else { if (w.min) { w.min = false; w.box.hidden = false; anim(w, [docked(w), REST], 340, OUT); } if (front !== w) w.box.style.zIndex = ++top; front = w; }
  for (const o of wins.values()) o.box.classList.toggle('front', o === front); tasks();
}
const next = () => focus([...wins.values()].filter(w => !w.min).sort((a, b) => b.box.style.zIndex - a.box.style.zIndex)[0]);
const inside = w => { try { return w.frame.contentWindow.document && w.app !== 'browser' ? w.frame.contentWindow : null; } catch { return null; } };
const tell = (w, type, detail) => { const f = inside(w); if (f) f.dispatchEvent(new f.CustomEvent(type, { detail })); };
function minimize(w) { tell(w, 'sic', { type: 'pause' }); w.min = true; anim(w, [REST, docked(w)], 260, IN, () => { w.box.hidden = true; }); next(); }
function close(w) { w.stop?.(); wins.delete(w.app); w.box.inert = true; w.box.style.pointerEvents = 'none'; anim(w, [REST, { opacity: 0, transform: 'scale(.9)' }], 170, 'ease-in', () => w.box.remove()); next(); }
const toggle = w => glide(w, () => { w.max = !w.max; place(w); });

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
    w.frame.onload = () => { inside(w)?.addEventListener('pointerdown', () => { if (front !== w || opened()) focus(w); }, true); keyboard(w); };
  }
  w.box.append(grip); w.box.addEventListener('pointerdown', () => { if (front !== w) focus(w); });
  bar.ondblclick = e => { if (!e.target.closest('button')) toggle(w); }; drag(bar, w, false); drag(grip, w, true);
  wins.set(app, w); desk.append(w.box); place(w); focus(w); hop(app); if (w.minned) { w.min = w.box.hidden = true; next(); } else if (!at) anim(w, [{ opacity: 0, transform: 'translateY(36px) scale(.88)' }, REST], 360, OUT);
}
// Moving and resizing. Dropped on the top edge it fills the screen, on a side it fills that half.
function drag(handle, w, size) {
  let g = null; const hint = v => {
    let h = desk.querySelector('.osnap'); if (!v && !h) return; if (!h) { h = desk.appendChild(el('div', { className: 'osnap' })); const b = w.box, k = h.style; k.inset = `${w.y + g.ty}px ${innerWidth - b.offsetWidth - w.x - g.tx}px ${innerHeight - BAR - b.offsetHeight - w.y - g.ty}px ${w.x + g.tx}px`; h.offsetWidth; k.inset = ''; }
    h.className = `osnap ${v || 'gone'}`; if (!v) { h.classList.remove('osnap'); h.classList.add('osnapout'); setTimeout(() => h.remove(), 200); }
  };
  // The window trails the pointer by a few hundredths of a second, which evens out jumpy mice and touchscreens.
  const step = now => {
    if (!g) return; const k = still() ? 1 : 1 - Math.exp(-Math.min(50, now - g.at) / 38); g.at = now; g.cx += (g.tx - g.cx) * k; g.cy += (g.ty - g.cy) * k;
    if (size) { w.w = g.ww + g.cx; w.h = g.wh + g.cy; place(w); } else w.box.style.transform = `translate(${g.cx}px,${g.cy}px)`;
    g.raf = requestAnimationFrame(step);
  };
  handle.onpointerdown = e => { if (e.button || e.target.closest('button') || small()) return; g = { x: e.clientX, y: e.clientY, wx: w.x, wy: w.y, ww: w.w, wh: w.h, cx: 0, cy: 0, tx: 0, ty: 0, moved: false, snap: '' }; handle.setPointerCapture(e.pointerId); };
  handle.onpointermove = e => {
    if (!g || size && w.max) return; const dx = e.clientX - g.x, dy = e.clientY - g.y; if (!g.moved && Math.hypot(dx, dy) < 5) return;
    if (!g.moved) { // the frames would swallow the pointer, so they're switched off until it's let go
      g.moved = true; root.classList.add('odrag'); w.anim?.cancel(); w.anim = null; if (!size) w.box.classList.add('lift');
      if (w.max && !size) { w.max = false; w.x = g.wx = g.x - w.w * (g.x / innerWidth); w.y = g.wy = 0; place(w); if (!still()) w.box.animate({ scale: [1.12, 1], opacity: [.7, 1] }, { duration: 220, easing: OUT }); }
      g.at = performance.now(); g.raf = requestAnimationFrame(step);
    }
    g.tx = dx; g.ty = size ? dy : Math.max(-g.wy, dy); if (!size) { g.snap = e.clientY < 6 ? 'full' : e.clientX < 6 ? 'left' : e.clientX > innerWidth - 7 ? 'right' : ''; hint(g.snap); }
  };
  handle.onpointerup = handle.onpointercancel = () => {
    if (!g) return; const d = g; g = null; cancelAnimationFrame(d.raf); root.classList.remove('odrag'); hint(''); w.box.classList.remove('lift'); if (!d.moved) return;
    glide(w, () => {
      if (size) { w.w = d.ww + d.tx; w.h = d.wh + d.ty; } else { w.x = d.wx + d.tx; w.y = d.wy + d.ty; }
      if (d.snap === 'full') { w.max = true; w.x = d.wx; w.y = Math.max(20, d.wy); } else if (d.snap) { w.w = innerWidth / 2; w.h = innerHeight - BAR; w.y = 0; w.x = d.snap === 'left' ? 0 : innerWidth / 2; } place(w);
    }, d.snap ? 320 : 180);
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
let shut = 0;
const menu = v => {
  if (v ? opened() : start.hidden || shut) return; clearTimeout(shut); shut = 0; $('ostart').setAttribute('aria-expanded', v); start.classList.toggle('shut', !v);
  if (v) { start.hidden = false; const q = start.querySelector('input'); q.value = ''; fill(''); q.focus(); } else if (still()) start.hidden = true; else shut = setTimeout(() => { shut = 0; start.hidden = true; }, 190);
};
const opened = () => !start.hidden && !shut;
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
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' || e.key === '/' && !e.target.closest?.('input,textarea,select,dialog')) { if (document.querySelector('dialog[open]')) return; e.preventDefault(); e.stopImmediatePropagation(); menu(!opened()); }
  else if (e.key === 'Escape' && opened()) { menu(false); $('ostart').focus(); }
};
const fit = () => { for (const w of wins.values()) place(w); };
// Clicking in a frame doesn't reach this page, so it's noticed by where the keyboard went.
const watch = () => { const f = document.activeElement; if (f === active) return; active = f; if (f?.tagName === 'IFRAME') for (const w of wins.values()) if (w.frame === f && !w.min) focus(w); };
const keyboard = w => { if (w === front && !opened()) { w.frame.focus(); active = document.activeElement; } }; // so a game can be played right away

export function startOS({ exit, windows } = {}) {
  if (root) return; onexit = exit; top = 1;
  desk = el('div', { className: 'odesk' }); time = el('span'); start = el('div', { id: 'omenu', hidden: true }); dock = el('div', { className: 'odock' });
  const four = el('i', { className: 'ofour' }, el('b'), el('b'), el('b'), el('b')), go = btn('otask', 'Start', () => menu(!opened()), four); go.id = 'ostart'; go.setAttribute('aria-expanded', 'false');
  dock.append(go, ...Object.keys(APPS).map(k => { const b = btn('otask', APPS[k][0], () => { const w = wins.get(k); if (w && w === front) minimize(w); else openApp(k); }, icon(k)); b.dataset.app = k; return b; }));
  start.append(el('input', { type: 'search', placeholder: 'Search for apps and games', autocomplete: 'off', oninput: e => fill(e.target.value), onkeydown: e => { if (e.key === 'Enter') start.querySelector('.orow')?.click(); } }), el('div', { className: 'olist' }), el('div', { className: 'ofoot' }, el('span', { textContent: store.get('account', null)?.user || 'Guest' }), btn('btn', 'Leave Test OS', stopOS, '⏻ Leave Test OS')));
  start.querySelector('input').setAttribute('aria-label', 'Search for apps and games');
  desk.append(el('div', { className: 'oicons' }, ...Object.keys(APPS).map(k => btn('oshort', `Open ${APPS[k][0]}`, () => openApp(k), icon(k), el('span', { textContent: APPS[k][0] })))));
  root = el('div', { id: 'os' }, desk, start, el('div', { className: 'obar' }, dock, btn('otime', 'Show the desktop', () => { for (const w of [...wins.values()]) if (!w.min) minimize(w); }, time)));
  desk.addEventListener('pointerdown', e => { if (e.target === desk || e.target.className === 'oicons') focus(null); });
  document.body.append(root); document.body.classList.add('os'); if (document.activeElement !== document.body) document.activeElement?.blur();
  if (!windows) { const b = el('div', { className: 'oboot' }, four.cloneNode(true), el('div', { className: 'ospin' }), el('p', { textContent: 'Test OS' })); root.append(b); setTimeout(() => b.classList.add('gone'), 1300); setTimeout(() => b.remove(), 1800); }
  if (!windows && !still()) desk.animate([{ transform: 'scale(1.06)' }, { transform: 'none' }], { duration: 900, delay: 1250, easing: OUT, fill: 'backwards' });
  tick(); ticking = [setInterval(tick, 1000), setInterval(watch, 250)]; addEventListener('keydown', keys, true); addEventListener('resize', fit); tasks(); window.sicOpen = openApp;
  for (const at of windows || []) openApp(at.app, { at });
}
export function stopOS() {
  if (!root) return; for (const w of wins.values()) w.stop?.(); wins.clear(); front = null; clearTimeout(shut); shut = 0; ticking.forEach(clearInterval); removeEventListener('keydown', keys, true); removeEventListener('resize', fit); const old = root; root = null; old.inert = true; old.id = 'osout'; old.classList.add('osbye'); for (const f of old.querySelectorAll('iframe')) f.remove(); setTimeout(() => old.remove(), still() ? 0 : 300); document.body.classList.remove('os'); delete window.sicOpen; onexit?.();
}
// The owner refreshed everyone: the same windows open again, each where it was.
addEventListener('sic-keep', e => {
  if (!root) return;
  e.detail.os = [...wins.values()].sort((a, b) => a.box.style.zIndex - b.box.style.zIndex).map(w => {
    const f = inside(w), keep = {}; if (f) { keep.y = f.scrollY; tell(w, 'sic-keep', keep); try { sessionStorage.setItem(`sic_back_${w.app}`, JSON.stringify(keep)); } catch {} }
    return { app: w.app, x: w.x, y: w.y, w: w.w, h: w.h, max: w.max, minned: w.min, url: w.keep?.() };
  });
});
