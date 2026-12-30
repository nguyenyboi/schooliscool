// The Main tab: a logo and scene for the current season, with things you can drag, roll, throw and stack.
// The pictures are in scenery.js. prefs.seasonNow() picks the season from the date, or from Settings.
import { $, el, pick, calm } from './util.js';
import { SEASONS, dress, flower, at, dot, oval, poly, line, grad, seeded } from './scenery.js';
import { newIce, crack, shatter } from './ice.js';

const HOLIDAYS = { '12-31': ['Last day of the year. Make it a good one.'], '1-1': ['Happy New Year!'], '2-14': ['Happy Valentine\'s Day!'], '4-1': ['Trust nothing today.'], '10-31': ['Happy Halloween!'] };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = v => v * v * (3 - 2 * v);

export function initSeason({ play }) {
  const still = $('scene'), cv = $('season'), sc = still.getContext('2d'), c = cv.getContext('2d'), root = $('main'), mood = $('mood'), hint = $('hint'), makeBtn = $('make');
  let S = SEASONS.winter, key = '', title = '', on = false, frame = 0, last = 0, t = 0, sharp = 1.5, cost = 0, W = 0, H = 0, kind = '';
  let pile = new Float32Array(1), logo = [], flakes = [], settled = [], balls = [], things = [], bits = [];
  const COL = 4, e = { w: 0, h: 0, s: 1, gy: 0, top: 0, pond: [0, 0], deep: 0, low: 0, goal: 0, ice: newIce(), balls: [], bed: x => 0, edges: d => [0, 0], who: 0, wave: 0, base: x => e.gy };
  const quiet = () => !prefs.motion || calm.matches && !prefs.season; // the device asks for less motion, unless a season was picked on purpose
  const winter = () => key === 'winter', wet = x => x > e.pond[0] && x < e.pond[1];
  const depth = x => winter() ? pile[clamp(x / COL | 0, 0, pile.length - 1)] : 0;
  const wide = () => document.documentElement.clientWidth;
  const deepest = () => 30 * e.s;

  // ---- setting the scene ----
  function layout() {
    W = wide(); H = innerHeight; kind = prefs.screenNow(); const upright = H > W;
    // How big things are and where the ground is, for a phone, a tablet or a computer.
    const s = kind === 'phone' ? upright ? clamp(Math.min(W / 560, H / 900), .5, .85) : clamp(H / 620, .48, .8) : kind === 'tablet' ? upright ? clamp(Math.min(W / 720, H / 960), .7, 1.5) : clamp(Math.min(W / 960, H / 720), .7, 1.5) : clamp(Math.min(W / 1050, H / 760), .52, 1.3);
    const gy = H * (kind === 'phone' ? upright ? .81 : .79 : kind === 'tablet' ? .82 : W < 600 ? .85 : .83);
    Object.assign(e, { w: W, h: H, s, gy, top: document.querySelector('header').offsetHeight, pond: [W * .6, W * (W < 600 ? .97 : .88)], who: W * (W < 600 ? .17 : .15) });
    e.base = x => { const out = x < e.pond[0] ? e.pond[0] - x : x > e.pond[1] ? x - e.pond[1] : 0; return gy - 3 * s + smooth(clamp(out / (90 * s), 0, 1)) * (-6 * s + Math.sin(x / (170 * s) + 1) * 8 * s + Math.sin(x / (70 * s)) * 3 * s); };
    e.deep = Math.min(H - gy - 14, 92 * s); // how deep the pond is at x, following the curve it's drawn with
    const [p, q] = e.pond, w = q - p, bed = new Float32Array(Math.ceil(w / 2) + 2); for (let i = 0, k = 0; i <= 400; i++) { const u = i / 400, v = 1 - u, x = (3 * v * v * u * .06 + 3 * v * u * u * .2 + u ** 3 * .5) * w, y = (3 * v * v * u * .8 + 3 * v * u * u + u ** 3) * e.deep; while (k <= x) bed[k++] = y; if (i === 400) while (k < bed.length) bed[k++] = e.deep; }
    e.bed = x => bed[clamp(Math.min(x - p, q - x) | 0, 0, bed.length - 1)]; e.edges = d => { let k = 0; while (k < bed.length - 1 && bed[k] < d) k++; return [p + k, q - k]; };
    const d = Math.min(devicePixelRatio || 1, sharp); cv.style.width = still.style.width = W + 'px'; cv.style.height = still.style.height = H + 'px'; for (const [v, k] of [[still, Math.min(devicePixelRatio || 1, 2)], [cv, d]]) { v.width = W * k; v.height = H * k; v.getContext('2d').setTransform(k, 0, 0, k, 0, 0); }
    sc.clearRect(0, 0, W, H); S.back(sc, e); lettering();
    pile = Float32Array.from({ length: Math.ceil(W / COL) + 1 }, (_, i) => wet(i * COL) ? 0 : (7 + 3 * Math.sin(i / 9) + 2 * Math.sin(i / 3.7)) * s);
    flakes = []; const n = quiet() ? 0 : Math.round(clamp(W * H / { winter: 6500, spring: 24000, summer: 36000, autumn: 22000 }[key], 14, 190)); for (let i = 0; i < n; i++) flakes.push(fresh(true));
    settled = []; if (S.bits) for (let i = 0; i < W / 14; i++) { const x = Math.random() * W; if (!wet(x)) settled.push(rest({ x, k: pick(S.bits), r: size() })); }
  }
  const size = () => (key === 'autumn' ? 7 + Math.random() * 6 : 4 + Math.random() * 3) * e.s;
  const rest = b => ({ ...b, y: b.y ?? e.base(b.x) - Math.random() * 7 * e.s, a: b.a ?? Math.random() * 6 });
  const fresh = any => ({ x: Math.random() * W, y: any ? Math.random() * e.gy : -12, z: .35 + Math.random() * .65, p: Math.random() * 6, k: S.bits && pick(S.bits), r: size(), a: Math.random() * 6, vx: 0, vy: 0, loose: 0 });

  // ---- the logo ----
  // Fat rounded letters. One "o" becomes something from the season, and another letter wears a hat.
  function lettering() {
    const words = (prefs.name || 'School Is Cool').trim().split(/\s+/), s = e.s, room = Math.min(W * .87, 980 * s + 60);
    const rows = words.length > 1 && (W < 720 || kind === 'tablet') && H > W ? [words[0], words.slice(1).join(' ')] : [words.join(' ')], font = z => `900 ${z}px Figtree, sans-serif`;
    let z = Math.min(H * (kind === 'phone' ? H > W ? .165 : .2 : kind === 'tablet' ? H > W ? .17 : .175 : .23) / Math.sqrt(rows.length), 190); sc.font = font(100); const wide = Math.max(...rows.map(r => sc.measureText(r).width)) / 100 * 1.045; z = Math.min(z, room / wide);
    const swapRow = rows.length - 1, swapAt = Math.max(rows[swapRow].lastIndexOf('o'), rows[swapRow].lastIndexOf('0')), k = z / 100, rnd = seeded(9), top = e.top + clamp((e.gy - e.top) * .1, z * .3, 90);
    logo = rows.map((text, row) => {
      const mask = el('canvas', { width: W, height: Math.ceil(z * 1.5) }), m = mask.getContext('2d', { willReadFrequently: true }), y = top + row * z * .98, ly = z * 1.08; // y is the top of this row's mask
      m.font = font(z); const widths = [...text].map(ch => m.measureText(ch).width * 1.045); let x = (W - widths.reduce((a, b) => a + b, 0)) / 2;
      const letters = [...text].map((ch, i) => { const o = { ch, x: x + widths[i] / 2, w: widths[i], y: ly + (rnd() - .5) * z * .055, a: (rnd() - .5) * .09, swap: row === swapRow && i === swapAt }; x += widths[i]; return o; });
      const each = (g, f) => { g.font = font(z); g.textAlign = 'center'; g.lineJoin = 'round'; for (const o of letters) if (!o.swap && o.ch !== ' ') at(g, o.x, o.y, 1, o.a, () => f(o)); };
      each(m, o => { m.fillStyle = '#000'; m.fillText(o.ch, 0, 0); m.lineWidth = z * .05; m.strokeText(o.ch, 0, 0); });
      const round = letters.find(o => o.swap), rr = z * .3; if (round) dot(m, round.x, round.y - z * .27, rr, '#000');
      const px = m.getImageData(0, 0, W, mask.height).data, tops = new Float32Array(W).fill(NaN), under = [], over = []; // the first solid pixel in every column is where snow lands
      for (let i = 0; i < W; i++) { let a = -1, b = -1; for (let j = 0; j < mask.height; j++) if (px[(j * W + i) * 4 + 3] > 120) { if (a < 0) a = j; b = j; } if (a >= 0) { tops[i] = y + a; if (i % 3 === 0 && !(round && Math.abs(i - round.x) < rr)) { over.push([i, y + a]); under.push([i, y + b]); } } }

      // paint it: a thick dark edge, a color fade, then a shine
      sc.save(); sc.translate(0, y);
      each(sc, o => { sc.fillStyle = sc.strokeStyle = S.edge; sc.lineWidth = z * .15; for (let i = 0; i < 3; i++) { sc.strokeText(o.ch, 0, i * z * .025); } });
      if (round) dot(sc, round.x, round.y - z * .27 + z * .02, rr + z * .065, S.edge);
      const skin = el('canvas', { width: W * 2, height: mask.height * 2 }), g = skin.getContext('2d'); g.scale(2, 2);
      each(g, o => { g.fillStyle = g.strokeStyle = '#000'; g.fillText(o.ch, 0, 0); g.lineWidth = z * .05; g.strokeText(o.ch, 0, 0); }); g.globalCompositeOperation = 'source-atop'; g.fillStyle = grad(g, ly - z * .75, ly + z * .05, ...S.fill); g.fillRect(0, 0, W, mask.height); S.inner?.(g, { x1: W, y0: ly - z * .75, y1: ly + z * .3 }, k * 1.3);
      g.globalAlpha = .5; each(g, o => { g.strokeStyle = S.shine; g.lineWidth = z * .018; g.strokeText(o.ch, z * .012, z * .02); }); sc.drawImage(skin, 0, 0, W, mask.height);
      if (round) at(sc, round.x, round.y - z * .27, 1, 0, () => S.round(sc, rr)); sc.restore();
      S.trim?.(sc, { over, under }, k * 1.2, seeded(row + 3));
      const wears = row === 0 && letters.find(o => !o.swap && /\p{L}/u.test(o.ch)); if (wears) { const t = tops[Math.round(wears.x)] || y; at(sc, wears.x - z * .03, t + z * .07, 1, -.2, () => S.hat(sc, z * .27)); for (let i = Math.round(wears.x - z * .33); i < wears.x + z * .3; i++) tops[i] = NaN; } // no snow under a hat
      if (round) for (let i = Math.round(round.x - rr * 1.2); i < round.x + rr * 1.2; i++) tops[i] = NaN;

      // runs of columns that snow can sit on, with less on steep parts
      const runs = [], grip = new Float32Array(W); let a = -1; for (let i = 0; i <= W; i++) { const ok = i < W && tops[i] === tops[i], jump = ok && a >= 0 && i > a && Math.abs(tops[i] - tops[i - 1]) > z * .05; if (a >= 0 && (!ok || jump)) { if (i - a > 6) runs.push([a, i - 1]); a = -1; } if (ok && a < 0) a = i; }
      for (const [p, q] of runs) for (let i = p; i <= q; i++) { const l = Math.max(p, i - 4), r = Math.min(q, i + 4), v = (tops[r] - tops[l]) / Math.max(1, r - l), end = Math.min(i - p, q - i) / (z * .05); grip[i] = Math.sqrt(Math.min(1, end + .02)) / (1 + v * v * 1.4); }
      return { tops, runs, grip, cap: Float32Array.from({ length: W }, (_, i) => z * .05 * (.8 + .3 * Math.sin(i / 11))), max: z * .15, z, y0: y, y1: y + z * 1.2, x0: over[0]?.[0] || 0, x1: over.at(-1)?.[0] || 0 };
    });
    const end = top + (rows.length - 1) * z * .98 + z * 1.2 + 16 * s + 4; root.style.setProperty('--logo', Math.round(end) + 'px'); root.classList.toggle('tight', e.gy - end < (kind === 'phone' ? 900 : kind === 'tablet' ? 330 + 120 * s : W <= 760 ? 330 : 260)); // no room for the instructions
  }

  // ---- things you make ----
  const radius = () => ({ winter: 21, spring: 25, summer: 34, autumn: 30 }[key]) * e.s;
  function addBall(x, y, r = radius(), more = {}) {
    if (balls.length >= 14) { const old = balls.find(b => !b.held && !b.on && !balls.some(o => o.on === b)) || balls[0]; for (const b of balls) if (b.on === old) b.on = null; balls.splice(balls.indexOf(old), 1); }
    const b = { x, y, r, vx: 0, vy: 0, a: Math.random() * 6, held: false, on: null, dropped: true, ...more }; balls.push(b); return b;
  }
  const free = () => { let x; for (let i = 0; i < 20; i++) { x = W * (.25 + Math.random() * .33); if (!things.some(o => Math.abs(o.x - x) < 40 * e.s) && !balls.some(b => Math.abs(b.x - x) < b.r + radius() + 12 * e.s)) break; } return x; };
  const plant = x => { if (wet(x)) x = e.pond[0] - 20 * e.s - Math.random() * 60 * e.s; things.push({ x, g: 0, k: key === 'spring' ? pick(['#ff7fb0', '#ffffff', '#ffd23f', '#c08bff', '#ff8a5c', '#7fc8ff']) : '', r: .75 + Math.random() * .5, sway: 0, hit: 0 }); if (things.length > (key === 'spring' ? 70 : 9)) things.shift(); };
  const reset = () => { if (hold) { hold = null; cv.classList.remove('hold'); } key = ''; setup(); };
  // New snowballs drop from low down, so they survive the landing.
  const make = () => { if (S.tap === 'flower') for (let i = 0; i < 3; i++) plant(free()); else if (S.tap === 'castle') plant(free()); else { const x = free(); addBall(x, winter() ? e.base(x) - depth(x) - radius() - 90 * e.s : e.top + 30); } wake(); };
  const puff = (x, y, n, color, force = 120) => { for (let i = 0; i < n && bits.length < 260; i++) { const a = Math.random() * 6.28, v = force * (.3 + Math.random() * .7); bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .8 - force * .5, r: (1.4 + Math.random() * 3) * e.s, l: .5 + Math.random() * .6, c: color }); } };
  const toss = (x, y, r, vx, force = 1) => { // kick up petals and leaves
    for (let i = settled.length - 1; i >= 0; i--) { const o = settled[i]; if (Math.abs(o.x - x) < r && Math.abs(o.y - y) < r * 1.2 && Math.random() < .5) { settled.splice(i, 1); flakes.push({ ...fresh(), ...o, z: .8, vx: vx * (.2 + Math.random() * .4) + (Math.random() - .5) * 90 * force, vy: (-60 - Math.random() * 190) * force * e.s, loose: 1 }); } }
  };

  // A snowball that lands too hard falls apart into a heap, which you can scoop up again.
  function crumble(b, f) {
    b.dead = true; const kid = above(b); if (kid) { kid.on = null; kid.dropped = true; kid.vy = 0; } if (hold?.b === b) { hold = null; cv.classList.remove('hold'); }
    for (let i = 0; i < pile.length; i++) { const d = (i * COL - b.x) / (b.r * 1.15); if (Math.abs(d) < 2.6 && !wet(i * COL)) pile[i] = Math.max(pile[i], Math.min(80 * e.s, pile[i] + b.r * .72 * Math.exp(-d * d) * (1 + .12 * Math.sin(i * 1.7)))); }
    puff(b.x, f - b.r * .5, 26, '#fff', 210); for (let i = 0; i < 12; i++) bits.push({ x: b.x + (Math.random() - .5) * b.r, y: f - Math.random() * b.r, vx: (Math.random() - .5) * 340, vy: -60 - Math.random() * 230, r: b.r * (.1 + Math.random() * .13), l: 3, c: '#f4f9ff', snow: 1 });
  }
  // Something hits the pond hard. On ice, small snowballs leave a small crack and big ones go right through.
  function slam(b, speed) {
    const now = performance.now(); if (now < (b.wait || 0)) return; b.wait = now + 350; const s = e.s, ice = e.ice, frozen = winter() && !ice.broken, top = e.gy + e.deep * e.low, size = b.r / (24 * s), fast = speed / (1000 * s);
    const force = clamp(.24 * size ** 1.7 * fast ** 1.2, .03, 1), power = frozen ? .55 + force * 1.3 : clamp(fast * Math.sqrt(size), .6, 1.9), drops = frozen ? (5 + 85 * force) * (1 + ice.hurt) : 34 * power * (winter() ? 1.6 : 1);
    for (let i = 0; i < drops && bits.length < 330; i++) { const side = Math.random() * 2 - 1; bits.push({ x: b.x + side * b.r * .8, y: top - 3, vx: side * (120 + Math.random() * 190) * s * power, vy: -(230 + Math.random() * 330) * s * Math.sqrt(power), r: (1.6 + Math.random() * 3) * s, l: 3, c: pick(['#dff4ff', '#8fd0f2', '#5fb2e2']), wet: 1 }); }
    if (!winter()) return; if (!frozen) { e.goal = Math.min(.62, e.goal + .05 * power); ice.when = Math.max(ice.when, now / 1000 - 1.2); return; } // open water just splashes and rocks the chunks
    const [p, q] = e.edges(e.deep * e.low), half = (q - p) / 2, x = clamp((b.x - p) / half - 1, -.88, .88); crack(ice, x, force, s / half); puff(b.x, top - 4, 5 + force * 34, '#eaf8ff', 90 + force * 190);
    e.goal = Math.min(.5, e.goal + force * .15 * (1 + ice.hurt)); const say = text => { mood.textContent = text; swapAt = t + 7; };
    if (ice.hurt >= 1) { shatter(ice, x); e.goal = Math.min(.55, e.goal + .1); puff(b.x, top, 40, '#eaf8ff', 280); say('The ice broke!'); if (!quiet()) for (const v of [still, cv]) v.animate([0, 5, -4, 3, -2, 0].map(d => ({ transform: `translate(${d * .6}px,${d}px)` })), 320); }
    else if (ice.hurt > .72) say("It's about to break!"); else if (force < .13) say('Just a small crack. Try a bigger snowball.');
  }

  // ---- movement ----
  const open = () => !winter() || e.ice.broken; // liquid water rather than ice
  const floorAt = (b, x = b.x) => { if (wet(x)) { const [p, q] = e.pond, edge = clamp(Math.min(x - p, q - x) / (40 * e.s), 0, 1), top = e.gy + e.deep * e.low; return Math.min(e.gy + Math.max(e.bed(x), e.low ? 0 : 99), open() ? top + b.r * (key === 'summer' ? .3 : .6) * edge + Math.sin(t * 2 + x / 40) * 2 * edge : top - 2); } return e.base(x) - depth(x) * .75; };
  const above = b => balls.find(o => o.on === b), bottom = b => { while (b.on) b = b.on; return b; }, tall = b => { let n = 1; b = bottom(b); while (b = above(b)) n++; return n; };
  const canStack = (a, b) => a !== b && !a.on && !b.held && !above(b) && !b.dropped && bottom(b) !== bottom(a) && a.r <= b.r * 1.2 && a.r > b.r * .3 && tall(a) + tall(b) <= 3 && (winter() || key === 'autumn');
  function stack(a, b) { a.on = b; a.vx = a.vy = 0; a.dropped = false; puff(b.x, b.y - b.r, 8, winter() ? '#fff' : '#ffb35c', 70); if (winter() && tall(a) === 3) { mood.textContent = 'You built a snowman!'; swapAt = t + 9; puff(a.x, a.y, 40, '#fff', 190); } }
  function physics(dt) {
    if (e.low !== e.goal) { e.low += (e.goal - e.low) * Math.min(1, dt * 4); if (e.goal - e.low < .001) e.low = e.goal; }
    for (const b of balls) {
      if (b.on) b.top = b.y; if (b.on || b.dead) continue; const s = e.s;
      b.top = Math.min(b.top ?? b.y, b.y); const fell = () => b.y - b.top > 85 * s; // top is the highest it has been since it last touched the ground
      if (b.held) { const k = Math.min(1, dt * 22), ox = b.x, oy = b.y; b.x += (b.tx - b.x) * k; b.y += (b.ty - b.y) * k; b.x = clamp(b.x, b.r, W - b.r); b.rush = Math.max((b.y - oy) / dt, (b.rush || 0) * Math.exp(-9 * dt)); const f = floorAt(b); if (b.y > f - b.r * .96) { b.y = f - b.r * .96; if (winter() && !b.scoop && b.rush > 1500 * s && fell()) { const hard = b.rush; if (wet(b.x)) slam(b, hard * .7); else { crumble(b, f); continue; } } b.rush = 0; b.top = b.y; } b.vx = b.vx * .7 + (b.x - ox) / dt * .3; b.vy = b.vy * .7 + (b.y - oy) / dt * .3; b.a += (b.x - ox) / b.r * .5; if (b.scoop && b.r < 27 * s) b.r += dt * 13 * s; if (b.y > floorAt(b) - b.r * 1.1) gather(b, Math.abs(b.x - ox)); knock(b); continue; }
      b.vy += 1700 * s * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * .55; } if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx) * .55; }
      if (b.y < -400) b.vy = Math.max(b.vy, 0);
      const f = floorAt(b), pond = wet(b.x), liquid = pond && open(), bounce = { winter: pond ? .3 : .12, spring: .58, summer: .72, autumn: .22 }[key];
      if (b.y + b.r * .96 >= f) {
        const hit = b.vy; if (hit > (liquid ? 520 : 780) * s && pond && fell()) slam(b, hit); else if (winter() && hit > 780 * s && fell()) { crumble(b, f); continue; }
        b.y = f - b.r * .96; b.vy = hit > 130 * s ? -hit * (liquid ? .2 : bounce) : 0; b.dropped = false; b.top = b.y;
        if (hit > 260 * s) { puff(b.x, f, Math.min(22, hit / 45), liquid ? '#d9f6ff' : { winter: '#fff', spring: '#8fd97f', summer: '#ffe3a3', autumn: '#c98d3f' }[key], hit * .22); toss(b.x, f, b.r * 1.8, b.vx, 1); }
        const lean = pond ? (e.low ? clamp((floorAt(b, b.x + 6) - floorAt(b, b.x - 6)) / 12, -1, 1) * (Math.min(b.x - e.pond[0], e.pond[1] - b.x) > 8 ? 1 : 0) : 0) : (e.base(b.x + 6) - e.base(b.x - 6)) / 12, drag = pond ? (liquid ? 1.1 : .16) : { winter: 1.5, spring: .7, summer: .75, autumn: .95 }[key];
        b.vx += lean * 700 * s * dt; b.vx *= Math.exp(-drag * dt); if (Math.abs(b.vx) < 7 && Math.abs(lean) < .16) b.vx = 0;
        const moved = b.vx * dt; if (!pond || liquid) b.a += moved / b.r; else b.a += moved / b.r * .25; // it slides on ice
        gather(b, Math.abs(moved)); if (Math.abs(b.vx) > 40) { toss(b.x + Math.sign(b.vx) * b.r * .5, f, b.r * .8, b.vx, .55); for (const o of things) if (Math.abs(o.x - b.x) < b.r + 14 * s) { o.sway = clamp(b.vx / 260, -1.3, 1.3); if (S.tap === 'castle' && Math.abs(b.vx) > 150 && !o.hit) { o.hit = 1; puff(o.x, e.base(o.x) - 20 * s, 40, '#f0c878', 170); b.vx *= .6; } } }
      } else b.a += b.vx * dt / b.r * .6;
      knock(b);
    }
    balls = balls.filter(b => !b.dead);
    things = things.filter(o => !(o.hit && (o.hit += dt * 3) > 2));
    for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) { // bumping into each other
      const a = balls[i], b = balls[j]; if (a.dead || b.dead || bottom(a) === bottom(b)) continue; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, over = a.r + b.r - d; if (over <= 0) continue;
      const hi = a.y < b.y ? a : b, lo = hi === a ? b : a; if (hi.held && lo.y - hi.y > lo.r * .25 && canStack(hi, lo)) continue; // about to be stacked
      if (hi.dropped && !hi.held && Math.abs(dx) < lo.r * .8 && lo.y - hi.y > lo.r * .5 && canStack(hi, lo)) { if (winter() && hi.vy > 780 * e.s) crumble(hi, lo.y - lo.r); else stack(hi, lo); continue; }
      const nx = dx / d, ny = dy / d, ma = a.held || a.on || above(a) ? 1e6 : a.r ** 2, mb = b.held || b.on || above(b) ? 1e6 : b.r ** 2, sum = ma + mb; if (ma === 1e6 && mb === 1e6) continue;
      if (ma < 1e6) { a.x -= nx * over * mb / sum; a.y -= ny * over * mb / sum; } if (mb < 1e6) { b.x += nx * over * ma / sum; b.y += ny * over * ma / sum; }
      const v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (v < 0) { const p = -1.45 * v / sum; if (ma < 1e6) { a.vx -= p * mb * nx; a.vy -= p * mb * ny; } if (mb < 1e6) { b.vx += p * ma * nx; b.vy += p * ma * ny; } }
    }
    balls = balls.filter(b => !b.dead);
    for (const b of balls) if (!b.on) { let p = b, n; while (n = above(p)) { n.x = p.x + (n.x - p.x) * Math.exp(-14 * dt); n.y = p.y - (p.r + n.r) * .8; n.vx = p.vx; p = n; } }
  }
  // A rolling snowball picks up the snow under it and leaves a trail.
  function gather(b, moved) {
    if (!winter() || moved < .02 || wet(b.x)) return; const max = Math.min(96 * e.s, W * .13), a = Math.max(0, (b.x - b.r * .45) / COL | 0), z = Math.min(pile.length - 1, (b.x + b.r * .45) / COL | 0);
    if (b.r < max) b.r += Math.min(moved, 60) * Math.max(2, depth(b.x)) * .0042 * Math.min(1.4, 22 * e.s / b.r); for (let i = a; i <= z; i++) pile[i] += (1.6 * e.s - pile[i]) * Math.min(1, moved * .05);
  }
  // Hitting the logo shakes its snow off.
  function knock(b) {
    if (!winter()) return; const fast = Math.hypot(b.vx, b.vy); if (fast < 160) return;
    for (const l of logo) if (b.y + b.r > l.y0 && b.y - b.r < l.y1) for (let i = Math.max(0, b.x - b.r | 0); i < Math.min(W, b.x + b.r); i++) if (l.cap[i] > l.z * .02 && Math.abs(l.tops[i] - b.y) < b.r + 14) { if (i % 5 === 0 && bits.length < 260) bits.push({ x: i, y: l.tops[i] - l.cap[i] / 2, vx: b.vx * .15 + (Math.random() - .5) * 60, vy: -Math.random() * 60, r: (2 + Math.random() * 3.5) * e.s, l: 2, c: '#fff', snow: 1 }); l.cap[i] *= .12; }
  }
  const heap = (x, much) => { const m = x / COL | 0; for (let i = m - 3; i <= m + 3; i++) if (i >= 0 && i < pile.length && !wet(i * COL) && pile[i] < deepest()) pile[i] += much * (1 - Math.abs(i - m) / 4); for (let i = Math.max(1, m - 5); i < Math.min(pile.length - 1, m + 5); i++) if (!wet((i - 1) * COL) && !wet((i + 1) * COL)) pile[i] += ((pile[i - 1] + pile[i + 1]) / 2 - pile[i]) * .22; };
  function fall(dt) {
    const wind = Math.sin(t * .13) * 14 * e.s;
    for (let i = flakes.length - 1; i >= 0; i--) {
      const f = flakes[i], y0 = f.y; if (key === 'summer') { f.x += (Math.sin(t * .4 + f.p) * 10 + 6) * dt; f.y -= 7 * f.z * dt; if (f.y < e.top) f.y = e.gy; if (f.x > W + 9) f.x = -9; continue; }
      const drop = (winter() ? 26 + 40 * f.z : 24 + 26 * f.z) * e.s; if (f.loose) { f.vy += 330 * e.s * dt; f.vx *= Math.exp(-1.4 * dt); if (f.vy > drop) f.loose = 0; } else { f.vy = drop; f.vx *= Math.exp(-2 * dt); }
      f.x += (f.vx + wind * f.z + Math.sin(t * (winter() ? .8 : 1.5) + f.p) * (winter() ? 9 : 24) * e.s) * dt; f.y += f.vy * dt; f.a += dt * (f.loose ? 5 : 1.1) * (f.p > 3 ? 1 : -1); if (f.x < -14) f.x = W + 13; if (f.x > W + 14) f.x = -13;
      let landed = false;
      if (f.z > .6 && f.vy > 0) for (const l of logo) { const X = f.x | 0, y = l.tops[X] - (winter() ? l.cap[X] : 0); if (y0 <= y && f.y > y && l.grip[X] > .25 && Math.random() < .75) {
        landed = true; if (winter()) for (let q = -9; q <= 9; q++) { const n = X + q; if (n >= 0 && n < W && Math.abs(l.tops[n] - l.tops[X]) < 9) l.cap[n] = Math.min(l.max, l.cap[n] + .55 * e.s * (1 - Math.abs(q) / 10)); } else settled.push({ x: f.x, y, k: f.k, r: f.r * .8, a: f.a, up: 1 }); break; } }
      if (!landed && winter()) for (const b of balls) if (f.y > b.y - b.r && y0 <= b.y - b.r * .3 && Math.abs(f.x - b.x) < b.r * .8) { landed = true; if (b.r < 60 * e.s) b.r += .035; break; }
      const g = e.base(f.x) - depth(f.x); if (!landed && f.y > g + (1 - f.z) * 5) { landed = true; if (winter()) heap(f.x, .62 * e.s); else if (!wet(f.x)) settled.push({ x: f.x, y: e.base(f.x) - Math.random() * 6 * e.s, k: f.k, r: f.r, a: f.a }); }
      if (landed) { if (f.loose || flakes.length > 190) flakes.splice(i, 1); else flakes[i] = fresh(); }
    }
    const most = Math.min(420, W / 3.4); while (settled.length > most) settled.splice(Math.random() * settled.length / 2 | 0, 1);
    for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.l -= dt; b.vy += 620 * e.s * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.l < 0 || b.y > e.base(b.x) + 6) { const m = clamp(b.x / COL | 0, 0, pile.length - 1); if (b.snow) heap(b.x, 1.2 * e.s); else if (b.wet && winter()) pile[m] *= .93; bits.splice(i, 1); } }
  }

  // ---- painting ----
  const drawThing = o => {
    const s = e.s * o.r, y = e.base(o.x) + 2, g = smooth(Math.min(1, o.g));
    if (S.tap === 'flower') at(c, o.x, y, 1, o.sway * .5 + Math.sin(t * 1.3 + o.x) * .05, () => { const h = 46 * s * g; line(c, '#2f8a45', 3 * s, 0, 0, 0, -h); if (g > .4) { oval(c, 7 * s, -h * .4, 8 * s * g, 3.4 * s, '#43a85a', -.5); oval(c, -7 * s, -h * .55, 8 * s * g, 3.4 * s, '#43a85a', .5); } flower(c, 0, -h, 13 * s * g, o.k, o.k === '#ffd23f' ? '#b5651d' : '#ffd23f', o.x); });
    else at(c, o.x, y, s, 0, () => { const q = o.hit ? Math.max(0, 1 - (o.hit - 1)) : g; c.globalAlpha = o.hit ? q : 1; c.scale(1, q); const a = '#edc478', d = '#cf9c4d'; for (const [x, w, h] of [[-31, 20, 46], [31, 20, 46], [0, 28, 66]]) { poly(c, a, x - w / 2 - 3, 0, x - w / 2, -h, x + w / 2, -h, x + w / 2 + 3, 0); poly(c, d, x + w * .15, 0, x + w * .1, -h, x + w / 2, -h, x + w / 2 + 3, 0); for (let i = -1; i <= 1; i++) poly(c, a, x + i * w * .36 - w * .13, -h, x + i * w * .36 - w * .13, -h - 7, x + i * w * .36 + w * .13, -h - 7, x + i * w * .36 + w * .13, -h); } poly(c, a, -42, 0, -40, -24, 40, -24, 42, 0); c.fillStyle = '#8a5a2a'; c.beginPath(); c.moveTo(-8, 0); c.lineTo(-8, -11); c.arc(0, -11, 8, Math.PI, 0); c.lineTo(8, 0); c.fill(); line(c, '#8a5a2a', 2.5, 0, -73, 0, -100); poly(c, '#ff5f57', 0, -100, 21 + Math.sin(t * 5) * 2, -93, 0, -85); c.globalAlpha = 1; });
  };
  function snowbank() {
    const y = i => e.base(i * COL) - pile[i], half = (from, to) => { c.beginPath(); c.moveTo(from * COL, e.base(from * COL) + 9 * e.s); for (let i = from; i <= to; i++) c.lineTo(i * COL, y(i)); c.lineTo(to * COL, e.base(to * COL) + 9 * e.s); for (let i = to; i >= from; i -= 3) c.lineTo(i * COL, e.base(i * COL) + 9 * e.s); c.closePath(); c.fillStyle = grad(c, e.gy - 40 * e.s, e.gy + 9 * e.s, '#ffffff', '#f7fbff'); c.fill(); c.strokeStyle = '#a9c5e8'; c.lineWidth = 1.5; c.beginPath(); for (let i = from; i <= to; i++) c.lineTo(i * COL, y(i)); c.stroke(); };
    half(0, e.pond[0] / COL | 0); half(Math.ceil(e.pond[1] / COL), pile.length - 1);
  }
  function caps() {
    for (const l of logo) for (const [a, b] of l.runs) {
      const h = i => l.cap[i] * l.grip[i], low = i => l.tops[i] + l.z * .035 + Math.max(0, Math.sin(i / l.z * 15) + .3) * l.z * .035 * l.grip[i] - (1 - l.grip[i]) * l.z * .03; c.beginPath(); c.moveTo(a, l.tops[a] + 1); for (let i = a; i <= b; i += 2) c.lineTo(i, l.tops[i] - h(i)); for (let i = b; i >= a; i -= 2) c.lineTo(i, low(i)); c.closePath(); c.fillStyle = '#fff'; c.fill();
      c.beginPath(); for (let i = a + 2; i <= b - 2; i += 2) c.lineTo(i, low(i)); c.strokeStyle = '#8fbde8'; c.lineWidth = Math.max(1, l.z * .012); c.stroke();
    }
  }
  function paint() {
    c.clearRect(0, 0, W, H); e.balls = balls; S.live(c, e, t); if (winter()) { snowbank(); caps(); } for (const o of things) drawThing(o);
    for (const o of settled) at(c, o.x, o.y, 1, o.a, () => S.bit(c, o.r, o.k));
    for (const b of balls) { if (!b.on) oval(c, b.x, floorAt(b) + 1, b.r * .8 * clamp(1 - (floorAt(b) - b.y - b.r) / 400, .2, 1), 4 * e.s, '#10203a33'); at(c, b.x, b.y, 1, 0, () => S.ball(c, b.r, b.a)); }
    if (winter()) for (const b of balls) if (!b.on && tall(b) === 3) { const m = above(b); dress(c, [b, m, above(m)], t); }
    for (const f of flakes) { if (winter()) { c.globalAlpha = .45 + f.z * .5; dot(c, f.x, f.y, (1 + f.z * 2.3) * e.s, '#fff'); } else if (S.bits) at(c, f.x, f.y, 1, f.a, () => S.bit(c, f.r * (.6 + f.z * .4), f.k)); else { c.globalAlpha = .3 + .4 * Math.sin(t * 1.4 + f.p) ** 2; dot(c, f.x, f.y, 2.2 * f.z * e.s, '#fffbd0'); } c.globalAlpha = 1; }
    for (const b of bits) { c.globalAlpha = Math.min(1, b.l * 2.5); if (b.wet) line(c, b.c, b.r * 1.5, b.x, b.y, b.x - b.vx * .022, b.y - b.vy * .022); else dot(c, b.x, b.y, b.r, b.c); } c.globalAlpha = 1;
  }

  // ---- running ----
  let swapAt = 0, shown = [];
  const say = () => { const d = new Date(), day = HOLIDAYS[`${d.getMonth() + 1}-${d.getDate()}`]; if (!shown.length) { shown = [...S.lines].sort(() => Math.random() - .5); const first = shown.indexOf(S.lines[0]); shown.splice(first, 1); shown.push(S.lines[0]); if (day) shown.push(...day); } mood.textContent = shown.pop(); if (prefs.motion && !calm.matches) mood.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 500, easing: 'ease-out' }); swapAt = t + 14; };
  const loop = now => {
    frame = 0; if (!on || document.hidden) return; const took = Math.min(50, now - last), dt = took / 1000; last = now; const t0 = performance.now(), calmly = quiet();
    if (!calmly) { t += dt; } e.wave = Math.max(0, e.wave - dt); for (const o of things) { o.g += dt * 1.5; o.sway *= Math.exp(-2.5 * dt); }
    for (let i = 0; i < 2; i++) physics(dt / 2); fall(dt); if (t > swapAt) say(); paint();
    cost += (performance.now() - t0 - cost) * .05; if (cost > 12 && sharp > .75) { sharp = sharp > 1 ? 1 : .75; cost = 0; const d = Math.min(devicePixelRatio || 1, sharp); cv.width = W * d; cv.height = H * d; c.setTransform(d, 0, 0, d, 0, 0); } // slow computer: fewer pixels
    frame = requestAnimationFrame(loop);
  };
  const wake = () => { if (!frame && on) { last = performance.now(); frame = requestAnimationFrame(loop); } };
  function setup() {
    const k = prefs.seasonNow(); if (k === key && title === prefs.name && W === wide() && kind === prefs.screenNow() && Math.abs(H - innerHeight) < (kind === 'computer' ? 90 : 3)) return;
    const changed = k !== key, sameWidth = W; if (changed) e.low = e.goal = 0; key = k; S = SEASONS[k]; title = prefs.name; layout();
    if (changed) { balls = []; things = []; bits = []; shown = []; e.low = e.goal = e.wave = 0; e.ice = newIce(); makeBtn.textContent = S.make; hint.textContent = S.hint; root.setAttribute('aria-label', `${S.name} scene`); addBall(W * .42, e.gy - radius() * 1.2); if (winter()) addBall(W * .51, e.gy - 40, 14 * e.s); if (key === 'autumn') { addBall(W * .5, e.gy - 40, 20 * e.s); addBall(W * .32, e.gy - 40, 24 * e.s); } if (key === 'spring') for (let i = 0; i < W / 110; i++) { plant(W * (.24 + Math.random() * .34)); things.at(-1).g = 1; } if (key === 'summer') { plant(W * .33); things.at(-1).g = 1; } say(); }
    else for (const b of balls) { b.x = clamp(b.x * W / (sameWidth || W), b.r, W - b.r); b.y = Math.min(b.y, e.gy - b.r); }
    wake();
  }

  // ---- hands ----
  let hold = null, from = null, calmUntil = 0; // nothing gets nudged for a moment after you let go, so stacking is easier
   const spot = p => ({ x: p.clientX, y: p.clientY, t: p.timeStamp });
  const under = p => balls.findLast(b => Math.hypot(b.x - p.x, b.y - p.y) < b.r + 9 + Math.min(30, Math.abs(b.vx) * .08));
  const track = p => { from.push(p); while (from.length > 2 && p.t - from[0].t > 90) from.shift(); };
  cv.onpointerdown = ev => {
    if (hold || ev.button) return; const p = spot(ev); from = [p]; let b = under(p); cv.setPointerCapture(ev.pointerId);
    if (!b && Math.abs(p.x - e.who) < 48 * e.s && p.y > e.gy - 150 * e.s && p.y < e.gy + 6) { e.wave = 1.6; return; }
    if (!b && p.y > Math.min(e.gy - 34 * e.s, e.base(p.x) - depth(p.x) - 6) && !wet(p.x)) {
      if (S.tap === 'snowball') { b = addBall(p.x, Math.min(p.y, e.base(p.x) - 10), 9 * e.s, { scoop: true }); puff(p.x, e.base(p.x) - 4, 10, '#fff', 80); for (let i = Math.max(0, (p.x - 14 * e.s) / COL | 0); i < Math.min(pile.length, (p.x + 14 * e.s) / COL); i++) pile[i] *= .4; }
      else if (S.tap === 'leaves') { toss(p.x, e.base(p.x), 70 * e.s, 0, 1.5); for (let i = 0; i < 6; i++) flakes.push({ ...fresh(), x: p.x, y: e.base(p.x) - 8, z: .8, vx: (Math.random() - .5) * 260, vy: (-120 - Math.random() * 180) * e.s, loose: 1 }); }
      else plant(p.x);
    }
    if (b) { hold = { b, id: ev.pointerId, dx: b.scoop ? 0 : b.x - p.x, dy: b.scoop ? -10 * e.s : b.y - p.y }; b.on = null; b.held = true; b.tx = p.x + hold.dx; b.ty = p.y + hold.dy; cv.classList.add('hold'); }
  };
  cv.onpointermove = ev => {
    for (const q of ev.getCoalescedEvents?.() || []) if (from && hold) track(spot(q)); const p = spot(ev);
    if (hold) { if (ev.pointerId !== hold.id) return; track(p); hold.b.tx = p.x + hold.dx; hold.b.ty = p.y + hold.dy; return; }
    const was = from?.at(-1); from = [p]; cv.classList.toggle('can', !!under(p)); if (!was) return; const gap = p.t - was.t; if (gap <= 0 || gap > 120) return;
    const vx = (p.x - was.x) / gap * 1000, dx = p.x - was.x, dy = p.y - was.y, len = dx * dx + dy * dy; if (Math.abs(vx) < 140 * e.s || Math.abs(dy) > Math.abs(dx) || len > 160 ** 2 || p.t < calmUntil) return; // slow pointers can get close enough to grab
    for (const b of balls) { // did the pointer sweep past this one? Stopping on it doesn't count, so it stays put to be grabbed
      if (b.on || above(b) || (p.x - b.x) * Math.sign(vx) < b.r * .4) continue; const u = len ? clamp(((b.x - was.x) * dx + (b.y - was.y) * dy) / len, 0, 1) : 0; if (Math.hypot(was.x + dx * u - b.x, was.y + dy * u - b.y) > b.r + 6) continue;
      const push = clamp(vx * .45, -430, 430) * e.s * clamp(30 * e.s / b.r, .55, 1); if (Math.abs(push) > Math.abs(b.vx) || push * b.vx < 0) b.vx += (push - b.vx) * .5;
    }
    if (S.bits && p.y > e.gy - 60 * e.s) toss(p.x, e.base(p.x), 26 * e.s, vx, .7);
  };
  const drop = ev => {
    if (!hold || ev.pointerId !== hold.id) { if (ev.pointerType === 'touch') from = null; return; } const { b } = hold, a = from[0], z = from.at(-1), gap = Math.max(16, z.t - a.t), rested = ev.timeStamp - z.t > 90; hold = null; b.held = false; b.scoop = false; b.dropped = true; calmUntil = ev.timeStamp + 900; cv.classList.remove('hold');
    b.vx = rested ? 0 : clamp((z.x - a.x) / gap * 1000, -1700, 1700); b.vy = rested ? 0 : clamp((z.y - a.y) / gap * 1000, -1700, 1500); if (b.vy > 0 && b.y > floorAt(b) - b.r - 8) b.vy = 0; // already on the ground
    if (ev.pointerType === 'touch') from = null;
    if (Math.hypot(b.vx, b.vy) < 380) { const under = balls.find(o => canStack(b, o) && Math.abs(o.x - b.x) < (o.r + b.r) * .85 && b.y < o.y - o.r * .3 && o.y - b.y < (o.r + b.r) * 1.7); if (under) stack(b, under); }
  };
  cv.onpointerup = cv.onpointercancel = cv.onlostpointercapture = drop; cv.onpointerleave = () => { if (!hold) from = null; };
  cv.onkeydown = ev => { const b = balls.findLast(b => !b.on && !above(b)), way = { ArrowLeft: -1, ArrowRight: 1 }[ev.key]; if (b && way) { b.vx += way * 150 * e.s; ev.preventDefault(); } else if (b && (ev.key === 'ArrowUp' || ev.key === ' ')) { if (b.vy === 0) b.vy = -620 * e.s; ev.preventDefault(); } else if (ev.key === 'Enter') { make(); ev.preventDefault(); } };
  makeBtn.onclick = make; $('reset').onclick = reset; $('goplay').onclick = play;
  let timer; addEventListener('resize', () => { if (!on) return; clearTimeout(timer); timer = setTimeout(setup, 120); }); document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
  document.fonts?.load('900 100px Figtree').then(() => { title = null; if (on) setup(); }).catch(() => {}); // the logo needs the font first
  return { show() { on = true; setup(); wake(); }, hide() { on = false; if (hold) { hold.b.held = false; hold = null; } } };
}
