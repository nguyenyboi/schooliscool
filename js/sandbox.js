// Sandbox Elements: a falling-sand world. What each element is lives in elements.js; this file moves, heats, burns and draws them.
import { $, el, store, emit, calm, pick } from './util.js';
import { LIST, GROUPS, REACT, FAMILY, SOLID, POWDER, LIQUID, GAS, ALIVE } from './elements.js';

export const NAME = 'Sandbox Elements';
const N = LIST.length, ID = Object.fromEntries(LIST.map((e, i) => [e.key, i])), rnd = Math.random, ROOM = 20;
const num = f => Float32Array.from(LIST, f), idOf = k => k === '' ? 0 : ID[k] ?? -1;
const KIND = Uint8Array.from(LIST, e => e.kind), WEIGHT = num(e => e.w), START = num(e => e.t ?? ROOM), HI = num(e => e.hi?.[0] ?? 1e9), LO = num(e => e.lo?.[0] ?? -1e9), HI2 = LIST.map(e => e.hi ? idOf(e.hi[1]) : 0), LO2 = LIST.map(e => e.lo ? idOf(e.lo[1]) : 0);
const K = num(e => e.k ?? .15), COOL = num(e => e.cool ?? (e.kind === GAS ? .01 : .002)), BURN = num(e => e.burn ?? 0), AT = num(e => e.at ?? 300), LAST = num(e => e.last ?? 40), HOT = num(e => e.hot ?? 650), ASH = LIST.map(e => e.ash === undefined ? ID.smoke : idOf(e.ash));
const WIRE = Uint8Array.from(LIST, e => e.wire ?? 0), WET = Uint8Array.from(LIST, e => e.wet ?? 0), HARD = num(e => e.hard ?? .05), FADE = num(e => e.fade ?? 0), FLOW = Uint8Array.from(LIST, e => e.flow ?? 0), SLOW = num(e => e.slow ?? 1), GLOW = Uint8Array.from(LIST, e => e.glow ?? 0);
const LIVING = Uint8Array.from(LIST, e => e.kind === ALIVE && e.key !== 'firework' || ['moss', 'cactus', 'bamboo', 'mushroom', 'coral', 'head', 'zhead', 'grass', 'stem', 'petal', 'leaf', 'ivy', 'algae', 'trunk'].includes(e.key) ? 1 : 0);
// Pixels as 0xAABBGGRR numbers, 8 shades per element.
const hex = (c, k = 1) => { const n = parseInt(c.slice(1), 16), f = v => Math.max(0, Math.min(255, v * k)) | 0; return (255 << 24 | f(n & 255) << 16 | f(n >> 8 & 255) << 8 | f(n >> 16)) >>> 0; };
const PAL = new Uint32Array(N * 8); LIST.forEach((e, i) => { for (let s = 0; s < 8; s++) PAL[i * 8 + s] = hex(e.c[s % e.c.length], .95 + (s * 5 % 8) * .014); });
const HUE = Uint32Array.from({ length: 256 }, (_, i) => { const f = n => { const k = (n + i / 256 * 12) % 12; return .62 - .38 * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return (255 << 24 | f(4) * 255 << 16 | f(8) * 255 << 8 | f(0) * 255) >>> 0; });
const mix = (a, b, t) => { const u = 1 - t; return (255 << 24 | ((a >> 16 & 255) * u + (b >> 16 & 255) * t) << 16 | ((a >> 8 & 255) * u + (b >> 8 & 255) * t) << 8 | ((a & 255) * u + (b & 255) * t)) >>> 0; };
const WARM = num(e => e.warm ?? .002), OFF = LIST.map(e => e.off ? idOf(e.off) : 0), DRY = LIST.map(e => e.dry ? idOf(e.dry[0]) : 0), STAYS = num(e => e.dry?.[1] ?? 0);
const REACTS = [null], TABLE = new Uint16Array(N * N);
{ // exact pairs go in last, so they beat families
  const all = REACT.trim().split(/[\n|]/).map(line => line.trim().split(' ')), family = k => k[0] === '@' ? FAMILY[k.slice(1)].split(' ') : [k], wide = r => (r[0][0] === '@') + (r[1][0] === '@'), to = s => s.split('/').map(k => k === '-' ? -1 : k === '0' ? 0 : ID[k]);
  for (const [a, b, , p, q, chance, ...rest] of all.sort((x, y) => wide(y) - wide(x))) {
    const min = +(rest.find(k => k[0] === '>') || '>-999').slice(1), heat = +(rest.find(k => k[0] === '+') || 0); REACTS.push([to(p), to(q), +chance, min, heat], [to(q), to(p), +chance, min, heat]); const n = REACTS.length;
    for (const x of family(a)) for (const y of family(b)) if (x !== y) { TABLE[ID[x] * N + ID[y]] = +chance ? n - 2 : 0; TABLE[ID[y] * N + ID[x]] = +chance ? n - 1 : 0; }
  }
}
const one = a => a.length === 1 ? a[0] : a[rnd() * a.length | 0];
const { air, edge, water, steam, fire, coldfire, smoke, mud, dirt, sand, seed, treeseed, grassseed, grass, stem, petal, trunk, leaf, wood, person, head, zombie, zhead, bone, charcoal, diamond, lamp, frozen, melted, vapor, liquidgas, cooked } = ID;
const KEEPS = Uint8Array.from(LIST, (e, i) => [frozen, melted, vapor, liquidgas, cooked].includes(i) ? 1 : 0), WAS = { [frozen]: water, [melted]: ID.salt, [vapor]: ID.alcohol, [liquidgas]: ID.oxygen, [cooked]: ID.carrot }; // these keep what they were in data

// ---- The world ---- one array per property, with a one-cell border of "edge" so nothing needs bounds checks
let w = 0, h = 0, W = 0, cells, temp, shade, power, flame, data, stamp, tick = 1, parts = [], shake = 0;
function size(nw, nh) {
  const old = cells && { w, h, W, cells, temp, shade, data }; w = nw; h = nh; W = w + 2; const n = W * (h + 2);
  cells = new Uint16Array(n); temp = new Float32Array(n).fill(ROOM); shade = new Uint8Array(n); power = new Uint8Array(n); flame = new Uint8Array(n); data = new Uint16Array(n); stamp = new Uint8Array(n); parts = [];
  for (let x = 0; x < W; x++) cells[x] = cells[n - 1 - x] = edge; for (let y = 0; y < h + 2; y++) cells[y * W] = cells[y * W + W - 1] = edge;
  if (old) copy(old);
}
// Put another world into this one, lined up along the bottom and centered.
function copy(o) { const dx = (w - o.w) >> 1, dy = h - o.h; for (let y = 1; y <= o.h; y++) for (let x = 1; x <= o.w; x++) { const X = x + dx, Y = y + dy; if (X < 1 || Y < 1 || X > w) continue; const i = y * o.W + x, j = Y * W + X; cells[j] = o.cells[i]; temp[j] = o.temp[i]; shade[j] = o.shade[i]; data[j] = o.data[i]; } }
function put(i, id) {
  if (cells[i] === edge) return; cells[i] = id; temp[i] = START[id]; shade[i] = rnd() * 256; power[i] = flame[i] = 0; stamp[i] = tick;
  data[i] = id === fire || id === coldfire ? 18 + rnd() * 30 : id === ID.ivy || id === ID.algae ? 60 : id === ID.firework ? 30 + rnd() * 35 : id === ID.leaf ? 0 : id === ID.bolt ? 7 : 0;
}
// Turn into something else but keep the temperature.
function become(i, id) { const t = temp[i], was = KEEPS[cells[i]] ? data[i] : cells[i]; put(i, id); if (KEEPS[id]) data[i] = was; temp[i] = id ? t : ROOM; if (id && LIST[id].fling) fling(i, (rnd() - .5) * 2.4, -1.2 - rnd() * 1.6); }
function swap(i, j) {
  let v = cells[i]; cells[i] = cells[j]; cells[j] = v; v = temp[i]; temp[i] = temp[j]; temp[j] = v; v = shade[i]; shade[i] = shade[j]; shade[j] = v;
  v = power[i]; power[i] = power[j]; power[j] = v; v = flame[i]; flame[i] = flame[j]; flame[j] = v; v = data[i]; data[i] = data[j]; data[j] = v; stamp[i] = stamp[j] = tick;
}
// Loose pixels flying through the air. They turn back into cells when they land.
function fling(i, vx, vy, id = cells[i], glow = 0) { if (parts.length > 1200) return; parts.push({ x: i % W + .5, y: (i / W | 0) + .5, vx, vy, id, t: temp[i], s: shade[i], d: KEEPS[id] ? data[i] : 0, glow }); if (!glow && cells[i] === id) put(i, 0); }
function fly() {
  for (let k = parts.length - 1; k >= 0; k--) {
    const p = parts[k]; p.vy += p.glow ? .025 : .07; const n = Math.ceil(Math.max(Math.abs(p.vx), Math.abs(p.vy), 1)); let gone = p.glow && --p.glow <= 0;
    for (let q = 0; q < n && !gone; q++) {
      const x = p.x + p.vx / n, y = p.y + p.vy / n, j = (y | 0) * W + (x | 0), at = x < 1 || y < 1 || x >= w + 1 || y >= h + 1 ? edge : cells[j];
      if (at && KIND[at] !== GAS) { gone = true; if (!p.glow) { const i = (p.y | 0) * W + (p.x | 0); if (!cells[i] || KIND[cells[i]] === GAS) { put(i, p.id); temp[i] = p.t; shade[i] = p.s; if (p.d) data[i] = p.d; } } } else { p.x = x; p.y = y; }
    }
    if (gone) { parts[k] = parts.at(-1); parts.pop(); }
  }
}
function each(i, r, f) { const X = i % W, Y = i / W | 0; for (let y = Math.max(1, Y - r); y <= Math.min(h, Y + r); y++) for (let x = Math.max(1, X - r); x <= Math.min(w, X + r); x++) { const d = Math.hypot(x - X, y - Y); if (d <= r) f(y * W + x, d, x - X, y - Y); } }
function blast(i, r, force) {
  shake = Math.max(shake, Math.min(14, r * .4)); put(i, fire);
  each(i, r, (j, d, dx, dy) => {
    const e = cells[j]; if (d > r * (.78 + rnd() * .22)) return; if (!e) { if (rnd() < .3) put(j, fire); return; }
    if (HARD[e] > force * (1.25 - d / r * .5)) { temp[j] += 300; return; }
    if (e === charcoal && rnd() < .12) { become(j, diamond); return; }
    if (LIST[e].boom && j !== i) { flame[j] = flame[j] || 2 + rnd() * 6; return; }
    const kind = KIND[e];
    if (kind !== GAS && rnd() < .3) { const bits = LIST[e].smash ? idOf(LIST[e].smash) : kind === SOLID ? -1 : e; if (bits > 0) { if (bits !== e) { const t = temp[j]; put(j, bits); temp[j] = t; } const v = (1.1 - d / r) * (1.2 + r * .09); return fling(j, dx / (d || 1) * v + (rnd() - .5), dy / (d || 1) * v - .8 - rnd()); } }
    const q = rnd(); put(j, q < .4 ? fire : q < .55 ? smoke : 0);
  });
}
const FIZZ = Uint8Array.from(LIST, e => ['iron', 'steel', 'aluminum', 'tin', 'lead', 'titanium', 'rust'].includes(e.key) ? 1 : 0); // metals that bubble in acid
const N4 = [1, -1, 0, 0], N8 = [1, -1, 0, 0, 1, 1, -1, -1]; // filled in with the row length by turn()
const open = i => !cells[i] || KIND[cells[i]] === GAS, soil = e => e === dirt || e === mud;
const spray = (i, r, f) => { shake = Math.max(shake, 4); put(i, 0); each(i, r, (j, d) => { if (d < r * (.7 + rnd() * .3)) f(j, d); }); };

// What each element does on its own, beyond falling, burning and heating. Return true to skip normal movement.
const DO = {
  fire(i, n, b) { if (!data[i] || --data[i] <= 0) { rnd() < .35 ? put(i, smoke) : put(i, 0); return true; } temp[i] = 800; if (WET[b]) { put(i, 0); if (b !== ID.co2) temp[n] += 25; return true; } if (b === ID.oxygen) { put(n, fire); data[i] = 45; } if (BURN[b] && !flame[n] && rnd() < BURN[b]) light(n); },
  coldfire(i, n, b) { if (!data[i] || --data[i] <= 0) { put(i, 0); return true; } temp[i] = -160; if (b === fire) { put(i, 0); put(n, 0); return true; } if (b > 1 && b !== coldfire && K[b]) temp[n] = Math.max(-160, temp[n] - 600); },
  freeze(i, n, b) { if (b > 1 && b !== ID.freeze && b !== ID.nitrogen && K[b] && temp[n] > -150) { temp[n] = Math.max(-150, temp[n] - 220); if (rnd() < .3) { put(i, ID.nitrogen); return true; } } }, // boiling away takes a lot of heat with it
  spark(i, n, b) { if (WIRE[b] && !power[n]) power[n] = 9; if (BURN[b]) light(n); },
  plasma(i, n, b) { temp[i] = Math.max(temp[i], 4000); if (BURN[b]) light(n); },
  acid(i, n, b) { if (b > 1 && b !== ID.acid && !WET[b] && KIND[b] !== GAS && !LIST[b].proof && HARD[b] < 1 && rnd() < .12 * (1.05 - HARD[b])) { put(n, FIZZ[b] ? rnd() < .5 ? ID.hydrogen : 0 : rnd() < .08 ? ID.chlorine : 0); if (rnd() < .35) { put(i, 0); return true; } } },
  water(i) { if (power[i] > 6 && rnd() < .012) { become(i, rnd() < .67 ? ID.hydrogen : ID.oxygen); return true; } },
  concretemix(i) { if (rnd() < .0025) become(i, ID.concrete); },
  sodium(i, n, b) { if (WET[b] && b !== ID.co2 || b === ID.acid) blast(i, 5, .35); },
  egg(i) { if (temp[i] > 30 && temp[i] < 60 && rnd() < .004) { become(i, ID.bird); return true; } },
  seed(i) { if (soil(cells[i + W]) && rnd() < .02) { put(i, stem); data[i] = 5 + rnd() * 9; } },
  stem(i) { if (!data[i] || rnd() > .06) return; const up = i - W, left = data[i]; data[i] = 0; if (!open(up)) return; if (left > 1) { const side = rnd() < .2 ? up + (rnd() < .5 ? 1 : -1) : up, to = open(side) ? side : up; put(to, stem); data[to] = left - 1; if (rnd() < .15 && open(i + 1)) put(i + 1, leaf); } else { const s = rnd() * 5 | 0; for (const d of [0, 1, -1, -W, W]) if (open(up + d) || !d) { become(up + d, petal); shade[up + d] = d ? s : 1; } } },
  treeseed(i) { if (soil(cells[i + W]) && rnd() < .015) { put(i, trunk); data[i] = 9 + rnd() * 14; shade[i] = 0; } },
  trunk(i) {
    if (!data[i]) { put(i, wood); return; } if (rnd() > .08) return; const left = data[i], up = i - W; data[i] = 0;
    const crown = j => { if (open(j)) { become(j, leaf); data[j] = 4 + rnd() * 3; } };
    if (left > 1 && (open(up) || cells[up] === leaf)) { put(up, trunk); data[up] = left - 1; if (left < 9 && rnd() < .5) crown(up + (rnd() < .5 ? 1 : -1)); } else { crown(up); crown(i + 1); crown(i - 1); }
  },
  leaf(i) { if (!data[i] || rnd() > .15) return; const j = i + N8[rnd() * 8 | 0]; if (open(j)) { put(j, leaf); data[j] = data[i] - 1; } if (rnd() < .12) data[i]--; if (rnd() < .0015 && !cells[i + W]) put(i + W, ID.apple); },
  grassseed(i) { if (soil(cells[i + W]) && rnd() < .05) { become(i, grass); data[i] = 1 + rnd() * 3; } },
  grass(i) { if (data[i] && rnd() < .03) { if (open(i - W) && data[i] > 1) { put(i - W, grass); data[i - W] = data[i] - 1; } data[i] = 0; } if (rnd() < .004) { const j = i + (rnd() < .5 ? 1 : -1) + W * (rnd() * 3 - 1 | 0); if (open(j) && soil(cells[j + W])) { put(j, grass); data[j] = 1 + rnd() * 3; } } if (!cells[i + W]) { swap(i, i + W); return true; } },
  ivy(i) { if (!data[i] || rnd() > .03) return; const j = i + N8[rnd() * 8 | 0]; if (!open(j)) return; for (const d of N8) { const e = cells[j + d]; if (KIND[e] === SOLID && e !== ID.ivy) { put(j, ID.ivy); data[j] = data[i] - 1; return; } } },
  algae(i, n, b) { if (data[i] && b === water && rnd() < .008) { put(n, ID.algae); data[n] = data[i] - 1; } if (open(i + W) && open(i - W)) { swap(i, i + W); return true; } },
  bug(i, n, b) { if (open(i + W) && ![i + 1, i - 1, i + W + 1, i + W - 1].some(j => KIND[cells[j]] === SOLID)) return; if (rnd() < .3) { const j = i + pick([1, -1, 1, -1, -W, W, 1 - W, -1 - W]); if (open(j)) swap(i, j); } return true; },
  worm(i) { if (rnd() < .12) { const j = i + N4[rnd() * 4 | 0], e = cells[j]; if (soil(e) || e === sand) { swap(i, j); return true; } } },
  fish(i) {
    const wet = e => WET[e] && KIND[e] === LIQUID; if (![1, -1, W, -W].some(d => wet(cells[i + d]))) { if (rnd() < .004) become(i, ID.meat); else if (!open(i + W) && rnd() < .05 && open(i - W)) fling(i, (rnd() - .5) * 1.6, -.9); return; }
    if (!data[i]) data[i] = 1 + rnd() * 2; if (rnd() < .01) data[i] = 3 - data[i]; if (rnd() < .4) { const j = i + (data[i] === 1 ? 1 : -1) + (rnd() < .2 ? (rnd() < .5 ? W : -W) : 0); if (wet(cells[j])) swap(i, j); else if (rnd() < .5) data[i] = 3 - data[i]; } return true;
  },
  bird(i) { return wing(i, .5, .35); }, bee(i) { return wing(i, .7, .5); },
  person(i, n, b) { return walk(i, head, .22, b); }, zombie(i, n, b) { for (const j of [i + 1, i - 1]) if (cells[j] === person) { const up = j - W; become(j, zombie); if (cells[up] === head) put(up, zhead); } return walk(i, zhead, .1, b); },
  head(i) { if (cells[i + W] !== person) become(i, bone); return true; }, zhead(i) { if (cells[i + W] !== zombie) become(i, bone); return true; },
  virus() {},
  bolt(i) { if (!data[i] || --data[i] <= 0) put(i, rnd() < .1 ? ID.spark : 0); return true; },
  firework(i) { if (--data[i] <= 0 || data[i] > 200 || !open(i - W)) { const c = rnd() * 256 | 0, x = 26 + rnd() * 20; put(i, 0); for (let k = 0; k < x; k++) { const a = k / x * 6.283, v = .5 + rnd() * .7; parts.push({ x: i % W + .5, y: (i / W | 0) + .5, vx: Math.cos(a) * v, vy: Math.sin(a) * v - .3, id: 0, t: 0, s: c + rnd() * 30, glow: 30 + rnd() * 25 }); } return true; } swap(i, i - W); if (!cells[i]) { put(i, ID.spark); } return true; },
  antimatter(i, n, b) { if (b > 1 && b !== ID.antimatter && b !== ID.spark && HARD[b] < 2) { put(n, 0); put(i, ID.spark); return true; } },
  battery(i) { for (const d of N4) if (WIRE[cells[i + d]] && !power[i + d]) power[i + d] = 9; return true; },
  lamp(i) { if (power[i] > 4) { data[i] = 14; } else if (data[i]) data[i]--; },
  heater(i) { if (power[i] > 4) data[i] = 14; else if (data[i]) data[i]--; if (data[i]) temp[i] = Math.max(temp[i], Math.min(260, temp[i] + 20)); },
  cooler(i) { if (power[i] > 4) data[i] = 14; else if (data[i]) data[i]--; if (data[i]) temp[i] = Math.max(-120, temp[i] - 20); },
  sensor(i) { let on = 0; for (const d of N4) { const e = cells[i + d], k = KIND[e]; if (k === POWDER || k === LIQUID || k === ALIVE) on = 12; else if (e === ID.sensor) on = Math.max(on, data[i + d] - 1); } data[i] = on; if (on) for (const d of N4) if (WIRE[cells[i + d]] && KIND[cells[i + d]] === SOLID && !power[i + d]) power[i + d] = 9; return true; },
  cloner(i, n, b) { if (!data[i]) { if (b > 1 && b !== ID.cloner && b !== ID.drain && b !== ID.wall) data[i] = KEEPS[b] ? data[n] || WAS[b] : b; } else if (!b && rnd() < .25) { put(n, data[i]); if (data[i] === person || data[i] === zombie) dress(n); } return true; },
  drain(i) { for (const d of N4) { const e = cells[i + d]; if (e > 1 && KIND[e] !== SOLID) put(i + d, 0); } return true; },
  beltl(i) { belt(i, -1); return true; }, beltr(i) { belt(i, 1); return true; },
  raincloud(i) { return cloud(i, water, .004); }, snowcloud(i) { return cloud(i, ID.snow, .004); }, stormcloud(i) { if (rnd() < .00005) strike(i + W); return cloud(i, water, .006); },
  goo(i, n, b) { if (b > 1 && b !== ID.goo && HARD[b] < 1 && KIND[b] !== GAS && b !== ID.lava && rnd() < .06) put(n, ID.goo); },
  mystery(i) { let k; do k = 2 + (rnd() * (N - 2) | 0); while (!LIST[k].group || ['blackhole', 'nuke', 'goo', 'cloner', 'mystery', 'person', 'zombie', 'wall'].includes(LIST[k].key)); put(i, k); return true; },
  blackhole(i) {
    const X = i % W, Y = i / W | 0; for (let k = 0; k < 150; k++) { const a = rnd() * 6.283, d = 1 + rnd() * rnd() * 34, x = Math.round(X + Math.cos(a) * d), y = Math.round(Y + Math.sin(a) * d); if (x < 1 || y < 1 || x > w || y > h) continue; const j = y * W + x, e = cells[j]; if (!e || HARD[e] >= 2) continue; if (d < 2.3) { put(j, 0); continue; } const to = Math.round(y - Math.sin(a) * 1.5) * W + Math.round(x - Math.cos(a) * 1.5); if (!cells[to]) { swap(j, to); } } return true;
  },
  meteor(i) { for (let k = 0; k < 3; k++) { if (!open(i + W)) { blast(i, 15, .8); return true; } swap(i, i + W); if (!cells[i]) put(i, fire); i += W; } return true; },
  bomb(i) { if (landed(i)) { blast(i, 12, .7); return true; } }, nuke(i) { if (landed(i)) { blast(i, 42, .95); return true; } },
  clusterbomb(i) { if (landed(i)) { blast(i, 8, .6); for (let k = 0; k < 7; k++) parts.push({ x: i % W + .5, y: (i / W | 0) - .5, vx: (k - 3) * .45, vy: -1.6 - rnd(), id: ID.bomb, t: ROOM, s: 0, glow: 0 }); return true; } },
  waterbomb(i) { if (landed(i)) { spray(i, 9, j => { if (open(j)) put(j, water); flame[j] = 0; }); return true; } },
  lavabomb(i) { if (landed(i)) { spray(i, 7, j => { if (open(j) || HARD[cells[j]] < .3) put(j, ID.lava); }); return true; } },
  coldbomb(i) { if (landed(i)) { spray(i, 13, j => { if (!cells[j]) { if (rnd() < .3) put(j, coldfire); } else { temp[j] = -120; flame[j] = 0; } }); return true; } },
};
// Newer elements, mostly borrowing behavior from the ones above.
const flash = i => { if (power[i] > 4) data[i] = 14; else if (data[i]) data[i]--; }, burst = (i, r, f) => { if (!landed(i)) return false; spray(i, r, f); return true; };
Object.assign(DO, {
  ledr: flash, ledg: flash, ledb: flash, neon: flash, ant: DO.bug, butterfly: i => wing(i, .3, .6), firefly: i => wing(i, .25, .5), bluefire: DO.plasma, ember: DO.spark,
  frog(i) { if (!open(i + W) && open(i - W) && rnd() < .02) fling(i, (rnd() - .5) * 2, -1.1 - rnd() * .5); }, snail(i) { if (rnd() < .015) { const j = i + (rnd() < .5 ? 1 : -1); if (open(j)) swap(i, j); else if (open(j - W)) swap(i, j - W); return true; } },
  cactus(i) { if (!data[i]) data[i] = cells[i + W] === sand || cells[i + W] === ID.redsand ? 6 + rnd() * 6 : cells[i + W] ? 1 : 0; if (data[i] > 1 && rnd() < .02) { const n = data[i]; data[i] = 1; if (open(i - W)) { put(i - W, ID.cactus); data[i - W] = n - 1; } if (n < 7 && rnd() < .3) { const d = rnd() < .5 ? 1 : -1; if (open(i + d)) { put(i + d, ID.cactus); data[i + d] = 3; } } } else if (open(i + W) && !data[i]) { swap(i, i + W); return true; } },
  bamboo(i) { if (!data[i]) { if (soil(cells[i + W])) data[i] = 14 + rnd() * 16; else if (open(i + W)) { swap(i, i + W); return true; } else data[i] = 1; } if (data[i] > 1 && rnd() < .1) { const n = data[i]; data[i] = 1; if (open(i - W)) { put(i - W, ID.bamboo); data[i - W] = n - 1; } } },
  uranium(i, n, b) { if (temp[i] < 220) temp[i] += .5; if (b === ID.uranium && temp[i] < 2600 && rnd() < .3) temp[i] += 3; }, fan(i) { for (let k = 1, j = i - W; k < 28 && cells[j] !== edge; k++, j -= W) { const e = KIND[cells[j]]; if (e === SOLID) break; if (cells[j] && stamp[j] !== tick && !cells[j - W] && rnd() < .8 - k * .02) swap(j, j - W); } return true; },
  landmine(i) { for (const d of [-W, 1, -1]) { const k = KIND[cells[i + d]]; if (k === POWDER || k === LIQUID || k === ALIVE) { blast(i, 9, .6); return true; } } },
  firebomb: i => burst(i, 9, j => { if (open(j)) put(j, rnd() < .4 ? ID.napalm : fire); light(j); }), acidbomb: i => burst(i, 7, j => { if (open(j)) put(j, ID.acid); }), smokebomb: i => burst(i, 13, j => { if (open(j)) put(j, smoke); }),
});
// Things that change back when the temperature does. d is what they used to be.
const old = i => data[i] || (data[i] = WAS[cells[i]]);
const fuel = (i, b, n, d) => { if (!BURN[d] || !(b === fire || b === ID.spark || b === ID.bluefire || flame[n] || temp[i] > AT[d]) || rnd() > BURN[d]) return false; put(i, rnd() < .25 ? Math.max(0, ASH[d]) : fire); return true; };
Object.assign(DO, {
  frozen(i) { const d = old(i); if (temp[i] > (d === head || d === zhead ? LO[person] : LO[d]) + 3) become(i, LIST[d].thaw ? ID[LIST[d].thaw] : d); return true; },
  melted(i, n, b) { const d = old(i); if (temp[i] < HI[d] - (HI[d] < 100 ? 8 : 30)) { become(i, d); return true; } if (d === ID.sodium && WET[b]) { blast(i, 6, .4); return true; } return fuel(i, b, n, d); },
  vapor(i, n, b) { const d = old(i); if (temp[i] < HI[d] - 8) { become(i, d); return true; } return fuel(i, b, n, d); },
  liquidgas(i, n, b) { const d = old(i); if (temp[i] > LO[d] + 4) { become(i, d); return true; } return fuel(i, b, n, d); },
  saltwater(i) { if (power[i] > 6 && rnd() < .012) { become(i, rnd() < .6 ? ID.hydrogen : ID.chlorine); return true; } },
});
const puff = (i, gas) => { for (const d of [-W, 1, -1, W]) if (!cells[i + d]) { put(i + d, gas); temp[i + d] = Math.max(START[gas], temp[i]); return; } }; // let gas out into the air next to it
const LIT = []; LIT[lamp] = 0xffa8f6ff; LIT[ID.ledr] = 0xff5050ff; LIT[ID.ledg] = 0xff6aff5a; LIT[ID.ledb] = 0xffff8a4a; LIT[ID.neon] = 0xff6a5aff;
const RUN = LIST.map(e => DO[e.key]);
const landed = i => { const e = cells[i + W]; return e && KIND[e] !== GAS; };
const light = i => { const e = cells[i]; if (!flame[i] && BURN[e]) flame[i] = Math.max(1, Math.min(255, LAST[e] * (.6 + rnd() * .8))); };
const dress = i => { const up = i - W; if (open(up)) put(up, cells[i] === zombie ? zhead : head); else put(i, 0); };
function cloud(i, drop, chance) { if (rnd() < chance && !cells[i + W]) put(i + W, drop); if (rnd() < .03) { const j = i + (rnd() < .5 ? 1 : -1); if (!cells[j]) swap(i, j); } return true; }
function belt(i, d) { const up = i - W, k = KIND[cells[up]]; if ((k === POWDER || k === LIQUID || k === ALIVE) && stamp[up] !== tick && open(up + d) && rnd() < .6) swap(up, up + d); }
function wing(i, speed, wander) { if (rnd() > speed) return true; if (!data[i] || rnd() < wander * .15) data[i] = 1 + rnd() * 6; const dx = data[i] % 2 ? 1 : -1, dy = rnd() < .5 ? 0 : data[i] < 4 ? -W : W, j = i + dx + dy; if (open(j)) swap(i, j); else data[i] = 1 + rnd() * 6; return true; }
function walk(i, top, pace, b) {
  if (cells[i - W] !== top) { become(i, bone); return true; } if (KIND[b] === GAS && b === ID.co2 && rnd() < .001) { become(i, bone); return true; }
  const pass = j => open(j) || KIND[cells[j]] === LIQUID && HARD[cells[j]] < .4, move = j => { swap(i, j); swap(i - W, i); if (j !== i + W) swap(i - W, j - W); };
  if (open(i + W) || KIND[cells[i + W]] === LIQUID && rnd() < .3) { swap(i, i + W); swap(i - W, i); return true; }
  if (rnd() > pace) return true; if (!data[i]) data[i] = 1 + rnd() * 2; if (rnd() < .01) data[i] = 3 - data[i]; const d = data[i] === 1 ? 1 : -1, j = i + d;
  if (pass(j) && pass(j - W)) { swap(i, j); swap(i - W, j - W); } else if (pass(j - W) && pass(j - 2 * W) && pass(i - 2 * W)) { swap(i - W, j - 2 * W); swap(i, j - W); } else data[i] = 3 - data[i];
  return true;
}
function strike(i) { let n = 0; while (open(i) && n++ < h) { put(i, ID.bolt); if (rnd() < .45) { const j = i + (rnd() < .5 ? 1 : -1); if (open(j)) { put(j, ID.bolt); i = j; } } i += W; } if (cells[i] === edge) return; temp[i] += 1500; for (const d of N8) { const e = cells[i + d]; if (WIRE[e]) power[i + d] = 9; light(i + d); } if (WIRE[cells[i]]) power[i] = 9; light(i); if (cells[i] === sand) temp[i] = 1500; shake = Math.max(shake, 3); }

const lighter = (a, b) => !b || KIND[b] !== SOLID && KIND[b] !== ALIVE && WEIGHT[b] < WEIGHT[a] && !(KIND[a] === POWDER && KIND[b] === POWDER);
function update(i) {
  let a = cells[i]; const n = i + N4[rnd() * 4 | 0], b = cells[n];
  // Heat moves to whatever is touching, or slowly out into the air.
  if (b > 1) { const k = Math.min(.5, (K[a] + K[b]) * .5) * (K[a] && K[b] ? 1 : 0), d = (temp[n] - temp[i]) * k; temp[i] += d; temp[n] -= d; } else if (!b) temp[i] += (ROOM - temp[i]) * (temp[i] > ROOM ? COOL[a] : WARM[a]);
  const t = temp[i];
  if (t > HI[a] && !flame[i]) { if (a === person || a === zombie) put(i - W, bone); become(i, DRY[a] && rnd() < STAYS[a] ? DRY[a] : HI2[a]); if (OFF[a]) puff(i, OFF[a]); return; } // burning things burn instead
  if (t < LO[a]) { if (a === person || a === zombie) become(i - W, frozen); become(i, LO2[a]); return; }
  if (FADE[a] && rnd() < FADE[a]) { put(i, 0); return; }
  if (flame[i]) {
    const boom = LIST[a].boom;
    if (WET[b] && !boom && rnd() < .5) { flame[i] = 0; temp[i] = 80; } else {
      temp[i] = Math.max(t, HOT[a]); if (!b && rnd() < .3) put(n, fire); else if (BURN[b] && rnd() < BURN[b]) light(n);
      if (b === ID.oxygen) put(n, fire);
      if (--flame[i] === 0 || boom && flame[i] > 8 && rnd() < .3) { if (boom) blast(i, ...boom); else { if (a === person || a === zombie) put(i - W, bone); become(i, rnd() < .75 || a === ID.thermite ? Math.max(0, ASH[a]) : smoke); } return; }
    }
  } else if (BURN[a] && (t > AT[a] || LIST[a].boom && power[i])) light(i);
  const r = b && TABLE[a * N + b];
  if (r) { const [ps, qs, chance, min, heat] = REACTS[r]; if (rnd() < chance && Math.max(temp[i], temp[n]) > min) { const p = one(ps), q = one(qs); if (heat) { temp[i] += heat; temp[n] += heat; } if (q >= 0) become(n, q); if (p >= 0) { become(i, p); if (p === zombie && cells[i - W] === head) put(i - W, zhead); return; } } }
  // Electricity: a pulse spreads once, then the cell rests before it can carry another.
  if (power[i]) { if (power[i] === 9 && WIRE[a] === 1) for (let k = 0; k < 4; k++) { const j = i + N4[k]; if (WIRE[cells[j]] && !power[j]) power[j] = 9; } power[i]--; }
  const f = RUN[a]; if (f && f(i, n, b)) return;
  a = cells[i]; if (stamp[i] === tick) return;
  const kind = KIND[a], side = rnd() < .5 ? 1 : -1, down = i + W;
  if (kind === POWDER || kind === ALIVE) { if (lighter(a, cells[down])) { if (KIND[cells[down]] !== LIQUID || rnd() < .55) swap(i, down); } else if (lighter(a, cells[down + side]) && lighter(a, cells[i + side])) swap(i, down + side); }
  else if (kind === LIQUID) {
    if (rnd() > SLOW[a]) return; if (lighter(a, cells[down])) return swap(i, down); if (lighter(a, cells[down + side]) && lighter(a, cells[i + side])) return swap(i, down + side);
    let j = i; for (let k = 0; k < FLOW[a]; k++) { const m = j + side; if (cells[m] && !(KIND[cells[m]] === GAS || KIND[cells[m]] === LIQUID && cells[m] !== a && WEIGHT[cells[m]] < WEIGHT[a])) break; j = m; if (lighter(a, cells[j + W])) break; } if (j !== i) swap(i, j);
  } else if (kind === GAS) {
    const way = WEIGHT[a] < 1.2 ? -W : W, over = e => !e || KIND[e] === LIQUID && way < 0 || KIND[e] === LIQUID && rnd() < .5 && way < 0 || KIND[e] === GAS && e !== a && (way < 0 ? WEIGHT[e] > WEIGHT[a] : WEIGHT[e] < WEIGHT[a]);
    const q = rnd(), j = q < .5 ? i + way : q < .7 ? i + way + side : q < .95 ? i + side : i - way; if (q < .95 ? over(cells[j]) : !cells[j]) swap(i, j); else if (KIND[cells[i - W]] === LIQUID) swap(i, i - W);
  }
}
function turn() {
  N4[2] = W; N4[3] = -W; N8[2] = W; N8[3] = -W; N8[4] = W + 1; N8[5] = W - 1; N8[6] = 1 - W; N8[7] = -1 - W;
  tick = tick % 250 + 1; const flip = tick & 1;
  for (let y = h; y > 0; y--) { const row = y * W; for (let q = 1; q <= w; q++) { const i = row + (flip ? q : w + 1 - q); if (cells[i] && stamp[i] !== tick) update(i); } }
  fly();
}

// ---- Tools ----
const TOOLS = [['erase', 'Erase', 'Rub things out. Right-click does this too.'], ['heat', 'Heat', 'Warms things up. Hold Shift to go faster.'], ['cool', 'Cool', 'Cools things down. Hold Shift to go faster.'], ['shock', 'Shock', 'Sends electricity through metal and water.'], ['smash', 'Smash', 'Breaks things apart.'], ['mix', 'Mix', 'Stirs everything together.']];
const USE = {
  erase(i) { if (cells[i] !== edge) put(i, 0); }, heat(i, hard) { if (cells[i] > 1) temp[i] = Math.min(6000, temp[i] + (hard ? 60 : 8)); }, cool(i, hard) { if (cells[i] > 1) { temp[i] = Math.max(-250, temp[i] - (hard ? 30 : 5)); if (temp[i] < 100) flame[i] = 0; } },
  shock(i) { const e = cells[i]; if (WIRE[e]) { if (!power[i]) power[i] = 9; } else if (!e && rnd() < .03) put(i, ID.spark); },
  smash(i) { const s = LIST[cells[i]].smash; if (s !== undefined && rnd() < .3) become(i, idOf(s)); },
  mix(i) { if (rnd() < .3) { const j = i + pick(N8) * (1 + (rnd() * 2 | 0)), a = cells[i], b = cells[j]; if (a === ID.milk && b === ID.milk && rnd() < .004) become(i, ID.butter); else if (j > 0 && j < cells.length && a > 1 && b !== edge && b !== undefined && HARD[a] < 1 && HARD[b] < 1 && !LIVING[a] && !LIVING[b] && KIND[a] !== SOLID && KIND[b] !== SOLID) swap(i, j); } },
};

// ---- Ready-made scenes ----
const ground = (f, top, under) => { for (let x = 1; x <= w; x++) { const y0 = Math.round(h * f(x / w)); for (let y = Math.max(1, y0); y <= h; y++) put(y * W + x, y > y0 + 5 ? under : top); } };
const box = (x0, y0, x1, y1, id) => { for (let y = Math.max(1, Math.round(y0 * h)); y <= Math.min(h, Math.round(y1 * h)); y++) for (let x = Math.max(1, Math.round(x0 * w)); x <= Math.min(w, Math.round(x1 * w)); x++) put(y * W + x, id); };
const some = (id, xs, y) => xs.forEach(x => { const i = Math.round(y * h) * W + Math.max(1, Math.round(x * w)); put(i, id); if (id === person || id === zombie) dress(i); });
const SCENES = {
  Island() { ground(x => .66 + (x > .5 ? .3 * Math.sin(Math.min(1, (x - .5) * 2.6) * Math.PI / 2) : 0) + .015 * Math.sin(x * 20), dirt, ID.rock); for (let y = Math.round(h * .74); y <= h; y++) for (let x = Math.round(w * .5); x <= w; x++) if (!cells[y * W + x]) put(y * W + x, water); some(treeseed, [.12, .3], .5); some(seed, [.05, .19, .23, .4, .43], .5); some(grassseed, [.08, .2, .35, .45], .5); some(person, [.25], .55); some(ID.fish, [.75, .82, .9], .85); some(ID.bee, [.2, .4], .4); some(ID.raincloud, [.7, .705, .71, .715, .72, .725, .73], .06); },
  Volcano() { ground(x => { const d = Math.abs(x - .5); return d < .06 ? .97 : .3 + Math.min(.55, d * 1.55) + .01 * Math.sin(x * 50); }, ID.rock, ID.rock); for (let y = Math.round(h * .5); y <= h; y++) for (let x = Math.round(w * .44); x <= w * .56; x++) if (!cells[y * W + x]) put(y * W + x, ID.lava); box(0, .82, .1, .86, dirt); box(.9, .82, 1, .86, dirt); some(ID.cloner, [.5], .97); data[Math.round(.97 * h) * W + Math.round(.5 * w)] = ID.lava; some(treeseed, [.04, .95], .78); },
  Kitchen() { box(.12, .83, .88, .87, ID.heater); box(.08, .8, .92, .83, ID.iron); box(.08, .6, .1, .8, ID.iron); box(.9, .6, .92, .8, ID.iron); box(.09, .84, .13, .87, ID.battery); box(.87, .84, .91, .87, ID.battery); box(.36, .7, .37, .79, ID.brick); box(.63, .7, .64, .79, ID.brick); box(.14, .74, .3, .78, ID.corn); box(.42, .74, .58, .78, ID.dough); box(.7, .74, .84, .78, ID.egg); },
  // Pour something on the purple sensor: the lamps light up, then the TNT goes off.
  Circuit() { box(0, .93, 1, 1, ID.concrete); box(.02, .27, .15, .3, ID.glass); box(.02, .1, .03, .3, ID.glass); box(.06, .27, .11, .3, ID.sensor); box(.08, .3, .09, .6, ID.wire); box(.08, .58, .77, .61, ID.wire); box(.76, .58, .77, .82, ID.wire); for (const x of [.25, .4, .55]) box(x, .48, x + .05, .58, ID.lamp); box(.72, .8, .82, .93, ID.tnt); },
  Empty() {},
};

// ---- Screen and controls ----
// For checking the elements outside the page.
export const lab = { ID, size, put, turn, name: i => LIST[cells[i]].key, at: (x, y) => y * W + x, get cells() { return cells; }, get temp() { return temp; }, get data() { return data; }, get flame() { return flame; }, TABLE, N, LIST };
export function initSandbox({ back }) {
  const root = $('lab'), cv = el('canvas', { id: 'labcv', className: 'labcv', tabIndex: 0 }), c = cv.getContext('2d'), B = (text, onclick, title = '') => el('button', { className: 'btn', textContent: text, onclick, title });
  cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'The sandbox. Pick an element below, then draw here.');
  let image, pixels, on = false, raf = 0, paused = false, speed = 1, heatmap = false, tool = 'sand', brush = 3, mouse = null, drawing = 0, strong = false, undo = [], owed = 0, last = 0, group = 'All';
  const pauseB = B('Pause', () => { paused = !paused; paint(); }), viewB = B('Heat view', () => { heatmap = !heatmap; paint(); }), stepB = B('Step', () => { paused = true; turn(); paint(); }, 'Move one step'), full = B('Fullscreen', () => document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen?.().catch(() => {}));
  const speedS = el('select', { onchange: () => { speed = +speedS.value; } }, ...[['.25', 'Slow'], ['1', 'Normal'], ['2', 'Fast']].map(([value, textContent]) => el('option', { value, textContent }))); speedS.value = '1'; speedS.setAttribute('aria-label', 'Speed');
  const sceneS = el('select', { onchange: () => { if (!sceneS.value) return; keep(); clear(); SCENES[sceneS.value](); sceneS.value = ''; paint(); } }, el('option', { value: '', textContent: 'Scenes' }), ...Object.keys(SCENES).map(k => el('option', { value: k, textContent: k }))); sceneS.setAttribute('aria-label', 'Load a scene');
  const sizeI = el('input', { type: 'range', min: 1, max: 16, value: brush, oninput: () => { brush = +sizeI.value; sizeT.textContent = brush; paint(); } }), sizeT = el('b', { textContent: brush });
  const undoB = B('Undo', () => { const u = undo.pop(); if (u) { clear(); copy(u); paint(); } });
  const saveB = B('Save', () => { store.set('sand', pack()); const ok = store.get('sand', null)?.w === w; saveB.textContent = ok ? 'Saved' : "Couldn't save"; loadB.disabled = !ok; setTimeout(() => saveB.textContent = 'Save', 1300); }), loadB = B('Load', () => { const s = store.get('sand', null); if (s) { keep(); clear(); unpack(s); paint(); } }); loadB.disabled = !store.get('sand', null);
  const info = el('p', { id: 'labinfo', className: 'labinfo muted' }), tip = el('p', { id: 'labtip', className: 'muted' }), tabs = el('div', { id: 'labtabs', className: 'labtabs' }), items = el('div', { id: 'labitems', className: 'labitems' });
  root.append(el('div', { className: 'bar' }, B('All games', back), pauseB, stepB, undoB, B('Clear', () => { keep(); clear(); paint(); }), sceneS, speedS, viewB, saveB, loadB, full), el('div', { className: 'labbox' }, cv), info, el('div', { className: 'labfoot' }, el('label', {}, 'Brush size ', sizeI, sizeT), tip), tabs, items);
  if (!document.fullscreenEnabled) full.hidden = true; for (const b of [stepB, undoB, viewB, pauseB]) b.addEventListener('click', () => b.blur());

  const called = (e, d) => { if (!KEEPS[e] || !d) return LIST[e].name; const n = LIST[d].name, small = n.toLowerCase(); return e === vapor ? n + ' vapor' : (e === frozen ? LO[d] > 15 ? 'Hard ' : 'Frozen ' : e === melted ? HI[d] > 200 ? 'Molten ' : 'Melted ' : e === cooked ? 'Cooked ' : 'Liquid ') + small; };
  const nice = k => TOOLS.find(t => t[0] === k)?.[1] ?? LIST[ID[k]].name;
  const css = e => e.key === 'rainbow' ? 'linear-gradient(90deg,#ff5d5d,#ffd24d,#5dff8a,#5db4ff,#c77dff)' : e.c.length > 1 ? `linear-gradient(135deg,${e.c[0]} 50%,${e.c[1]} 50%)` : e.c[0];
  function menu() {
    tabs.replaceChildren(...GROUPS.map(g => { const b = B(g, () => { group = g; menu(); tabs.querySelector('[aria-pressed=true]').focus({ preventScroll: true }); }); b.setAttribute('aria-pressed', g === group); return b; }));
    const list = group === 'Tools' ? TOOLS.map(([k, n]) => [k, n]) : LIST.filter(e => group === 'All' ? e.group : e.group === group).map(e => [e.key, e.name, css(e)]);
    items.replaceChildren(...list.map(([k, n, color]) => { const b = B(n, () => choose(k)); b.dataset.k = k; if (color) { const i = el('i'); i.style.background = color; b.prepend(i); } b.setAttribute('aria-pressed', k === tool); return b; }));
  }
  function choose(k) { tool = k; const t = TOOLS.find(t => t[0] === k), g = t ? 'Tools' : LIST[ID[k]].group; if (g && g !== group && group !== 'All') { group = g; menu(); } for (const b of items.children) b.setAttribute('aria-pressed', b.dataset.k === k); tip.textContent = `${nice(k)}. ${t ? t[2] : LIST[ID[k]].info || ''}`; }
  const keep = () => { undo.push({ w, h, W, cells: cells.slice(), temp: temp.slice(), shade: shade.slice(), data: data.slice() }); if (undo.length > 12) undo.shift(); };
  const clear = () => { parts = []; for (let y = 1; y <= h; y++) for (let x = 1; x <= w; x++) put(y * W + x, 0); };
  const pack = () => { const run = a => { const out = []; for (let y = 1; y <= h; y++) for (let x = 1; x <= w; x++) { const v = a[y * W + x]; if (out.at(-2) === v) out[out.length - 1]++; else out.push(v, 1); } return out; }; return { w, h, keys: LIST.map(e => e.key), cells: run(cells), data: run(data) }; };
  function unpack(s) { const o = { w: s.w, h: s.h, W: s.w + 2 }, n = o.W * (s.h + 2), map = s.keys.map(k => ID[k] ?? 0), cloner = ID.cloner; o.cells = new Uint16Array(n); o.data = new Uint16Array(n); o.temp = new Float32Array(n); o.shade = new Uint8Array(n); const fill = (a, r, f) => { let k = 0; for (let q = 0; q < r.length; q += 2) for (let m = r[q + 1]; m--; k++) a[(k / s.w + 1 | 0) * o.W + k % s.w + 1] = f(r[q]); }; fill(o.cells, s.cells, v => map[v]); fill(o.data, s.data, v => v); for (let i = 0; i < n; i++) { { const e = o.cells[i], d = map[o.data[i]]; o.temp[i] = e === frozen || e === liquidgas ? LO[d] - 10 : e === melted || e === vapor ? HI[d] + 100 : START[e]; } o.shade[i] = rnd() * 256; if (o.cells[i] === cloner || KEEPS[o.cells[i]]) o.data[i] = map[o.data[i]]; } copy(o); }

  const HOTC = hex('#ff7a1c'), LIVE = hex('#fff27a'), F = [hex('#ff8a1f'), hex('#ffc23a'), hex('#ff5a14'), hex('#ffe27a')], SKY = hex('#0d1424'), ICY = hex('#dff1fc'), BROWN = hex('#8a5026'), COLD = hex('#2b5bff'), WARM = hex('#ff2d1c'), WHITE = hex('#fff6c8'), MID = hex('#2f3b57');
  function paint() {
    if (!image) return; let p = 0; const now = performance.now() / 40 | 0;
    for (let y = 1; y <= h; y++) for (let x = 1, i = y * W + 1; x <= w; x++, i++, p++) {
      const e = cells[i]; if (!e) { pixels[p] = SKY; continue; } const t = temp[i];
      if (heatmap) { pixels[p] = t < ROOM ? mix(MID, COLD, Math.min(1, (ROOM - t) / 120)) : t < 500 ? mix(MID, WARM, (t - ROOM) / 480) : mix(WARM, WHITE, Math.min(1, (t - 500) / 1500)); continue; }
      let col = PAL[(KEEPS[e] && data[i] || e) * 8 + (shade[i] & 7)]; if (KEEPS[e]) col = e === frozen ? mix(col, ICY, .5) : e === cooked ? mix(col, BROWN, .5) : e === vapor || e === liquidgas ? mix(col, ICY, .25) : col;
      if (flame[i] || e === fire) col = F[(shade[i] + now * (1 + (shade[i] & 1))) >> 1 & 3]; else if (e === ID.rainbow) col = HUE[(x * 3 + y * 3 + now * 2) & 255]; else if (e === ID.glitter && ((shade[i] + now) & 31) === 0) col = 0xffffffff;
      else if (data[i] && LIT[e]) col = LIT[e]; else if (data[i] && (e === ID.heater)) col = mix(col, HOTC, .7); else if (KIND[e] === GAS && !GLOW[e]) col = mix(SKY, col, .62);
      else if (power[i] > 4) col = mix(col, LIVE, .55); else if (t > 480 && !GLOW[e]) col = mix(col, HOTC, Math.min(.75, (t - 480) / 900));
      pixels[p] = col;
    }
    for (const q of parts) { const x = (q.x | 0) - 1, y = (q.y | 0) - 1; if (x >= 0 && y >= 0 && x < w && y < h) pixels[y * w + x] = q.glow ? HUE[q.s & 255] : PAL[q.id * 8 + (q.s & 7)]; }
    c.putImageData(image, 0, 0);
    if (mouse) { c.strokeStyle = '#ffffffb0'; c.lineWidth = .5; const r = LIST[ID[tool]]?.one ? .5 : brush - .5; c.beginPath(); c.arc(mouse.x - .5, mouse.y - .5, r, 0, 7); c.stroke(); }
    pauseB.textContent = paused ? 'Resume' : 'Pause'; pauseB.setAttribute('aria-pressed', paused); viewB.setAttribute('aria-pressed', heatmap); undoB.disabled = !undo.length;
    { const i = mouse && (mouse.y | 0) * W + (mouse.x | 0), e = i ? cells[i] : 0; info.textContent = e > 1 ? `${called(e, data[i])}, ${Math.round(temp[i])}°C` : paused ? 'Paused' : mouse ? 'Air' : 'Draw in the box to start.'; }
  }

  // Drawing. Lines are filled in between two mouse positions, and holding still keeps pouring.
  function dab(x, y, use, fresh) {
    const id = USE[use] ? 0 : ID[use], e = LIST[id], act = USE[use];
    if (!act && e.one) { if (!fresh) return; const i = (y | 0) * W + (x | 0); if (cells[i] === edge) return; if (use === 'bolt') { strike(i); return; } if (open(i)) { put(i, id); if (id === person || id === zombie) dress(i); } return; }
    const r = brush - .5, loose = !act && KIND[id] !== SOLID && brush > 1;
    for (let Y = Math.max(1, Math.ceil(y - r)); Y <= Math.min(h, y + r); Y++) for (let X = Math.max(1, Math.ceil(x - r)); X <= Math.min(w, x + r); X++) { if (Math.hypot(X + .5 - x, Y + .5 - y) > r + .2) continue; const i = Y * W + X; if (act) act(i, strong); else if (loose ? !cells[i] && rnd() < (KIND[id] === ALIVE ? .04 : .3) : !cells[i] || KIND[cells[i]] === GAS) put(i, id); }
  }
  const spot = ev => { const r = cv.getBoundingClientRect(); return { x: Math.max(1, Math.min(w + .99, 1 + (ev.clientX - r.left) / r.width * w)), y: Math.max(1, Math.min(h + .99, 1 + (ev.clientY - r.top) / r.height * h)) }; };
  const using = () => drawing === 2 ? 'erase' : tool;
  cv.onpointerdown = ev => {
    ev.preventDefault(); cv.focus({ preventScroll: true }); mouse = spot(ev); strong = ev.shiftKey; if (ev.button === 1) { const e = cells[(mouse.y | 0) * W + (mouse.x | 0)]; if (LIST[e].group) choose(LIST[e].key); return; }
    try { cv.setPointerCapture(ev.pointerId); } catch {} keep(); drawing = ev.button === 2 ? 2 : 1; dab(mouse.x, mouse.y, using(), true); paint();
  };
  cv.onpointermove = ev => { const m = spot(ev); strong = ev.shiftKey; if (drawing && mouse) { const n = Math.ceil(Math.hypot(m.x - mouse.x, m.y - mouse.y) / Math.max(1, brush * .5)); for (let k = 1; k <= n; k++) dab(mouse.x + (m.x - mouse.x) * k / n, mouse.y + (m.y - mouse.y) * k / n, using()); } mouse = m; if (paused) paint(); };
  cv.onpointerup = cv.onpointercancel = ev => { drawing = 0; if (ev.pointerType !== 'mouse') mouse = null; }; cv.onpointerleave = () => { if (!drawing) mouse = null; }; cv.oncontextmenu = ev => ev.preventDefault(); cv.onauxclick = ev => ev.preventDefault();
  cv.addEventListener('wheel', ev => { ev.preventDefault(); resize(Math.sign(-ev.deltaY)); }, { passive: false });
  const resize = d => { brush = Math.max(1, Math.min(16, brush + d)); sizeI.value = brush; sizeT.textContent = brush; };
  addEventListener('keydown', ev => {
    if (!on || ev.ctrlKey || ev.metaKey || ev.altKey || document.querySelector('dialog[open]') || ev.target.closest?.('input,select,nav,.quick,summary')) return; const k = ev.key.toLowerCase(), button = ev.target.tagName === 'BUTTON';
    if (k === ' ' && button) return; if (k === ' ' || k === 'p') { ev.preventDefault(); if (!ev.repeat) pauseB.onclick(); } else if (k === '[') resize(-1); else if (k === ']') resize(1); else if (k === 'z') undoB.onclick(); else if (k === 'e') choose('erase'); else if (k === 'f') full.onclick(); else if (k === 'escape' && !document.fullscreenElement) back();
  });

  // The world is sized once, to fit the screen it was opened on. After that the picture just scales.
  function fit() {
    if (!on) return; const all = document.fullscreenElement === root, room = root.clientWidth - (all ? 32 : 0), tall = Math.max(240, innerHeight - (innerWidth < 760 ? 410 : 350) + (all ? 70 : 0));
    if (!cells) { const px = room < 600 ? 3.4 : 5, k = Math.max(1, Math.sqrt(room / px * tall / px / 24000)); size(Math.round(room / px / k), Math.round(tall / px / k)); SCENES.Island(); cv.width = w; cv.height = h; image = c.createImageData(w, h); pixels = new Uint32Array(image.data.buffer); }
    const z = Math.min(room / w, tall / h); cv.style.width = w * z + 'px'; cv.style.height = h * z + 'px';
  }
  addEventListener('resize', fit); document.addEventListener('fullscreenchange', () => setTimeout(fit, 60));
  function loop(now) {
    raf = requestAnimationFrame(loop); owed = Math.min(3, owed + Math.min(100, now - last) / 16.67 * speed); last = now;
    if (drawing && mouse) dab(mouse.x, mouse.y, using());
    if (paused) owed = 0; const t0 = performance.now(); while (owed >= 1) { owed--; turn(); if (performance.now() - t0 > 22) owed = 0; } // slow computers run slower instead of freezing
    if (shake > .2) { cv.style.transform = calm.matches ? '' : `translate(${(rnd() - .5) * shake}px,${(rnd() - .5) * shake}px)`; shake *= .86; } else if (shake) { shake = 0; cv.style.transform = ''; }
    paint();
  }
  addEventListener('sic', e => { if (e.detail.type === 'pause' && on) { paused = true; paint(); } });
  menu(); choose('sand');
  return {
    open() { on = true; root.hidden = false; fit(); last = performance.now(); owed = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); },
    close() { if (!on) return false; on = false; drawing = 0; mouse = null; cancelAnimationFrame(raf); if (document.fullscreenElement) document.exitFullscreen(); root.hidden = true; return true; },
  };
}
