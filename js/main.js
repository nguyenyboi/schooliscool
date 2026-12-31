import { $, el, calm, exactDevice } from './util.js';
import { startBackground } from './background.js';
import { initGames, gameNames } from './arcade.js';
import { initTools } from './tools.js';
import { initProxies } from './proxies.js';
import { initAI } from './ai.js';
import { initChat } from './chat.js';
import { initPeople } from './global.js';
import { initSettings } from './settings.js';
import { initSeason } from './season.js';
import { logo } from './logos.js';
import { initLevel, dailyGames } from './level.js';
import { initSearch } from './search.js';
import { back } from './gate.js';
import { arrive, initMotion } from './motion.js';
import { startOS } from './os.js';

// ---- Loading screen ----
// Goes through these files one at a time. The whole thing takes SECONDS, split unevenly
// between the files, and each is only checked off once it has really loaded, so a slow connection takes longer.
const FILES = [
  ['css/style.css', 'Picking out the chalk colors'], ['fonts/cabin-sketch.woff2', 'Practicing the handwriting'], ['js/background.js', 'Waking up the background'], ['js/scenery.js', 'Painting the season'],
  ['js/games.js', 'Stacking 172 games'], ['js/games2.js', 'Shuffling the cards'], ['js/games3.js', 'Fueling the race cars'], ['js/sandbox.js', 'Pouring the sand'], ['js/battle.js', 'Lining up the armies'], ['js/arcade.js', 'Plugging in the arcade'], ['js/tools.js', 'Finding the calculator'], ['js/links.js', 'Sorting the proxies'],
  ['js/ai.js', 'Passing notes to the AI'], ['js/chat.js', 'Waking up the chat bots'], ['js/main.js', 'Ringing the bell'],
];
const SECONDS = 20;
function loader() {
  const box = $('loader'), bar = box.querySelector('.track'), list = $('files'), rest = [...document.body.children].filter(e => e !== box);
  let done = false; rest.forEach(e => e.inert = true);
  const finish = () => {
    if (done) return; done = true;
    box.classList.add('done'); rest.forEach(e => e.inert = false); setTimeout(() => box.remove(), 600);
  };
  const set = v => { const pct = Math.floor(v * 100 + 1e-6); bar.style.setProperty('--p', v); bar.setAttribute('aria-valuenow', pct); $('pct').textContent = pct + '%'; };
  // A curve from 0 to 1 that alternates between fast and slow stretches.
  const curve = () => {
    const n = 6, t = [0], v = [0];
    for (let i = 0, fast = Math.random() < .5; i < n; i++, fast = !fast) { t.push(t[i] + (fast ? .4 + Math.random() * .4 : 1 + Math.random())); v.push(v[i] + (fast ? 3 + Math.random() * 3 : .25 + Math.random() * .5)); }
    return p => { const x = p * t[n]; let i = 1; while (t[i] < x && i < n) i++; return (v[i - 1] + (v[i] - v[i - 1]) * (x - t[i - 1]) / (t[i] - t[i - 1])) / v[n]; };
  };
  const share = FILES.map(() => .5 + Math.random()), whole = share.reduce((a, b) => a + b), END = 500;
  const one = ([file, tip], i) => new Promise(next => {
    const mark = el('b'), row = el('li', {}, mark, el('span', { textContent: file })), at = curve(), ms = share[i] / whole * (SECONDS * 1000 - END), t0 = performance.now();
    let state = ''; list.append(row); $('tip').textContent = tip;
    fetch(file).then(async r => { if (!r.ok) throw 0; await r.arrayBuffer(); state = 'ok'; }).catch(() => state = 'bad');
    const step = () => {
      if (done) return;
      const p = Math.min(1, (performance.now() - t0) / ms);
      set((i + (state ? at(p) : Math.min(.95, at(p)))) / FILES.length); // waits near the end if the file is slow
      if (p < 1 || !state) return requestAnimationFrame(step);
      row.className = state; mark.textContent = state === 'ok' ? '✓' : '✗'; mark.setAttribute('aria-label', state === 'ok' ? 'Loaded' : "Couldn't load"); next();
    };
    step();
  });
  $('skip').onclick = finish;
  (async () => { for (const [i, f] of FILES.entries()) await one(f, i); await new Promise(r => setTimeout(r, END)); finish(); })();
}

// ---- Tabs ----
const names = ['main', 'games', 'tools', 'proxies', 'ai', 'chat', 'settings'], hooks = {};
let current = 'main', settle = null; const app = window.sicApp;
const fromHash = () => location.hash.replace(/^#\/?/, '');
const movePill = () => { const b = $('t-' + current); $('pill').style.width = b.offsetWidth + 'px'; $('pill').style.transform = `translateX(${b.offsetLeft}px)`; };
function show(name, focus) {
  if (!names.includes(name)) name = 'main';
  if (app && name !== app) { if (current === app) return parent.sicOpen?.(name); name = app; } // a window in Test OS only has its own tab
  const prev = current, changed = name !== prev;
  current = name; document.body.dataset.tab = name; if (changed) bare(false);
  names.forEach(n => { const b = $('t-' + n); b.setAttribute('aria-selected', n === name); b.tabIndex = n === name ? 0 : -1; });
  movePill(); if (focus) $('t-' + name).focus();
  // '#/games' rather than '#games', so the browser doesn't scroll to the panel as an anchor.
  if (fromHash() !== name) history[changed ? 'pushState' : 'replaceState'](null, '', '#/' + name);
  if (!changed) return;
  hooks[prev]?.hide?.();
  settle?.(); // end a transition that is still in progress
  const from = $(prev), to = $(name), dir = Math.sign(names.indexOf(name) - names.indexOf(prev));
  to.hidden = false; hooks[name]?.show?.();
  if (calm.matches || !prefs.motion) { from.hidden = true; scrollTo(0, 0); return; }
  // Pin the outgoing panel where it is on screen so scrolling to the top doesn't jerk it.
  const y = scrollY; scrollTo(0, 0);
  from.style.cssText = `pointer-events:none;height:${innerHeight}px;overflow:hidden`;
  from.scrollTop = y;
  const out = from.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${-36 * dir}px) scale(.985)` }], { duration: 170, easing: 'ease-in', fill: 'forwards' });
  const inn = to.animate([{ opacity: 0, transform: `translateX(${44 * dir}px)` }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 70, easing: 'cubic-bezier(.16,.9,.2,1)', fill: 'backwards' }); arrive(to);
  const hide = () => { from.hidden = true; from.style.cssText = ''; out.cancel(); };
  out.onfinish = hide;
  settle = () => { hide(); inn.cancel(); settle = null; };
  inn.onfinish = () => settle = null;
}
names.forEach((n, i) => {
  $('t-' + n).onclick = () => show(n);
  $('t-' + n).onkeydown = e => {
    const j = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: names.length - 1 }[e.key];
    if (j !== undefined) { e.preventDefault(); show(names[(j + names.length) % names.length], true); }
  };
});
addEventListener('popstate', () => show(fromHash() || 'main'));
addEventListener('resize', movePill); document.fonts?.ready.then(movePill); { const o = new ResizeObserver(movePill); o.observe($('pill').parentNode); names.forEach(n => o.observe($('t-' + n))); } // fonts and screen sizes change the buttons later

prefs.apply(); initMotion(); exactDevice().then(name => { $('device').textContent = name; $('oslogo').innerHTML = logo(name); });
if (!app) startBackground($('bg'));
// On anything that isn't a computer, ask once what it is. Settings can change it later.
let again = false; try { again = !!sessionStorage.getItem('sic_noload'); sessionStorage.removeItem('sic_noload'); } catch {} // reloaded by signing in or out: no second loading screen
const begin = () => prefs.loading && !again && !app ? loader() : $('loader').remove();
if (prefs.handheld && !prefs.screen && !app) {
  const box = $('which'); $('pick-' + prefs.guess()).classList.add('main'); box.addEventListener('cancel', e => e.preventDefault());
  for (const k of ['phone', 'tablet']) $('pick-' + k).onclick = () => { prefs.save({ screen: k }); box.close(); };
  box.onclose = () => { if (!prefs.screen) return box.showModal(); begin(); dispatchEvent(new Event('resize')); }; box.showModal(); $('pick-' + prefs.guess()).focus();
} else begin();
// Hide everything on the Main page except the scene.
// Time and date on the Main tab, in the device's own format. Checked every second, so it's right after sleep too.
const [clockTime, clockDate] = $('clock').children;
const tick = () => {
  const d = new Date(), time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  if (clockTime.textContent === time) return;
  clockTime.textContent = time; clockDate.textContent = d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
};
tick(); setInterval(tick, 1000);
const bare = v => { document.body.classList.toggle('bare', v); $('hide').firstChild.data = v ? 'Show' : 'Hide'; };
$('hide').onclick = () => bare(!document.body.classList.contains('bare'));
hooks.games = initGames();
initTools($('tools')); initProxies();
hooks.ai = initAI(); hooks.chat = initPeople(initChat()); hooks.settings = initSettings($('settings'));
hooks.main = initSeason({ play: () => show('games') });
const play = name => { if (app && app !== 'games') return parent.sicOpen?.('games', { game: name }); show('games'); hooks.games.start(name); };
initLevel(play);
// Today's games, on the Main page.
const today = () => $('daily').replaceChildren(...dailyGames().map(g => el('button', { className: g.done ? 'done' : '', onclick: () => play(g.name) }, el('img', { src: `img/covers/${gameNames().indexOf(g.name)}.webp`, alt: '', width: 320, height: 320 }), el('span', {}, el('b', { textContent: g.name }), el('small', { textContent: g.note })))));
const main = hooks.main; hooks.main = { ...main, show: () => { today(); main.show(); } }; document.addEventListener('visibilitychange', () => { if (!document.hidden && current === 'main') today(); });
if (!app) initSearch({ show, play, surprise: () => { show('games'); hooks.games.surprise(); } });
show(app || fromHash() || prefs.start); if (current === 'main') hooks.main.show();
if (app) window.sicPlay = play;
const wanted = app && new URLSearchParams(location.search).get('game');
if (back.game && current === 'games') play(back.game); else if (back.proxy && current === 'proxies') $('plaunch').click(); else if (back.y) requestAnimationFrame(() => scrollTo(0, back.y)); // the owner refreshed everyone
if (wanted && !back.game && gameNames().includes(wanted)) play(wanted);
// The Test OS button, next to the clock.
const desktop = windows => { if (current === 'main') hooks.main.hide(); startOS({ windows, exit: () => { if (current === 'main') hooks.main.show(); $('osbtn').focus(); } }); };
if (!app) { $('osbtn').onclick = () => desktop(); if (Array.isArray(back.os)) desktop(back.os); }
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
