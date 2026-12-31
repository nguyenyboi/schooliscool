// Game browser and player. The games themselves live in games.js as shared globals
// (G, game, score, over, px, py, held, down, raf, text, DIR), which this module drives.
import { $, el, store, pick, emit } from './util.js';
import { initSandbox, NAME as SANDBOX } from './sandbox.js';
import { initBattle, NAME as BATTLE } from './battle.js';

// Not canvas games like the others: they have their own screens, so they have no "make".
G.push([SANDBOX, '🧪', '#ffd36e', 'Over 200 elements that fall, burn, melt, grow and explode. Like Sandboxels.', null],
  [BATTLE, '⚔️', '#ff7a6b', 'Draw armies, then watch them fight. Soldiers, zombies, dragons and more. Like Battle Draw.', null]);
export const ENDLESS = [SANDBOX, BATTLE]; // no rounds to finish, so never the daily challenge

const best = (n, v) => { const b = store.get('best', {}); if (v > (b[n] || 0)) { b[n] = v; store.set('best', b); } return b[n] || 0; };
export const bestScores = () => store.get('best', {});
export const gameNames = () => G.map(g => g[0]);

export function initGames() {
  const cv = $('cv'), ctx = cv.getContext('2d'), art = i => `img/covers/${i}.webp`;
  let favs = store.get('favs', []), recent = store.get('recent', []), paused = false, index = 0;

  const cards = G.map(([n, , color], i) => {
    const small = el('small'), star = el('button', { className: 'star', textContent: '★' });
    const mark = () => { star.setAttribute('aria-pressed', favs.includes(n)); star.setAttribute('aria-label', (favs.includes(n) ? 'Unfavorite ' : 'Favorite ') + n); };
    star.onclick = () => { favs = favs.includes(n) ? favs.filter(f => f !== n) : [...favs, n]; store.set('favs', favs); mark(); apply(); };
    mark();
    const card = el('article', { className: 'card' }, el('button', { onclick: () => start(i) }, el('img', { src: '', loading: 'lazy', alt: '', width: 320, height: 320 }), el('b', { textContent: n }), small), star);
    card.querySelector('img').src = art(i);
    card.style.setProperty('--c', color);
    return { card, small, n, how: G[i][3], i };
  });
  $('list').append(...cards.map(c => c.card));

  const apply = () => {
    const q = $('q').value.trim().toLowerCase(), only = $('favs').getAttribute('aria-pressed') === 'true', b = bestScores();
    const rank = c => { const r = recent.indexOf(c.n); return r < 0 ? 1e3 : r; };
    const order = { default: (p, r) => p.i - r.i, az: (p, r) => p.n.localeCompare(r.n), best: (p, r) => (b[r.n] || 0) - (b[p.n] || 0) || p.i - r.i, recent: (p, r) => rank(p) - rank(r) || p.i - r.i }[$('sort').value];
    let shown = 0;
    [...cards].sort(order).forEach((c, k) => {
      c.card.style.order = k; c.small.textContent = b[c.n] ? 'Best ' + b[c.n] : 'Not played yet';
      const ok = (c.n + ' ' + c.how).toLowerCase().includes(q) && (!only || favs.includes(c.n));
      c.card.hidden = !ok; shown += ok;
    });
    $('count').textContent = shown ? `${shown} ${shown === 1 ? 'game' : 'games'}` : only && !q ? 'No favorites yet. Tap the star on a game to add it.' : 'No games match that search.';
  };
  $('q').oninput = $('sort').onchange = apply;
  $('favs').onclick = e => { e.target.setAttribute('aria-pressed', e.target.getAttribute('aria-pressed') !== 'true'); apply(); };
  $('surprise').onclick = () => start(pick(cards).i);
  apply();

  const setPause = v => { paused = v; $('pause').textContent = v ? 'Resume' : 'Pause'; };
  const back = () => $('back').click(), screens = { [SANDBOX]: initSandbox({ back }), [BATTLE]: initBattle({ back, ended: n => { const record = n > best(BATTLE, 0); best(BATTLE, n); emit('round', { name: BATTLE, score: n, record }); } }) }, closeScreens = () => Object.values(screens).filter(s => s.close()).length;
  { const b = bestScores(); if (b[SANDBOX]) { delete b[SANDBOX]; store.set('best', b); apply(); } } // it used to keep score
  function start(i) {
    closeScreens();
    cancelAnimationFrame(raf); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.shadowBlur = 0;
    const [n, , , how, make] = G[i];
    index = i; score = 0; over = false; px = 200; py = 0; held = {}; down = null; game = make?.() ?? null; setPause(false);
    recent = [n, ...recent.filter(r => r !== n)].slice(0, 30); store.set('recent', recent);
    $('browse').hidden = true; $('play').hidden = false; $('name').textContent = n; $('how').textContent = how; scrollTo(0, 0); emit('play', { name: n });
    if (!make) { $('play').hidden = true; screens[n].open(); return; }
    let last = performance.now(), acc = 0;
    const loop = now => {
      raf = requestAnimationFrame(loop);
      acc = paused ? 0 : acc + Math.min(100, now - last); last = now;
      while (acc >= 16.6) {
        acc -= 16.6; if (over) continue;
        ctx.clearRect(0, 0, 400, 500); game.u();
        if (over) { const record = score > best(n, 0); best(n, score); emit('round', { name: n, score, record }); ctx.fillStyle = '#0b1814cc'; ctx.fillRect(0, 185, 400, 125); text('Game over', 200, 230, 44); text('Press Restart or R', 200, 280, 22); }
      }
      $('info').textContent = paused ? 'Paused' : `Score ${score}   Best ${Math.max(score, best(n))}`;
    };
    raf = requestAnimationFrame(loop);
  }
  const stop = () => {
    if (closeScreens()) { $('browse').hidden = false; apply(); return; }
    if ($('play').hidden) return;
    cancelAnimationFrame(raf); const name = G[index][0]; if (!over && score > best(name, 0)) emit('round', { name, score, record: true }); best(name, score); game = null;
    if (document.fullscreenElement) document.exitFullscreen();
    $('play').hidden = true; $('browse').hidden = false; apply();
  };
  const full = () => document.fullscreenElement ? document.exitFullscreen() : $('stage').requestFullscreen?.().catch(() => {});
  $('back').onclick = () => { const c = cards[index].card; stop(); c.scrollIntoView({ block: 'center' }); c.querySelector('button').focus({ preventScroll: true }); };
  $('again').onclick = e => { e.target.blur(); start(index); };
  $('pause').onclick = e => { e.target.blur(); setPause(!paused); };
  $('full').onclick = e => { e.target.blur(); full(); };
  if (!document.fullscreenEnabled) $('full').hidden = true;
  document.addEventListener('visibilitychange', () => { if (document.hidden && game && !over) setPause(true); });

  const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left - cv.clientLeft) * 400 / cv.clientWidth, (e.clientY - r.top - cv.clientTop) * 500 / cv.clientHeight]; };
  cv.onpointerdown = e => { if (!game || paused) return; down = pos(e); [px, py] = down; held.touch = 1; if (!over) game.tap?.(...down); };
  cv.onpointermove = e => { if (game && !paused) [px, py] = pos(e); };
  addEventListener('pointerup', e => {
    held.touch = 0; if (!down || !game) return;
    const p = pos(e), a = p[0] - down[0], b = p[1] - down[1]; down = null;
    if (!over && !paused && Math.hypot(a, b) > 25) game.dir?.(Math.abs(a) > Math.abs(b) ? [Math.sign(a), 0] : [0, Math.sign(b)]);
  });
  addEventListener('pointercancel', () => { held.touch = 0; down = null; });
  addEventListener('keydown', e => {
    if (!game || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('nav,dialog,.quick')) return;
    const onButton = e.target.tagName === 'BUTTON', k = e.key;
    if (k === ' ' && onButton) return;
    if (DIR[k] || k === ' ') e.preventDefault();
    if (!e.repeat) { if (k === 'r') return start(index); if (k === 'p') return setPause(!paused); if (k === 'f') return full(); if (k === 'Escape' && !document.fullscreenElement) return $('back').click(); }
    if (paused) return;
    held[k] = 1; if (over) return;
    if (DIR[k]) game.dir?.(DIR[k]);
    if (k === ' ' && !e.repeat) game.tap?.(-99, -99);
  });
  addEventListener('keyup', e => { held[e.key] = 0; });
  addEventListener('blur', () => { held = {}; });
  addEventListener('sic', e => { if (e.detail.type === 'pause' && game && !over) setPause(true); });
  addEventListener('sic-keep', e => { if (!$('browse').hidden) return; const name = G[index][0]; e.detail.game = name; if (game && !over) best(name, score); });
  return { hide: stop, start: n => start(G.findIndex(g => g[0] === n)), surprise: () => start(pick(cards).i) };
}
