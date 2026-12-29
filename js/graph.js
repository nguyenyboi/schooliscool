// Graphing calculator. Understands y = f(x), x = f(y), any equation in x and y (circles, hearts...), inequalities,
// polar r = f(theta), parametric (cos t, sin t), points, functions f(x) = ..., piecewise {x<0: -x, x},
// limits like {0 < x < 5}, and turns unknown letters into sliders. Everything is parsed here, without eval.
import { el, store } from './util.js';

const COLORS = ['#c2410c', '#1d4ed8', '#15803d', '#7e22ce', '#be185d', '#0f766e', '#a16207', '#334155'];
const gamma = z => { if (z < .5) return Math.PI / (Math.sin(Math.PI * z) * gamma(1 - z)); z--; const g = [.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7]; let a = g[0]; for (let i = 1; i < 9; i++) a += g[i] / (z + i); const t = z + 7.5; return Math.sqrt(2 * Math.PI) * t ** (z + .5) * Math.exp(-t) * a; };
const fact = v => { if (v < 0 && v % 1 === 0) return NaN; if (v % 1 === 0 && v <= 170) { let r = 1; for (let i = 2; i <= v; i++) r *= i; return r; } return gamma(v + 1); };
// Real odd roots of negatives work too: (-8)^(1/3) = -2
const power = (b, e) => { if (b >= 0 || e % 1 === 0) return b ** e; for (const q of [3, 5, 7, 9]) { const p = e * q; if (Math.abs(p - Math.round(p)) < 1e-9) return (Math.round(p) % 2 ? -1 : 1) * (-b) ** e; } return NaN; };
const TRIG = { sin: Math.sin, cos: Math.cos, tan: Math.tan, sec: v => 1 / Math.cos(v), csc: v => 1 / Math.sin(v), cot: v => 1 / Math.tan(v) };
const ARC = { asin: Math.asin, acos: Math.acos, atan: Math.atan, arcsin: Math.asin, arccos: Math.acos, arctan: Math.atan };
const PLAIN = { sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, ln: Math.log, log: Math.log10, exp: Math.exp, floor: Math.floor, ceil: Math.ceil, round: Math.round, sign: Math.sign, sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, min: Math.min, max: Math.max, mod: (a, b) => a - b * Math.floor(a / b), root: (a, n) => power(a, 1 / n) };
const TWO = { mod: 1, root: 1 }, NAMES = [...Object.keys(TRIG), ...Object.keys(ARC), ...Object.keys(PLAIN), 'theta', 'pi'].sort((a, b) => b.length - a.length);
const isFn = t => Object.hasOwn(TRIG, t) || Object.hasOwn(ARC, t) || Object.hasOwn(PLAIN, t), CMP = /^[<>]=?$|^=$/;
const oops = m => { throw new Error(m || "That doesn't look finished."); };

function tokens(src) {
  const s = src.toLowerCase().replace(/θ/g, ' theta ').replace(/π/g, ' pi ').replace(/[×·]/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').replace(/√/g, ' sqrt ').replace(/²/g, '^2').replace(/³/g, '^3').replace(/≤|=</g, '<=').replace(/≥|=>/g, '>=').replace(/\*\*/g, '^').replace(/==/g, '=').replace(/’/g, "'").replace(/\[/g, '(').replace(/\]/g, ')');
  const out = [];
  for (let w of s.match(/\d+\.?\d*|\.\d+|[a-z]+|<=|>=|\S/g) || []) {
    if (!/^[a-z]/.test(w)) { out.push(w); continue; }
    while (w) { const n = NAMES.find(n => w.startsWith(n)) || w[0]; out.push(n); w = w.slice(n.length); } // "axsin" -> a, x, sin
  }
  return out;
}

// ctx: V slider/constant values, F functions by letter, k angle unit, fns defined function letters, arg letter standing in for x.
function parser(t, ctx) {
  let i = 0, bars = 0; const used = ctx.used, at = c => t[i] === c, need = (c, m) => { if (t[i++] !== c) oops(m); };
  const starts = () => { const c = t[i]; return c !== undefined && (/^[a-z\d.({]/.test(c) || c === '|' && !bars); };
  const sum = () => { let a = term(); while (at('+') || at('-')) { const l = a, plus = t[i++] === '+', r = term(); a = plus ? (x, y, u) => l(x, y, u) + r(x, y, u) : (x, y, u) => l(x, y, u) - r(x, y, u); } return a; };
  const times = (l, r) => (x, y, u) => l(x, y, u) * r(x, y, u);
  const term = () => { let a = sign(); for (;;) { if (at('*')) { i++; a = times(a, sign()); } else if (at('/')) { i++; const l = a, r = sign(); a = (x, y, u) => l(x, y, u) / r(x, y, u); } else if (starts()) a = times(a, pow()); else return a; } };
  const sign = () => { if (at('-')) { i++; const a = sign(); return (x, y, u) => -a(x, y, u); } if (at('+')) i++; return pow(); };
  const pow = () => { let b = atom(); while (at('!')) { i++; const a = b; b = (x, y, u) => fact(a(x, y, u)); } if (!at('^')) return b; i++; const e = sign(); return (x, y, u) => power(b(x, y, u), e(x, y, u)); };
  const inside = () => { const keep = bars; bars = 0; const a = sum(); bars = keep; return a; };
  const args = () => { need('('); const a = [inside()]; while (at(',')) { i++; a.push(inside()); } need(')', 'A bracket is missing.'); return a; };
  const cond = () => { const keep = bars; bars = 0; const v = [sum()], o = []; while (CMP.test(t[i] ?? '')) { o.push(t[i++]); v.push(sum()); } bars = keep; return [v, o]; };
  const test = ([v, o]) => (x, y, u) => { for (let k = 0; k < o.length; k++) { const a = v[k](x, y, u), b = v[k + 1](x, y, u); if (!(o[k] === '<' ? a < b : o[k] === '>' ? a > b : o[k] === '<=' ? a <= b : o[k] === '>=' ? a >= b : Math.abs(a - b) < 1e-9)) return false; } return true; };
  const slope = f => (x, y, u) => { const h = 1e-5 * Math.max(1, Math.abs(x)); return (f(x + h, y, u) - f(x - h, y, u)) / (2 * h); };
  const atom = () => {
    const c = t[i++]; if (c === undefined) oops();
    if (/^[\d.]/.test(c)) { const n = +c; if (Number.isNaN(n)) oops(); return () => n; }
    if (c === '(') { const a = inside(); need(')', at(',') ? 'Points need to be on their own line.' : 'A bracket is missing.'); return a; }
    if (c === '|') { bars++; const a = sum(); if (t[i++] !== '|') oops('A | is missing.'); bars--; return (x, y, u) => Math.abs(a(x, y, u)); }
    if (c === '{') { // piecewise
      const cases = []; let other = () => NaN;
      do { const c = cond(); if (at(':')) { i++; if (!c[1].length) oops('Each case needs a test, like {x<0: -x, x}.'); cases.push([test(c), inside()]); } else if (!c[1].length) other = c[0][0]; else oops('Write cases like {x<0: -x, x}.'); } while (at(',') && ++i);
      need('}', 'A } is missing.'); return (x, y, u) => { for (const [ok, v] of cases) if (ok(x, y, u)) return v(x, y, u); return other(x, y, u); };
    }
    if (c === 'd' && at('/') && t[i + 1] === 'd' && t[i + 2] === 'x') { i += 3; return slope(args()[0]); }
    if (isFn(c)) {
      let e = null, base = null;
      if (c === 'log' && at('_')) { i++; base = at('(') ? args()[0] : atom(); }
      if (at('^')) { i++; e = sign(); }
      let a; if (at('(')) a = args(); else { let p = at('-') ? sign() : pow(); while (starts() && !isFn(t[i]) && !at('|')) p = times(p, pow()); a = [p]; }
      if (TWO[c] && a.length !== 2) oops(`${c} needs two numbers, like ${c}(x, 3).`);
      const inverse = e && Object.hasOwn(TRIG, c) && ARC['a' + c] && e(0, 0, 0) === -1, name = inverse ? 'a' + c : c, [p, q] = a;
      const f = Object.hasOwn(TRIG, name) ? (x, y, u) => TRIG[name](p(x, y, u) * ctx.k) : Object.hasOwn(ARC, name) ? (x, y, u) => ARC[name](p(x, y, u)) / ctx.k : base ? (x, y, u) => Math.log(p(x, y, u)) / Math.log(base(x, y, u)) : a.length === 1 ? (x, y, u) => PLAIN[name](p(x, y, u)) : a.length === 2 ? (x, y, u) => PLAIN[name](p(x, y, u), q(x, y, u)) : (x, y, u) => PLAIN[name](...a.map(f => f(x, y, u)));
      return e && !inverse ? (x, y, u) => power(f(x, y, u), e(x, y, u)) : f;
    }
    if (c === 'pi') return () => Math.PI;
    if (c === ctx.arg) return x => x;
    if (c === 'theta') { used.add('theta'); return (x, y, u) => u ?? Math.atan2(y, x) / ctx.k; }
    if (!/^[a-z]$/.test(c)) oops(/^[<>=]/.test(c) ? 'Something is missing before the ' + c : undefined);
    if (ctx.fns.has(c) && (at('(') || at("'"))) {
      let d = 0; while (at("'")) { d++; i++; } let f = v => ctx.call(c, v); for (; d > 0; d--) { const g = f; f = v => { const h = 1e-4 * Math.max(1, Math.abs(v)); return (g(v + h) - g(v - h)) / (2 * h); }; }
      const a = args()[0]; return (x, y, u) => f(a(x, y, u));
    }
    if (c === 'e') return () => Math.E;
    used.add(c);
    if (c === 'x') return x => x; if (c === 'y') return (x, y) => y; if (c === 'r') return (x, y) => Math.hypot(x, y);
    if (c === 't') return (x, y, u) => u ?? ctx.V.t ?? 1;
    return () => ctx.V[c] ?? 1;
  };
  return { sum, cond, test, end: () => i >= t.length, left: () => t[i] };
}

const FNDEF = /^\s*([a-z])\s*\(\s*([a-z]|theta|θ)\s*\)\s*=(?!=)/i, RESERVED = 'xyrte';
const signOf = o => o[0] === '<' ? -1 : 1;
// One line of text -> what to draw.
export function read(src, ctx) {
  const c = { ...ctx, used: new Set() }, make = (toks, arg) => parser(toks, { ...c, arg }), item = { src, used: c.used, ok: null };
  let t = tokens(src);
  const limits = []; // {0<x<5} at the end
  while (t.at(-1) === '}') { const j = t.lastIndexOf('{'); if (j < 1 || t.slice(j).includes(':')) break; limits.unshift(t.slice(j + 1, -1)); t = t.slice(0, j); }
  let range = null; const tests = limits.map(l => { const p = make(l), k = p.cond(); if (!p.end() || !k[1].length) oops('Limits look like {0 < x < 5}.'); if (l.some(w => w === 't' || w === 'theta') && k[0].length === 3 && /^(t|theta)$/.test(l[l.findIndex(w => CMP.test(w)) + 1])) range = () => { const a = k[0][0](0, 0, 0), b = k[0][2](0, 0, 0); return a < b ? [a, b] : [b, a]; }; return p.test(k); });
  if (tests.length) item.ok = (x, y, u) => tests.every(f => f(x, y, u)); item.range = range;
  const has = (...n) => n.some(v => c.used.has(v)), done = p => { if (!p.end()) oops(p.left() === ')' ? 'There is an extra ).' : `I don't get the "${p.left()}" there.`); };

  const def = src.match(FNDEF);
  if (def && !RESERVED.includes(def[1].toLowerCase())) { const n = def[1].toLowerCase(), p = make(t.slice(t.indexOf('=') + 1), tokens(def[2])[0]), f = p.sum(); done(p); return Object.assign(item, { kind: 'y', f: x => f(x), name: n, F: (x, y) => y - f(x) }); }

  // points and parametric curves: (1, 2)  (1,2),(3,4)  (cos t, sin t)
  if (t[0] === '(') { let d = 0, comma = false; for (const w of t) { if (w === '(' || w === '{') d++; if (w === ')' || w === '}') d--; if (w === ',' && d === 1) comma = true; } if (comma && !t.some(w => CMP.test(w))) {
    const pts = []; let j = 0; while (j < t.length) { if (t[j] === ',') { j++; continue; } let e = j, d = 0; do { if (t[e] === '(') d++; if (t[e] === ')') d--; e++; } while (d && e < t.length); if (d || t[j] !== '(') oops('A bracket is missing.'); const p = t.slice(j + 1, e - 1); let q = 0, k = 0; for (; k < p.length; k++) { if (p[k] === '(') q++; if (p[k] === ')') q--; if (p[k] === ',' && !q) break; } const a = make(p.slice(0, k)), b = make(p.slice(k + 1)), X = a.sum(), Y = b.sum(); done(a); done(b); pts.push([X, Y]); j = e; }
    if (has('x', 'y')) oops('Use t inside a point, like (cos t, sin t).');
    if (c.used.has('t') || c.used.has('theta')) { if (pts.length > 1) oops('Only one curve per line.'); return Object.assign(item, { kind: 'curve', at: u => [pts[0][0](0, 0, u), pts[0][1](0, 0, u)], takesT: true }); }
    return Object.assign(item, { kind: 'points', pts: () => pts.map(([a, b]) => [a(0, 0), b(0, 0)]) });
  } }

  const p = make(t), [v, o] = p.cond(); done(p);
  if (!o.length) {
    if (has('y')) oops('Add = or < to this, like x^2 + y^2 = 25.');
    if (has('x')) return Object.assign(item, { kind: 'y', f: x => v[0](x), F: (x, y) => y - v[0](x) });
    if (c.used.has('theta')) return Object.assign(item, { kind: 'curve', polar: true, takesT: true, at: u => { const r = v[0](0, 0, u); return [r * Math.cos(u * ctx.k), r * Math.sin(u * ctx.k)]; } });
    return Object.assign(item, { kind: 'value', f: () => v[0](0, 0) });
  }
  if (o.includes('=') && o.length > 1) oops('Only one = per line.');
  if (o[0] === '=') {
    const [L, Rr] = [t.slice(0, t.indexOf('=')), t.slice(t.indexOf('=') + 1)], sole = L.length === 1 ? L[0] : '', back = Rr.length === 1 ? Rr[0] : '', other = toks => { const u = new Set(); parser(toks, { ...ctx, used: u }).sum(); return u; };
    const F = (x, y) => v[0](x, y) - v[1](x, y);
    for (const [name, toks, f] of [[sole, Rr, v[1]], [back, L, v[0]]]) {
      if (!/^[a-z]$/.test(name) || name === 'e') continue; const u = other(toks);
      if (name === 'y' && !u.has('y') && !u.has('r') && !u.has('theta')) return Object.assign(item, { kind: 'y', f: x => f(x), F: (x, y) => y - f(x) });
      if (name === 'x' && !u.has('x') && !u.has('r') && !u.has('theta')) return Object.assign(item, { kind: 'x', f: y => f(0, y), F: (x, y) => x - f(0, y) });
      if (name === 'r' && !u.has('x') && !u.has('y') && !u.has('r')) return Object.assign(item, { kind: 'curve', polar: true, takesT: true, at: u => { const r = f(0, 0, u); return [r * Math.cos(u * ctx.k), r * Math.sin(u * ctx.k)]; } });
      if (!RESERVED.includes(name) && name === sole && !u.has('x') && !u.has('y') && !u.has('r')) { c.used.delete(name); if (u.has(name)) oops(`${name} can't be made out of itself.`); return Object.assign(item, { kind: 'const', name, f: () => f(0, 0) }); }
    }
    if (!has('x', 'y', 'r', 'theta')) oops('This needs an x or a y in it.');
    return Object.assign(item, { kind: 'implicit', F });
  }
  if (!has('x', 'y', 'r', 'theta')) oops('This needs an x or a y in it.');
  const parts = o.map((op, k) => ({ F: (x, y) => v[k](x, y) - v[k + 1](x, y), dir: signOf(op), strict: op.length === 1 }));
  return Object.assign(item, { kind: 'region', parts, inside: (x, y) => parts.every(q => q.F(x, y) * q.dir > 0) });
}

// Reads all lines together, so they can use each other's functions and constants.
export function readAll(lines, V, k) {
  const fns = new Set(lines.map(l => l.match(FNDEF)?.[1].toLowerCase()).filter(n => n && !RESERVED.includes(n))), F = {}; let depth = 0;
  const ctx = { V, k, fns, call: (n, v) => { if (!F[n] || depth > 25) return NaN; depth++; try { return F[n](v); } finally { depth--; } } };
  const items = lines.map(src => { if (!src.trim()) return null; try { return read(src, ctx); } catch (e) { return { src, error: e.message, used: new Set() }; } });
  const set = new Set(), letters = new Set();
  for (const i of items) if (i) { if (i.kind === 'y' && i.name) F[i.name] = i.f; if (i.kind === 'const') set.add(i.name); }
  for (const i of items) if (i && !i.error) for (const u of i.used) if (u.length === 1 && !'xyr'.includes(u) && !(u === 't' && i.takesT) && !set.has(u)) letters.add(u);
  const settle = () => { for (let n = 0; n < 4; n++) for (const i of items) if (i?.kind === 'const') V[i.name] = i.f(); }; // constants can depend on each other
  return { items, letters: [...letters].sort(), settle };
}

// ---- turning math into lines ----
const fine = p => p && Number.isFinite(p[0]) && Number.isFinite(p[1]) ? p : null;
// Follows g(u) -> [x, y], finding where it starts, stops and jumps, so tan(x) has gaps and half circles reach the ground.
export function trace(g, lo, hi, n, px) {
  const runs = []; let run = [], was = null, wu = lo; const end = () => { if (run.length) runs.push(run); run = []; }, gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) / px;
  const edge = (bad, good, p) => { for (let k = 0; k < 30; k++) { const m = (bad + good) / 2, q = fine(g(m)); if (q) { good = m; p = q; } else bad = m; } return p; };
  for (let i = 0; i <= n; i++) {
    const u = lo + (hi - lo) * i / n, p = fine(g(u));
    if (p && !was && i) run.push(edge(wu, u, p));
    if (!p && was) { run.push(edge(u, wu, was)); end(); }
    if (p && was) { const d0 = gap(was, p); if (d0 > 12) {
      let a = wu, b = u, A = was, B = p, broke = false;
      for (let k = 0; k < 26 && !broke; k++) { const m = (a + b) / 2, M = fine(g(m)); if (!M) { broke = true; break; } if (gap(A, M) > gap(M, B)) { b = m; B = M; } else { a = m; A = M; } }
      if (broke || gap(A, B) > d0 * .4) { run.push(A); end(); run.push(B); }
    } }
    if (p) run.push(p); was = p; wu = u;
  }
  end(); return runs;
}
// Marching squares: where F crosses zero on a grid.
export function contour(F, x0, y0, w, h, nx, ny) {
  const dx = w / nx, dy = h / ny, segs = []; let a = new Float64Array(nx + 1), b = new Float64Array(nx + 1);
  const row = (r, j) => { for (let i = 0; i <= nx; i++) { const v = F(x0 + i * dx, y0 + j * dy); r[i] = v === 0 ? 1e-300 : v; } };
  const cross = (xa, ya, va, xb, yb, vb) => { // narrow it down, and throw it away if it's a jump rather than a zero
    const top = Math.max(Math.abs(va), Math.abs(vb)); let lo = 0, hi = 1, l = va, m = .5, v = 0; for (let k = 0; k < 9; k++) { m = k < 8 ? (k % 2 ? (lo + hi) / 2 : lo + (hi - lo) * Math.min(.95, Math.max(.05, Math.abs(l) / (Math.abs(l) + Math.abs(vb))))) : (lo + hi) / 2; v = F(xa + (xb - xa) * m, ya + (yb - ya) * m); if (!Number.isFinite(v)) return null; if (v === 0) break; if (v > 0 === l > 0) { lo = m; l = v; } else { hi = m; vb = v; } }
    return Math.abs(v) > top ? null : [xa + (xb - xa) * m, ya + (yb - ya) * m]; };
  row(a, 0);
  for (let j = 0; j < ny; j++) {
    row(b, j + 1); const Y = y0 + j * dy, Z = Y + dy;
    for (let i = 0; i < nx; i++) {
      const p = a[i], q = a[i + 1], r = b[i + 1], s = b[i], k = (p > 0) + (q > 0) + (r > 0) + (s > 0);
      if (k === 0 || k === 4 || p !== p || q !== q || r !== r || s !== s) continue;
      const X = x0 + i * dx, W = X + dx, B = p > 0 !== q > 0 && cross(X, Y, p, W, Y, q), R = q > 0 !== r > 0 && cross(W, Y, q, W, Z, r), T = s > 0 !== r > 0 && cross(X, Z, s, W, Z, r), L = p > 0 !== s > 0 && cross(X, Y, p, X, Z, s), e = [B, R, T, L].filter(Boolean);
      if (e.length === 2) segs.push(e);
      else if (e.length === 4) { const mid = F(X + dx / 2, Y + dy / 2) > 0; mid === p > 0 ? segs.push([B, R], [T, L]) : segs.push([B, L], [R, T]); }
    }
    [a, b] = [b, a];
  }
  return segs;
}
// Exact spot where two curves meet, starting from a guess.
export function meet(F, G, x, y, size) {
  const h = size * 1e-6, X = x, Y = y; let tiny = false;
  for (let k = 0; k < 14; k++) {
    const f = F(x, y), g = G(x, y), fx = (F(x + h, y) - F(x - h, y)) / (2 * h), fy = (F(x, y + h) - F(x, y - h)) / (2 * h), gx = (G(x + h, y) - G(x - h, y)) / (2 * h), gy = (G(x, y + h) - G(x, y - h)) / (2 * h), d = fx * gy - fy * gx;
    if (!Number.isFinite(d) || Math.abs(d) < 1e-12) return null;
    const sx = (f * gy - fy * g) / d, sy = (fx * g - f * gx) / d; x -= sx; y -= sy; if (Math.hypot(sx, sy) < size * 1e-10) { tiny = true; break; }
  }
  return tiny && Math.hypot(x - X, y - Y) < size * .03 ? [x, y] : null;
}

const EXAMPLES = {
  Circle: { lines: ['x^2 + y^2 = 25', 'y = x + 1'], span: 24 }, Heart: { lines: ['(x^2 + y^2 - 1)^3 = x^2 y^3'], span: 5 }, 'Wave with sliders': { lines: ['y = a sin(b x + c)'], span: 20, V: { a: 3, b: 1, c: 0 } }, Shading: { lines: ['y > x^2 - 4', 'y <= x + 2'], span: 20 },
  Flower: { lines: ['r = 4 sin(5 theta)'], span: 14 }, Spiral: { lines: ['r = theta / 4'], span: 24 }, 'Looping curve': { lines: ['(4 sin(3t), 4 cos(2t))'], span: 14 }, 'Function and its slope': { lines: ['f(x) = x^3/6 - 2x', "y = f'(x)"], span: 16 }, Piecewise: { lines: ['y = {x < -2: 3, x < 2: x^2 - 1, 5 - x}'], span: 16 }, 'Smiley face': { lines: ['x^2 + y^2 = 25', '(x+2)^2 + (y-1.5)^2 < 0.4', '(x-2)^2 + (y-1.5)^2 < 0.4', 'y = -sqrt(9 - x^2) {-2.6 < x < 2.6}'], span: 18 },
};

export function initGraph(tool) {
  const [q] = tool('Graphing calculator', '<div class="graph"><div class="gside"><ul class="glines"></ul><div class="gvars"></div><div class="bar"><button class="btn main" data-a="add">Add equation</button><select aria-label="Examples"><option value="">Examples</option></select></div><details><summary>What can I type?</summary><p class="muted"></p></details></div><div class="gmain"><div class="gwrap"><canvas tabindex="0" role="img" aria-label="Graph. Arrow keys move it, plus and minus zoom."></canvas></div><div class="bar"><button class="btn" data-a="in" aria-label="Zoom in">+</button><button class="btn" data-a="out" aria-label="Zoom out">−</button><button class="btn" data-a="home">Reset view</button><button class="btn" data-a="table" aria-pressed="false">Table</button><button class="btn" data-a="deg" aria-pressed="false">Degrees</button><button class="btn" data-a="save">Save picture</button><button class="btn" data-a="full">Fullscreen</button></div><p class="muted gsay" role="status"></p><div class="gtable" hidden></div></div></div>');
  const cv = q('canvas'), g = cv.getContext('2d'), card = cv.closest('.tool'), list = q('.glines'), vars = q('.gvars'), say = q('.gsay'), table = q('.gtable'), btn = a => q(`[data-a=${a}]`); card.classList.add('wide');
  const help = [['y = x^2 - 4', 'a function'], ['x^2 + y^2 = 25', 'any equation'], ['y < 2x + 1', 'shading'], ['y = a x + b', 'letters become sliders'], ['r = 2 + sin(3 theta)', 'polar'], ['(cos t, sin t)', 'a path'], ['(1, 2), (3, 4)', 'points'], ["f(x) = x^3, then f'(x)", 'functions and slopes'], ['y = x^2 {0 < x < 3}', 'only part of it'], ['y = {x < 0: -x, x}', 'different pieces']];
  q('details p').append(...help.flatMap(([c, d]) => [el('code', { textContent: c }), ` ${d}`, el('br')]), 'Also: sqrt, abs or |x|, sin, cos, tan, asin, log, ln, log_2, floor, min, max, mod, pi, e and !');
  const saved = store.get('graph', {}), good = Array.isArray(saved.lines) && saved.lines.length && saved.lines.every(l => typeof l?.s === 'string');
  let lines = good ? saved.lines.map(l => ({ s: l.s, on: l.on !== false, c: COLORS.includes(l.c) ? l.c : COLORS[0] })) : [{ s: 'x^2 + y^2 = 25', on: true, c: COLORS[0] }, { s: 'y = x + 1', on: true, c: COLORS[1] }];
  const V = {}, limits = {}; for (const [k, v] of Object.entries(saved.V || {})) if (/^[a-z]$/.test(k) && Number.isFinite(v)) V[k] = v;
  const okv = v => Number.isFinite(v); let cx = okv(saved.cx) ? saved.cx : 0, cy = okv(saved.cy) ? saved.cy : 0, span = saved.span > 0 ? Math.min(1e7, Math.max(1e-7, saved.span)) : 24, deg = !!saved.deg;
  let W = 0, H = 0, D = 1, read1 = { items: [], letters: [], settle() {} }, shapes = [], spots = [], hover = null, frame = 0, rest = 0, busy = false, playing = {};
  const X = x => W / 2 + (x - cx) * W / span, Y = y => H / 2 - (y - cy) * W / span, ux = p => cx + (p - W / 2) * span / W, uy = p => cy - (p - H / 2) * span / W;
  const num = v => { const d = Math.min(10, Math.max(2, 3 - Math.floor(Math.log10(span)))), r = +v.toFixed(d); return String(r === 0 ? 0 : Math.abs(r) >= 1e7 ? +r.toPrecision(6) : r); };
  const step = min => { const p = 10 ** Math.floor(Math.log10(min)); return [1, 2, 5, 10].map(m => m * p).find(s => s >= min * .999); };
  const save = () => store.set('graph', { lines, V: Object.fromEntries(read1.letters.map(k => [k, V[k] ?? 1])), cx, cy, span, deg });

  // ---- drawing ----
  const grid = () => {
    g.fillStyle = '#f7f5ec'; g.fillRect(0, 0, W, H); const big = step(span / W * 80), small = big / (String(big).replace(/[0.]/g, '')[0] === '2' ? 4 : 5), tag = v => { const r = +v.toPrecision(10); return Math.abs(r) >= 1e6 || r && Math.abs(r) < 1e-4 ? r.toExponential(1).replace('.0', '') : String(r); };
    for (const [s, color] of [[small, '#e7e6da'], [big, '#cbd3ca']]) { g.strokeStyle = color; g.lineWidth = 1; g.beginPath(); for (let n = Math.ceil(ux(0) / s); n * s <= ux(W); n++) { const p = Math.round(X(n * s)) + .5; g.moveTo(p, 0); g.lineTo(p, H); } for (let n = Math.ceil(uy(H) / s); n * s <= uy(0); n++) { const p = Math.round(Y(n * s)) + .5; g.moveTo(0, p); g.lineTo(W, p); } g.stroke(); }
    g.strokeStyle = '#26443c'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(X(0), 0); g.lineTo(X(0), H); g.moveTo(0, Y(0)); g.lineTo(W, Y(0)); g.stroke();
    return () => { // numbers go on last, on top of the curves
      g.font = '12px Figtree, sans-serif'; g.lineWidth = 3.5; g.lineJoin = 'round'; g.strokeStyle = '#f7f5ecdd'; g.fillStyle = '#3d544c'; const put = (s, x, y) => { g.strokeText(s, x, y); g.fillText(s, x, y); };
      g.textAlign = 'center'; const by = Math.min(H - 6, Math.max(14, Y(0) + 15)); for (let n = Math.ceil(ux(0) / big); n * big <= ux(W); n++) if (n) put(tag(n * big), X(n * big), by);
      for (let n = Math.ceil(uy(H) / big); n * big <= uy(0); n++) if (n) { const s = tag(n * big), w = g.measureText(s).width; g.textAlign = 'left'; put(s, Math.min(W - w - 4, Math.max(4, X(0) - w - 6)), Y(n * big) + 4); }
    };
  };
  const clip = v => Math.max(-4000, Math.min(8000, v));
  const stroke = (runs, color, dash, wide = 2.6) => { g.strokeStyle = color; g.lineWidth = wide; g.lineJoin = g.lineCap = 'round'; g.setLineDash(dash ? [7, 7] : []); g.beginPath(); for (const r of runs) { g.moveTo(clip(X(r[0][0])), clip(Y(r[0][1]))); for (let i = 1; i < r.length; i++) g.lineTo(clip(X(r[i][0])), clip(Y(r[i][1]))); if (r.length === 1) g.lineTo(clip(X(r[0][0])) + .01, clip(Y(r[0][1]))); } g.stroke(); g.setLineDash([]); };
  const shade = (item, color, cell) => {
    const w = Math.ceil(W / cell), h = Math.ceil(H / cell), v = el('canvas', { width: w, height: h }), c = v.getContext('2d'), im = c.createImageData(w, h), [r, gg, b] = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
    for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k += 4) { const x = ux((i + .5) * cell), y = uy((j + .5) * cell); if (item.inside(x, y) && (!item.ok || item.ok(x, y))) { im.data[k] = r; im.data[k + 1] = gg; im.data[k + 2] = b; im.data[k + 3] = 56; } }
    c.putImageData(im, 0, 0); g.drawImage(v, 0, 0, w * cell, h * cell);
  };
  function draw() {
    frame = 0; if (!W) return; g.setTransform(D, 0, 0, D, 0, 0); read1.settle(); shapes = []; const labels = grid(), cell = busy ? 6 : 3, pxu = span / W, x0 = ux(0), x1 = ux(W), y0 = uy(H), y1 = uy(0), nx = Math.ceil(W / (busy ? 7 : 4)), ny = Math.ceil(H / (busy ? 7 : 4));
    const zero = (F, ok) => { const s = contour(F, x0, y0, x1 - x0, y1 - y0, nx, ny); return ok ? s.filter(([a, b]) => ok((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) : s; };
    read1.items.forEach((it, i) => {
      if (!it || it.error || !lines[i].on) return; const c = lines[i].c, ok = it.ok; let runs = null;
      if (it.kind === 'y') runs = trace(x => { const y = it.f(x); return ok && !ok(x, y) ? null : [x, y]; }, x0, x1, W * (busy ? 1 : 2) | 0, pxu);
      else if (it.kind === 'x') runs = trace(y => { const x = it.f(y); return ok && !ok(x, y) ? null : [x, y]; }, y0, y1, H * (busy ? 1 : 2) | 0, pxu);
      else if (it.kind === 'curve') { const [a, b] = it.range?.() || [0, (it.polar ? 12 : 2) * Math.PI / read1.k]; runs = trace(u => { const p = it.at(u); return ok && !ok(p[0], p[1], u) ? null : p; }, a, b, busy ? 1500 : 5000, pxu); }
      else if (it.kind === 'implicit') runs = zero(it.F, ok);
      else if (it.kind === 'region') { shade(it, c, cell); it.parts.forEach((p, k) => { const s = zero(p.F, (x, y) => (!ok || ok(x, y)) && it.parts.every((o, m) => m === k || o.F(x, y) * o.dir > 0)); stroke(s, c, p.strict, 2); shapes.push({ i, runs: s, F: p.F, c }); }); }
      else if (it.kind === 'points') { const pts = it.pts().filter(fine); pts.forEach(p => { g.fillStyle = c; g.beginPath(); g.arc(X(p[0]), Y(p[1]), 5, 0, 7); g.fill(); }); shapes.push({ i, runs: pts.map(p => [p]), c, dots: true }); }
      if (runs) { stroke(runs, c); shapes.push({ i, runs, F: it.F, f: it.kind === 'y' ? it.f : null, ok, c }); }
    });
    labels(); if (!busy) { find(); note(); fillTable(); }
    for (const s of spots) { g.beginPath(); g.arc(X(s.x), Y(s.y), 4, 0, 7); g.fillStyle = '#f7f5ec'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#5b6f67'; g.stroke(); }
    if (hover) { const { x, y, c, what } = hover, s = `${what ? what + ' ' : ''}(${num(x)}, ${num(y)})`; g.beginPath(); g.arc(X(x), Y(y), 5.5, 0, 7); g.fillStyle = c; g.fill(); g.font = '600 14px Figtree, sans-serif'; g.textAlign = 'left'; const w = g.measureText(s).width + 16, bx = Math.min(W - w - 4, Math.max(4, X(x) + 10)), by = Y(y) > 40 ? Y(y) - 36 : Y(y) + 12; g.fillStyle = '#10211c'; g.beginPath(); g.roundRect(bx, by, w, 26, 8); g.fill(); g.fillStyle = '#f7f5ec'; g.fillText(s, bx + 8, by + 18); }
  }
  // Where curves cross each other and the axes, plus the tops and bottoms of functions.
  function find() {
    spots = []; const near = 5 * span / W, add = (x, y, what, sure) => { if (spots.length > 70 || x < ux(0) || x > ux(W) || y < uy(H) || y > uy(0) || spots.some(s => Math.hypot(s.x - x, s.y - y) < near)) return; spots.push({ x, y, what }); };
    const curves = shapes.filter(s => s.F && !s.dots), walk = (s, G, what, okay) => { let n = 0; for (const r of s.runs) for (let k = 1; k < r.length; k++) { const a = r[k - 1], b = r[k], u = G(a[0], a[1]), v = G(b[0], b[1]); if (u === 0 || u > 0 !== v > 0) { if (++n > 60) return; const p = meet(s.F, G, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, span); if (p && (!okay || okay(...p)) && (!s.ok || s.ok(...p))) add(p[0], p[1], what); } } };
    for (let a = 0; a < curves.length; a++) for (let b = a + 1; b < curves.length; b++) if (curves[a].i !== curves[b].i) walk(curves[a], curves[b].F, 'Meet at', curves[b].ok);
    for (const s of curves) { walk(s, (x, y) => y, ''); walk(s, x => x, ''); if (!s.f) continue; let n = 0;
      for (const r of s.runs) for (let k = 2; k < r.length && n < 24; k++) { const [p, m, e] = [r[k - 2], r[k - 1], r[k]], up = m[1] > p[1] && m[1] >= e[1], down = m[1] < p[1] && m[1] <= e[1]; if (!up && !down) continue; let lo = p[0], hi = e[0]; const w = up ? 1 : -1; for (let z = 0; z < 60; z++) { const a = lo + (hi - lo) * .382, b = lo + (hi - lo) * .618; s.f(a) * w > s.f(b) * w ? hi = b : lo = a; } const x = (lo + hi) / 2, y = s.f(x), h = span * 1e-5; if (Math.abs(s.f(x + h) - y) + Math.abs(s.f(x - h) - y) < span * 1e-3) { n++; add(+x.toPrecision(7), y, up ? 'High point' : 'Low point'); } } }
  }
  const note = () => { const on = read1.items.filter((it, i) => it && !it.error && lines[i].on && !['const', 'value'].includes(it.kind)); const seen = shapes.some(s => s.runs.length); say.textContent = !on.length ? 'Type an equation to draw it.' : !seen && !on.some(i => i.kind === 'region') ? 'Nothing to see in this part of the graph. Try zooming out or Reset view.' : `Drag to move, pinch or ${document.fullscreenElement === card || card.classList.contains('cover') ? 'scroll' : 'Ctrl+scroll'} to zoom. Point at a curve or dot for its numbers.`; };
  const redraw = moving => { if (moving) { busy = true; clearTimeout(rest); rest = setTimeout(() => { busy = false; redraw(); save(); }, 140); } frame ||= requestAnimationFrame(draw); };

  function fillTable() {
    if (table.hidden) return; const cols = read1.items.map((it, i) => ({ it, i })).filter(({ it, i }) => it?.kind === 'y' && lines[i].on);
    if (!cols.length) { table.replaceChildren(el('p', { className: 'muted', textContent: 'The table works with y = equations.' })); return; }
    const s = step(span / 14), row = (tag, cells) => el('tr', {}, ...cells.map(c => el(tag, { textContent: c }))), xs = []; for (let n = Math.ceil(ux(0) / s); n * s <= ux(W); n++) xs.push(+(n * s).toPrecision(10));
    table.replaceChildren(el('table', {}, el('thead', {}, row('th', ['x', ...cols.map(({ i }) => lines[i].s)])), el('tbody', {}, ...xs.map(x => row('td', [num(x), ...cols.map(({ it }) => { const y = it.f(x); return Number.isFinite(y) && (!it.ok || it.ok(x, y)) ? num(y) : 'none'; })])))));
  }

  // ---- the list of equations and sliders ----
  const parse = () => {
    const k = deg ? Math.PI / 180 : 1; read1 = readAll(lines.map(l => l.s), V, k); read1.k = k; read1.settle(); hover = null;
    [...list.children].forEach((li, i) => { const it = read1.items[i], m = li.querySelector('small'); m.textContent = it?.error || (it && ['value', 'const'].includes(it.kind) ? '= ' + +it.f().toPrecision(10) : ''); m.className = it?.error ? 'bad' : ''; });
    const now = [...vars.children].map(c => c.dataset.k).join(); if (now !== read1.letters.join()) sliders(); redraw(); save();
  };
  function sliders() {
    for (const k in playing) if (!read1.letters.includes(k)) stopPlay(k);
    vars.replaceChildren(...read1.letters.map(k => {
      V[k] ??= 1; const lim = limits[k] ??= Math.max(10, Math.ceil(Math.abs(V[k]))), r = el('input', { type: 'range', min: -lim, max: lim, step: .1, value: V[k] }), n = el('input', { type: 'number', step: 'any', value: V[k] }), p = el('button', { type: 'button', className: 'btn', textContent: playing[k] ? 'Stop' : 'Play' }), d = el('div', { className: 'gvar' }, el('b', { textContent: k }), r, n, p);
      d.dataset.k = k; r.setAttribute('aria-label', `Slider for ${k}`); n.setAttribute('aria-label', `Value of ${k}`); p.setAttribute('aria-label', `Animate ${k}`);
      r.oninput = () => { stopPlay(k); V[k] = +r.value; n.value = r.value; values(); redraw(true); }; n.oninput = () => { if (!okv(n.valueAsNumber)) return; stopPlay(k); V[k] = n.valueAsNumber; if (Math.abs(V[k]) > r.max) { limits[k] = Math.ceil(Math.abs(V[k])); r.min = -limits[k]; r.max = limits[k]; } r.value = V[k]; values(); redraw(true); };
      p.onclick = () => { if (playing[k]) return stopPlay(k); let way = 1; p.textContent = 'Stop'; playing[k] = setInterval(() => { if (document.hidden || !card.offsetParent) return; V[k] = +(V[k] + way * limits[k] / 120).toFixed(3); if (Math.abs(V[k]) >= limits[k]) { V[k] = Math.sign(V[k]) * limits[k]; way = -Math.sign(V[k]); } r.value = V[k]; n.value = +V[k].toFixed(2); values(); redraw(true); }, 40); };
      return d;
    }));
  }
  const stopPlay = k => { clearInterval(playing[k]); delete playing[k]; const p = vars.querySelector(`[data-k=${k}] .btn`); if (p) p.textContent = 'Play'; };
  const values = () => { read1.settle(); read1.items.forEach((it, i) => { if (it && ['value', 'const'].includes(it.kind)) list.children[i].querySelector('small').textContent = '= ' + +it.f().toPrecision(10); }); };
  const build = focus => {
    list.replaceChildren(...lines.map((l, i) => {
      const dot = el('button', { type: 'button', className: 'gdot', title: 'Show or hide' }), inp = el('input', { value: l.s, autocomplete: 'off', spellcheck: false, placeholder: 'y = 2x + 1' }), x = el('button', { type: 'button', className: 'btn', textContent: '×' }), li = el('li', {}, dot, inp, x, el('small')); inp.setAttribute('autocapitalize', 'off');
      const mark = () => { dot.style.setProperty('--c', l.c); dot.setAttribute('aria-pressed', l.on); dot.setAttribute('aria-label', `Show equation ${i + 1}`); }; mark(); inp.setAttribute('aria-label', `Equation ${i + 1}`); x.setAttribute('aria-label', `Remove equation ${i + 1}`);
      dot.onclick = () => { l.on = !l.on; mark(); redraw(); save(); }; inp.oninput = () => { l.s = inp.value; parse(); };
      inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); add(i + 1); } else if (e.key === 'Backspace' && !inp.value && lines.length > 1) { e.preventDefault(); lines.splice(i, 1); build(Math.max(0, i - 1)); } };
      x.onclick = () => { lines.splice(i, 1); if (!lines.length) lines = [{ s: '', on: true, c: COLORS[0] }]; build(Math.min(i, lines.length - 1)); };
      return li;
    }));
    parse(); if (focus !== undefined) list.children[focus].querySelector('input').focus();
  };
  const add = at => { if (lines.length >= 20) { say.textContent = '20 equations is the most it can hold.'; return; } lines.splice(at, 0, { s: '', on: true, c: COLORS.find(c => !lines.some(l => l.c === c)) || COLORS[lines.length % COLORS.length] }); build(at); };

  // ---- moving around ----
  const zoom = (k, px = W / 2, py = H / 2) => { const x = ux(px), y = uy(py), s = Math.min(1e7, Math.max(1e-7, span * k)); span = s; cx += x - ux(px); cy += y - uy(py); hover = null; redraw(true); };
  const fingers = new Map(); let moved = 0; const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const look = ([px, py]) => { // what's under the pointer: a marked spot first, then the closest curve
    const s = spots.map(s => [Math.hypot(X(s.x) - px, Y(s.y) - py), s]).sort((a, b) => a[0] - b[0])[0]; if (s && s[0] < 14) return { ...s[1], c: '#10211c' };
    let best = null, d = 24; for (const c of shapes) { if (c.f) { const x = ux(px), y = c.f(x), q = Math.abs(Y(y) - py); if (q < d && (!c.ok || c.ok(x, y))) { d = q; best = { x, y, c: c.c }; } } for (const r of c.runs) for (let k = c.f ? 0 : r.length - 1; k >= 0; k -= 1) { const q = Math.hypot(X(r[k][0]) - px, Y(r[k][1]) - py); if (q < d - (c.f ? 1 : 0)) { d = q; best = { x: r[k][0], y: r[k][1], c: c.c }; } } } return best;
  };
  cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); fingers.set(e.pointerId, at(e)); moved = 0; };
  cv.onpointermove = e => {
    const p = at(e), was = fingers.get(e.pointerId);
    if (!was) { if (e.pointerType !== 'touch') { const h = look(p); if (h || hover) { hover = h; if (!busy) frame ||= requestAnimationFrame(draw); } } return; }
    if (fingers.size === 1) { moved += Math.hypot(p[0] - was[0], p[1] - was[1]); if (moved > 4) { cx -= (p[0] - was[0]) * span / W; cy += (p[1] - was[1]) * span / W; hover = null; redraw(true); } }
    else if (fingers.size === 2) { const o = [...fingers].find(([id]) => id !== e.pointerId)[1], a = Math.hypot(was[0] - o[0], was[1] - o[1]), b = Math.hypot(p[0] - o[0], p[1] - o[1]); moved = 99; if (b > 10) zoom(a / b, (p[0] + o[0]) / 2, (p[1] + o[1]) / 2); }
    fingers.set(e.pointerId, p);
  };
  cv.onpointerup = cv.onpointercancel = e => { if (fingers.delete(e.pointerId) && e.type === 'pointerup' && moved <= 4) { hover = look(at(e)); redraw(); } };
  cv.onpointerleave = () => { if (hover && !fingers.size) { hover = null; redraw(); } };
  const big = () => document.fullscreenElement === card || card.classList.contains('cover');
  cv.addEventListener('wheel', e => { if (!big() && !e.ctrlKey && !e.metaKey) return; e.preventDefault(); zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * (e.ctrlKey ? .01 : .004)), ...at(e)); }, { passive: false }); // plain scrolling still scrolls the page
  cv.onkeydown = e => { const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (m) { cx += m[0] * span / 14; cy += m[1] * span / 14; redraw(true); } else if (e.key === '+' || e.key === '=') zoom(.8); else if (e.key === '-') zoom(1.25); else return; e.preventDefault(); };
  btn('in').onclick = () => zoom(1 / 1.5); btn('out').onclick = () => zoom(1.5); btn('add').onclick = () => add(lines.length);
  btn('home').onclick = () => { cx = cy = 0; span = 24; hover = null; redraw(true); };
  btn('table').onclick = () => { table.hidden = !table.hidden; btn('table').setAttribute('aria-pressed', !table.hidden); fillTable(); };
  const degs = () => btn('deg').setAttribute('aria-pressed', deg); degs(); btn('deg').onclick = () => { deg = !deg; degs(); parse(); };
  btn('save').onclick = () => el('a', { href: cv.toDataURL(), download: 'graph.png' }).click();
  const label = () => { btn('full').textContent = big() ? 'Exit fullscreen' : 'Fullscreen'; note(); }, cover = v => { card.classList.toggle('cover', v); document.documentElement.style.overflow = v ? 'hidden' : ''; label(); };
  btn('full').onclick = async () => { if (document.fullscreenElement) return document.exitFullscreen(); if (big()) return cover(false); try { await card.requestFullscreen(); } catch { cover(true); } };
  document.addEventListener('fullscreenchange', label); addEventListener('keydown', e => { if (e.key === 'Escape' && card.classList.contains('cover')) cover(false); });
  const ex = q('select'); ex.append(...Object.keys(EXAMPLES).map(n => new Option(n))); ex.onchange = () => { const e = EXAMPLES[ex.value]; ex.value = ''; if (!e) return; lines = e.lines.map((s, i) => ({ s, on: true, c: COLORS[i] })); Object.assign(V, e.V); cx = cy = 0; span = Math.max(e.span, e.span * W / H / 1.4); deg = false; degs(); vars.replaceChildren(); build(); };
  new ResizeObserver(() => { const r = q('.gwrap').getBoundingClientRect(); if (!r.width || r.width === W && r.height === H) return; W = r.width; H = r.height; D = Math.min(2, devicePixelRatio || 1); cv.width = W * D; cv.height = H * D; redraw(); }).observe(q('.gwrap'));
  build();
}
