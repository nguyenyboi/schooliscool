// The ice on the winter pond: how it cracks, how it breaks into floating pieces, and how it's painted.
// Everything is measured from the middle of the pond, where 1 is half its width. x goes sideways, z goes away from you (0 at the front, DEPTH at the back).
import { grad, line, poly } from './scenery.js';
const DEPTH = .5, rnd = Math.random, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const newIce = () => ({ hurt: 0, hits: 0, broken: false, cracks: [], floes: [], when: 0, x: 0 });
const now = () => performance.now() / 1000, inside = (x, z) => x * x + (z / DEPTH) ** 2 < .97;

// Where the line a-b crosses the line c-d, as a share of a-b, or 2 if it doesn't.
const cross = (ax, az, bx, bz, [cx, cz, dx, dz]) => { const q = (bx - ax) * (dz - cz) - (bz - az) * (dx - cx); if (!q) return 2; const u = ((cx - ax) * (dz - cz) - (cz - az) * (dx - cx)) / q, v = ((cx - ax) * (bz - az) - (cz - az) * (bx - ax)) / q; return u > .001 && u <= 1 && v >= 0 && v <= 1 ? u : 2; };

// One hit. force goes from about .03 (a tiny snowball) to 1 (a giant one), px is how big a pixel is.
export function crack(ice, x, force, px) {
  const z = .1 + rnd() * .1, before = ice.cracks.flatMap(k => k.lines), k = { x, z, force, reach: (13 + 270 * force ** .9) * px, lines: [], front: [], chips: [], when: now() }, size = .8 + 2.3 * Math.sqrt(force);
  // Cracks wander, fork, get thinner, and stop when they run into an older crack, like they do in real ice.
  const grow = (x, z, way, long, thick, forks) => {
    const all = long, path = [[x, z]]; let drift = way;
    while (long > 0) {
      const step = (7 + rnd() * 15) * px; drift += (rnd() - .5) * .16; const turn = drift + (rnd() - .5) * .5; let nx = x + Math.cos(turn) * step, nz = z + Math.sin(turn) * step, end = false;
      let u = 2; for (const l of before) u = Math.min(u, cross(x, z, nx, nz, l)); if (u <= 1 && rnd() < .85) { nx = x + (nx - x) * u; nz = z + (nz - z) * u; end = true; }
      if (nz < 0) { nx = x + (nx - x) * z / (z - nz || 1); nz = 0; end = true; k.front.push([nx, clamp(.35 + force + rnd() * .4, 0, 1) * (.4 + .6 * long / all), (rnd() - .5) * 3, (rnd() - .5) * 9]); }
      const w = thick * (.3 + .7 * long / all); if (!inside(nx, nz)) { k.lines.push([x, z, nx, nz, w]); break; } k.lines.push([x, z, nx, nz, w]); path.push([nx, nz]); if (end) break;
      if (forks && rnd() < .2) grow(nx, nz, drift + (rnd() < .5 ? 1 : -1) * (.4 + rnd() * .7), long * (.3 + rnd() * .35), w * .65, forks - 1);
      x = nx; z = nz; long -= step;
    }
    return path;
  };
  const n = Math.round(4 + rnd() + 8 * Math.sqrt(force)), spin = rnd() * 6.28, rays = Array.from({ length: n }, (_, i) => grow(x, z, spin + (i + (rnd() - .5) * .55) / n * 6.283, k.reach * (.55 + rnd() * .6), size * (.65 + rnd() * .5), force < .07 ? 1 : 2));
  // Broken rings between the rays, like a spider web. Only harder hits make them.
  for (const r of force > .45 ? [.13, .3, .52] : force > .2 ? [.16, .4] : force > .09 ? [.25] : []) {
    const far = k.reach * r, spots = rays.map(p => p.find(([a, b]) => Math.hypot(a - x, b - z) > far * (.85 + rnd() * .3)));
    spots.forEach((p, i) => { const q = spots[(i + 1) % n]; if (!p || !q || rnd() < .28 || Math.hypot(p[0] - q[0], p[1] - q[1]) > far * 1.7) return; const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2, out = 1.08 + rnd() * .12, ax = x + (mx - x) * out, az = Math.max(.004, z + (mz - z) * out); k.lines.push([...p, ax, az, size * .5], [ax, az, ...q, size * .4]); });
  }
  // Crushed white ice right where it landed.
  for (let i = 0; i < 6 + force * 46; i++) { const a = rnd() * 6.283, d = (3 + 24 * force) * px * Math.sqrt(rnd()); k.chips.push([x + Math.cos(a) * d * 1.3, Math.max(.01, z + Math.sin(a) * d), a, (1 + rnd() * 2.6) * (.6 + force), rnd()]); }
  for (let i = 0; i < 2 + force * 7; i++) k.front.push([x + (rnd() - .5) * (6 + 60 * force) * px, .2 + force * .9 * rnd(), 0, 0]);
  for (const f of k.front) if (!f[3]) { f[3] = clamp((f[0] - x) / px * .55, -13, 13) + (rnd() - .5) * 5; f[2] = f[3] * .7 + (rnd() - .5) * 3; }
  ice.cracks.push(k); ice.hits++; ice.hurt = Math.min(1, ice.hurt + force); return k;
}

// Too many cracks: the sheet splits into chunks, small near the hit and big far from it.
export function shatter(ice, x) {
  ice.broken = true; ice.when = now(); ice.x = x; ice.floes = [];
  const rim = Array.from({ length: 25 }, (_, i) => [Math.cos(i / 24 * Math.PI) * .985, Math.sin(i / 24 * Math.PI) * DEPTH * .97]), seeds = [];
  for (let tries = 0; seeds.length < 19 && tries < 400; tries++) { const near = seeds.length < 8, a = near ? x + (rnd() - .5) * .75 : rnd() * 2 - 1, b = .03 + rnd() * DEPTH * .9; if (inside(a, b) && !seeds.some(s => Math.hypot(s[0] - a, (s[1] - b) * 1.3) < (near ? .13 : .22))) seeds.push([a, b]); }
  for (const s of seeds) {
    let p = rim; for (const o of seeds) if (o !== s && p.length) { // keep only the side of the sheet that's closer to this seed
      const mx = (s[0] + o[0]) / 2, mz = (s[1] + o[1]) / 2, dx = o[0] - s[0], dz = o[1] - s[1], side = q => (q[0] - mx) * dx + (q[1] - mz) * dz, next = [];
      p.forEach((q, i) => { const r = p[(i + 1) % p.length], a = side(q), b = side(r); if (a <= 0) next.push(q); if (a * b < 0) { const u = a / (a - b); next.push([q[0] + (r[0] - q[0]) * u, q[1] + (r[1] - q[1]) * u]); } }); p = next;
    }
    if (p.length < 3) continue; const cx = p.reduce((v, q) => v + q[0], 0) / p.length, cz = p.reduce((v, q) => v + q[1], 0) / p.length, size = Math.max(...p.map(q => Math.hypot(q[0] - cx, q[1] - cz)));
    const edge = p.flatMap((q, i) => { const r = p[(i + 1) % p.length], long = Math.hypot(r[0] - q[0], r[1] - q[1]); return long < .1 ? [q] : [q, [(q[0] + r[0]) / 2 + (rnd() - .5) * .035, Math.max(0, (q[1] + r[1]) / 2 + (rnd() - .5) * .035)]]; }), shrink = Math.min(.92, .74 + Math.abs(cx - x) * .16 + rnd() * .08);
    ice.floes.push({ x: cx, z: cz, size, p: edge.map(q => [(q[0] - cx) * shrink, (q[1] - cz) * shrink]), t: rnd() * 6, lean: (rnd() - .5) * 2, away: Math.sign(cx - x) * rnd() * .035, scar: rnd() < .7 && [(rnd() - .5) * size, (rnd() - .5) * size * .5, (rnd() - .5) * size, (rnd() - .5) * size * .5] });
  }
  ice.floes.sort((a, b) => b.z - a.z); ice.cracks = [];
}

// All the cracks as three sets of lines, thin to thick, kept until the size of the pond changes.
const paths = (k, R, back) => { if (k.R !== R) { k.R = R; k.paths = [new Path2D(), new Path2D(), new Path2D()]; for (const [a, b, x, z, w] of k.lines) { const p = k.paths[w > 1.5 ? 2 : w > .8 ? 1 : 0]; p.moveTo(a * R, -b / DEPTH * back); p.lineTo(x * R, -z / DEPTH * back); } } return k.paths; };
const half = (c, x, y, a, b) => { c.beginPath(); c.ellipse(x, y, a, b, 0, Math.PI, Math.PI * 2); c.closePath(); };

// bowl(c, e) traces the hole in the ground.
export function paintIce(c, e, t, bowl) {
  const ice = e.ice, s = e.s, y = e.gy + e.deep * e.low, [a, b] = e.edges(e.deep * e.low), R = (b - a) / 2, mid = (a + b) / 2, full = (e.pond[1] - e.pond[0]) / 2, tall = clamp(full * .17, 13 * s, 34 * s), back = tall * R / full, thick = 15 * s, time = now();
  const under = x => x + (mid - x) * .07, X = x => mid + x * R, Y = z => y - z / DEPTH * back;
  if (e.low > .004) { // the wall of the hole, where the water used to be
    const m = (e.pond[0] + e.pond[1]) / 2; c.save(); half(c, m, e.gy, full, tall); c.fillStyle = grad(c, e.gy - tall, e.gy + e.deep * .7, '#dfeaf8', '#9db7da', '#5f80ae'); c.fill(); c.fillRect(e.pond[0] + 2, e.gy - 1.5, full * 2 - 4, 3); bowl(c, e); c.clip(); c.fillRect(e.pond[0], e.gy - 2, full * 2, y - e.gy + 3); c.restore();
    c.strokeStyle = '#ffffff'; c.lineWidth = 2.5 * s; c.beginPath(); c.ellipse(m, e.gy, full, tall, 0, Math.PI, Math.PI * 2); c.stroke();
  }
  if (ice.broken) {
    const age = time - ice.when, rock = 1 + 5 * Math.exp(-age * 1.1), spread = 1 - Math.exp(-age * 1.6);
    half(c, mid, y, R, back); c.fillStyle = grad(c, y - back, y, '#3f86b8', '#1f5f96'); c.fill();
    c.save(); c.clip(); for (let i = 0; i < 7; i++) { const z = .06 + i * .065, x = Math.sin(i * 4.1 + t * .3) * .6; c.globalAlpha = .35; line(c, '#bfe6fb', 1.3 * s, X(x - .12), Y(z), X(x + .12), Y(z)); } c.restore();
    c.strokeStyle = '#d5effd'; c.lineWidth = 2 * s; c.beginPath(); for (let x = a; x <= b; x += 5) c.lineTo(x, y + Math.sin(x / (15 * s) + t * 2) * 1.6 * s * Math.min(rock, 3)); c.stroke();
    for (const f of ice.floes) {
      let sink = 0, lean = f.lean * (.6 + Math.sin(t * 1.2 + f.t) * .5) * Math.min(rock, 3); const fx = X(f.x + f.away * spread);
      for (const o of e.balls || []) { const d = (fx - o.x) / (o.r + f.size * R * .6); if (Math.abs(d) < 1.6 && o.y + o.r > y - 6 * s) { const near = Math.exp(-d * d * 2) * clamp(1 - f.z * 2.4, 0, 1) * Math.min(1.5, o.r / (20 * s)); sink += near * 5 * s; lean -= d * near * 3; } } // chunks dip under a floating ball
      const fy = Y(f.z) - 3 * s + Math.sin(t * 1.6 + f.t) * 1.5 * s * rock + sink, p = f.p.map(([x, z]) => [fx + x * R, fy - z / DEPTH * back + x / f.size * lean * s]), deep = thick * (.5 + .35 * (1 - f.z / DEPTH));
      c.fillStyle = grad(c, fy, fy + deep, '#a5d6f1', '#5b9fcd'); p.forEach((q, i) => { const r = p[(i + 1) % p.length]; c.beginPath(); c.moveTo(q[0], q[1]); c.lineTo(r[0], r[1]); c.lineTo(under(r[0]), r[1] + deep); c.lineTo(under(q[0]), q[1] + deep); c.fill(); }); c.beginPath(); for (const q of p) c.lineTo(under(q[0]), q[1] + deep); c.fill();
      c.beginPath(); for (const q of p) c.lineTo(q[0], q[1]); c.closePath(); c.fillStyle = grad(c, fy - back * .3, fy + back * .3, '#e9f7ff', '#c4e6f8'); c.fill(); c.strokeStyle = '#ffffff'; c.lineWidth = 1.5 * s; c.lineJoin = 'round'; c.stroke();
      if (f.scar) line(c, '#7fb4d6', s, fx + f.scar[0] * R * .5, fy - f.scar[1] * back, fx + f.scar[2] * R * .5, fy - f.scar[3] * back);
    }
    return;
  }

  // The top of the sheet, then its front edge
  half(c, mid, y, R, back); c.fillStyle = grad(c, y - back, y, '#cbe6f6', '#8fc6e8', '#69afdb'); c.fill();
  poly(c, grad(c, y - 1, y + thick, '#d9f1fd', '#a5d8f3dd', '#7dbde488'), a - 2, y - 1, b + 2, y - 1, b - R * .05, y + thick, a + R * .05, y + thick);
  c.save(); half(c, mid, y, R, back); c.clip();
  for (const [x, z, w] of [[-.55, .2, .3], [.1, .36, .4], [.45, .12, .22], [-.15, .08, .16]]) { c.globalAlpha = .5; line(c, '#ffffff', 1.4 * s, X(x), Y(z), X(x + w), Y(z + .02)); }
  c.globalAlpha = .55; for (const [x, z, w] of [[-.8, .17, .16], [.72, .25, .2], [-.3, .45, .3], [.3, .47, .25]]) { c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(X(x), Y(z), w * R, back * .12, 0, 0, 7); c.fill(); } // blown snow
  if (!ice.hits) { const g = (t * .12 % 1.6) * 2 - 1; c.globalAlpha = .5; line(c, '#fff', 3 * s, X(g), Y(.05), X(g + .16), Y(.42)); } c.globalAlpha = 1; c.restore();

  for (const k of ice.cracks) {
    const age = time - k.when, grown = clamp(age / (.12 + .3 * k.force), 0, 1), x = X(k.x), z = Y(k.z), [thin, middle, wide] = paths(k, R, back), spot = (5 + 34 * k.force) * s, front = grown * 1.02;
    c.save(); half(c, mid, y, R, back); c.clip(); if (grown < 1) { const r = k.reach * R * 1.5 * grown; c.beginPath(); c.ellipse(x, z, r, r / DEPTH / R * back, 0, 0, 7); c.clip(); } // it races outward from the hit
    c.save(); c.translate(x, z); c.scale(1, clamp(back / (DEPTH * R), .2, .6)); const glow = c.createRadialGradient(0, 0, 0, 0, 0, spot * 2.4); glow.addColorStop(0, '#ffffffee'); glow.addColorStop(.35, '#ffffff88'); glow.addColorStop(1, '#ffffff00'); c.fillStyle = glow; c.fillRect(-spot * 3, -spot * 3, spot * 6, spot * 6); c.restore();
    c.translate(mid, y); c.lineCap = c.lineJoin = 'round';
    // Below each crack you can see its wall going down into the clear ice
    for (const [y, o] of [[1.4, .3], [2.8, .2], [4.4, .13], [6, .08]]) { c.save(); c.translate(0, y * s); c.strokeStyle = `rgba(235,248,255,${o})`; c.lineWidth = 1.6 * s; c.stroke(middle); c.lineWidth = 2.2 * s; c.stroke(wide); c.restore(); }
    c.save(); c.translate(.4 * s, 1.1 * s); c.strokeStyle = '#1d5c90a0'; c.lineWidth = .7 * s; c.stroke(middle); c.strokeStyle = '#164a78'; c.lineWidth = 1.2 * s; c.stroke(wide); c.restore();
    c.strokeStyle = '#ffffffb0'; c.lineWidth = .65 * s; c.stroke(thin); c.strokeStyle = '#ffffffe8'; c.lineWidth = .95 * s; c.stroke(middle); c.strokeStyle = '#ffffff'; c.lineWidth = 1.5 * s; c.stroke(wide); c.restore();
    for (const [u, v, turn, r, shade] of k.chips) { if (grown < .4) break; const q = r * s, h = X(u), g = Y(v), d = Math.cos(turn), f = Math.sin(turn) * .6; poly(c, shade < .6 ? '#ffffff' : shade < .85 ? '#cfeafa' : '#8fc4e6', h - q * d, g - q * f, h + q * f, g - q * .7, h + q * d, g + q * f * .7); }
    for (const [u, down, j, l] of k.front) { if (Math.abs(u) > .97 || Math.abs(u - k.x) > k.reach * front * 1.4) continue; const h = X(u), d = thick * Math.min(1, down); poly(c, '#ffffff66', h - 2.6 * s, y, h + 2.6 * s, y, h + (l + 1) * s * .8, y + d); line(c, '#2a6c9f99', .8 * s, h + s, y, h + (j + 1) * s * .6, y + d * .5, h + l * s, y + d); line(c, '#ffffff', 1.1 * s, h, y, h + j * s * .6, y + d * .5, h + l * s, y + d); }
  }
  line(c, '#ffffff', 1.8 * s, a, y - .5, b, y - .5);
}
