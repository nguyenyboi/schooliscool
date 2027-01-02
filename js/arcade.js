// Game browser and player. The games themselves live in games.js as shared globals
// (G, game, score, over, px, py, held, down, raf, text, DIR), which this module drives.
import { $, el, store, pick, emit } from './util.js';
import { grow, moving, rearrange, shrink } from './motion.js';
import { initSandbox, NAME as SANDBOX } from './sandbox.js';
import { initBattle, NAME as BATTLE } from './battle.js';

// Not canvas games like the others: they have their own screens, so they have no "make".
// They stay at 150 and 151, whatever is added after them, because covers are numbered.
G.splice(150, 0, [SANDBOX, '🧪', '#ffd36e', 'Over 200 elements that fall, burn, melt, grow and explode. Like Sandboxels.', null],
  [BATTLE, '⚔️', '#ff7a6b', 'Draw armies, then watch them fight. Soldiers, zombies, dragons and more. Like Battle Draw.', null]);
export const ENDLESS = [SANDBOX, BATTLE]; // no rounds to finish, so never the daily challenge

// What kind each game is, by its place in G. Anything not listed is "arcade".
const KINDS = {
  action: [4, 15, 42, 52, 53, 55, 57, 71, 82, 90, 91, 92, 97, 99, 104, 105, 125, 126, 137, 138, 151, 164, 165, 166, 167, 168, 170, 171],
  puzzle: [6, 17, 18, 20, 21, 22, 30, 34, 36, 37, 49, 54, 58, 61, 62, 66, 68, 69, 72, 75, 78, 87, 94, 103, 110, 122, 128, 129, 140, 142, 144, 145, 155, 159, 160],
  board: [24, 25, 51, 56, 86, 141, 146, 152, 153, 154, 156, 157, 158], sports: [5, 26, 27, 31, 33, 40, 45, 47, 67, 80, 83, 85, 88, 98, 102, 108, 111, 112, 117, 119, 120, 149],
  drive: [14, 16, 23, 32, 44, 65, 70, 76, 77, 84, 89, 93, 101, 114, 116, 139, 162, 163], quick: [10, 12, 13, 19, 28, 29, 35, 38, 60, 95, 106, 107, 118, 127, 130, 131, 134, 135, 136, 143, 147],
  sim: [39, 41, 48, 50, 63, 73, 81, 109, 115, 133, 148, 150],
}, LABELS = { all: 'All', action: 'Action', arcade: 'Arcade', puzzle: 'Puzzle', board: 'Board and cards', sports: 'Sports', drive: 'Driving and flying', quick: 'Quick taps', sim: 'Build and make' }, FRESH = 152;
const kindOf = i => Object.keys(KINDS).find(k => KINDS[k].includes(i)) || 'arcade';

const best = (n, v) => { const b = store.get('best', {}); if (v > (b[n] || 0)) { b[n] = v; store.set('best', b); } return b[n] || 0; };
export const bestScores = () => store.get('best', {});
export const gameNames = () => G.map(g => g[0]);

// In Test OS, games can be deleted (js/osdisk.js).
const deleted = n => { const g = window.sicApp ? store.get('osgone', {}) : {}; return `c:\\program files\\games\\${n}.exe`.toLowerCase() in (g || {}); };

export function initGames() {
  const cv = $('cv'), ctx = cv.getContext('2d'), art = i => `img/covers/${i}.webp`;
  let favs = store.get('favs', []), recent = store.get('recent', []), paused = false, index = 0, kind = 'all';

  const cards = G.map(([n, , color], i) => {
    const small = el('small'), star = el('button', { className: 'star', textContent: '★' });
    const mark = () => { star.setAttribute('aria-pressed', favs.includes(n)); star.setAttribute('aria-label', (favs.includes(n) ? 'Unfavorite ' : 'Favorite ') + n); };
    star.onclick = () => { favs = favs.includes(n) ? favs.filter(f => f !== n) : [...favs, n]; store.set('favs', favs); mark(); apply(); };
    mark();
    const card = el('article', { className: 'card' }, el('button', { onclick: e => start(i, e.currentTarget.querySelector('img')) }, el('img', { src: '', loading: 'lazy', alt: '', width: 320, height: 320 }), el('b', { textContent: n }), small), star);
    if (i >= FRESH) card.append(el('i', { className: 'new', textContent: 'New' }));
    card.querySelector('img').src = art(i);
    card.style.setProperty('--c', color);
    return { card, small, n, how: G[i][3], i, kind: kindOf(i) };
  });
  // ---- kinds and rows ----
  const chips = Object.entries(LABELS).map(([k, t]) => { const b = el('button', { type: 'button', className: 'chip', onclick: () => { kind = k; apply(); } }, t, el('small', { textContent: k === 'all' ? cards.length : cards.filter(c => c.kind === k).length })); b.dataset.k = k; return b; }); $('cats').append(...chips);
  const shelf = (title, line) => { // arrows for a mouse. Fingers just swipe
    const go = d => line.scrollBy({ left: d * line.clientWidth * .8, behavior: moving() ? 'smooth' : 'auto' }), arrow = (d, t, name) => el('button', { type: 'button', className: 'btn', textContent: t, ariaLabel: `${name} in ${title}`, onclick: () => go(d) }), a = arrow(-1, '‹', 'Back'), b = arrow(1, '›', 'Forward');
    const ends = () => { a.disabled = line.scrollLeft < 4; b.disabled = line.scrollLeft > line.scrollWidth - line.clientWidth - 4; }; line.addEventListener('scroll', ends, { passive: true }); new ResizeObserver(ends).observe(line);
    return el('section', { className: 'shelf' }, el('div', { className: 'shelfhead' }, el('h3', { textContent: title }), el('span', { className: 'arrows' }, a, b)), line);
  };
  const row = (title, list) => (list = list.filter(c => !deleted(c.n))).length ? [shelf(title, el('div', {}, ...list.map(c => { const b = el('button', { type: 'button', onclick: e => start(c.i, e.currentTarget.querySelector('img')) }, el('img', { src: art(c.i), alt: '', width: 320, height: 320, loading: 'lazy' }), el('b', { textContent: c.n }), el('small', { textContent: bestScores()[c.n] ? `Best ${bestScores()[c.n]}` : LABELS[c.kind] })); b.style.setProperty('--c', G[c.i][2]); return b; })))] : [];
  let order0 = null; const shelves = () => { order0 ??= cards.slice(FRESH).sort(() => Math.random() - .5); $('shelves').replaceChildren(...row('Keep playing', recent.slice(0, 12).map(n => cards.find(c => c.n === n)).filter(Boolean)), ...row('New games', order0)); };
  $('list').append(...cards.map(c => c.card)); cards.forEach(c => { if (deleted(c.n)) c.card.style.display = 'none'; });

  // ---- the big picture on top: five games, one at a time ----
  const hero = $('hero'), five = [...cards.slice(FRESH).sort(() => Math.random() - .5).slice(0, 3), ...cards.slice(0, FRESH).sort(() => Math.random() - .5).slice(0, 2)].filter(c => !deleted(c.n)).sort(() => Math.random() - .5); let at = -1, wait = 0, seen = performance.now();
  const dots = five.map((c, i) => el('button', { type: 'button', ariaLabel: `Show ${c.n}`, onclick: () => spot(i) }, el('i')));
  const spot = i => {
    if (i === at) return; const c = five[at = i], old = hero.querySelector('.slide'), pic = el('img', { src: art(c.i), alt: '', width: 320, height: 320 }), back = el('img', { src: art(c.i), alt: '', className: 'far' });
    const text = el('div', { className: 'herotext' }, el('h2', { textContent: c.n }), el('p', { textContent: c.how }), el('button', { type: 'button', className: 'btn main', textContent: 'Play', onclick: () => start(c.i, pic) })), slide = el('div', { className: 'slide' }, back, text, el('div', { className: 'heroart' }, pic));
    hero.style.setProperty('--c', G[c.i][2]); hero.prepend(slide); wait = 0; dots.forEach((d, k) => { d.setAttribute('aria-current', k === i); d.style.setProperty('--p', 0); });
    if (!old) return; if (!moving()) return old.remove(); old.inert = true; hero.append(old); hero.append(line);
    old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, fill: 'forwards' }).onfinish = () => old.remove();
    pic.animate([{ transform: 'translateX(70px) rotate(12deg) scale(.8)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 700, easing: 'cubic-bezier(.2,.9,.2,1)' });
    [...text.children].forEach((k, n) => k.animate([{ transform: 'translateY(18px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 480, delay: 60 + n * 70, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }));
  };
  if (!five.length) { hero.hidden = true; five.push(cards[0]); } const line = el('div', { className: 'dots' }, ...dots); hero.append(line); spot(0);
  setInterval(() => { // it waits while you look at it, and while it isn't on the screen
    const now = performance.now(), gone = Math.min(400, now - seen); seen = now; if (!moving() || document.hidden || !hero.offsetParent || hero.matches(':hover') || hero.contains(document.activeElement) || scrollY > 300) return;
    wait += gone; dots[at].style.setProperty('--p', Math.min(1, wait / 7000)); if (wait >= 7000) spot((at + 1) % five.length);
  }, 200);

  const apply = () => rearrange($('browse').hidden || !$('games').offsetParent ? [] : cards.map(c => c.card), sort), sort = () => {
    const q = $('q').value.trim().toLowerCase(), only = $('favs').getAttribute('aria-pressed') === 'true', b = bestScores();
    const rank = c => { const r = recent.indexOf(c.n); return r < 0 ? 1e3 : r; };
    const order = { default: (p, r) => p.i - r.i, az: (p, r) => p.n.localeCompare(r.n), new: (p, r) => r.i - p.i, best: (p, r) => (b[r.n] || 0) - (b[p.n] || 0) || p.i - r.i, recent: (p, r) => rank(p) - rank(r) || p.i - r.i }[$('sort').value];
    let shown = 0;
    [...cards].sort(order).forEach((c, k) => {
      c.card.style.order = k; c.small.textContent = b[c.n] ? 'Best ' + b[c.n] : LABELS[c.kind];
      const ok = (kind === 'all' || c.kind === kind) && (c.n + ' ' + c.how).toLowerCase().includes(q) && (!only || favs.includes(c.n));
      c.card.hidden = !ok; shown += ok;
    });
    for (const c of chips) c.setAttribute('aria-pressed', c.dataset.k === kind); $('shelves').hidden = !!q || only || kind !== 'all' || $('sort').value !== 'default'; hero.hidden = $('shelves').hidden; if (!$('shelves').hidden) shelves();
    $('count').textContent = shown ? `${shown} ${shown === 1 ? 'game' : 'games'}` : only && !q ? 'No favorites yet. Tap the star on a game to add it.' : 'No games match that search.';
  };
  $('q').oninput = $('sort').onchange = apply;
  $('favs').onclick = e => { e.target.setAttribute('aria-pressed', e.target.getAttribute('aria-pressed') !== 'true'); apply(); };
  $('surprise').onclick = () => start(pick(cards).i);
  apply();

  const setPause = v => { paused = v; $('pause').textContent = v ? 'Resume' : 'Pause'; };
  const back = () => $('back').click(), screens = { [SANDBOX]: initSandbox({ back }), [BATTLE]: initBattle({ back, ended: n => { const record = n > best(BATTLE, 0); best(BATTLE, n); emit('round', { name: BATTLE, score: n, record }); } }) }, closeScreens = () => Object.values(screens).filter(s => s.close()).length;
  { const b = bestScores(); if (b[SANDBOX]) { delete b[SANDBOX]; store.set('best', b); apply(); } } // it used to keep score
  function start(i, img) {
    const from = img?.getBoundingClientRect(); closeScreens();
    cancelAnimationFrame(raf); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.shadowBlur = 0;
    const [n, , , how, make] = G[i];
    index = i; score = 0; over = false; px = 200; py = 0; held = {}; down = null; game = make?.() ?? null; setPause(false);
    recent = [n, ...recent.filter(r => r !== n)].slice(0, 30); store.set('recent', recent);
    $('browse').hidden = true; $('play').hidden = false; $('name').textContent = n; $('how').textContent = how; scrollTo(0, 0); emit('play', { name: n });
    if (!make) { $('play').hidden = true; screens[n].open(); return; }
    const hold = performance.now() + grow(img, from, $('stage')); let last = performance.now(), acc = 0, moved = true, done = false;
    const finish = () => { if (done) return; done = moved = true; const record = score > best(n, 0); best(n, score); emit('round', { name: n, score, record }); if (!game.d) banner(); }; // a tap can end a game too, not only a step
    const banner = () => { const t = game.msg || 'Game over'; ctx.fillStyle = '#0b1814cc'; ctx.fillRect(0, 185, 400, 125); text(t, 200, 230, Math.min(44, 620 / t.length)); text('Press Restart or R', 200, 280, 22); };
    const loop = now => {
      raf = requestAnimationFrame(loop);
      acc = paused || now < hold ? 0 : acc + Math.min(100, now - last); last = now;
      while (acc >= 16.6) {
        acc -= 16.6; if (over) { finish(); continue; }
        if (!game.d) ctx.clearRect(0, 0, 400, 500); // newer games draw once a frame in d(), however many steps that took
        game.u(); moved = true; if (over) finish();
      }
      if (moved && game?.d) { ctx.clearRect(0, 0, 400, 500); game.d(); if (over) banner(); } moved = false;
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
  $('back').onclick = () => { const c = cards[index].card, was = !$('play').hidden && !document.fullscreenElement && cv.getBoundingClientRect(); stop(); if (c.hidden) return; c.scrollIntoView({ block: 'center' }); c.querySelector('button').focus({ preventScroll: true }); if (was) shrink(cv, was, c.querySelector('img')); };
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
    if (game.key && !paused && !over && !(onButton && k === 'Enter') && game.key(k)) return e.preventDefault();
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
