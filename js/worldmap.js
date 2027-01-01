// The 2D world's map and how you move in it. No drawing and no network here (that's world.js), so it can be tested by itself.
// Things that move follow the server's clock, so everyone sees them in the same place.
export const W = 9600, H = 2520, FLOOR = 2400, TICK = 1 / 60;
const PX = 3200, PY = 1520; // where the plaza (the first 2D world) starts

// Platforms are solid from above only. [x, y, width, extras]
// extras: ax/ay/per/ph = moves that far each way, every "per" seconds; gone = there for that share of "per" seconds; crumble = falls after you step on it; ice; belt = pushes you
const plat = (list, more = {}) => list.map(([x, y, w, e]) => ({ x, y, w, ...more, ...e }));
export const GROUND = { x: 2900, y: FLOOR, w: 4860, ground: true };
const PLAZA = plat([[180, 740, 220], [470, 620, 180], [740, 500, 160], [430, 390, 180], [980, 700, 260], [1330, 580, 160], [1120, 420, 200], [1560, 460, 240], [1500, 720, 160], [1880, 640, 200], [2160, 520, 180], [1930, 370, 160], [2230, 270, 220], [2430, 700, 240], [2740, 570, 180], [2560, 420, 160], [2880, 400, 200], [760, 250, 200], [1400, 260, 160]].map(([x, y, w]) => [x + PX, y + PY, w]));

// The obbies. route: the platforms in the order you're meant to take them; at: which of them have a checkpoint; the last one is the finish.
export const OBBIES = [
  { name: 'Lava Run', color: '#ff8a4d', gate: [2950, FLOOR], at: [4, 9, 13], route: plat([
    [2640, 2370, 140], [2420, 2320, 110], [2190, 2270, 110], [1930, 2260, 120, { ax: 60, per: 4 }], [1660, 2250, 150],
    [1510, 2220, 90, { crumble: true }], [1370, 2190, 90, { crumble: true }], [1230, 2160, 90, { crumble: true }], [1040, 2290, 130], [780, 1960, 170],
    [500, 1960, 220], [360, 1890, 100, { per: 3, gone: .62 }], [210, 1820, 100, { per: 3, gone: .62, ph: .5 }], [50, 1740, 130],
    [250, 1650, 110], [420, 1590, 240, { belt: -130 }], [730, 1560, 230], [1040, 1500, 110, { ay: 80, per: 4.5 }], [1240, 1420, 230]]) },
  { name: 'Sky Tower', color: '#b69cff', gate: [6800, FLOOR], at: [3, 6, 11, 15], route: plat([
    [6760, 2280, 160], [7000, 2180, 130], [7230, 2080, 130], [7400, 1980, 150],
    [7170, 1900, 110, { ax: 60, per: 4 }], [6950, 1820, 110, { per: 3.2, gone: .66 }], [6750, 1740, 150],
    [6930, 1690, 100, { crumble: true }], [7110, 1640, 130], [7290, 1220, 110], [7030, 1200, 60], [6750, 1150, 150],
    [6780, 600, 110], [7040, 560, 100, { ax: 50, per: 3.5 }], [7220, 500, 90, { per: 3, gone: .6 }], [7400, 430, 150],
    [7180, 350, 120, { ice: true }], [6960, 270, 120, { ice: true }], [6750, 190, 190]]) },
  { name: 'Laser Lab', color: '#5fe0d2', gate: [7660, FLOOR], at: [3, 6, 9, 11], route: plat([
    [7860, 2360, 220, { ice: true }], [8180, 2310, 180, { ice: true }], [8450, 2260, 110, { ax: 60, per: 3.6 }], [8660, 2210, 140],
    [8870, 2170, 110], [9070, 2120, 110], [9260, 2060, 260],
    [9200, 1860, 100, { per: 4, gone: .7 }], [8930, 1690, 90], [8640, 1540, 150],
    [8260, 1520, 120], [7960, 1480, 170], [8180, 1390, 100, { crumble: true }], [8360, 1310, 100, { ay: 50, per: 3 }], [8560, 1230, 100, { per: 2.6, gone: .6 }], [8780, 1150, 240]]) },
];
for (const [o, b] of OBBIES.entries()) b.route.forEach((p, i) => { p.obby = o; p.i = i; p.cp = b.at.indexOf(i) + 1; p.finish = i === b.route.length - 1; });
export const PLATFORMS = [GROUND, ...PLAZA, ...OBBIES.flatMap(o => o.route)];

export const WALLS = [[6700, 60, 30, 2130], [7570, 60, 30, 2130], [7080, 1270, 30, 260], [7240, 1270, 30, 260]].map(([x, y, w, h]) => ({ x, y, w, h })); // solid on every side: slide down them and jump off
export const PADS = [[620, 0], [1760, 0], [2700, 0]].map(([x]) => ({ x: x + PX, y: FLOOR, vy: -1350 })).concat([
  { x: 3330, y: FLOOR, vy: -1150, vx: 950 }, { x: 6330, y: FLOOR, vy: -1150, vx: -950 }, { x: 1105, y: 2290, vy: -1350 }]); // with vx it's a cannon
export const LAVA = [{ x: -200, y: 2450, w: 3100, h: 400, c: 'lava' }, { x: 7760, y: 2450, w: 2100, h: 400, c: 'acid' }];
export const SAWS = [{ x: 610, y: 1945, r: 20, ax: 75, per: 3.4 }, { x: 7475, y: 415, r: 16, ax: 0, ay: 60, per: 2.4 }, { x: 8270, y: 2292, r: 18, ax: 55, per: 2.6 }];
export const BARS = [{ x: 845, y: 1550, len: 80, per: 3.6 }, { x: 9390, y: 2050, len: 85, per: 3.2 }]; // these spin around
export const LASERS = [{ x: 8115, y: 2130, w: 10, h: 300, per: 2.4, on: .45 }, { x: 6950, y: 960, w: 220, h: 10, per: 2.6, on: .45 }, { x: 6950, y: 760, w: 220, h: 10, per: 2.6, on: .45, ph: .5 }, { x: 8450, y: 1330, w: 10, h: 240, per: 2.2, on: .45 }, { x: 8700, y: 960, w: 10, h: 250, per: 2.4, on: .45 }];
export const WINDS = [{ x: 6950, y: 480, w: 220, h: 640, fy: -2700 }, { x: 8800, y: 1950, w: 400, h: 330, fx: -1000 }, { x: 8740, y: 1500, w: 640, h: 480, g: .4 }]; // g: low gravity
export const PORTALS = [{ x: 6480, y: FLOOR, to: [7680, FLOOR], c: '#5fe0d2', n: 'Laser Lab' }, { x: 1400, y: 1420, to: [4800, FLOOR], c: '#ffd95a', n: 'Plaza' }, { x: 6800, y: 190, to: [4800, FLOOR], c: '#ffd95a', n: 'Plaza' }, { x: 8965, y: 1150, to: [4800, FLOOR], c: '#ffd95a', n: 'Plaza' }];
export const COINS = PLATFORMS.filter(p => !p.ground && !p.finish).flatMap((p, i) => p.obby === undefined ? [[p.x + p.w / 2 - 34, p.y - 40], [p.x + p.w / 2, p.y - 48], [p.x + p.w / 2 + 34, p.y - 40]] : i % 2 ? [[p.x + p.w / 2, p.y - 92]] : []).map(([x, y]) => ({ x, y }));
export const COIN_BACK = 60; // seconds until a coin you took is there again

const wave = (p, t) => Math.sin((t / p.per + (p.ph || 0)) * Math.PI * 2), share = (p, t) => (((t / p.per + (p.ph || 0)) % 1) + 1) % 1;
export const spot = (p, t) => p.per && (p.ax || p.ay) ? [p.x + (p.ax || 0) * wave(p, t), p.y + (p.ay || 0) * wave(p, t)] : [p.x, p.y];
export const firing = (l, t) => share(l, t) < l.on, warning = (l, t) => share(l, t) > .8; // lasers glow a little just before
export const there = (p, t, b) => !(p.gone && share(p, t) > p.gone) && !(p.crumble && b?.fell.has(p) && t - b.fell.get(p) > .45);
export const fading = (p, t) => p.gone ? Math.max(0, (share(p, t) - p.gone + .15) / .15) : 0;

export const newBody = (x, y) => ({ x, y, vx: 0, vy: 0, face: 1, ground: false, on: null, jumps: 0, dash: true, dashing: 0, wall: 0, lastWall: 0, lock: 0, fly: 0, safe: 0, back: null, run: null, fell: new Map(), coins: new Map() });
export const START = () => [4200 + Math.random() * 1200, FLOOR - 200];
export function jump(b, set = {}) {
  if (set.frozen) return false;
  if (b.wall && !b.ground && b.wall !== b.lastWall) { b.vx = -b.wall * 430; b.face = -b.wall; b.lastWall = b.wall; b.wall = 0; b.lock = .16; b.vy = -740 * (set.jump || 1); b.jumps = 1; b.dash = true; return true; }
  if (b.jumps > 1) return false; b.jumps++; b.vy = -760 * (set.jump || 1); b.ground = false; b.on = null; b.fly = 0; return true; // twice in the air
}
export function dash(b, set = {}) { if (set.frozen || !b.dash || b.dashing > 0) return false; b.dash = false; b.dashing = .16; b.fly = 0; b.lock = 0; b.ground = false; b.on = null; return true; }
export function drop(b) { if (b.ground && b.on && !b.on.ground) { b.y += 2; b.ground = false; b.on = null; b.jumps = 1; } } // down through what you stand on
// Back to the last checkpoint, or the start of the obby, or the plaza.
export function respawn(b, t) { [b.x, b.y] = b.back || START(); b.vx = b.vy = b.dashing = b.fly = b.lock = b.wall = 0; b.ground = false; b.on = null; b.jumps = 1; b.dash = true; b.fell.clear(); b.safe = t + .6; }

// On to the next checkpoint without earning it. The run goes on, but without a time. Returns which one, or 0 if there isn't one.
export function skip(b, t) {
  const o = OBBIES[b.run?.o], p = o && o.route[o.at[b.run.cp]]; if (!p) return 0;
  b.run.cp = p.cp; b.run.odd = true; b.back = [p.x + p.w / 2, p.y - 1]; respawn(b, t); return p.cp;
}

function trapped(b, size, t) { // touching a saw, a bar or a laser
  const wide = size * .4, hit = (x, y, r) => { const nx = Math.max(b.x - wide * .9, Math.min(b.x + wide * .9, x)), ny = Math.max(b.y - size * .92, Math.min(b.y, y)); return (nx - x) ** 2 + (ny - y) ** 2 < r * r; };
  for (const s of SAWS) if (Math.abs(s.x - b.x) < 300) { const [sx, sy] = spot(s, t); if (hit(sx, sy, s.r)) return true; }
  for (const s of BARS) if (Math.abs(s.x - b.x) < 300) { const a = t / s.per * Math.PI * 2; for (let r = 14; r <= s.len; r += 11) if (hit(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, 7)) return true; }
  return LASERS.some(l => firing(l, t) && b.x + wide * .8 > l.x && b.x - wide * .8 < l.x + l.w && b.y > l.y && b.y - size * .9 < l.y + l.h);
}

// One 60th of a second. keys: a set with 'left' and 'right'; set: the mode the owner picked; t: seconds. Returns what happened, like [['coin'], ['die']].
export function step(b, keys, set, t) {
  if (b.free) { // flying. Walls and traps still count, unless it's noclip
    const go = (a, z) => ((keys.has(a) ? 1 : 0) - (z.some(k => keys.has(k)) ? 1 : 0)) * 640, vx = set.frozen ? 0 : go('right', ['left']), vy = set.frozen ? 0 : -go('jump', ['drop', 'dash']), size = 44 * (set.size || 1), wide = size * .4; if (vx) b.face = Math.sign(vx);
    b.vx += (vx - b.vx) * .18; b.vy += (vy - b.vy) * .18; const y0 = b.y; b.x = Math.max(30, Math.min(W - 30, b.x + b.vx * TICK)); b.y = Math.max(-300, Math.min(FLOOR, b.y + b.vy * TICK)); b.ground = false; b.on = null; b.jumps = 1; b.dashing = b.wall = 0; b.run = null;
    if (!b.noclip) for (const w of WALLS) if (b.x + wide > w.x && b.x - wide < w.x + w.w && b.y > w.y && b.y - size < w.y + w.h) { if (y0 <= w.y + 1) { b.y = w.y; b.vy = 0; } else if (y0 - size >= w.y + w.h - 1) { b.y = w.y + w.h + size; b.vy = 0; } else { b.x = b.x < w.x + w.w / 2 ? w.x - wide : w.x + w.w + wide; b.vx = 0; } }
    if (!b.noclip && !b.god && t > b.safe && trapped(b, size, t)) { respawn(b, t); return [['die']]; } return [];
  }
  const out = [], size = 44 * (set.size || 1), half = size / 2, wide = half * .8; let dir = set.frozen ? 0 : (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
  for (const [p, at] of b.fell) if (t - at > 3) b.fell.delete(p);
  if (b.on && b.ground) { const [x1, y1] = spot(b.on, t), [x0, y0] = spot(b.on, t - TICK); b.x += x1 - x0; b.y += y1 - y0; if (b.on.belt) b.x += b.on.belt * TICK; } // carried along
  if (b.lock > 0) { b.lock -= TICK; dir = 0; } if (dir) b.face = dir;
  let g = set.g || 1, was = b.y;
  for (const w of WINDS) if (b.x > w.x && b.x < w.x + w.w && b.y > w.y && b.y - half < w.y + w.h) { if (w.g) g *= w.g; if (w.fx) b.vx += w.fx * TICK; if (w.fy) { b.vy = Math.max(-430, b.vy + w.fy * TICK); b.jumps = Math.min(b.jumps, 1); } }
  if (b.dashing > 0) { b.dashing -= TICK; b.vx = b.face * 900 * (set.run ? 1.4 : 1); b.vy = 0; if (b.dashing <= 0) b.vx = b.face * 400; }
  else {
    const grip = b.lock > 0 ? 0 : b.fly > 0 ? .008 : b.ground ? (b.on?.ice ? .028 : .25) : .12; b.fly -= TICK;
    b.vx += (dir * 330 * (set.run || 1) - b.vx) * grip; if (Math.abs(b.vx) < 2) b.vx = 0; b.vy = Math.min(1100, b.vy + 1900 * g * TICK);
  }
  b.wall = 0; b.x = Math.max(half, Math.min(W - half, b.x + b.vx * TICK));
  for (const w of WALLS) if (b.y > w.y + 1 && b.y - size < w.y + w.h - 1 && b.x + wide > w.x && b.x - wide < w.x + w.w) { const side = b.x < w.x + w.w / 2 ? 1 : -1; b.x = side > 0 ? w.x - wide : w.x + w.w + wide; b.vx = 0; b.dashing = 0; b.fly = 0; if (!b.ground && dir === side) b.wall = side; }
  if (!b.wall && !b.ground) for (const w of WALLS) if (b.y > w.y + 1 && b.y - size < w.y + w.h - 1) { if (dir > 0 && Math.abs(b.x + wide - w.x) < 3) b.wall = 1; else if (dir < 0 && Math.abs(b.x - wide - w.x - w.w) < 3) b.wall = -1; }
  if (b.wall && b.vy > 150) b.vy = 150; // sliding
  b.y += b.vy * TICK; b.ground = false; const stood = b.on; b.on = null;
  for (const w of WALLS) if (b.x + wide > w.x + 1 && b.x - wide < w.x + w.w - 1 && b.y > w.y && b.y - size < w.y + w.h) { if (was <= w.y + 1) { b.y = w.y; b.vy = 0; land(w); } else if (b.vy < 0) { b.y = w.y + w.h + size; b.vy = 0; } }
  function land(p) { b.ground = true; b.on = p; b.jumps = 0; b.dash = true; b.lastWall = 0; b.fly = 0; if (p.crumble && !b.fell.has(p)) { b.fell.set(p, t); out.push(['crumble']); } }
  if (b.vy >= 0 && !b.ground) for (const p of PLATFORMS) {
    if (Math.abs(p.x + p.w / 2 - b.x) > p.w / 2 + 200) continue; const [px, py] = spot(p, t), lift = p === stood ? 3 : p.ay ? Math.abs(p.ay) * 7 / p.per * TICK + .5 : .01;
    if (was <= py + lift && b.y >= py - (p === stood && p.ay ? 3 : 0) && b.x > px - half * .6 && b.x < px + p.w + half * .6 && there(p, t, b)) { b.y = py; b.vy = 0; land(p); break; }
  }
  if (b.ground && !set.frozen) for (const p of PADS) if (Math.abs(b.y - p.y) < 1 && Math.abs(b.x - p.x) < 45) { b.vy = p.vy * (set.g ? .7 : 1); b.ground = false; b.on = null; b.jumps = 1; if (p.vx) { b.vx = p.vx; b.face = Math.sign(p.vx); b.fly = 1.3; } out.push(['pad', p]); }
  // what hurts
  if (b.god) for (const l of LAVA) if (b.y > l.y && b.x > l.x && b.x < l.x + l.w) { b.y = l.y; b.vy = 0; b.ground = true; b.jumps = 0; b.dash = true; } // a forcefield walks on lava
  const dead = b.y > H + 200 || !b.god && (LAVA.some(l => b.y > l.y && b.x > l.x && b.x < l.x + l.w) || t > b.safe && trapped(b, size, t));
  if (dead) { respawn(b, t); out.push(['die']); return out; }
  for (const p of PORTALS) if (b.ground && Math.abs(b.y - p.y) < 2 && Math.abs(b.x - p.x) < 20) { [b.x, b.y] = p.to; b.vx = b.vy = 0; b.run = b.back = null; out.push(['portal']); return out; }
  // start gates, checkpoints and finishes
  const normal = set.troll || set.fair || !Object.keys(set).length; if (b.run && !normal) b.run.odd = true; // times only count when the owner hasn't changed the world. Coils are fair: everyone can earn them
  OBBIES.forEach((o, i) => { const [gx, gy] = o.gate; if (Math.abs(b.x - gx) < 34 && Math.abs(b.y - gy) < 60) { if (b.run?.o !== i || b.run.cp) out.push(['gate', i]); b.run = { o: i, t0: t, cp: 0, odd: !normal }; b.back = [gx, gy - 1]; } });
  const p = b.on; if (b.ground && p?.obby !== undefined) {
    const mid = [p.x + p.w / 2, p.y - 1];
    if (p.cp && (!b.run || b.run.o !== p.obby || b.run.cp < p.cp) && (b.back?.[0] !== mid[0] || b.back[1] !== mid[1])) { b.back = mid; if (b.run?.o === p.obby) { b.run.cp = p.cp; } out.push(['checkpoint', p.cp, OBBIES[p.obby].at.length]); }
    if (p.finish && b.run?.o === p.obby) { out.push(['finish', p.obby, t - b.run.t0, !b.run.odd]); b.run = null; }
  }
  for (const c of COINS) if (Math.abs(c.x - b.x) < half + 12 && c.y > b.y - size - 12 && c.y < b.y + 12 && !(t - b.coins.get(c) < COIN_BACK)) { b.coins.set(c, t); out.push(['coin']); }
  return out;
}
