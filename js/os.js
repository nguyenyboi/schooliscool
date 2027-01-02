// Test OS: a desktop like Windows 11 on top of the site. Each tab is an app: a window with its own copy of the site that only shows that tab
// (index.html?app=games, see "app" in js/prefs.js). The browser is made here and uses the links in js/links.js.
import { $, el, store, calm } from './util.js';
import { gameNames } from './arcade.js';
import { LINKS } from './links.js';
import { EXTRA, files } from './osapps.js';
import { endPrograms } from './osexe.js';
import { addDir, appPath, gone, HOME, join } from './osdisk.js';
import { dropOn, folderMenu, inside as folder, menuFor, openFile, openItem, signFor } from './osfiles.js';

const APPS = { main: ['Main', '🏠', '#7cc4ff,#2f6fe0'], games: ['Games', '🎮', '#ffe08a,#f09a2a'], browser: ['Browser', '🌐', '#7ff0d2,#1583d8'], tools: ['Tools', '🧮', '#a7d8ff,#3b7bd6'], proxies: ['Proxies', '🛰️', '#ffc79b,#e0672f'], ai: ['AI', '🤖', '#aef3c0,#2a9d6a'], chat: ['Chat', '💬', '#ffb9cb,#d94f83'], settings: ['Settings', '⚙️', '#d9c9ff,#7a5cd0'], ...EXTRA }; // the ones in EXTRA are built in js/osapps.js
const left = k => gone.part(k); // is that system file deleted?
const icon = k => { if (left('icons')) return el('i', { className: 'oicon noicon' }); const i = el('i', { className: 'oicon', textContent: APPS[k][1] }); i.style.background = `linear-gradient(145deg,${APPS[k][2]})`; i.setAttribute('aria-hidden', 'true'); return i; };
const btn = (className, label, onclick, ...kids) => { const b = el('button', { type: 'button', className, title: label, onclick }, ...kids); b.setAttribute('aria-label', label); return b; };
const DRAW = { min: 'M2 6h8', max: 'M2.500 2.500h7v7h-7z', back: 'M2 4h6v6H2zM4 4V2h6v6H8', close: 'M2.500 2.500l7 7M9.500 2.500l-7 7' };
const svg = k => { const s = el('span', { className: 'osvg' }); s.innerHTML = `<svg viewBox="0 0 12 12" aria-hidden="true"><path d="${DRAW[k]}" fill="none" stroke="currentColor"/></svg>`; return s; };
const BAR = 48, small = () => innerWidth < 700;

let root = null, desk, dock, start, time, quick, wins = new Map(), began = 0, top = 1, front = null, active = null, ticking, onexit;
export const running = () => !!root;

// ---- how it looks ---- ("os" is part of the save; "osdesk", where things are on the screen, stays on this device)
const WALLS = {
  bloom: ['Bloom', 'radial-gradient(38vmax 30vmax at 50% 62%,#8fd3ff 0,#3f8dff 32%,transparent 70%),radial-gradient(30vmax 40vmax at 34% 78%,#2450d8 0,transparent 68%),radial-gradient(30vmax 40vmax at 67% 80%,#5a4be0 0,transparent 68%),linear-gradient(#0a1f4d,#0c3b8c 60%,#071a45)'],
  aurora: ['Aurora (moves)', 'radial-gradient(50% 40% at 30% 30%,#2cf5b588,transparent),radial-gradient(45% 50% at 70% 25%,#7a5cff99,transparent),linear-gradient(#04101f,#0a2a3d 70%,#123)'],
  sunset: ['Sunset', 'radial-gradient(24vmax 24vmax at 50% 78%,#fff0b8 0,#ffc46b 38%,transparent 72%),linear-gradient(#2b1b5a,#a03a7e 45%,#ff7a59 75%,#ffb765)'],
  forest: ['Forest', 'radial-gradient(70% 45% at 20% 100%,#0c3b2a 0 60%,transparent 61%),radial-gradient(80% 38% at 80% 100%,#14553b 0 60%,transparent 61%),radial-gradient(100% 60% at 50% 105%,#2a7d57 0 60%,transparent 61%),linear-gradient(#bfe9ff,#eafaf0)'],
  dunes: ['Dunes', 'radial-gradient(90% 50% at 15% 108%,#a5532e 0 60%,transparent 61%),radial-gradient(90% 45% at 90% 104%,#cf7a42 0 60%,transparent 61%),radial-gradient(12vmax 12vmax at 72% 28%,#fff7df 0 40%,transparent 42%),linear-gradient(#f7c78f,#f2a36b)'],
  space: ['Space', 'radial-gradient(1.500px 1.500px at 20% 30%,#fff,transparent),radial-gradient(1.500px 1.500px at 70% 18%,#fff,transparent),radial-gradient(2px 2px at 42% 62%,#cfe,transparent),radial-gradient(1.500px 1.500px at 86% 55%,#fff,transparent),radial-gradient(2px 2px at 60% 80%,#fed,transparent),radial-gradient(40vmax 26vmax at 75% 70%,#7b2fa788,transparent),radial-gradient(40vmax 30vmax at 20% 25%,#1b4bb888,transparent),#05060f'],
  candy: ['Candy', 'linear-gradient(135deg,#ffd1e8,#c9b6ff 50%,#a6e3ff)'], mint: ['Mint', 'linear-gradient(160deg,#d8fff0,#7fd8c0 60%,#3a9d92)'], chalk: ['Chalkboard', 'radial-gradient(70vw 60vh at 85% 0,#ffd95a26,transparent 70%),radial-gradient(60vw 60vh at 0 100%,#1d5a6a88,transparent 70%),#10211c'], night: ['Plain dark', 'linear-gradient(#1a1d24,#0d0f14)'],
};
const BASE = { wall: 'bloom', dark: true, glass: true, accent: '#60cdff', left: false, secs: false, again: false, night: false, dim: 0, pins: ['main', 'games', 'browser', 'tools', 'proxies', 'ai', 'chat', 'settings', 'files'] };
const look = () => { const L = { ...BASE, ...store.get('os', {}) }; if (!/^#[0-9a-f]{6}$/i.test(L.accent)) L.accent = BASE.accent; L.pins = (Array.isArray(L.pins) ? L.pins : BASE.pins).filter(k => APPS[k]); L.dim = Math.max(0, Math.min(70, +L.dim || 0)); return L; };
const setLook = change => { store.set('os', { ...look(), ...change }); dress(); };
const spots = change => { const d = store.get('osdesk', {}); if (change) store.set('osdesk', { ...d, ...change }); return d; };
function dress() {
  if (!root) return; const L = look(), w = root.querySelector('.owall'), pic = L.wall.startsWith?.('pic:') && files.get(L.wall.slice(4)), back = left('wall') ? '#000' : pic ? `center/cover no-repeat url("${pic.data}")` : (WALLS[L.wall] || WALLS.bloom)[1];
  if (w.dataset.back !== back.slice(0, 200) + back.length) { w.dataset.back = back.slice(0, 200) + back.length; w.style.background = back; if (!still()) w.animate({ opacity: [.2, 1] }, { duration: 450, easing: 'ease-out' }); } w.classList.toggle('moves', L.wall === 'aurora');
  root.classList.toggle('light', !L.dark); root.classList.toggle('flat', !L.glass); root.classList.toggle('left', L.left); root.style.setProperty('--accent', L.accent);
  const [a, b, c] = [1, 3, 5].map(i => parseInt(L.accent.slice(i, i + 2), 16)); root.style.setProperty('--on', a * .299 + b * .587 + c * .114 > 130 ? '#10211c' : '#fff');
  root.querySelector('.odim').style.opacity = L.dim / 100; root.querySelector('.onight').hidden = !L.night; tick(); pins(); for (const k of ['gfx', 'color', 'font', 'cursor', 'explorer']) root.classList.toggle(`no-${k}`, left(k)); dispatchEvent(new Event('os-look'));
}

// ---- menus that pop up ---- (one at a time)
let popped = null;
function unpop() { const p = popped; if (!p) return; popped = null; p.by?.setAttribute('aria-expanded', false); if (still()) return p.box.remove(); p.box.inert = true; p.box.animate({ opacity: [1, 0], transform: ['none', 'translateY(10px)'] }, { duration: 130, easing: 'ease-in', fill: 'both' }).onfinish = () => p.box.remove(); }
function pop(name, by, box, up = true) {
  const same = popped?.name === name; unpop(); menu(false); if (same && by) return; popped = { name, by, box }; by?.setAttribute('aria-expanded', true); root.append(box); if (!still()) box.animate({ opacity: [0, 1], transform: [`translateY(${up ? 24 : -8}px)`, 'none'] }, { duration: 220, easing: OUT });
  (box.querySelector('button,input') || box).focus({ preventScroll: true });
}
// A right-click menu. items: [text, what it does], or null for a line.
function ctx(x, y, items) {
  const box = el('div', { className: 'octx' }, ...items.map(i => { if (!i) return el('hr'); const b = el('button', { type: 'button', textContent: i[0], onclick: () => { unpop(); i[1](); } }); b.setAttribute('role', 'menuitem'); return b; })); box.setAttribute('role', 'menu'); box.oncontextmenu = e => e.preventDefault();
  box.onkeydown = e => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const b = [...box.querySelectorAll('button')]; b[(b.indexOf(document.activeElement) + d + b.length) % b.length].focus(); };
  pop('ctx', null, box, false); box.style.left = `${Math.max(4, Math.min(x, innerWidth - box.offsetWidth - 6))}px`; box.style.top = `${y + box.offsetHeight > innerHeight - 6 ? Math.max(4, y - box.offsetHeight) : y}px`;
}
// A small message in the corner. say() changes it and end() lets it go away.
function toast(text) { let box = root?.querySelector('.otoasts'); if (root && !box) { box = el('div', { className: 'otoasts' }); box.setAttribute('role', 'status'); root.append(box); } const t = el('p', { textContent: text }); box?.append(t); return { say: v => { t.textContent = v; }, end: (v, bad) => { t.textContent = v; t.classList.toggle('bad', !!bad); setTimeout(() => t.remove(), bad ? 6000 : 3000); } }; }
// The "do you want to allow this" question for anything that needs an administrator.
async function uac(what, note) { const go = ask('Do you want to allow this?', `${what}\n${note}`, 'Yes'); root.querySelector('dialog.sure:last-of-type')?.classList.add('uac'); return !!await go; }
// Asks yes or no, or for a line of text when "was" is given. Resolves with true or the text, or null.
const ask = (head, text, go, was) => new Promise(done => {
  let out = null; const d = el('dialog', { className: 'sure' }), i = was === undefined ? null : el('input', { type: 'text', maxLength: 100, value: was, required: true }); i?.setAttribute('aria-label', head);
  d.append(el('form', { onsubmit: e => { e.preventDefault(); out = i ? i.value : true; d.close(); } }, el('h2', { textContent: head }), ...(text ? [el('p', { textContent: text })] : []), ...(i ? [i] : []), el('div', { className: 'bar' }, el('button', { type: 'button', className: 'btn', textContent: 'Cancel', onclick: () => d.close() }), el('button', { className: 'btn main', textContent: go })))); d.onclose = () => { d.remove(); done(out); }; root.append(d); d.showModal(); i?.select();
});

// ---- movement ---- (only transforms and opacity, so the pages in the windows aren't laid out again on every frame)
const still = () => left('motion') || calm.matches || !prefs.motion, OUT = 'cubic-bezier(.16,1,.3,1)', IN = 'cubic-bezier(.5,0,.75,.2)';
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
  const t = (dock.querySelector(`[data-app=${w.app}]`) || dock).getBoundingClientRect(), b = w.box; return { opacity: 0, transform: `translate(${t.x + t.width / 2 - b.offsetLeft - b.offsetWidth / 2}px,${t.y + t.height / 2 - b.offsetTop - b.offsetHeight / 2}px) scale(.12)` };
}
const REST = { opacity: 1, transform: 'none' };
const hop = k => { if (!still()) dock.querySelector(`[data-app=${k}] .oicon`)?.animate([{ transform: 'none' }, { transform: 'scale(.78)' }, { transform: 'translateY(-5px) scale(1.06)' }, { transform: 'none' }], { duration: 420, easing: 'ease-out' }); };

// ---- windows ----
function place(w) {
  const all = w.max || small(), s = w.box.style; w.box.classList.toggle('max', all); w.maxb.replaceChildren(svg(all ? 'back' : 'max'));
  if (all) { s.left = s.top = 0; s.width = '100%'; s.height = '100%'; return; }
  const [lw, lh] = w.least || [320, 240]; w.w = Math.max(lw, Math.min(w.w, innerWidth)); w.h = Math.max(lh, Math.min(w.h, innerHeight - BAR)); w.x = Math.max(80 - w.w, Math.min(innerWidth - 80, w.x)); w.y = Math.max(0, Math.min(innerHeight - BAR - 36, w.y));
  s.left = `${w.x}px`; s.top = `${w.y}px`; s.width = `${w.w}px`; s.height = `${w.h}px`;
}
function focus(w) {
  menu(false); unpop(); if (w && overview) return leaveView(w); if (!w) { front = null; } else { if (w.min) { w.min = false; w.box.hidden = false; anim(w, [docked(w), REST], 340, OUT); } if (front !== w) w.box.style.zIndex = ++top; front = w; w.focused?.(); }
  for (const o of wins.values()) o.box.classList.toggle('front', o === front); tasks(); remember();
}
const next = () => focus([...wins.values()].filter(w => !w.min).sort((a, b) => b.box.style.zIndex - a.box.style.zIndex)[0]);
const inside = w => { try { return w.app !== 'browser' && w.frame?.contentWindow?.document ? w.frame.contentWindow : null; } catch { return null; } };
// A missing font, pointer or graphics file shows inside the apps too.
const mark = w => { const d = inside(w)?.document; if (!d?.head) return; let s = d.getElementById('oslost'); if (!s) d.head.append(s = Object.assign(d.createElement('style'), { id: 'oslost' })); s.textContent = (left('font') ? '*{font-family:"Courier New",monospace!important}' : '') + (left('cursor') ? '*{cursor:none!important}' : '') + (left('gfx') ? '*{border-radius:0!important;box-shadow:none!important;text-shadow:none!important;backdrop-filter:none!important}' : ''); };
const tell = (w, type, detail) => { const f = inside(w); if (f) f.dispatchEvent(new f.CustomEvent(type, { detail })); };
function minimize(w) { tell(w, 'sic', { type: 'pause' }); w.min = true; anim(w, [REST, docked(w)], 260, IN, () => { w.box.hidden = true; }); next(); }
// A window of a Windows program only closes when the program says so (it may want to save first).
const shutting = w => w.ask ? w.ask() : close(w);
function close(w) { w.flush?.(); w.stop?.(); keepSize(w); wins.delete(w.app); w.box.inert = true; w.box.style.pointerEvents = 'none'; anim(w, [REST, { opacity: 0, transform: 'scale(.9)' }], 170, 'ease-in', () => w.box.remove()); next(); pins(); }
const toggle = w => { glide(w, () => { w.max = !w.max; if (!w.max) loose(w); place(w); }); keepSize(w); };
// Parts of the screen a window can fill: [left, top, width, height] from 0 to 1.
const ZONES = { full: [0, 0, 1, 1], left: [0, 0, .5, 1], right: [.5, 0, .5, 1], tl: [0, 0, .5, .5], tr: [.5, 0, .5, .5], bl: [0, .5, .5, .5], br: [.5, .5, .5, .5], big: [0, 0, .66, 1], side: [.66, 0, .34, 1] };
const area = v => { const [x, y, w, h] = ZONES[v], W = innerWidth, H = innerHeight - BAR; return { x: x * W, y: y * H, w: w * W, h: h * H }; };
const loose = w => { if (w.free) Object.assign(w, w.free); w.free = null; }; // back to the size it had before it was snapped
const settle = (w, v) => { w.max = v === 'full'; if (w.max) return; w.free ||= { x: w.x, y: w.y, w: w.w, h: w.h }; Object.assign(w, area(v)); };
const snapTo = (w, v) => { if (small()) return; glide(w, () => { settle(w, v); place(w); }); };
const keepSize = w => { if (/^exe/.test(w.app)) return; const { x, y, w: W, h } = w.free || w; if (root && !small()) spots({ size: { ...spots().size, [w.app]: { x, y, w: W, h, max: w.max } } }); };
const packed = () => [...wins.values()].filter(w => !/^exe/.test(w.app)).sort((a, b) => a.box.style.zIndex - b.box.style.zIndex).map(w => ({ app: w.app, x: w.x, y: w.y, w: w.w, h: w.h, max: w.max, minned: w.min, free: w.free, url: w.keep?.(), file: w.file }));
let saving = 0; const remember = () => { clearTimeout(saving); saving = setTimeout(() => { if (root) spots({ open: look().again ? packed() : [] }); }, 400); };
function layouts(w) { // the little pictures under the maximize button
  if (small() || !wins.has(w.app) || popped?.name === 'layouts') return; const box = el('div', { className: 'olays' }, ...[['left', 'right'], ['big', 'side'], ['tl', 'tr', 'bl', 'br']].map(set => el('div', { className: 'olay' }, ...set.map(v => { const b = btn('', { left: 'Left half', right: 'Right half', big: 'Left two thirds', side: 'Right third', tl: 'Top left', tr: 'Top right', bl: 'Bottom left', br: 'Bottom right' }[v], () => { unpop(); focus(w); snapTo(w, v); }), z = ZONES[v]; b.style.cssText = `left:${z[0] * 100}%;top:${z[1] * 100}%;width:${z[2] * 100}%;height:${z[3] * 100}%`; return b; }))));
  const r = w.maxb.getBoundingClientRect(); pop('layouts', null, box, false); box.style.left = `${Math.max(6, Math.min(innerWidth - box.offsetWidth - 6, r.left + r.width / 2 - box.offsetWidth / 2))}px`; box.style.top = `${r.bottom + 4}px`; box.onpointerleave = () => setTimeout(() => { if (popped?.box === box && !box.matches(':hover')) unpop(); }, 250);
}

export function openApp(app, { game, at, file, show, admin, place: put } = {}) {
  if (!root || !APPS[app]) return; if (!APPS[app].hidden && gone.has(appPath(OS, app))) return void toast('').end(`${APPS[app][0]} was deleted. Put it back from the recycle bin.`, true); if (app === 'browser' && left('net')) return void toast('').end('No internet: the network driver is missing.', true);
  const had = wins.get(app); if (had && admin && !had.admin) { close(had); return openApp(app, { game, at, file, show, admin }); }
  if (had) { focus(had); if (game) inside(had)?.sicPlay?.(game); if (file !== undefined) had.open?.(file); if (show) had.show?.(show); return keyboard(had); }
  const n = wins.size % 6, [, , , make, dw = 1000, dh = 700] = APPS[app], was = spots().size?.[app], w = { app, file, admin: !!admin, w: Math.min(dw, innerWidth * (make ? .9 : .74)), h: Math.min(dh, (innerHeight - BAR) * .84), max: false, min: false, ...(was && [was.x, was.y, was.w, was.h].every(Number.isFinite) ? was : {}), ...at, ...put }; w.x ??= (innerWidth - w.w) / 2 - 60 + n * 28; w.y ??= Math.max(0, Math.min(innerHeight - BAR - w.h - 4, (innerHeight - BAR - w.h) / 2 - 40 + n * 28));
  const name = APPS[app][0], head = el('span', { textContent: admin ? `Administrator: ${name}` : name }), bar = el('div', { className: 'otitle' }), grip = el('div', { className: 'ogrip' });
  w.maxb = btn('octl', 'Maximize or restore', () => { unpop(); toggle(w); }); let wait = 0; w.maxb.onpointerenter = e => { if (e.pointerType === 'mouse') wait = setTimeout(() => layouts(w), 500); }; w.maxb.onpointerleave = w.maxb.onpointerdown = () => clearTimeout(wait); w.box = el('section', { className: 'owin' }); w.box.setAttribute('aria-label', name);
  w.title = t => { head.textContent = t; }; bar.append(icon(app), head, btn('octl', 'Minimize', () => minimize(w), svg('min')), w.maxb, btn('octl oclose', 'Close', () => shutting(w), svg('close')));
  w.box.append(bar); if (!make) w.frame = el('iframe', { title: name, allow: 'fullscreen; autoplay; clipboard-write; gamepad', allowFullscreen: true });
  if (make) { w.body = el('div', { className: 'obody' }); w.box.append(w.body); make(w, OS); if (show) w.show?.(show); } else if (app === 'browser') browser(w); else {
    w.frame.src = `index.html?app=${app}${game ? `&game=${encodeURIComponent(game)}` : ''}#/${app}`; w.box.append(w.frame);
    w.frame.onload = () => { mark(w); const f = inside(w); f?.addEventListener('pointerdown', () => { if (front !== w || opened() || popped) focus(w); }, true); f?.addEventListener('keydown', keys, true); keyboard(w); };
  }
  w.box.append(grip); w.box.addEventListener('pointerdown', () => { if (front !== w || overview) focus(w); });
  bar.oncontextmenu = e => { e.preventDefault(); ctx(e.clientX, e.clientY, [[w.max ? 'Restore' : 'Maximize', () => toggle(w)], ['Minimize', () => minimize(w)], null, ['Left half', () => snapTo(w, 'left')], ['Right half', () => snapTo(w, 'right')], null, ['Close', () => shutting(w)]]); };
  bar.ondblclick = e => { if (!e.target.closest('button')) toggle(w); }; drag(bar, w, false); drag(grip, w, true);
  wins.set(app, w); pins(); desk.append(w.box); place(w); focus(w); hop(app); if (make) keyboard(w); if (w.minned) { w.min = w.box.hidden = true; next(); } else if (!at) anim(w, [{ opacity: 0, transform: 'translateY(36px) scale(.88)' }, REST], 360, OUT);
}
// Moving and resizing. Dropped on the top edge it fills the screen, on a side it fills that half.
function drag(handle, w, size) {
  let g = null; const hint = v => {
    let h = desk.querySelector('.osnap'); if (!v && !h) return; const at = (k, r) => { k.left = `${r.x}px`; k.top = `${r.y}px`; k.width = `${r.w}px`; k.height = `${r.h}px`; };
    if (!v) { h.className = 'osnapout'; return setTimeout(() => h.remove(), 200); } if (h?.dataset.v === v) return;
    if (!h) { h = desk.appendChild(el('div', { className: 'osnap' })); at(h.style, { x: w.x + g.tx, y: w.y + g.ty, w: w.box.offsetWidth, h: w.box.offsetHeight }); h.offsetWidth; } h.dataset.v = v; const r = area(v); at(h.style, { x: r.x + 6, y: r.y + 6, w: r.w - 12, h: r.h - 12 });
  };
  // The window trails the pointer by a few hundredths of a second, which evens out jumpy mice and touchscreens.
  const step = now => {
    if (!g) return; const k = still() ? 1 : 1 - Math.exp(-Math.min(50, now - g.at) / 38); g.at = now; g.cx += (g.tx - g.cx) * k; g.cy += (g.ty - g.cy) * k;
    if (size) { w.w = g.ww + g.cx; w.h = g.wh + g.cy; place(w); } else w.box.style.transform = `translate(${g.cx}px,${g.cy}px)`;
    g.raf = requestAnimationFrame(step);
  };
  handle.onpointerdown = e => { if (e.button || e.target.closest('button') || small() || size && w.fixed) return; g = { x: e.clientX, y: e.clientY, wx: w.x, wy: w.y, ww: w.w, wh: w.h, cx: 0, cy: 0, tx: 0, ty: 0, moved: false, snap: '' }; handle.setPointerCapture(e.pointerId); };
  handle.onpointermove = e => {
    if (!g || size && w.max) return; const dx = e.clientX - g.x, dy = e.clientY - g.y; if (!g.moved && Math.hypot(dx, dy) < 5) return;
    if (!g.moved) { // the frames would swallow the pointer, so they're switched off until it's let go
      g.moved = true; root.classList.add('odrag'); w.anim?.cancel(); w.anim = null; if (!size) w.box.classList.add('lift');
      if ((w.max || w.free) && !size) { const k = (g.x - w.box.offsetLeft) / w.box.offsetWidth, y = w.box.offsetTop; w.max = false; loose(w); w.x = g.wx = g.x - w.w * k; w.y = g.wy = y; place(w); if (!still()) w.box.animate({ scale: [1.12, 1], opacity: [.7, 1] }, { duration: 220, easing: OUT }); }
      g.at = performance.now(); g.raf = requestAnimationFrame(step);
    }
    g.tx = dx; g.ty = size ? dy : Math.max(-g.wy, dy); if (!size) { const L = e.clientX < 6, R = e.clientX > innerWidth - 7, T = e.clientY < 70, B = e.clientY > innerHeight - BAR - 70; g.snap = L ? T ? 'tl' : B ? 'bl' : 'left' : R ? T ? 'tr' : B ? 'br' : 'right' : e.clientY < 6 ? 'full' : ''; hint(g.snap); }
  };
  handle.onpointerup = handle.onpointercancel = () => {
    if (!g) return; const d = g; g = null; cancelAnimationFrame(d.raf); root.classList.remove('odrag'); hint(''); w.box.classList.remove('lift'); if (!d.moved) return;
    glide(w, () => {
      if (size) { w.w = d.ww + d.tx; w.h = d.wh + d.ty; } else { w.x = d.wx + d.tx; w.y = d.wy + d.ty; }
if (d.snap) { w.free = { x: d.wx, y: Math.max(20, d.wy), w: w.w, h: w.h }; if (d.snap === 'full') { Object.assign(w, w.free); w.free = null; } settle(w, d.snap); } else if (size) w.free = null; place(w);
    }, d.snap ? 320 : 180); keepSize(w); remember();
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
  if (v && (left('start') || left('explorer'))) return left('explorer') || toast('').end('startmenu.exe is missing.', true); if (v ? opened() : start.hidden || shut) return; clearTimeout(shut); shut = 0; $('ostart').setAttribute('aria-expanded', v); start.classList.toggle('shut', !v);
  if (v) { start.hidden = false; const q = start.querySelector('input'); q.value = ''; fill(''); q.focus(); } else if (still()) start.hidden = true; else shut = setTimeout(() => { shut = 0; start.hidden = true; }, 190);
};
const opened = () => !start.hidden && !shut;
const apps = () => Object.keys(APPS).filter(k => !APPS[k].hidden && !gone.has(appPath(OS, k))), games = () => gameNames().filter(g => !gone.has(`C:\\Program Files\\Games\\${g}.exe`)); // what's still installed
const run = (k, o) => { menu(false); openApp(k, o); };
function fill(q) {
  q = q.trim().toLowerCase(); const list = start.querySelector('.olist'), all = games(), row = (k, t, note, o) => btn('orow', t, () => run(k, o), icon(k), el('span', {}, t, el('small', { textContent: note })));
  const grid = el('div', { className: 'ogrid' }, ...apps().map(k => { const b = btn('otile', APPS[k][0], () => run(k), icon(k), el('span', { textContent: APPS[k][0] })); b.oncontextmenu = e => { e.preventDefault(); ctx(e.clientX, e.clientY, appMenu(k)); }; return b; }));
  if (!q) { const recent = store.get('recent', []).filter(n => all.includes(n)).slice(0, 6); return list.replaceChildren(el('h2', { textContent: 'Apps' }), grid, el('h2', { textContent: 'Recommended' }), el('div', { className: 'orows' }, ...(recent.length ? recent : all.slice(0, 6)).map(n => row('games', n, recent.length ? 'Played recently' : 'Game', { game: n })))); }
  const found = [...apps().filter(k => APPS[k][0].toLowerCase().includes(q)).map(k => row(k, APPS[k][0], 'App')), ...files.all().filter(f => !f.bin && f.name.toLowerCase().includes(q)).slice(0, 6).map(f => btn('orow', f.name, () => { menu(false); openFile(OS, f); }, signFor(OS, { f }), el('span', {}, files.label(f), el('small', { textContent: f.kind === 'pic' ? 'Picture' : f.kind === 'note' ? 'Note' : 'File' })))), ...all.filter(n => n.toLowerCase().includes(q)).slice(0, 14).map(n => row('games', n, 'Game', { game: n }))];
  list.replaceChildren(found.length ? el('div', { className: 'orows' }, ...found) : el('p', { textContent: 'Nothing found.' }));
}
function tasks() {
  for (const b of dock.querySelectorAll('[data-app]')) { const w = wins.get(b.dataset.app); b.classList.toggle('on', !!w); b.classList.toggle('front', !!w && w === front); }
}
const appMenu = k => { const w = wins.get(k), P = look().pins; if (APPS[k].hidden) return [[w?.min ? 'Show' : 'Minimize', () => w && (w.min ? focus(w) : minimize(w))], ['Close', () => w && shutting(w)]]; return menuFor(OS, { name: APPS[k][0], path: appPath(OS, k), app: k, more: [P.includes(k) ? ['Unpin from taskbar', () => setLook({ pins: P.filter(x => x !== k) })] : ['Pin to taskbar', () => setLook({ pins: [...P, k] })], ...(w ? [[w.min ? 'Show' : 'Minimize', () => w.min ? focus(w) : minimize(w)], ['Close', () => close(w)]] : []), null] }, w); };
// The taskbar: what's pinned, then anything else that's open.
function pins() {
  if (!root) return; const want = [...new Set([...look().pins.filter(k => !gone.has(appPath(OS, k))), ...wins.keys()])], have = [...dock.querySelectorAll('[data-app]')]; if (have.map(b => b.dataset.app).join() !== want.join()) {
    const old = Object.fromEntries(have.map(b => [b.dataset.app, [b, b.offsetLeft]])); have.forEach(b => b.remove());
    for (const k of want) dock.append(old[k]?.[0] || (() => { const b = btn('otask', APPS[k][0], () => { const w = wins.get(k); if (w && w === front && !overview) minimize(w); else openApp(k); }, icon(k)); b.dataset.app = k; b.oncontextmenu = e => { e.preventDefault(); ctx(e.clientX, innerHeight - BAR - 6, appMenu(k)); }; if (!still()) b.animate({ opacity: [0, 1], scale: [.5, 1] }, { duration: 260, easing: OUT }); return b; })());
    if (!still()) for (const k of want) if (old[k]) { const d = old[k][1] - old[k][0].offsetLeft; if (d) old[k][0].animate({ transform: [`translateX(${d}px)`, 'none'] }, { duration: 260, easing: OUT }); }
  } tasks();
}
let power = null; // the battery, where the browser tells
const tick = () => { if (!root) return; const d = new Date(); if (left('clock')) return time.replaceChildren('--:--', el('br'), '--/--/----'); time.replaceChildren(d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', ...(look().secs ? { second: '2-digit' } : {}) }), el('br'), d.toLocaleDateString()); quick.textContent = `${left('net') ? '🚫' : navigator.onLine ? '📶' : '✈️'}${power ? ` ${power.charging ? '🔌' : '🔋'} ${Math.round(power.level * 100)}%` : ' ⚙'}`; };

// ---- quick settings and the calendar ----
function quicks(by) {
  const box = el('div', { className: 'oquick' }), full = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {});
  const draw = () => {
    const L = look(), tile = (sign, t, on, f) => { const b = el('button', { type: 'button', className: 'oqt', onclick: () => { f(); setTimeout(draw, 80); } }, el('i', { textContent: sign }), el('span', { textContent: t })); b.setAttribute('aria-pressed', on); return b; }, was = [...box.querySelectorAll('button')].indexOf(document.activeElement);
    const dim = el('input', { type: 'range', min: 30, max: 100, value: 100 - L.dim, oninput: () => setLook({ dim: 100 - dim.value }) }); dim.setAttribute('aria-label', 'Brightness');
    box.replaceChildren(el('div', { className: 'oqs' }, ...(document.fullscreenEnabled ? [tile('⛶', 'Full screen', !!document.fullscreenElement, full)] : []), tile('🌙', 'Dark mode', L.dark, () => setLook({ dark: !L.dark })), tile('🔆', 'Night light', L.night, () => setLook({ night: !L.night })), tile('🎞️', 'Animations', prefs.motion, () => prefs.save({ motion: !prefs.motion })), tile('🔒', 'Lock', false, lock), tile('🖌️', 'Personalize', false, () => openApp('personalize'))),
      el('label', {}, '☀️', dim), el('p', { textContent: `${navigator.onLine ? 'Online' : 'Offline'}${power ? `, battery ${Math.round(power.level * 100)}%${power.charging ? ' and charging' : ''}` : ''}` })); if (was >= 0) box.querySelectorAll('button')[was]?.focus();
  };
  draw(); pop('quick', by, box);
}
function calendar(by) {
  const box = el('div', { className: 'ocal' }), now = new Date(); let y = now.getFullYear(), m = now.getMonth();
  const draw = () => {
    const first = new Date(y, m, 1), days = new Date(y, m + 1, 0).getDate(), go = n => () => { const d = new Date(y, m + n); y = d.getFullYear(); m = d.getMonth(); draw(); box.querySelectorAll('button')[n < 0 ? 0 : 1].focus(); };
    box.replaceChildren(el('h2', { textContent: now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' }) }), el('div', { className: 'ocalh' }, el('b', { textContent: first.toLocaleDateString([], { month: 'long', year: 'numeric' }) }), btn('octl', 'Month before', go(-1), '‹'), btn('octl', 'Next month', go(1), '›')),
      el('div', { className: 'ocald' }, ...[...Array(7)].map((_, i) => el('small', { textContent: new Date(2023, 0, 1 + i).toLocaleDateString([], { weekday: 'narrow' }) })), ...[...Array(first.getDay())].map(() => el('span')), ...[...Array(days)].map((_, i) => el('span', { textContent: i + 1, className: i + 1 === now.getDate() && m === now.getMonth() && y === now.getFullYear() ? 'today' : '' }))));
  };
  draw(); pop('calendar', by, box);
}

// ---- lock screen and all windows at once ----
function lock() {
  if (root.querySelector('.olock')) return; unpop(); menu(false); for (const w of wins.values()) { w.flush?.(); tell(w, 'sic', { type: 'pause' }); }
  const t = el('b'), d = el('span'), box = el('div', { className: 'olock', tabIndex: 0 }, t, d, el('p', { textContent: 'Click or press any key' })), show = () => { const n = new Date(); t.textContent = n.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); d.textContent = n.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' }); }, every = setInterval(show, 1000); show();
  box.setAttribute('aria-label', 'Locked. Press any key to go back.'); box.style.background = root.querySelector('.owall').style.background; const open = () => { clearInterval(every); box.onpointerdown = box.onkeydown = null; rest.forEach(e => e.inert = false); if (still()) box.remove(); else box.animate({ transform: ['none', 'translateY(-100%)'] }, { duration: 420, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'both' }).onfinish = () => box.remove(); if (front) keyboard(front); };
  const rest = [...root.children]; rest.forEach(e => e.inert = true); box.onpointerdown = open; box.onkeydown = e => { e.preventDefault(); e.stopPropagation(); open(); }; root.append(box); box.focus(); if (!still()) box.animate({ opacity: [0, 1] }, { duration: 250 });
}
let overview = false;
function viewAll() {
  if (overview) return leaveView(); const all = [...wins.values()]; if (!all.length) return; unpop(); menu(false); overview = true; root.classList.add('oview2'); const W = innerWidth, H = innerHeight - BAR, cols = Math.ceil(Math.sqrt(all.length * W / H * .8)), rows = Math.ceil(all.length / cols), cw = (W - 40) / cols, ch = (H - 40) / rows;
  all.forEach((w, i) => {
    const hid = w.min; w.box.hidden = false; const b = w.box, k = Math.min((cw - 24) / b.offsetWidth, (ch - 24) / b.offsetHeight, 1), row = i / cols | 0, inRow = row === rows - 1 ? all.length - row * cols : cols, x = 20 + (W - 40 - inRow * cw) / 2 + (i % cols + .5) * cw - b.offsetWidth / 2, y = 20 + (row + .5) * ch - b.offsetHeight / 2, to = { opacity: 1, transform: `translate(${x - b.offsetLeft}px,${y - b.offsetTop}px) scale(${k})` };
    const from = hid ? docked(w) : { opacity: 1, transform: getComputedStyle(b).transform }; w.anim?.cancel(); w.view = to; w.anim = b.animate([from, to], { duration: still() ? 0 : 360, easing: OUT, fill: 'both' });
  });
}
function leaveView(pick) {
  overview = false; root.classList.remove('oview2'); if (pick) pick.min = false;
  for (const w of wins.values()) { const from = w.view || REST; w.view = null; if (w.min) anim(w, [from, docked(w)], 240, IN, () => { w.box.hidden = true; }); else anim(w, [from, REST], 320, OUT); } if (pick) { focus(pick); keyboard(pick); }
}
const bareDesk = () => { if (overview) leaveView(); const open = [...wins.values()].filter(w => !w.min); if (open.length) { shown = open; open.forEach(minimize); } else { shown.filter(w => wins.get(w.app) === w).forEach(focus); shown = []; } }; let shown = [];

const KEYS = [['Ctrl + K', 'Start menu and search'], ['Alt + Shift + ← or →', 'Fill half of the screen'], ['Alt + Shift + ↑ or ↓', 'Maximize, or shrink and minimize'], ['Alt + Shift + Tab key ( ` )', 'Next window'], ['Alt + Shift + A', 'See all windows'], ['Alt + Shift + D', 'Show the desktop'], ['Alt + Shift + X', 'Close the window'], ['Alt + Shift + L', 'Lock']]; KEYS[3][0] = 'Alt + Shift + `';
const keys = e => {
  if (!root || document.querySelector('dialog[open]') || root.querySelector('.olock,.obsod,.orecover') || document.getElementById('world')) return; if (e.target.classList?.contains('oprog') && !(e.altKey && e.shiftKey)) return; const own = e.view === window, stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' || own && e.key === '/' && !e.target.closest?.('input,textarea,select')) { stop(); if (!own) window.focus(); return menu(!opened()); }
  if (e.key === 'Escape' && own) { if (popped) { stop(); const by = popped.by; unpop(); return by?.focus(); } if (opened()) { menu(false); return $('ostart').focus(); } if (overview) return leaveView(); }
  if (e.altKey && e.shiftKey) {
    const w = front, act = { ArrowLeft: () => w && snapTo(w, 'left'), ArrowRight: () => w && snapTo(w, 'right'), ArrowUp: () => w && !w.max && toggle(w), ArrowDown: () => w && (w.max ? toggle(w) : w.free ? glide(w, () => { loose(w); place(w); }) : minimize(w)), KeyA: viewAll, KeyD: bareDesk, KeyL: lock, KeyX: () => w && shutting(w), Backquote: () => { const l = [...wins.values()]; if (l.length) { const n = l[(l.indexOf(front) + 1) % l.length]; focus(n); keyboard(n); } } }[e.code]; if (act) { stop(); if (!e.repeat) act(); } return;
  }
  if (own && front?.key && (document.activeElement === document.body || front.box.contains(document.activeElement))) front.key(e);
};
const fit = () => { if (overview) leaveView(); for (const w of wins.values()) { place(w); } icons(); };

// ---- icons on the desktop ---- They can be dragged to any free place in the grid.
const CELL = [92, 92];
function icons() {
  if (!root) return; const box = desk.querySelector('.oicons'), rows = Math.max(1, box.clientHeight / CELL[1] | 0), cols = Math.max(1, box.clientWidth / CELL[0] | 0), saved = spots().icons || {}, taken = new Set(), at = {}, all = [...box.children];
  const free = () => { for (let c = 0; ; c++) for (let r = 0; r < rows; r++) if (!taken.has(`${c},${r}`)) return [c, r]; };
  for (const b of all) { const p = saved[b.dataset.icon]; if (Array.isArray(p) && p[0] < cols && p[1] < rows && p[0] >= 0 && p[1] >= 0 && !taken.has(p.join())) { at[b.dataset.icon] = p; taken.add(p.join()); } }
  for (const b of all) { const k = b.dataset.icon; if (!at[k]) { at[k] = free(); taken.add(at[k].join()); } b.style.left = `${at[k][0] * CELL[0]}px`; b.style.top = `${at[k][1] * CELL[1]}px`; b.cell = at[k]; }
}
function shortcut(k, name, sign, run, more) {
  const b = btn('oshort', `Open ${name}`, () => { if (!moved) run(); }, sign, el('span', { textContent: name })); b.dataset.icon = k; let g = null, moved = false;
  b.onpointerdown = e => { moved = false; if (!e.button) { g = { x: e.clientX, y: e.clientY }; b.setPointerCapture(e.pointerId); } };
  b.onpointermove = e => { if (!g) return; const dx = e.clientX - g.x, dy = e.clientY - g.y; if (!moved && Math.hypot(dx, dy) < (e.pointerType === 'mouse' ? 6 : 14)) return; moved = true; b.classList.add('lift'); b.style.transform = `translate(${dx}px,${dy}px)`; };
  b.onpointerup = b.onpointercancel = e => {
    if (!g) return; const d = [e.clientX - g.x, e.clientY - g.y]; g = null; if (!moved) return; const a = b.getBoundingClientRect(), box = desk.querySelector('.oicons'), to = [Math.round((b.offsetLeft + d[0]) / CELL[0]), Math.round((b.offsetTop + d[1]) / CELL[1])], all = [...box.children], other = all.find(o => o !== b && o.cell.join() === to.join()), old = b.cell;
    if (to[0] >= 0 && to[1] >= 0 && to[0] < (box.clientWidth / CELL[0] | 0) && to[1] < (box.clientHeight / CELL[1] | 0)) { const now = Object.fromEntries(all.map(o => [o.dataset.icon, o.cell])); now[k] = to; if (other) now[other.dataset.icon] = old; spots({ icons: now }); } // on top of another one: they swap
    b.classList.remove('lift'); b.style.transform = ''; icons(); const z = b.getBoundingClientRect(); if (!still()) b.animate({ transform: [`translate(${a.x - z.x}px,${a.y - z.y}px)`, 'none'] }, { duration: 240, easing: OUT });
  };
  b.oncontextmenu = e => { e.preventDefault(); e.stopPropagation(); ctx(e.clientX, e.clientY, more()); }; return b;
}
// The icons: every app that's installed, the recycle bin, and what's in the Desktop folder.
let shownDesk = '';
function fillDesk() {
  if (!root) return; const at = join(HOME(), 'Desktop'), { d, fs } = folder(at, OS), own = [...d.map(n => ({ dir: true, name: n, path: join(at, n) })), ...fs.filter(x => x.f)], key = JSON.stringify([left('icons'), apps(), own.map(x => [x.name, x.f?.id, x.f?.at])]), box = desk.querySelector('.oicons'); if (key === shownDesk && box.children.length) return; shownDesk = key;
  const bin = icon('files'); if (!left('icons')) { bin.textContent = '🗑️'; bin.style.background = 'linear-gradient(145deg,#eef2f7,#9fb0c6)'; }
  box.replaceChildren(...apps().map(k => shortcut(k, APPS[k][0], icon(k), () => openApp(k), () => appMenu(k))), shortcut('bin', 'Recycle bin', bin, () => openApp('files', { show: 'bin' }), () => [['Open', () => openApp('files', { show: 'bin' })]]), ...own.map(x => shortcut(x.f ? x.f.id : x.path, x.name, signFor(OS, x), () => openItem(OS, x), () => menuFor(OS, x)))); icons();
}
// Something in the system was deleted or put back.
let lost = new Set();
function changed() {
  if (!root) return; if (left('kernel')) return crash(); const now = new Set(Object.keys(gone.all())), game = p => p.startsWith('c:\\program files\\games\\'); if ([...now, ...lost].some(p => game(p) && now.has(p) !== lost.has(p)) && wins.has('games')) { const f = wins.get('games').frame; f.src = f.src; } lost = now;
  for (const k of Object.keys(APPS)) if (!APPS[k].hidden && gone.has(appPath(OS, k)) && wins.has(k)) close(wins.get(k)); dress(); for (const w of wins.values()) mark(w); shownDesk = ''; fillDesk(); for (const b of dock.querySelectorAll('[data-app] .oicon')) b.replaceWith(icon(b.parentNode.dataset.app)); menu(false); root.querySelector('.omissing')?.remove();
  if (left('explorer')) root.append(el('div', { className: 'omissing' }, el('p', { textContent: 'explorer.exe is missing, so there\'s no taskbar.' }), btn('btn main', 'Repair', repair, 'Repair')));
}
const repair = () => { gone.repair(); toast('').end('Repaired. Every system file and app is back.'); };
// The blue screen, then the repair screen. Test OS only starts again once it's repaired.
function crash() { if (root.querySelector('.obsod')) return; endPrograms(); unpop(); for (const d of root.querySelectorAll('dialog')) d.close(); flush(); const n = el('b', { textContent: '0% complete' }), box = el('div', { className: 'obsod' }, el('h1', { textContent: ':(' }), el('p', { textContent: 'Your device ran into a problem because you deleted kernel.sys. We\'re just collecting some info, and then we\'ll restart for you.' }), n, el('p', { textContent: 'Stop code: KERNEL_MISSING' })); root.append(box); let v = 0; const t = setInterval(() => { v = Math.min(100, v + 7 + Math.random() * 14 | 0); n.textContent = `${v}% complete`; if (v < 100) return; clearInterval(t); setTimeout(() => { if (root?.contains(box)) { box.remove(); broken(); } }, 500); }, 250); }
function broken() {
  if (root.querySelector('.orecover')) return; const why = left('kernel') ? 'kernel.sys' : 'boot.mgr', box = el('div', { className: 'orecover' }, el('h1', { textContent: 'Test OS didn\'t start' }), el('p', { textContent: `${why} is missing. Your own files are safe.` }), el('div', { className: 'otools' }, btn('btn main', 'Repair Test OS', () => { gone.repair(); OS.restart(); }, 'Repair Test OS'), btn('btn', 'Leave Test OS', () => stopOS(), 'Leave Test OS')));
  for (const c of root.children) c.inert = true; root.append(box); box.querySelector('button').focus();
}
// What the apps in js/osapps.js can use.
const OS = { APPS, WALLS, KEYS, wins, icon, look, setLook, openApp: (...a) => openApp(...a), close: k => { const w = wins.get(k); if (w) w.kill ? w.kill() : close(w); }, root: () => root,
  // For the windows of Windows programs (js/osexe.js).
  addProgram: (k, app, image) => { APPS[k] = Object.assign(app, { hidden: true, image }); }, shut: k => { const w = wins.get(k); if (w) close(w); setTimeout(() => { if (!wins.has(k)) delete APPS[k]; }, 1000); }, nameProgram: (k, t) => { const w = wins.get(k), b = dock.querySelector(`[data-app=${k}]`); if (!w) return; APPS[k][0] = t; w.title(t); w.box.setAttribute('aria-label', t); if (b) { b.title = t; b.setAttribute('aria-label', t); } },
  sizeProgram: (k, W, H) => { const w = wins.get(k); if (!w || w.max) return; w.w = W; w.h = H; w.free = null; w.least = [Math.min(W, w.least[0]), Math.min(H, w.least[1])]; place(w); }, moveProgram: (k, dx, dy) => { const w = wins.get(k); if (!w || w.max || w.free || root.classList.contains('odrag')) return; w.x += dx; w.y += dy; place(w); },
  hide: k => { const w = wins.get(k); if (w) minimize(w); }, ctx, ask, uac, toast, addDir, lock, leave: () => stopOS(), restart: () => { const again = onexit; onexit = null; stopOS(); setTimeout(() => startOS({ exit: again }), 350); }, games, front: () => front, since: () => began, tidy: () => { spots({ icons: {} }); icons(); } };
const flush = () => { for (const w of wins.values()) w.flush?.(); };
// Clicking in a frame doesn't reach this page, so it's noticed by where the keyboard went.
const watch = () => { const f = document.activeElement; if (f === active) return; active = f; if (f?.tagName === 'IFRAME') for (const w of wins.values()) if (w.frame === f && !w.min) focus(w); };
const keyboard = w => { if (w === front && !opened() && !popped) { (w.first || w.frame || w.body).focus?.({ preventScroll: true }); active = document.activeElement; } }; // so a game can be played right away

// The logo: a graduation cap with sunglasses, because School Is Cool. Every copy needs its own color names, or hiding one would blank the others
let logos = 0;
function logo() {
  const n = `olg${++logos}`, box = el('i', { className: 'ologo' }), fade = (k, a, b) => `<linearGradient id="${n}${k}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
  box.innerHTML = `<svg viewBox="0 0 64 64" aria-hidden="true"><defs>${fade('a', '#5ff0e0', '#7a5cff')}${fade('b', '#ff5fa8', '#ff9a3d')}<linearGradient id="${n}c" gradientUnits="userSpaceOnUse" x1="0" x2="64"><stop stop-color="#ff5fa8"/><stop offset="1" stop-color="#ff9a3d"/></linearGradient></defs>
<g class="ocap"><path d="M32 5 58 17 32 29 6 17Z" fill="url(#${n}a)" stroke="url(#${n}a)" stroke-width="5" stroke-linejoin="round"/><g class="otassel"><path d="M32 16.500 58 18V27" fill="none" stroke="#ffd95a" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/><circle cx="58" cy="29" r="3.500" fill="#ffd95a"/></g></g>
<g class="oshades"><path d="M2 38.500H62" stroke="url(#${n}c)" stroke-width="5" stroke-linecap="round"/><path d="M6 39H28L26.500 50C26 54.500 23 57 19 57H14.500C10.500 57 7.500 54.500 7 50ZM36 39H58L57 50C56.500 54.500 53.500 57 49.500 57H45C41 57 38 54.500 37.500 50Z" fill="url(#${n}b)" stroke="url(#${n}b)" stroke-width="3" stroke-linejoin="round"/><path d="M13 44 18 51M43 44 48 51" stroke="#fff" stroke-width="3.500" stroke-linecap="round" opacity=".9"/></g></svg>`;
  return box;
}
export function startOS({ exit, windows } = {}) {
  if (root) return; onexit = exit; top = 1; began = performance.now(); overview = false; shown = [];
  desk = el('div', { className: 'odesk' }); time = el('span'); quick = el('span'); start = el('div', { id: 'omenu', hidden: true }); dock = el('div', { className: 'odock' });
  const go = btn('otask', 'Start', () => { unpop(); menu(!opened()); }, logo()), clock = btn('otime', 'Calendar', () => calendar(clock), time), sets = btn('otime oset', 'Quick settings', () => quicks(sets), quick); go.id = 'ostart'; go.setAttribute('aria-expanded', 'false');
  dock.append(go, btn('otask', 'See all windows', viewAll, el('i', { className: 'oboth' })));
  start.append(el('input', { type: 'search', placeholder: 'Search for apps, files and games', autocomplete: 'off', oninput: e => fill(e.target.value), onkeydown: e => { if (e.key === 'Enter') start.querySelector('.orow')?.click(); } }), el('div', { className: 'olist' }), el('div', { className: 'ofoot' }, el('span', { textContent: store.get('account', null)?.user || 'Guest' }), btn('btn', 'Lock', lock, '🔒 Lock'), btn('btn', 'Leave Test OS', stopOS, '⏻ Leave Test OS')));
  start.querySelector('input').setAttribute('aria-label', 'Search for apps, files and games');
  desk.append(el('div', { className: 'oicons' })); dropOn(desk, OS, () => join(HOME(), 'Desktop'));
  root = el('div', { id: 'os' }, el('div', { className: 'owall' }), desk, start, el('div', { className: 'obar' }, dock, el('div', { className: 'otray' }, sets, clock, btn('oshow', 'Show the desktop', bareDesk))), el('div', { className: 'onight', hidden: true }), el('div', { className: 'odim' }));
  root.addEventListener('pointerdown', e => { if (popped && !popped.box.contains(e.target) && !popped.by?.contains(e.target)) unpop(); }, true);
  desk.addEventListener('pointerdown', e => { if (e.target === desk || e.target.className === 'oicons') { if (overview) leaveView(); focus(null); } });
  desk.addEventListener('contextmenu', e => { if (e.target !== desk && e.target.className !== 'oicons') return; e.preventDefault(); ctx(e.clientX, e.clientY, [...folderMenu(OS, join(HOME(), 'Desktop')), null, ['Next wallpaper', () => { const k = Object.keys(WALLS); setLook({ wall: k[(k.indexOf(look().wall) + 1) % k.length] }); }], ['Put icons in order', OS.tidy], ['Personalize', () => openApp('personalize')], null, ['Task Manager', () => openApp('manager')], ['Terminal', () => openApp('terminal')], ...(gone.any() ? [null, ['Repair Test OS', repair]] : [])]); });
  document.body.append(root); document.body.classList.add('os'); if (document.activeElement !== document.body) document.activeElement?.blur(); dress(); shownDesk = ''; lost = new Set(Object.keys(gone.all())); fillDesk(); if (left('explorer') && !left('kernel')) changed();
  if (!windows) { const b = el('div', { className: 'oboot' }, logo(), el('div', { className: 'ospin' }), el('p', { textContent: 'Test OS' })); root.append(b); setTimeout(() => b.classList.add('gone'), 1300); setTimeout(() => b.remove(), 1800); if (!still()) desk.animate([{ transform: 'scale(1.06)' }, { transform: 'none' }], { duration: 900, delay: 1250, easing: OUT, fill: 'backwards' }); }
  ticking = [setInterval(tick, 1000), setInterval(watch, 250)]; addEventListener('keydown', keys, true); addEventListener('resize', fit); addEventListener('pagehide', flush); addEventListener('os-files', wallGone); for (const e of ['os-files', 'os-dirs']) addEventListener(e, fillDesk); addEventListener('os-gone', changed); window.sicOpen = openApp;
  if (left('kernel') || left('boot')) { broken(); return; }
  navigator.getBattery?.().then(b => { power = b; tick(); }).catch(() => {});
  const open = windows || look().again && spots().open || []; for (const at of Array.isArray(open) ? open : []) if (APPS[at?.app]) openApp(at.app, { at });
}
const wallGone = () => { if (String(look().wall).startsWith('pic:')) dress(); }; // that picture was changed or deleted
export function stopOS() {
  if (!root) return; endPrograms(); flush(); clearTimeout(saving); spots({ open: look().again ? packed() : [] }); unpop(); popped = null; for (const w of wins.values()) w.stop?.(); wins.clear(); removeEventListener('pagehide', flush); removeEventListener('os-files', wallGone); for (const e of ['os-files', 'os-dirs']) removeEventListener(e, fillDesk); removeEventListener('os-gone', changed); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); front = null; clearTimeout(shut); shut = 0; ticking.forEach(clearInterval); removeEventListener('keydown', keys, true); removeEventListener('resize', fit); const old = root; root = null; old.inert = true; old.id = 'osout'; old.classList.add('osbye'); for (const f of old.querySelectorAll('iframe')) f.remove(); setTimeout(() => old.remove(), still() ? 0 : 300); document.body.classList.remove('os'); delete window.sicOpen; onexit?.();
}
// The owner refreshed everyone: the same windows open again, each where it was.
addEventListener('sic-keep', e => {
  if (!root) return;
flush(); for (const w of wins.values()) { const f = inside(w), keep = {}; if (f) { keep.y = f.scrollY; tell(w, 'sic-keep', keep); try { sessionStorage.setItem(`sic_back_${w.app}`, JSON.stringify(keep)); } catch {} } } e.detail.os = packed();
});
