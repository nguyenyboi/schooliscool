import { $, calm } from './util.js';
import { background, startBackground } from './background.js';
import { initGames } from './arcade.js';
import { initTools } from './tools.js';
import { initProxies } from './proxies.js';
import { initAI } from './ai.js';
import { initChat } from './chat.js';
import { initSettings } from './settings.js';
import { initLevel } from './level.js';
import { initSearch } from './search.js';

// ---- Loading screen: exactly 10 seconds, in random bursts and crawls ----
const LOAD_MS = 10000;
function loader() {
  const box = $('loader'), bar = box.querySelector('.track'), rest = [...document.body.children].filter(e => e !== box);
  const n = 10, times = [0], vals = [0];
  for (let i = 0, fast = Math.random() < .5; i < n; i++, fast = !fast) {
    times.push(times[i] + (fast ? .4 + Math.random() * .4 : 1 + Math.random()));
    vals.push(vals[i] + (fast ? 3 + Math.random() * 3 : .25 + Math.random() * .5));
  }
  const at = p => { const t = p * times[n]; let i = 1; while (times[i] < t && i < n) i++; return (vals[i - 1] + (vals[i] - vals[i - 1]) * (t - times[i - 1]) / (times[i] - times[i - 1])) / vals[n]; };
  const tips = ['Sharpening the chalk', 'Waking up the chat bots', 'Stacking 150 games', 'Finding the calculator', 'Passing notes to the AI', 'Wiping the board'];
  const t0 = performance.now(); let done = false;
  rest.forEach(e => e.inert = true);
  const finish = () => {
    if (done) return; done = true;
    box.classList.add('done'); rest.forEach(e => e.inert = false); setTimeout(() => box.remove(), 600);
  };
  const step = () => {
    if (done) return;
    const p = Math.min(1, (performance.now() - t0) / LOAD_MS), v = at(p), pct = Math.floor(v * 100 + 1e-6);
    bar.style.setProperty('--p', v); bar.setAttribute('aria-valuenow', pct);
    $('pct').textContent = pct + '%'; $('tip').textContent = tips[Math.min(tips.length - 1, p * tips.length | 0)];
    p < 1 ? requestAnimationFrame(step) : finish();
  };
  $('skip').onclick = finish; step();
}

// ---- Tabs ----
const names = ['games', 'tools', 'proxies', 'ai', 'chat', 'settings'], hooks = {};
let current = 'games', settle = null;
const fromHash = () => location.hash.replace(/^#\/?/, '');
const movePill = () => { const b = $('t-' + current); $('pill').style.width = b.offsetWidth + 'px'; $('pill').style.transform = `translateX(${b.offsetLeft}px)`; };
function show(name, focus) {
  if (!names.includes(name)) name = 'games';
  const prev = current, changed = name !== prev;
  current = name; document.body.dataset.tab = name;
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
  const out = from.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${-60 * dir}px)` }], { duration: 200, easing: 'ease-in', fill: 'forwards' });
  const inn = to.animate([{ opacity: 0, transform: `translateX(${70 * dir}px)` }, { opacity: 1, transform: 'none' }], { duration: 380, delay: 90, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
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
addEventListener('popstate', () => show(fromHash() || 'games'));
addEventListener('resize', movePill); document.fonts?.ready.then(movePill);

prefs.apply();
startBackground($('bg')); prefs.loading ? loader() : $('loader').remove();
hooks.games = initGames(playing => background.paused = playing);
initTools($('tools')); initProxies();
hooks.ai = initAI(); hooks.chat = initChat(); hooks.settings = initSettings($('settings'));
const play = name => { show('games'); hooks.games.start(name); };
initLevel(play); initSearch({ show, play, surprise: () => { show('games'); hooks.games.surprise(); } });
show(fromHash() || prefs.start);
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
