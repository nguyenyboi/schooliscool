// Board, card and puzzle games. Same shared globals as games.js, but these split each frame in two: u() moves things along, d() draws.
// A game can also have key(k) for typing, and msg, shown instead of "Game over".
{
const c = x, INK = '#10211c', say = (t, a, b, s = 18, col = '#fff', al = 'center') => { c.font = `600 ${s}px system-ui,sans-serif`; c.textAlign = al; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(t, a, b); };
const rr = (a, b, w, h, r, col, line) => { c.beginPath(); c.roundRect(a, b, w, h, r); if (col) { c.fillStyle = col; c.fill(); } if (line) { c.strokeStyle = line; c.lineWidth = 2; c.stroke(); } };
const back = (a = '#16302a', b = '#0b1814') => { c.fillStyle = grad(a, b); c.fillRect(0, 0, W, H); };
const pickOf = a => a[R() * a.length | 0], mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = R() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const inside = (a, b, q) => a >= q[0] && b >= q[1] && a < q[0] + q[2] && b < q[1] + q[3];
const button = (q, t, on, s = 17) => { rr(...q, 10, on ? '#ffd95a' : '#24443b', on ? null : '#4b7466'); say(t, q[0] + q[2] / 2, q[1] + q[3] / 2 + 1, s, on ? INK : '#fff'); };
// Easy, Medium or Hard before the first move.
const LEVELS = ['Easy', 'Medium', 'Hard'], LQ = [0, 1, 2].map(i => [100, 200 + i * 64, 200, 50]);
const chooser = (title, f) => ({ d() { back(); say(title, 200, 120, 34); say('How good should the computer be?', 200, 165, 17, '#b9d0c6'); LQ.forEach((q, i) => button(q, LEVELS[i], i === 1)); }, tap(a, b) { if (a === -99) return f(1); const i = LQ.findIndex(q => inside(a, b, q)); if (i >= 0) f(i); } });
// Runs a game that starts with that question.
const withLevel = (title, make) => () => { let g = null; const ask = chooser(title, i => g = make(i)); return { u() { g?.u?.(); }, d() { (g || ask).d(); }, tap(a, b) { (g || ask).tap?.(a, b); }, dir(v) { g?.dir?.(v); }, get msg() { return g?.msg; } }; };

// ---------- Chess ----------
const VAL = [0, 100, 320, 330, 500, 900, 20000], GLYPH = ['', '♟', '♞', '♝', '♜', '♛', '♚'], KN = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]], DG = [[1, 1], [1, -1], [-1, 1], [-1, -1]], ST = [[1, 0], [-1, 0], [0, 1], [0, -1]], ALL = [...DG, ...ST];
const RAYS = { 3: DG, 4: ST, 5: ALL };
const hitBy = (b, sq, by) => { // is this square attacked by that side?
  const X = sq & 7, Y = sq >> 3, at = (a, d) => a < 0 || d < 0 || a > 7 || d > 7 ? 0 : b[d * 8 + a] * by;
  if (at(X - 1, Y + by) === 1 || at(X + 1, Y + by) === 1) return true; // white (1) moves up the board, so its pawns attack from below
  if (KN.some(([a, d]) => at(X + a, Y + d) === 2) || ALL.some(([a, d]) => at(X + a, Y + d) === 6)) return true;
  for (const [a, d] of ALL) for (let i = 1, p; i < 8; i++) { const nx = X + a * i, ny = Y + d * i; if (nx < 0 || ny < 0 || nx > 7 || ny > 7) break; p = b[ny * 8 + nx]; if (!p) continue; p *= by; if (p === 5 || p === (a && d ? 3 : 4)) return true; break; }
  return false;
};
const pseudo = (s, loud) => {
  const { b, t } = s, out = [];
  for (let f = 0; f < 64; f++) {
    const p = b[f] * t; if (p <= 0) continue; const X = f & 7, Y = f >> 3;
    if (p === 1) {
      const n = f - 8 * t, up = (n >> 3) === (t > 0 ? 0 : 7) ? 3 : 0;
      if (!b[n] && (!loud || up)) { out.push([f, n, up]); if (Y === (t > 0 ? 6 : 1) && !b[n - 8 * t] && !loud) out.push([f, n - 8 * t, 4]); }
      for (const a of [-1, 1]) if (X + a >= 0 && X + a < 8) { if (b[n + a] * t < 0) out.push([f, n + a, up]); else if (n + a === s.e) out.push([f, n + a, 1]); }
    } else if (p === 2 || p === 6) {
      for (const [a, d] of p === 2 ? KN : ALL) { const nx = X + a, ny = Y + d; if (nx < 0 || ny < 0 || nx > 7 || ny > 7) continue; const q = b[ny * 8 + nx] * t; if (q < 0 || !q && !loud) out.push([f, ny * 8 + nx, 0]); }
      if (p === 6 && !loud) { const k = t > 0 ? 1 : 4; if (s.c & k && !b[f + 1] && !b[f + 2] && !hitBy(b, f, -t) && !hitBy(b, f + 1, -t)) out.push([f, f + 2, 2]); if (s.c & k * 2 && !b[f - 1] && !b[f - 2] && !b[f - 3] && !hitBy(b, f, -t) && !hitBy(b, f - 1, -t)) out.push([f, f - 2, 2]); }
    } else for (const [a, d] of RAYS[p]) for (let i = 1; i < 8; i++) { const nx = X + a * i, ny = Y + d * i; if (nx < 0 || ny < 0 || nx > 7 || ny > 7) break; const q = b[ny * 8 + nx] * t; if (q > 0) break; if (q || !loud) out.push([f, ny * 8 + nx, 0]); if (q) break; }
  }
  return out;
};
const CORNER = { 63: 1, 56: 2, 7: 4, 0: 8, 60: 3, 4: 12 };
const play = (s, [f, n, k]) => {
  const b = s.b.slice(), t = s.t; b[n] = k === 3 ? 5 * t : b[f]; b[f] = 0;
  if (k === 1) b[n + 8 * t] = 0; if (k === 2) { const r = n > f; b[r ? n + 1 : n - 2] = 0; b[r ? n - 1 : n + 1] = 4 * t; }
  return { b, t: -t, c: s.c & ~(CORNER[f] | 0) & ~(CORNER[n] | 0), e: k === 4 ? f - 8 * t : -1 };
};
const legal = (s, loud) => pseudo(s, loud).filter(m => { const n = play(s, m); return !hitBy(n.b, n.b.indexOf(6 * s.t), -s.t); });
const worth = b => { let v = 0; for (let i = 0; i < 64; i++) { const p = b[i]; if (!p) continue; const k = Math.abs(p), s = Math.sign(p), X = i & 7, Y = s > 0 ? 7 - (i >> 3) : i >> 3, mid = 3.5 - Math.max(Math.abs(X - 3.5), Math.abs(Y - 3.5)); v += s * (VAL[k] + (k === 1 ? Y * 5 + (X > 1 && X < 6 ? Y * 3 : 0) : k === 6 ? -mid * 8 - Y * 6 : k === 5 ? mid * 3 : mid * 9)); } return v; };
const order = (s, ms) => ms.sort((a, d) => Math.abs(s.b[d[1]]) * 10 - Math.abs(s.b[d[0]]) - Math.abs(s.b[a[1]]) * 10 + Math.abs(s.b[a[0]]));
const think = (s, dep, a, z) => {
  if (dep <= 0) { const v = worth(s.b) * s.t; if (v >= z || dep < -3) return v; if (v > a) a = v; }
  let any = false;
  for (const m of order(s, pseudo(s, dep <= 0))) { const n = play(s, m); if (hitBy(n.b, n.b.indexOf(6 * s.t), -s.t)) continue; any = true; const v = -think(n, dep - 1, -z, -a); if (v >= z) return v; if (v > a) a = v; }
  if (dep > 0 && !any) return hitBy(s.b, s.b.indexOf(6 * s.t), -s.t) ? -90000 - dep : 0;
  return a;
};
const bestMove = (s, lv) => { let top = null, a = -1e9; for (const m of order(s, mix(legal(s)))) { const v = -think(play(s, m), lv, -1e9, -a + 30) + R() * [90, 25, 6][lv]; if (v > a) { a = v; top = m; } } return top; };
const PTS = [0, 1, 3, 3, 5, 9, 0];
const chess = lv => {
  const line = [4, 2, 3, 5, 6, 3, 2, 4]; let s = { b: [...line.map(p => -p), ...Array(8).fill(-1), ...Array(32).fill(0), ...Array(8).fill(1), ...line], t: 1, c: 15, e: -1 }, moves = legal(s), sel = -1, last = null, wait = 0, note = 'Your move. You are white.', count = 0, seen = {};
  const g = { u() { if (wait && !--wait) go(bestMove(s, lv)); }, tap(a, b) {
    if (wait || a < 0) return; const X = (a - 8) / 48 | 0, Y = (b - 56) / 48 | 0, sq = Y * 8 + X; if (a < 8 || b < 56 || X > 7 || Y > 7) return;
    const m = moves.find(m => m[0] === sel && m[1] === sq); if (m) { go(m); if (!over) wait = 14; } else sel = s.b[sq] > 0 ? sq : -1;
  }, d() {
    back(); const lost = [[], []]; for (const w of [1, -1]) for (let p = 1; p < 6; p++) for (let n = s.b.filter(q => q === p * w).length; n < [0, 8, 2, 2, 2, 1][p]; n++) lost[w > 0 ? 0 : 1].push(p);
    say(wait ? 'Thinking…' : note, 200, 24, 18, wait ? '#ffd95a' : '#fff'); lost.forEach((l, i) => l.forEach((p, k) => glyph(p * (i ? -1 : 1), 20 + k * 17, i ? 464 : 44, 18)));
    for (let i = 0; i < 64; i++) { const X = i & 7, Y = i >> 3, p = s.b[i]; rect(8 + X * 48, 56 + Y * 48, 48, 48, last?.includes(i) ? (X + Y & 1 ? '#b59a3c' : '#e0c763') : X + Y & 1 ? '#4a7a5e' : '#dfe8d2'); if (i === sel) rect(8 + X * 48, 56 + Y * 48, 48, 48, '#ffd95aaa'); if (Math.abs(p) === 6 && hitBy(s.b, i, -Math.sign(p))) rect(8 + X * 48, 56 + Y * 48, 48, 48, '#e2504699'); if (p) glyph(p, 32 + X * 48, 82 + Y * 48, 42); if (sel >= 0 && moves.some(m => m[0] === sel && m[1] === i)) { c.globalAlpha = .6; oval(32 + X * 48, 80 + Y * 48, p ? 21 : 8, p ? 21 : 8, p ? '#e2504655' : '#22483a'); c.globalAlpha = 1; } }
  } };
  const glyph = (p, a, b, z) => { c.font = `${z}px "Segoe UI Symbol","Noto Sans Symbols2","Noto Sans Symbols","Apple Symbols",system-ui`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = z / 12; c.lineJoin = 'round'; c.strokeStyle = p > 0 ? '#1c2b26' : '#f2f2e6'; c.fillStyle = p > 0 ? '#fff' : '#1a2622'; const t = GLYPH[Math.abs(p)] + '\ufe0e'; c.strokeText(t, a, b); c.fillText(t, a, b); };
  const finish = (m, n) => { g.msg = m; score += n; end(); };
  const go = m => {
    const took = m[2] === 1 ? 1 : Math.abs(s.b[m[1]]), mine = s.t > 0; count = took || Math.abs(s.b[m[0]]) === 1 ? 0 : count + 1; s = play(s, m); last = [m[0], m[1]]; sel = -1; if (mine) score += PTS[took] + (m[2] === 3 ? 5 : 0); moves = legal(s);
    const check = hitBy(s.b, s.b.indexOf(6 * s.t), -s.t), key = s.b.join() + s.t; seen[key] = (seen[key] || 0) + 1; note = check ? 'Check!' : mine ? '' : 'Your move';
    if (!moves.length) return check ? (mine ? finish('Checkmate, you win!', 50 * (lv + 1)) : finish('Checkmate', 0)) : finish('Stalemate', 10);
    if (count >= 100 || seen[key] > 2 || s.b.filter(p => p).length < 3) finish('Draw', 10);
  };
  return g;
};

// ---------- Checkers ----------
const jumps = (b, f, p) => { // every full chain of jumps from here
  const out = [], step = (at, path, cap) => { let on = false; for (const [a, d] of DG) { if (Math.abs(p) === 1 && d !== -Math.sign(p)) continue; const X = at & 7, Y = at >> 3, nx = X + 2 * a, ny = Y + 2 * d; if (nx < 0 || ny < 0 || nx > 7 || ny > 7) continue; const over = (Y + d) * 8 + X + a, to = ny * 8 + nx; if (b[over] * p < 0 && !cap.includes(over) && (!b[to] || to === f)) { on = true; step(to, [...path, to], [...cap, over]); } } if (!on && cap.length) out.push({ f, path, cap }); };
  step(f, [], []); return out;
};
const draughts = (b, t) => {
  const j = [], m = []; for (let f = 0; f < 64; f++) if (b[f] * t > 0) { j.push(...jumps(b, f, b[f])); for (const [a, d] of DG) { if (Math.abs(b[f]) === 1 && d !== -t) continue; const nx = (f & 7) + a, ny = (f >> 3) + d; if (nx >= 0 && ny >= 0 && nx < 8 && ny < 8 && !b[ny * 8 + nx]) m.push({ f, path: [ny * 8 + nx], cap: [] }); } }
  return j.length ? j : m;
};
const slide = (b, { f, path, cap }) => { const n = b.slice(), to = path.at(-1), p = n[f]; n[f] = 0; for (const q of cap) n[q] = 0; n[to] = Math.abs(p) === 1 && (to >> 3) === (p > 0 ? 0 : 7) ? p * 2 : p; return n; };
const plan = (b, t, dep, a, z) => { if (dep < 0) return b.reduce((v, p, i) => v + (p ? Math.sign(p) * (Math.abs(p) === 2 ? 170 : 100 + (p > 0 ? 7 - (i >> 3) : i >> 3) * 3) : 0), 0) * t; const ms = draughts(b, t); if (!ms.length) return -9000 - dep; for (const m of ms) { const v = -plan(slide(b, m), -t, dep - (m.cap.length ? .5 : 1), -z, -a); if (v >= z) return v; if (v > a) a = v; } return a; };
const checkers = lv => {
  let b = Array.from({ length: 64 }, (_, i) => ((i & 7) + (i >> 3)) % 2 ? i < 24 ? -1 : i > 39 ? 1 : 0 : 0), moves = draughts(b, 1), sel = -1, k = 0, at = -1, wait = 0, idle = 0, chain = [], last = [];
  const g = { u() { if (wait && !--wait) { let top, a = -1e9; for (const m of mix(draughts(b, -1))) { const v = -plan(slide(b, m), 1, [0, 3, 5][lv], -1e9, -a) + R() * [60, 8, 2][lv]; if (v > a) { a = v; top = m; } } go(top, -1); } }, tap(a, d) {
    if (wait || a < 8 || d < 64) return; const X = (a - 8) / 48 | 0, Y = (d - 64) / 48 | 0, sq = Y * 8 + X; if (X > 7 || Y > 7) return;
    if (sel >= 0) { const n = chain.filter(m => m.path[k] === sq); if (n.length) { chain = n; at = sq; k++; const m = n.find(m => m.path.length === k); if (m) { go(m, 1); if (!over) wait = 16; } return; } }
    if (k) return; sel = -1; chain = moves.filter(m => m.f === sq); if (chain.length) sel = at = sq;
  }, d() {
    back('#3a2230', '#160d18'); say(wait ? 'Thinking…' : moves.some(m => m.cap.length) ? 'You have to jump!' : 'Your move. You are red.', 200, 32, 19, wait ? '#ffd95a' : '#fff');
    for (let i = 0; i < 64; i++) { const X = i & 7, Y = i >> 3, a = 32 + X * 48, d = 88 + Y * 48; rect(8 + X * 48, 64 + Y * 48, 48, 48, last.includes(i) ? '#7d6a3a' : X + Y & 1 ? '#5b3a4a' : '#e9d9c9'); const p = sel >= 0 && k ? (i === at ? b[sel] : i === sel || chain[0]?.cap.slice(0, k).includes(i) ? 0 : b[i]) : b[i];
      if (p) { oval(a, d + 3, 19, 19, '#0006'); oval(a, d, 19, 19, p > 0 ? '#e2504e' : '#f3ead9'); c.lineWidth = 2; c.strokeStyle = p > 0 ? '#8f2430' : '#a8977c'; c.beginPath(); c.arc(a, d, 13, 0, 7); c.stroke(); if (Math.abs(p) === 2) say('♛\ufe0e', a, d + 1, 22, p > 0 ? '#ffe08a' : '#7a5a2a'); if (!wait && i !== sel && !k && moves.some(m => m.f === i)) { c.strokeStyle = '#ffd95a'; c.beginPath(); c.arc(a, d, 20, 0, 7); c.stroke(); } }
      if (i === at && sel >= 0) { c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(a, d, 21, 0, 7); c.stroke(); } if (sel >= 0 && chain.some(m => m.path[k] === i)) oval(a, d, 8, 8, '#ffd95a'); }
  } };
  const go = (m, t) => { b = slide(b, m); last = [m.f, ...m.path]; sel = at = -1; k = 0; chain = []; idle = m.cap.length ? 0 : idle + 1; if (t > 0) score += m.cap.length * 2; moves = draughts(b, -t); if (!moves.length) { g.msg = t > 0 ? 'You win!' : 'You lost'; if (t > 0) score += 30 * (lv + 1); return end(); } if (idle > 60) { g.msg = 'Draw'; score += 5; end(); } };
  return g;
};

// ---------- Solitaire ----------
const SUIT = ['♠', '♥', '♣', '♦'], RANK = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'], CW = 50, CH = 68;
const solitaire = () => {
  const deck = mix(Array.from({ length: 52 }, (_, i) => ({ s: i % 4, r: (i / 4 | 0) + 1, up: false }))), S = { cols: Array.from({ length: 7 }, (_, i) => deck.splice(0, i + 1)), goal: [[], [], [], []], waste: [], stock: deck, pts: 0 }; S.cols.forEach(q => q.at(-1).up = true);
  let st = S, drag = null, undo = [], t = 0; const red = q => q.s % 2, colX = i => 7 + i * 56, stack = q => { let y = 108; const gap = Math.min(24, 300 / Math.max(1, q.filter(k => k.up).length + q.filter(k => !k.up).length * .4)); return q.map(k => { const v = y; y += k.up ? gap : 9; return v; }); };
  const save = () => { undo.push(JSON.stringify(st)); if (undo.length > 80) undo.shift(); }, pts = n => { st.pts = Math.max(0, st.pts + n); };
  const okGoal = (q, i) => { const g = st.goal[i], z = g.at(-1); return z ? z.s === q.s && q.r === z.r + 1 : q.r === 1; }, okCol = (q, i) => { const z = st.cols[i].at(-1); return z ? z.up && red(z) !== red(q) && q.r === z.r - 1 : q.r === 13; };
  const drop = (cards, from, to, k) => { // moves cards that were already lifted off "from"
    if (to === 'goal') { st.goal[k].push(cards[0]); pts(10); } else { st.cols[k].push(...cards); if (from[0] === 'waste') pts(5); }
    if (from[0] === 'col') { const z = st.cols[from[1]].at(-1); if (z && !z.up) { z.up = true; pts(5); } } if (from[0] === 'goal') pts(-15);
    score = st.pts; if (st.goal.every(g => g.length === 13)) { score += Math.max(50, 300 - (t / 60 | 0)); g.msg = 'You win!'; end(); }
  };
  const lay = (cards, from) => (from[0] === 'col' ? st.cols[from[1]] : from[0] === 'goal' ? st.goal[from[1]] : st.waste).push(...cards);
  const auto = (cards, from) => { if (cards.length === 1 && from[0] !== 'goal') { const i = st.goal.findIndex((_, i) => okGoal(cards[0], i)); if (i >= 0) return drop(cards, from, 'goal', i), true; } const i = st.cols.findIndex((q, i) => !(from[0] === 'col' && from[1] === i) && okCol(cards[0], i) && !(cards[0].r === 13 && from[0] === 'col' && !st.cols[from[1]].length)); if (i >= 0) return drop(cards, from, 'col', i), true; return false; };
  const card = (q, a, b) => { rr(a, b, CW, CH, 6, q.up ? '#fdfbf3' : '#2f6fb0', q.up ? '#c9c3b0' : '#dbe9f7'); if (!q.up) { c.strokeStyle = '#ffffff44'; c.lineWidth = 2; c.strokeRect(a + 7, b + 7, CW - 14, CH - 14); return; } const col = red(q) ? '#d02f3c' : '#1b2a26'; say(RANK[q.r], a + 5, b + 12, 16, col, 'left'); say(SUIT[q.s] + '\ufe0e', a + CW - 5, b + 12, 15, col, 'right'); say(SUIT[q.s] + '\ufe0e', a + CW / 2, b + 45, 30, col); };
  const g = { u() { t++; if (drag && !held.touch) release(); }, tap(a, b) {
    if (a < 0 || drag) return;
    if (inside(a, b, [7, 458, 90, 34])) { if (undo.length) { st = JSON.parse(undo.pop()); score = st.pts; } return; } if (inside(a, b, [303, 458, 90, 34])) { g.msg = 'Out of moves'; return end(); }
    if (inside(a, b, [155, 458, 90, 34])) { save(); let on = true, any = false; while (on && !over) { on = false; for (const [q, f] of [[st.waste, ['waste']], ...st.cols.map((q, i) => [q, ['col', i]])]) { const z = q.at(-1); if (!z?.up) continue; const i = st.goal.findIndex((_, i) => okGoal(z, i)); if (i >= 0) { q.pop(); drop([z], f, 'goal', i); on = any = true; } } } if (!any) undo.pop(); return; }
    if (inside(a, b, [7, 28, CW, CH])) { if (!st.stock.length && !st.waste.length) return; save(); if (st.stock.length) { const q = st.stock.pop(); q.up = true; st.waste.push(q); } else { st.stock = st.waste.reverse().map(q => ({ ...q, up: false })); st.waste = []; pts(-20); score = st.pts; } return; }
    const lift = (q, i, from, X, Y) => { save(); drag = { cards: q.splice(i), from, dx: a - X, dy: b - Y, sx: a, sy: b }; };
    if (st.waste.length && inside(a, b, [63, 28, CW, CH])) return lift(st.waste, st.waste.length - 1, ['waste'], 63, 28);
    for (let i = 0; i < 4; i++) if (st.goal[i].length && inside(a, b, [colX(3 + i), 28, CW, CH])) return lift(st.goal[i], st.goal[i].length - 1, ['goal', i], colX(3 + i), 28);
    for (let i = 0; i < 7; i++) { const q = st.cols[i], y = stack(q); for (let k = q.length - 1; k >= 0; k--) if (inside(a, b, [colX(i), y[k], CW, CH])) { if (q[k].up) lift(q, k, ['col', i], colX(i), y[k]); return; } }
  }, d() {
    back('#1f6b4a', '#0f3d2b'); say(`${t / 3600 | 0}:${String((t / 60 | 0) % 60).padStart(2, '0')}`, 200, 14, 14, '#cfe8da');
    const slot = (a, b, m) => { rr(a, b, CW, CH, 6, '#0003', '#ffffff40'); if (m) say(m, a + CW / 2, b + CH / 2, 26, '#ffffff55'); };
    slot(7, 28, '↻'); if (st.stock.length) { card({ up: false }, 7, 28); say(st.stock.length, 32, 62, 15); } if (st.waste.length) card(st.waste.at(-1), 63, 28);
    st.goal.forEach((q, i) => q.length ? card(q.at(-1), colX(3 + i), 28) : slot(colX(3 + i), 28, 'A')); st.cols.forEach((q, i) => { if (!q.length) slot(colX(i), 108); const y = stack(q); q.forEach((k, n) => card(k, colX(i), y[n])); });
    button([7, 458, 90, 34], 'Undo', 0, 15); button([155, 458, 90, 34], 'Auto finish', 0, 14); button([303, 458, 90, 34], 'Give up', 0, 15);
    drag?.cards.forEach((q, i) => card(q, px - drag.dx, py - drag.dy + i * 24));
  } };
  const release = () => {
    const { cards, from, dx, dy, sx, sy } = drag, mx = px - dx + CW / 2, my = py - dy + CH / 2; drag = null;
    if (Math.hypot(px - sx, py - sy) < 8) { if (!auto(cards, from)) { lay(cards, from); undo.pop(); } return; }
    const i = Math.max(0, Math.min(6, Math.round((mx - CW / 2 - 7) / 56)));
    if (my < 104 && i > 2 && cards.length === 1 && okGoal(cards[0], i - 3)) return drop(cards, from, 'goal', i - 3); if (my >= 80 && okCol(cards[0], i) && !(from[0] === 'col' && from[1] === i)) return drop(cards, from, 'col', i);
    lay(cards, from); undo.pop();
  };
  return g;
};

// ---------- Five Letters ----------
const WORDS = 'about above actor admit adopt adult after again agent agree ahead alarm album alert alien align alive allow alone along angel anger angle angry apart apple apply arena argue arise armor arrow aside asset audio avoid awake award aware bacon badge baker basic beach beard beast begin being below bench berry birth black blade blame blank blast blaze blend bless blind block blood bloom board boost booth bound brain brake brand brave bread break brick bride brief bring broad broke brown brush build bunch burst cabin cable camel candy cargo carry catch cause chain chair chalk charm chart chase cheap check cheek cheer chess chest chief child chill choir chose civic claim class clean clear clerk click cliff climb clock close cloth cloud clown coach coast comet comic coral couch could count court cover crack craft crane crash crazy cream creek crime crisp cross crowd crown cruel crush curve cycle daily dairy dance diary dirty donut doubt dough dozen draft drain drama dream dress drift drill drink drive eager eagle early earth eight elbow elect empty enemy enjoy enter entry equal error event every exact exist extra faint fairy faith false fancy favor feast fence ferry fever fiber field fifth fight final first flame flash fleet float flock flood floor flour fluid focus force forge forth found frame fresh front frost fruit funny ghost giant given glass globe glory glove goose grace grade grain grand grape graph grass great green greet grill group grown guard guess guest guide habit happy harsh heart heavy hedge hello honey honor horse hotel house human humor hurry ideal image index inner input issue ivory jelly jewel joint judge juice knife knock known label large laser later laugh layer learn least leave lemon level light limit liver local logic loose lover lower loyal lucky lunch magic major maple march match maybe mayor medal melon mercy merry metal meter might minor mixed model money month moral motor mount mouse mouth movie music nerve never night noble noise north novel nurse ocean offer often olive onion opera orbit order other otter outer owner paint panda panel paper party pasta patch pause peace peach pearl pedal penny phone photo piano piece pilot pizza place plain plane plant plate plaza point polar porch pound power press price pride prime print prize proof proud prove puppy purse queen quest quick quiet quilt quite quote radar radio raise ranch range rapid ratio reach react ready relax reply rider ridge rival river roast robin robot rough round route royal rugby ruler rural salad salsa sauce scale scare scene scent scope score scout serve seven shade shake shape share shark sharp sheep sheet shelf shell shift shine shirt shock shore short shout skate skill skirt slate sleep slice slide slope small smart smell smile smoke snack snake solar solid solve sound south space spare spark speak speed spell spend spice spike spoon sport squad stack staff stage stair stamp stand stare start state steam steel stick still stone store storm story stove straw strip study style sugar sunny super sweet swift swing sword table taste teach thank theme there thick thing think third thorn three throw thumb tiger tight title toast today token tooth topic total touch tower track trade trail train treat trend trial tribe trick truck truly trust truth tulip twice twist uncle under union unity until upper urban usual video visit vital voice wagon waste watch water whale wheat wheel where white whole width windy woman world worry worth wrist write wrong yacht young youth zebra'.split(' ');
const KEYS = ['QWERTYUIOP', 'ASDFGHJKL', '⏎ZXCVBNM⌫'], keyQ = KEYS.flatMap((l, y) => { const wide = y === 2 ? 56 : 36, full = [...l].reduce((n, k) => n + (/\w/.test(k) ? 36 : wide) + 3, -3); let a = (400 - full) / 2; return [...l].map(k => { const w = /\w/.test(k) ? 36 : wide, q = [k, [a, 356 + y * 47, w, 43]]; a += w + 3; return q; }); });
const mark = (g, w) => { const out = Array(5).fill(0), left = [...w]; for (let i = 0; i < 5; i++) if (g[i] === w[i]) { out[i] = 2; left[i] = ''; } for (let i = 0; i < 5; i++) if (!out[i] && left.includes(g[i])) { out[i] = 1; left[left.indexOf(g[i])] = ''; } return out; };
const five = () => {
  const bag = mix(WORDS.slice()); let word = bag.pop(), rows = [], cur = '', know = {}, won = 0, wait = 0, shake = 0, t = 0; const COL = ['#4a5954', '#c9a227', '#3f9d57'];
  const g = { u() { t++; if (shake) shake--; if (wait && !--wait) { word = bag.pop() || pickOf(WORDS); rows = []; cur = ''; know = {}; } }, key(k) { if (/^[a-z]$/i.test(k)) return press(k.toUpperCase()), true; if (k === 'Enter' || k === 'Backspace') return press(k === 'Enter' ? '⏎' : '⌫'), true; }, tap(a, b) { const k = keyQ.find(([, q]) => inside(a, b, q)); if (k) press(k[0]); }, d() {
    back('#1f2747', '#0d1226'); say(won ? `Words solved: ${won}` : 'Guess the 5 letter word', 200, 17, 16, '#c4cdf0');
    for (let y = 0; y < 6; y++) for (let i = 0; i < 5; i++) { const r = rows[y], ch = r ? r.w[i] : y === rows.length ? cur[i] : '', a = 65 + i * 55 + (y === rows.length && shake ? Math.sin(shake) * 5 : 0), flip = r ? Math.min(1, Math.max(0, (t - r.t - i * 9) / 12)) : 0, h = 50 * (flip > 0 && flip < 1 ? Math.abs(1 - flip * 2) || .05 : 1); rr(a, 33 + y * 53 + (50 - h) / 2, 50, h, 6, flip > .5 ? COL[r.m[i]] : '#ffffff12', flip > .5 ? null : ch ? '#8f9bd0' : '#4a5688'); if (ch && h > 20) say(ch.toUpperCase(), a + 25, 59 + y * 53, 27); }
    for (const [k, q] of keyQ) { rr(...q, 7, know[k] === undefined ? '#6b78ab' : know[k] ? COL[know[k]] : '#262d4d'); say(k === '⏎' ? 'Enter' : k, q[0] + q[2] / 2, q[1] + 22, k === '⏎' ? 14 : 19, know[k] === 0 ? '#7a84ad' : '#fff'); }
  } };
  const press = k => {
    if (wait) return; if (k === '⌫') return cur = cur.slice(0, -1); if (k !== '⏎') { if (cur.length < 5) cur += k.toLowerCase(); return; } if (cur.length < 5) return shake = 20;
    const m = mark(cur, word); rows.push({ w: cur, m, t }); [...cur.toUpperCase()].forEach((k, i) => know[k] = Math.max(know[k] ?? 0, m[i])); 
    if (cur === word) { won++; score += (7 - rows.length) * 10; wait = 110; } else if (rows.length === 6) { g.msg = `It was ${word.toUpperCase()}`; end(); } cur = '';
  };
  return g;
};

// ---------- Sea Battle ----------
const SHIPS = [5, 4, 3, 3, 2], fleet = () => { const g = Array(100).fill(0), list = []; SHIPS.forEach((n, i) => { for (;;) { const v = R() < .5, X = R() * (v ? 10 : 11 - n) | 0, Y = R() * (v ? 11 - n : 10) | 0, q = Array.from({ length: n }, (_, k) => (Y + (v ? k : 0)) * 10 + X + (v ? 0 : k)); if (q.some(s => g[s])) continue; q.forEach(s => g[s] = i + 1); list.push(q); break; } }); return { g, list, shot: Array(100).fill(0) }; };
const sea = () => {
  let foe = fleet(), me = fleet(), wait = 0, shots = 0, note = 'Tap the big grid to fire', t = 0, fx = []; const sunk = (f, i) => f.list[i - 1].every(s => f.shot[s]), done = f => f.list.every((_, i) => sunk(f, i + 1));
  const aim = () => { // finishes wounded ships first, otherwise searches where a ship could still fit
    const heat = Array(100).fill(0); me.list.forEach((q, n) => { if (sunk(me, n + 1)) return; for (const [a, b] of [[1, 0], [0, 1]]) for (let s = 0; s < 100; s++) { const cells = q.map((_, k) => [s % 10 + a * k, (s / 10 | 0) + b * k]); if (cells.some(([X, Y]) => X > 9 || Y > 9 || me.shot[Y * 10 + X] && (!me.g[Y * 10 + X] || sunk(me, me.g[Y * 10 + X])))) continue; const hits = cells.filter(([X, Y]) => me.shot[Y * 10 + X]).length; cells.forEach(([X, Y]) => { if (!me.shot[Y * 10 + X]) heat[Y * 10 + X] += 1 + hits * hits * 30; }); } });
    const top = Math.max(...heat); return pickOf(heat.map((h, s) => [h, s]).filter(([h, s]) => !me.shot[s] && h >= top * .85))[1];
  };
  const g = { u() { t++; fx = fx.filter(f => t - f.t < 30); if (wait && !--wait) { const s = aim(); me.shot[s] = 1; fx.push({ x: 226 + (s % 10) * 16, y: 326 + (s / 10 | 0) * 16, t, h: me.g[s] }); if (me.g[s]) { note = sunk(me, me.g[s]) ? 'They sank one of your ships' : 'They hit you'; if (done(me)) { g.msg = 'Your fleet is gone'; return end(); } wait = 32; } else note = 'They missed. Your turn'; } }, tap(a, b) {
    if (!shots && inside(a, b, [20, 440, 180, 38])) return me = fleet(); if (wait || !inside(a, b, [57, 30, 286, 286])) return; const s = ((b - 30) / 28.6 | 0) * 10 + ((a - 57) / 28.6 | 0); if (foe.shot[s]) return; foe.shot[s] = 1; shots++; fx.push({ x: 71 + (s % 10) * 28.6, y: 44 + (s / 10 | 0) * 28.6, t, h: foe.g[s], big: 1 });
    if (foe.g[s]) { score += 5; note = 'Hit! Go again'; if (sunk(foe, foe.g[s])) { score += 10; note = 'You sank a ship! Go again'; } if (done(foe)) { score += 50 + Math.max(0, 100 - shots) * 2; g.msg = 'You win!'; end(); } } else { note = 'Miss'; wait = 32; }
  }, d() {
    back('#12406b', '#071a30'); say(note, 200, 15, 16);
    const grid = (f, a, b, z, mine) => { for (let s = 0; s < 100; s++) { const X = a + (s % 10) * z, Y = b + (s / 10 | 0) * z, n = f.g[s], show = n && (mine || f.shot[s] && sunk(f, n)); rect(X, Y, z - 1.5, z - 1.5, show ? (sunk(f, n) ? '#7d2b3a' : '#7e94a8') : (s % 10 + (s / 10 | 0)) % 2 ? '#1c639c' : '#1a5b90'); if (f.shot[s]) n ? (oval(X + z / 2, Y + z / 2, z * .3, z * .3, '#ff7a3c'), oval(X + z / 2, Y + z / 2, z * .15, z * .15, '#ffe08a')) : oval(X + z / 2, Y + z / 2, z * .14, z * .14, '#d8ecff'); } };
    grid(foe, 57, 30, 28.6, false); grid(me, 218, 326, 16, true); say('Your ships', 298, 492, 12, '#9cc4e6'); say('Enemy fleet', 110, 340, 15, '#9cc4e6'); SHIPS.forEach((n, i) => { for (let k = 0; k < n; k++) rect(40 + k * 18, 354 + i * 16, 16, 11, sunk(foe, i + 1) ? '#ff7a3c' : '#7e94a8'); }); if (!shots) button([20, 440, 180, 38], 'Shuffle my ships', 0, 15); else say(`Shots: ${shots}`, 110, 458, 15);
    for (const f of fx) { const k = (t - f.t) / 30; c.globalAlpha = 1 - k; c.lineWidth = 3; c.strokeStyle = f.h ? '#ffb347' : '#d8ecff'; c.beginPath(); c.arc(f.x, f.y, (f.big ? 26 : 16) * k + 2, 0, 7); c.stroke(); c.globalAlpha = 1; }
  } };
  return g;
};

// ---------- Dots and Boxes ----------
const N = 5, GAP = 62, OX = 45, OY = 85; // h[y][x] lies above box (x, y), v[y][x] to its left
const dotsBoxes = lv => {
  const h = Array.from({ length: N + 1 }, () => Array(N).fill(0)), v = Array.from({ length: N }, () => Array(N + 1).fill(0)), own = Array.from({ length: N }, () => Array(N).fill(0)); let turn = 1, wait = 0, last = null, mine = 0, theirs = 0;
  const all = () => { const o = []; h.forEach((r, y) => r.forEach((q, i) => q || o.push(['h', y, i]))); v.forEach((r, y) => r.forEach((q, i) => q || o.push(['v', y, i]))); return o; }, sides = (y, i) => !!h[y][i] + !!h[y + 1][i] + !!v[y][i] + !!v[y][i + 1], beside = ([k, y, i]) => (k === 'h' ? [[y - 1, i], [y, i]] : [[y, i - 1], [y, i]]).filter(([a, b]) => a >= 0 && b >= 0 && a < N && b < N);
  const put = ([k, y, i], w) => { (k === 'h' ? h : v)[y][i] = w; }, chain = m => { const did = [m]; put(m, 9); let n = 0; for (let go = true; go;) { go = false; for (const q of all()) if (beside(q).some(([a, b]) => sides(a, b) === 3)) { n += beside(q).filter(([a, b]) => sides(a, b) === 3).length; put(q, 9); did.push(q); go = true; break; } } did.forEach(q => put(q, 0)); return n; };
  const go = m => { const got = beside(m).filter(([a, b]) => sides(a, b) === 3); put(m, turn); last = m; got.forEach(([a, b]) => own[a][b] = turn); if (turn > 0) { mine += got.length; score += got.length * 5; } else theirs += got.length; if (mine + theirs === N * N) { g.msg = mine > theirs ? 'You win!' : 'You lost'; if (mine > theirs) score += 25 * (lv + 1); return end(); } if (!got.length) turn = -turn; if (turn < 0) wait = 24; };
  const g = { u() { if (wait && !--wait) { const ms = mix(all()), take = ms.find(m => beside(m).some(([a, b]) => sides(a, b) === 3)), safe = ms.filter(m => beside(m).every(([a, b]) => sides(a, b) < 2)); go(take && (lv || R() < .6) ? take : safe.length && (lv || R() < .5) ? safe[0] : lv === 2 ? ms.map(m => [chain(m), m]).sort((a, b) => a[0] - b[0])[0][1] : ms[0]); } }, tap(a, b) {
    if (turn < 0 || a < 0) return; let top = null, near = 26; for (const m of all()) { const [k, y, i] = m, X = OX + i * GAP + (k === 'h' ? GAP / 2 : 0), Y = OY + y * GAP + (k === 'v' ? GAP / 2 : 0), n = Math.hypot(a - X, b - Y); if (n < near) { near = n; top = m; } } if (top) go(top);
  }, d() {
    back('#2b2350', '#120e26'); say(`You ${mine}`, 90, 40, 24, '#7fd6ff'); say(`Computer ${theirs}`, 300, 40, 24, '#ff9ab3'); say(turn > 0 ? 'Your turn. Tap between two dots' : 'Their turn', 200, 440, 17, '#cfc8ee'); say('Finish a box to go again', 200, 466, 14, '#9a90c8');
    for (let y = 0; y < N; y++) for (let i = 0; i < N; i++) if (own[y][i]) rr(OX + i * GAP + 5, OY + y * GAP + 5, GAP - 10, GAP - 10, 8, own[y][i] > 0 ? '#3aa7dd77' : '#dd4a7577');
    const bar = (k, y, i, w) => { const lit = last && last[0] === k && last[1] === y && last[2] === i; c.strokeStyle = !w ? '#ffffff16' : lit ? '#fff' : w > 0 ? '#7fd6ff' : '#ff9ab3'; c.lineWidth = w ? 6 : 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(OX + i * GAP, OY + y * GAP); c.lineTo(OX + (i + (k === 'h')) * GAP, OY + (y + (k === 'v')) * GAP); c.stroke(); };
    h.forEach((r, y) => r.forEach((w, i) => bar('h', y, i, w))); v.forEach((r, y) => r.forEach((w, i) => bar('v', y, i, w))); for (let y = 0; y <= N; y++) for (let i = 0; i <= N; i++) oval(OX + i * GAP, OY + y * GAP, 6, 6, '#fff');
  } };
  return g;
};

// ---------- Ultimate Tic Tac Toe ----------
const TRI = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]], win3 = (b, o = 0) => { for (const [a, d, e] of TRI) if (b[o + a] && b[o + a] === b[o + d] && b[o + a] === b[o + e] && b[o + a] !== 2) return b[o + a]; return 0; };
const ultimate = lv => {
  let s = { b: Array(81).fill(0), w: Array(9).fill(0), z: -1, t: 1 }, wait = 0, last = -1; // w: who owns each small board (2 = full, nobody)
  const open = s => { const o = []; for (let i = 0; i < 81; i++) { const k = i / 9 | 0; if (!s.b[i] && !s.w[k] && (s.z < 0 || s.z === k)) o.push(i); } return o; };
  const put = (s, i) => { const b = s.b.slice(), w = s.w.slice(), k = i / 9 | 0; b[i] = s.t; w[k] = win3(b, k * 9) || (b.slice(k * 9, k * 9 + 9).every(q => q) ? 2 : 0); return { b, w, z: w[i % 9] ? -1 : i % 9, t: -s.t }; };
  const rate = (b, o, t) => { let v = 0; for (const l of TRI) { let m = 0, f = 0; for (const q of l) { const p = b[o + q]; if (p === t) m++; else if (p) f++; } if (m && !f) v += m === 2 ? 5 : 1; if (f && !m) v -= f === 2 ? 5 : 1; } return v; };
  const look = (s, dep, a, z) => { if (win3(s.w)) return -5000 - dep; const ms = open(s); if (!ms.length) return 0; if (!dep) { let v = rate(s.w, 0, s.t) * 25; for (let k = 0; k < 9; k++) v += s.w[k] === s.t ? 30 : s.w[k] === -s.t ? -30 : s.w[k] ? 0 : rate(s.b, k * 9, s.t); return v; } for (const m of ms) { const v = -look(put(s, m), dep - 1, -z, -a); if (v >= z) return v; if (v > a) a = v; } return a; };
  const go = i => { const mine = s.t > 0, k = i / 9 | 0; s = put(s, i); last = i; if (mine && s.w[k] === 1) score += 10; const w = win3(s.w); if (w || !open(s).length) { const p = s.w.filter(q => q === 1).length - s.w.filter(q => q === -1).length, r = w || Math.sign(p); g.msg = r > 0 ? 'You win!' : r < 0 ? 'You lost' : 'Draw'; if (r > 0) score += 50 * (lv + 1); end(); } };
  const at = i => { const k = i / 9 | 0, q = i % 9; return [14 + (k % 3) * 126 + (q % 3) * 39, 66 + (k / 3 | 0) * 126 + (q / 3 | 0) * 39]; }, sign = (w, a, b, z) => { c.lineWidth = z / 6; c.lineCap = 'round'; c.strokeStyle = w > 0 ? '#7fd6ff' : '#ffb27a'; c.beginPath(); if (w > 0) { c.moveTo(a - z * .3, b - z * .3); c.lineTo(a + z * .3, b + z * .3); c.moveTo(a + z * .3, b - z * .3); c.lineTo(a - z * .3, b + z * .3); } else c.arc(a, b, z * .32, 0, 7); c.stroke(); };
  const g = { u() { if (wait && !--wait) { let top, a = -1e9; for (const m of mix(open(s))) { const v = -look(put(s, m), [0, 2, 4][lv], -1e9, -a) + R() * [40, 5, 1][lv]; if (v > a) { a = v; top = m; } } go(top); } }, tap(a, b) { if (wait || a < 0) return; const i = open(s).find(i => { const [X, Y] = at(i); return inside(a, b, [X, Y, 39, 39]); }); if (i === undefined) return; go(i); if (!over) wait = 18; }, d() {
    back('#1d2b4a', '#0c1222'); say(wait ? 'Thinking…' : s.z < 0 ? 'Play anywhere' : 'Play in the lit square', 200, 26, 20, wait ? '#ffd95a' : '#fff'); say('Your square sends them to the matching board', 200, 48, 13, '#97a8cf'); const can = wait ? [] : open(s);
    for (let k = 0; k < 9; k++) { const X = 10 + (k % 3) * 126, Y = 62 + (k / 3 | 0) * 126, lit = can.some(i => (i / 9 | 0) === k); rr(X, Y, 122, 122, 10, lit ? '#ffd95a2b' : '#ffffff0d', lit ? '#ffd95a' : '#3d4f7a'); c.strokeStyle = '#7688b8'; c.lineWidth = 1.5; c.beginPath(); for (const n of [1, 2]) { c.moveTo(X + 4 + n * 39, Y + 8); c.lineTo(X + 4 + n * 39, Y + 114); c.moveTo(X + 8, Y + 4 + n * 39); c.lineTo(X + 114, Y + 4 + n * 39); } c.stroke(); }
    for (let i = 0; i < 81; i++) if (s.b[i]) { const [X, Y] = at(i); if (i === last) rect(X + 2, Y + 2, 35, 35, '#ffffff30'); c.globalAlpha = s.w[i / 9 | 0] ? .25 : 1; sign(s.b[i], X + 19.5, Y + 19.5, 32); c.globalAlpha = 1; } s.w.forEach((w, k) => { if (w === 1 || w === -1) sign(w, 71 + (k % 3) * 126, 123 + (k / 3 | 0) * 126, 110); });
  } };
  return g;
};

// ---------- Dot Link ----------
const PAL = ['#ff5d6c', '#4aa8ff', '#5fd67a', '#ffd23f', '#ff9a3c', '#b57bff', '#3fe0d8', '#ff7fd0', '#a8793f', '#dfe6ea'];
const linkMap = n => { // one path through every square, shuffled, then cut into pieces: so there's always a way to fill the board
  let p = []; for (let y = 0; y < n; y++) for (let i = 0; i < n; i++) p.push(y * n + (y % 2 ? n - 1 - i : i)); const next = s => { const o = [], X = s % n, Y = s / n | 0; if (X) o.push(s - 1); if (X < n - 1) o.push(s + 1); if (Y) o.push(s - n); if (Y < n - 1) o.push(s + n); return o; };
  for (let i = 0; i < n * n * 12; i++) { if (R() < .5) p.reverse(); const q = pickOf(next(p.at(-1)).filter(s => s !== p.at(-2))), k = p.indexOf(q); p = [...p.slice(0, k + 1), ...p.slice(k + 1).reverse()]; }
  const want = Math.min(n, 9), cuts = []; let left = n * n; for (let i = 0; i < want; i++) { const rest = want - i - 1, m = rest ? Math.max(3, Math.min(left - rest * 3, Math.round(left / (rest + 1) * (.6 + R() * .8)))) : left; cuts.push(m); left -= m; }
  let at = 0; return cuts.map(m => { const q = p.slice(at, at += m); return [q[0], q.at(-1)]; });
};
const dotLink = () => {
  let lvl = 0, n, ends, paths, cur = -1, time = 75 * 60, flash = 0; const next = () => { lvl++; n = Math.min(8, 5 + ((lvl - 1) / 2 | 0)); do ends = linkMap(n); while (ends.some(([a, b]) => Math.abs(a - b) === 1 && (a / n | 0) === (b / n | 0) || Math.abs(a - b) === n)); paths = ends.map(() => []); cur = -1; }; next();
  const Z = () => 372 / n, cell = (a, b) => { const X = Math.floor((a - 14) / Z()), Y = Math.floor((b - 62) / Z()); return X < 0 || Y < 0 || X >= n || Y >= n ? -1 : Y * n + X; }, whole = i => paths[i].length > 1 && ends[i].includes(paths[i][0]) && ends[i].includes(paths[i].at(-1));
  return { u() {
    if (flash) { if (!--flash) next(); return; } if (--time <= 0) return end(); if (cur < 0) return; if (!held.touch) { cur = -1; return; }
    const to = cell(px, py), p = paths[cur]; if (to < 0) return;
    for (let i = 0; i < 16; i++) { const at = p.at(-1); if (at === to) break; const dx = to % n - at % n, dy = (to / n | 0) - (at / n | 0), s = Math.abs(dx) >= Math.abs(dy) ? at + Math.sign(dx) : at + Math.sign(dy) * n, k = p.indexOf(s); if (k >= 0) { p.length = k + 1; continue; } if (whole(cur)) break; if (ends.some((e, j) => j !== cur && e.includes(s))) break; paths.forEach((q, j) => { if (j !== cur) { const k = q.indexOf(s); if (k >= 0) q.length = k; } }); p.push(s); }
    if (paths.every((_, i) => whole(i)) && paths.reduce((s, q) => s + q.length, 0) === n * n) { score += n * 4; time = Math.min(120 * 60, time + (12 + n * 4) * 60); flash = 45; cur = -1; }
  }, tap(a, b) { if (flash) return; const s = cell(a, b); if (s < 0) return; let i = ends.findIndex(e => e.includes(s)); if (i >= 0) { paths[i] = [s]; cur = i; return; } i = paths.findIndex(p => p.includes(s)); if (i >= 0) { paths[i].length = paths[i].indexOf(s) + 1; cur = i; } }, d() {
    back('#22262e', '#0d0f14'); const z = Z(), m = s => [14 + (s % n + .5) * z, 62 + ((s / n | 0) + .5) * z]; say(`Board ${lvl}`, 14, 26, 20, '#fff', 'left'); say(`${Math.ceil(time / 60)}s`, 386, 26, 20, time < 900 ? '#ff7a6b' : '#fff', 'right'); const full = paths.reduce((s, q) => s + q.length, 0); say(flash ? 'Solved!' : `${Math.round(full / n / n * 100)}% filled`, 200, 26, 17, flash ? '#93eaae' : '#9fb0c0');
    for (let s = 0; s < n * n; s++) { const [a, b] = m(s); rr(a - z / 2 + 1, b - z / 2 + 1, z - 2, z - 2, 5, '#ffffff10'); } paths.forEach((p, i) => { if (p.length < 1) return; for (const s of p) { const [a, b] = m(s); rr(a - z / 2 + 1, b - z / 2 + 1, z - 2, z - 2, 5, PAL[i] + '30'); } c.strokeStyle = PAL[i]; c.lineWidth = z * .36; c.lineCap = c.lineJoin = 'round'; c.beginPath(); p.forEach((s, k) => c[k ? 'lineTo' : 'moveTo'](...m(s))); c.stroke(); });
    ends.forEach((e, i) => e.forEach(s => { const [a, b] = m(s); oval(a, b, z * .33, z * .33, PAL[i]); if (whole(i)) oval(a, b, z * .12, z * .12, '#fff'); })); say('Join the matching dots and fill every square', 200, 462, 15, '#9fb0c0');
  } };
};

// ---------- Picture Cross ----------
const PICS = { Heart: '.##..##.|########|########|########|.######.|..####..|...##...|........', Umbrella: '..####..|.######.|########|########|...##...|...##...|.#.##...|.####...', House: '...##...|..####..|.######.|########|.#....#.|.#.##.#.|.#.##.#.|.######.', Mushroom: '..####..|.######.|##.##.##|########|########|..#..#..|..#..#..|..####..', Arrow: '...#....|..###...|.#####..|#######.|..###...|..###...|..###...|..###...', Cat: '#......#|##....##|########|#.####.#|########|###..###|.######.|..####..', Boat: '...#....|...##...|...###..|...####.|...#....|########|.######.|..####..', Flag: '##......|######..|########|########|######..|##......|##......|##......', Tree: '...##...|..####..|.######.|..####..|.######.|########|...##...|...##...', Cup: '#######.|#.....##|#.....#.|#.....##|#######.|.#####..|........|#######.' };
const clue = l => { const o = []; let n = 0; for (const q of [...l, 0]) if (q) n++; else if (n) { o.push(n); n = 0; } return o.length ? o : [0]; };
// Can it be worked out one line at a time, with no guessing? 1 filled, 0 empty, -1 unknown.
const solvable = (rows, cols, n) => {
  const g = Array.from({ length: n }, () => Array(n).fill(-1)), fits = (k, len) => { const o = [], go = (i, at, l) => { if (i === k.length || k[0] === 0) return o.push([...l, ...Array(len - l.length).fill(0)]); for (let s = at; s + k[i] <= len; s++) go(i + 1, s + k[i] + 1, [...l, ...Array(s - l.length).fill(0), ...Array(k[i]).fill(1)]); }; go(0, 0, []); return o; };
  const R0 = rows.map(k => fits(k, n)), C0 = cols.map(k => fits(k, n)); for (let on = true; on;) { on = false; for (const [sets, get, put] of [[R0, (i, j) => g[i][j], (i, j, v) => g[i][j] = v], [C0, (i, j) => g[j][i], (i, j, v) => g[j][i] = v]]) for (let i = 0; i < n; i++) { sets[i] = sets[i].filter(l => l.every((v, j) => get(i, j) < 0 || get(i, j) === v)); for (let j = 0; j < n; j++) if (get(i, j) < 0 && sets[i].length && sets[i].every(l => l[j] === sets[i][0][j])) { put(i, j, sets[i][0][j]); on = true; } } } return g.every(r => r.every(v => v >= 0));
};
const cross = () => {
  const bag = mix(Object.entries(PICS)); let lvl = 0, n, pic, name, rows, cols, fill, hearts = 3, mode = 1, brush = 0, seen = -1, done = 0;
  const next = () => { lvl++; fill = null; for (let left = 400; !fill;) { const p = bag.pop(); if (p) { name = p[0]; pic = p[1].split('|').map(r => [...r].map(q => q === '#')); } else { name = ''; n = Math.min(10, 6 + (lvl / 6 | 0)); const same = R() < .6; pic = Array.from({ length: n }, () => { const r = Array.from({ length: n }, () => R() < .58); if (same) for (let i = 0; i < n / 2; i++) r[n - 1 - i] = r[i]; return r; }); } n = pic.length; rows = pic.map(clue); cols = pic[0].map((_, i) => clue(pic.map(r => r[i]))); if (solvable(rows, cols, n) || !--left) fill = pic.map(r => r.map(() => 0)); } }; next();
  const X0 = 96, Y0 = 118, Z = () => 290 / n, cell = (a, b) => { const i = Math.floor((a - X0) / Z()), y = Math.floor((b - Y0) / Z()); return i < 0 || y < 0 || i >= n || y >= n ? -1 : y * n + i; };
  const paint = s => { if (s < 0 || s === seen) return; seen = s; const y = s / n | 0, i = s % n; if (brush === 1) { if (fill[y][i]) return; if (pic[y][i]) { fill[y][i] = 1; score++; } else { fill[y][i] = 3; hearts--; brush = 0; if (!hearts) { g.msg = 'Out of hearts'; return end(); } } if (pic.every((r, a) => r.every((q, b) => !q || fill[a][b] === 1))) { score += n * 3; done = 100; } } else if (brush === 2 && !fill[y][i]) fill[y][i] = 2; else if (brush === 4 && fill[y][i] === 2) fill[y][i] = 0; };
  const g = { u() { if (done) { if (!--done) next(); return; } if (brush) held.touch ? paint(cell(px, py)) : (brush = 0, seen = -1); }, tap(a, b) { if (done) return; if (a < 0 || inside(a, b, [60, 432, 280, 48])) { mode = a < 0 ? 3 - mode : a < 200 ? 1 : 2; return; } const s = cell(a, b); if (s < 0) return; seen = -1; brush = mode === 2 && fill[s / n | 0][s % n] === 2 ? 4 : mode; paint(s); }, d() {
    back('#3b2a4d', '#150e1e'); const z = Z(); say(`Picture ${lvl}`, 14, 24, 19, '#fff', 'left'); for (let i = 0; i < 3; i++) say('♥\ufe0e', 385 - i * 26, 24, 24, i < hearts ? '#ff6b81' : '#5b4a6b', 'right');
    const ok = (l, k) => clue(l.map(q => q === 1)).join() === k.join(); rows.forEach((k, y) => say(k.join(' '), X0 - 8, Y0 + (y + .5) * z, 16, ok(fill[y], k) ? '#7a6a8c' : '#fff', 'right')); cols.forEach((k, i) => k.forEach((q, j) => say(q, X0 + (i + .5) * z, Y0 - 13 - (k.length - 1 - j) * 18, 16, ok(fill.map(r => r[i]), k) ? '#7a6a8c' : '#fff')));
    fill.forEach((r, y) => r.forEach((q, i) => { const a = X0 + i * z, b = Y0 + y * z; rr(a + 1, b + 1, z - 2, z - 2, 4, q === 1 ? done ? `hsl(${(i + y) * 14 + done * 3} 80% 65%)` : '#ffd95a' : '#ffffff14'); if (q > 1) { c.strokeStyle = q === 3 ? '#ff6b81' : '#a892bd'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(a + z * .3, b + z * .3); c.lineTo(a + z * .7, b + z * .7); c.moveTo(a + z * .7, b + z * .3); c.lineTo(a + z * .3, b + z * .7); c.stroke(); } }));
    if (done) say(name ? `It's a ${name.toLowerCase()}!` : 'Solved!', 200, 456, 26, '#ffd95a'); else { button([60, 432, 138, 48], 'Fill', mode === 1); button([202, 432, 138, 48], 'Mark X', mode === 2); }
  } };
  return g;
};

G.push(
  ['Chess', '♟️', '#dfe8d2', 'Tap a piece, then where it goes. Three levels. Castling and everything else works.', withLevel('Chess', chess)],
  ['Checkers', '🔴', '#e2504e', 'Tap a piece, then where it goes. If you can jump, you have to.', withLevel('Checkers', checkers)],
  ['Solitaire', '🃏', '#3fae78', 'Drag cards, or tap one to send it where it fits. Tap the deck for a new card.', solitaire],
  ['Five Letters', '🔤', '#8f9bd0', 'Guess the word in 6 tries. Green: right spot. Yellow: in the word, wrong spot. Type or tap.', five],
  ['Sea Battle', '🚢', '#4aa8ff', 'Find and sink all 5 enemy ships before they sink yours. A hit means you go again.', sea],
  ['Dots and Boxes', '⏹️', '#b9a8ff', 'Take turns drawing lines. Close a box to own it and go again.', withLevel('Dots and Boxes', dotsBoxes)],
  ['Ultimate Tic Tac Toe', '❌', '#7fd6ff', 'Nine small boards in one. Where you play picks the board they have to use. Win three in a row.', withLevel('Ultimate TTT', ultimate)],
  ['Dot Link', '🟣', '#b57bff', 'Drag from a dot to the one of the same color. Fill every square before time runs out.', dotLink],
  ['Picture Cross', '🖼️', '#ffd95a', 'The numbers say how many squares in a row are filled. Work out the picture. 3 mistakes ends it. Space swaps Fill and X.', cross],
);
}
