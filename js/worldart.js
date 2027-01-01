// Draws the 2D world's map: the sky, platforms, traps, coins, signs and the board with the best times. The map itself is in worldmap.js.
import * as M from './worldmap.js';
import { calm } from './util.js';

const SKY = { plaza: [[16, 28, 61], [44, 74, 120], [107, 127, 174]], lava: [[38, 12, 24], [104, 34, 34], [226, 112, 60]], tower: [[20, 12, 52], [58, 38, 118], [142, 112, 196]], lab: [[6, 26, 34], [14, 70, 78], [70, 156, 150]] };
const mix = (a, b, k) => a.map((c, i) => c.map((v, j) => v + (b[i][j] - v) * k)), css = c => `rgb(${c.map(Math.round)})`, ease = k => Math.max(0, Math.min(1, k));
const SKIN = [['#4a2018', '#ff8a4d'], ['#2a1f52', '#b69cff'], ['#123a3c', '#5fe0d2']];
export const BOARD = [4860, M.FLOOR - 302]; // the board with the best times
export const watchAt = (wx, wy) => M.OBBIES.findIndex((_, i) => Math.abs(wx - BOARD[0] - (i - 1) * 154) < 56 && Math.abs(wy - BOARD[1] - 180) < 18); // which of its play buttons is there
export const bareAt = (wx, wy) => M.OBBIES.findIndex((_, i) => Math.abs(wx - BOARD[0] - (i - 1) * 154) < 74 && Math.abs(wy - BOARD[1] - 92) < 19); // the same for the No Gears WR
const clock = v => `${Math.floor(v / 60)}:${(v % 60).toFixed(1).padStart(4, '0')}`;

// A soft round light, drawn once for each color.
const LIGHTS = {}, light = c => LIGHTS[c] ??= (() => { const v = document.createElement('canvas'), g = v.getContext('2d'), r = g.createRadialGradient(48, 48, 0, 48, 48, 48); v.width = v.height = 96; r.addColorStop(0, c + 'aa'); r.addColorStop(.35, c + '44'); r.addColorStop(1, c + '00'); g.fillStyle = r; g.fillRect(0, 0, 96, 96); return v; })();
const shine = (x, c, px, py, rx, ry = rx) => { x.globalCompositeOperation = 'lighter'; x.drawImage(light(c), px - rx, py - ry, rx * 2, ry * 2); x.globalCompositeOperation = 'source-over'; };

// Someone in the world: leans when running, stretches in the air, squashes on landing, blinks, and leaves a trail when fast.
const still0 = () => calm.matches || !prefs.motion, FEEL = new WeakMap(); let shade = null, shadeOf = 0;
export function person(x, p, { s, now, dt, col, mine, pic, font, pill, alpha = 1 }) {
  const joke = p.joke && now < p.joke.end ? p.joke.k : ''; if (joke === 'tiny') s *= .5; else if (joke === 'giant') s *= 2.2; const rainbow = p.rainbow > now, crown = p.crown > now; if (rainbow) col = `hsl(${(still0() ? 0 : now / 14) % 360} 85% 68%)`;
  const still = calm.matches || !prefs.motion; let f = FEEL.get(p); if (!f) FEEL.set(p, f = { x: p.x, y: p.y, vx: 0, vy: 0, q: 0, qv: 0, trail: [], seed: Math.random() * 4000 });
  const d = Math.max(.001, dt), far = Math.hypot(p.x - f.x, p.y - f.y) > 160, k = 1 - Math.exp(-dt * 22), nx = far ? 0 : (p.x - f.x) / d, ny = far ? 0 : (p.y - f.y) / d, fell = f.vy;
  f.vx += (nx - f.vx) * k; f.vy += (ny - f.vy) * k; f.x = p.x; f.y = p.y; if (far) f.trail = [];
  if (fell > 260 && ny < 60) { f.qv += Math.min(5, fell / 190); f.vy = 0; } f.qv += (-f.q * 420 - f.qv * 20) * Math.min(.03, dt); f.q += f.qv * Math.min(.03, dt);
  const fast = Math.hypot(f.vx, f.vy); if (!still && fast > (rainbow ? 60 : 620)) f.trail.push({ x: p.x, y: p.y, l: 1, c: col }); f.trail = f.trail.filter(t => (t.l -= dt * 4.5) > 0).slice(-14);
  x.fillStyle = col; for (const t of f.trail) { x.fillStyle = t.c; x.globalAlpha = t.l * .32; const w = s * (.55 + .4 * t.l); pill(t.x - w / 2, t.y - s / 2 - w / 2, w, w, w * .32); x.fill(); } x.globalAlpha = 1;
  const flat = Math.abs(f.vy) < 25, run = flat && Math.abs(f.vx) > 40, sy = still ? 1 : 1 + Math.min(.16, Math.abs(f.vy) / 4200) - Math.max(-.12, Math.min(.3, f.q)) + (flat ? Math.sin(now / (run ? 55 : 380) + f.seed) * (run ? .035 : .018) : 0), sx = 1 / Math.max(.6, sy);
  if (flat) { x.fillStyle = '#0004'; x.beginPath(); x.ellipse(p.x, p.y + 1, s * .5 * sx, 4, 0, 0, 7); x.fill(); }
  if (shadeOf !== s) { shadeOf = s; shade = x.createLinearGradient(0, -s, 0, 0); shade.addColorStop(0, '#ffffff66'); shade.addColorStop(.35, '#ffffff10'); shade.addColorStop(1, '#00000038'); }
  x.save(); x.translate(p.x, p.y); x.globalAlpha = alpha; if (joke === 'spin' && !calm.matches) { x.translate(0, -s / 2); x.rotate(now / 90); x.translate(0, s / 2); } else if ((joke === 'dance' || flat && Math.abs(f.vx) < 40 && document.documentElement.hasAttribute('data-disco')) && !calm.matches) { x.translate(Math.sin(now / 170 + f.seed) * s * .14, -Math.abs(Math.sin(now / 170 + f.seed)) * s * .3); x.rotate(Math.sin(now / 170 + f.seed) * .3); } else x.rotate(still ? 0 : Math.max(-.16, Math.min(.16, f.vx / 3600))); x.scale(sx, sy);
  if (joke === 'chicken') { x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.font = `${Math.round(s * 1.1)}px ${font}`; x.fillStyle = '#000'; x.scale(-(p.face || 1), 1); x.fillText('🐔', 0, -s * .06); x.restore(); return slapping(); }
  pill(-s / 2, -s, s, s, s * .32); x.fillStyle = col; x.fill(); x.fillStyle = shade; x.fill(); if (mine) { x.lineWidth = 2.5; x.strokeStyle = '#fff'; x.stroke(); }
  x.fillStyle = '#ffffff55'; x.beginPath(); x.ellipse(-s * .2, -s * .87, s * .16, s * .045, -.12, 0, 7); x.fill();
  const face = p.face || 1, look = Math.max(-1, Math.min(1, f.vy / 700)) * s * .05, shut = !still && (now + f.seed) % 3600 < 130 ? .12 : 1; x.fillStyle = '#10211c'; for (const e of [-.15, .15]) { x.beginPath(); x.ellipse(e * s + .09 * s * face, -s * .6 + look, s * .07, s * .12 * shut, 0, 0, 7); x.fill(); } if (shut === 1) { x.fillStyle = '#fff'; for (const e of [-.15, .15]) { x.beginPath(); x.arc(e * s + .11 * s * face, -s * .645 + look, s * .024, 0, 7); x.fill(); } }
  x.textAlign = 'center'; x.textBaseline = 'middle'; if (pic) { x.fillStyle = '#10211c'; x.font = `${Math.round(s * .4)}px ${font}`; x.fillText(pic, 0, -s * .22); } else { x.strokeStyle = '#10211c'; x.lineWidth = s * .05; x.lineCap = 'round'; x.beginPath(); x.arc(.07 * s * face, -s * .38, s * .08, .35, Math.PI - .35); x.stroke(); }
  if (joke === 'freeze') { x.fillStyle = '#9fe4ff88'; pill(-s * .62, -s * 1.12, s * 1.24, s * 1.14, 8); x.fill(); x.lineWidth = 2; x.strokeStyle = '#e4f8ff'; x.stroke(); }
  if (crown) { x.fillStyle = '#ffd95a'; x.beginPath(); x.moveTo(-s * .3, -s * .97); x.lineTo(-s * .34, -s * 1.3); x.lineTo(-s * .15, -s * 1.13); x.lineTo(0, -s * 1.38); x.lineTo(s * .15, -s * 1.13); x.lineTo(s * .34, -s * 1.3); x.lineTo(s * .3, -s * .97); x.fill(); }
  if (p.coil) { const c = ['', '#b69cff', '#ff9a4d', '#ffe36b'][p.coil], hx = s * .56 * face; x.strokeStyle = c; x.lineWidth = s * .06; x.lineCap = 'round'; x.beginPath(); for (let i = 0; i <= 24; i++) x.lineTo(hx + Math.sin(i * .9) * s * .1, -s * .1 - i * s * .021); x.stroke(); }
  x.restore(); if (p.god) { x.save(); const gy = p.y - s / 2, r = s * .92 + (still ? 0 : Math.sin(now / 300) * 2); x.fillStyle = '#7fd4ff22'; x.strokeStyle = '#a8e4ffcc'; x.lineWidth = 2.5; x.beginPath(); x.arc(p.x, gy, r, 0, 7); x.fill(); x.stroke(); x.restore(); } slapping();
  function slapping() { // a hand that swings past
    const k = p.slap ? (now - p.slap.at) / 360 : 1; if (k >= 1 || k < 0) return; const d = p.slap.f; x.save(); x.translate(p.x + d * s * (.2 + 1.15 * Math.sin(k * Math.PI)), p.y - s * (.95 - .6 * k)); x.scale(d, 1); x.rotate(-.9 + k * 1.9); x.font = `${Math.round(s * .95)}px ${font}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#000'; x.fillText('✋', 0, 0); x.restore();
  }
}

export function scenery(x, { now, t, vw, vh, DPR, z, w, h, cx, cy, me, sprung, boards, bares, plays, name, stars, pill, font }) {
  const still = calm.matches || !prefs.motion, mid = cx + w / 2, see = (ax, bx, ay, by) => bx > cx - 40 && ax < cx + w + 40 && by > cy - 60 && ay < cy + h + 60;
  let sky = mix(SKY.plaza, SKY.lava, ease((3300 - mid) / 700)); sky = mix(sky, SKY.tower, ease((mid - 6300) / 500)); sky = mix(sky, SKY.lab, ease((mid - 7500) / 400));
  x.setTransform(DPR, 0, 0, DPR, 0, 0); const g = x.createLinearGradient(0, 0, 0, vh); g.addColorStop(0, css(sky[0])); g.addColorStop(.6, css(sky[1])); g.addColorStop(1, css(sky[2])); x.fillStyle = g; x.fillRect(0, 0, vw, vh);
  x.fillStyle = '#fff'; for (const [sx, sy, r] of stars) { x.globalAlpha = .35 + (still ? 0 : .3 * Math.sin(now / 900 + sx * 40)); x.fillRect(sx * vw, sy * vh, r, r); } x.globalAlpha = 1;
  x.setTransform(DPR * z, 0, 0, DPR * z, 0, 0);
  const lift = Math.max(0, M.H - h - cy); // how far the camera is above the ground
  // moon, clouds, and three rows of hills that move at their own speed
  const mx = w * .8 - cx * .02 % 200, my = h * .2 + lift * .05; shine(x, '#fff3d0', mx, my, 170); x.fillStyle = '#fff6df'; x.beginPath(); x.arc(mx, my, 34, 0, 7); x.fill(); x.fillStyle = '#e6d9b8'; for (const [a, b, r] of [[-10, -8, 7], [12, 4, 5], [-4, 14, 4]]) { x.beginPath(); x.arc(mx + a, my + b, r, 0, 7); x.fill(); }
  x.fillStyle = css(sky[2].map(v => v * .7 + 60)); x.globalAlpha = .16; for (let i = 0; i < 7; i++) { const cw = 150 + i % 3 * 50, qx = (((i * 331 + (still ? 0 : now / 1000 * (5 + i % 3 * 3)) - cx * (.05 + i % 3 * .03)) % (w + 400)) + w + 400) % (w + 400) - 200, qy = 60 + (i * 97) % (h * .45) + lift * .08; x.beginPath(); x.ellipse(qx, qy, cw * .5, 17, 0, 0, 7); x.ellipse(qx - cw * .16, qy - 13, cw * .2, 20, 0, 0, 7); x.ellipse(qx + cw * .13, qy - 17, cw * .24, 24, 0, 0, 7); x.fill('nonzero'); } x.globalAlpha = 1;
  for (const [far, base, amp, dim] of [[.07, 380, 84, .72], [.14, 280, 66, .54], [.3, 180, 46, .36]]) {
    const top = i => h - base + lift * far + Math.sin((i + cx * far) / 190 + base) * amp + Math.sin((i + cx * far) / 77) * amp * .3, hill = x.createLinearGradient(0, h - base - amp, 0, h); hill.addColorStop(0, css(sky[1].map(v => v * dim + 24))); hill.addColorStop(1, css(sky[1].map(v => v * dim * .55 + 10)));
    x.fillStyle = hill; x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= w + 24; i += 24) x.lineTo(i, top(i)); x.lineTo(w + 24, h); x.fill();
    if (far === .3) { x.beginPath(); const step = 74, first = Math.floor(cx * far / step); for (let n = first; n < first + w / step + 2; n++) { const q = n * step + (n * 7919 % 40) - cx * far, tall = 34 + (n * 104729 % 7 + 7) % 7 * 6, y = top(q) + 6; x.moveTo(q - 13, y); x.lineTo(q, y - tall); x.lineTo(q + 13, y); } x.fill(); } // trees
  }
  x.translate(-cx, -cy); x.textAlign = 'center'; x.textBaseline = 'middle';

  // wind and low gravity
  for (const f of M.WINDS) if (see(f.x, f.x + f.w, f.y, f.y + f.h)) {
    x.fillStyle = f.g ? '#b69cff1c' : '#ffffff14'; x.fillRect(f.x, f.y, f.w, f.h); x.fillStyle = f.g ? '#d9c8ff88' : '#ffffff66'; const m = still ? 0 : t;
    for (let i = 0; i < 16; i++) { const a = (i * 0.618) % 1, b = (((i * .377 + m * (f.g ? .06 : .8)) % 1) + 1) % 1; if (f.fx) x.fillRect(f.x + f.w * (1 - b), f.y + f.h * a, 34, 2.5); else if (f.fy) x.fillRect(f.x + f.w * a, f.y + f.h * (1 - b), 2.5, 34); else x.fillRect(f.x + f.w * a, f.y + f.h * (1 - b), 4, 4); }
  }
  // the ground, and what you shouldn't touch
  const G = M.GROUND; const soil = x.createLinearGradient(0, G.y, 0, G.y + 170); soil.addColorStop(0, '#21483a'); soil.addColorStop(1, '#0c1d18'); x.fillStyle = soil; x.fillRect(G.x, G.y, G.w, 400);
  { const a = Math.max(G.x, cx - 20), b = Math.min(G.x + G.w, cx + w + 20); x.fillStyle = '#ffffff0b'; for (let i = Math.floor(a / 46) * 46; i < b; i += 46) { const k = (i * 7919 % 97 + 97) % 97; if (i > a) { x.beginPath(); x.arc(i, G.y + 34 + k, 3 + k % 5, 0, 7); x.fill(); } }
    if (b > a) { x.fillStyle = '#4fae74'; x.fillRect(a, G.y, b - a, 12); x.fillStyle = '#7fd79a'; x.fillRect(a, G.y, b - a, 3); x.strokeStyle = '#4fae74'; x.lineWidth = 2.5; x.lineCap = 'round'; x.beginPath(); for (let i = Math.ceil(a / 19) * 19; i < b; i += 19) { const k = (i * 31 % 11 + 11) % 11, sway = still ? 0 : Math.sin(now / 700 + i / 60) * 2; x.moveTo(i, G.y + 1); x.lineTo(i + k / 3 - 2 + sway, G.y - 4 - k * .7); } x.stroke(); } }
  for (const l of M.LAVA) if (see(l.x, l.x + l.w, l.y - 20, l.y + l.h)) {
    const top = l.c === 'lava' ? '#ffb04d' : '#b8ff6a', deep = x.createLinearGradient(0, l.y, 0, l.y + 90); deep.addColorStop(0, l.c === 'lava' ? '#ff6a2b' : '#5fc93a'); deep.addColorStop(1, l.c === 'lava' ? '#8a1c10' : '#1d5a24');
    const a = Math.max(l.x, cx - 20), b = Math.min(l.x + l.w, cx + w + 20), up = i => l.y + Math.sin(i / 46 + (still ? 0 : t * 2)) * 5; x.beginPath(); x.moveTo(a, l.y + l.h); for (let i = a; i < b; i += 16) x.lineTo(i, up(i)); x.lineTo(b, up(b)); x.lineTo(b, l.y + l.h); x.fillStyle = deep; x.fill(); x.strokeStyle = top; x.lineWidth = 4; x.beginPath(); for (let i = a; i < b; i += 16) x.lineTo(i, up(i)); x.stroke(); if (b > a) shine(x, l.c === 'lava' ? '#ff6a2b' : '#7be04a', (a + b) / 2, l.y, (b - a) * .72, 150);
    if (!still) { x.fillStyle = top; for (let i = 0; i < 40; i++) { const bx = l.x + (i * 379) % l.w, k = (t * .35 + i * .27) % 1; if (bx > a && bx < b) { x.globalAlpha = 1 - k; x.fillRect(bx, l.y - k * 90, 4, 4); } } x.globalAlpha = 1; }
  }
  for (const s of M.WALLS) if (see(s.x, s.x + s.w, s.y, s.y + s.h)) { x.fillStyle = '#2a1f52'; pill(s.x, s.y, s.w, s.h, 7); x.fill(); x.fillStyle = '#4b3a86'; for (let y = Math.max(s.y + 12, Math.floor((cy - 40) / 34) * 34 + s.y % 34); y < Math.min(s.y + s.h - 14, cy + h + 40); y += 34) x.fillRect(s.x + 6, y, s.w - 12, 5); }

  for (const p of M.PLATFORMS) {
    if (p.ground) continue; const [px, py] = M.spot(p, t); if (!see(px, px + p.w, py, py + 30)) continue;
    const here = M.there(p, t, me), fell = p.crumble && me.fell.get(p), [body, edge] = p.obby === undefined ? ['#17332a', '#4fae74'] : SKIN[p.obby]; x.save();
    if (!here) x.globalAlpha = .13; else if (p.gone) x.globalAlpha = 1 - .55 * M.fading(p, t); const shake = fell && here && !still ? Math.sin(now / 18) * 2.5 : 0;
    x.fillStyle = '#0003'; pill(px + shake + 3, py + 7, p.w - 6, 26, 9); x.fill(); x.fillStyle = body; pill(px + shake, py, p.w, 26, 9); x.fill(); x.fillStyle = p.ice ? '#d8f6ff' : p.finish ? '#ffd95a' : edge; pill(px + shake, py, p.w, 11, 6); x.fill(); x.fillStyle = '#ffffff55'; pill(px + shake + 5, py + 1.5, p.w - 10, 2.5, 1.2); x.fill(); if (p.obby === undefined) { x.strokeStyle = edge; x.lineWidth = 2.5; x.lineCap = 'round'; x.beginPath(); for (let i = 12; i < p.w - 6; i += 17) { const k = (i * 13 + p.x) % 7; x.moveTo(px + i, py + 1); x.lineTo(px + i + (still ? 0 : Math.sin(now / 700 + i) * 1.6), py - 3 - k); } x.stroke(); }
    if (p.crumble) { x.strokeStyle = body; x.lineWidth = 2.5; x.beginPath(); for (let i = 18; i < p.w - 8; i += 22) { x.moveTo(px + i + shake, py); x.lineTo(px + i - 5 + shake, py + 11); } x.stroke(); }
    if (p.belt) { x.fillStyle = body; const d = Math.sign(p.belt), o = still ? 0 : ((t * p.belt) % 30 + 30) % 30; for (let i = o; i < p.w - 10; i += 30) { x.beginPath(); x.moveTo(px + i, py + 2); x.lineTo(px + i + 7 * d, py + 5.5); x.lineTo(px + i, py + 9); x.fill(); } }
    if (p.cp || p.finish) { if (p.finish || me.run?.o === p.obby && me.run.cp >= p.cp) shine(x, p.finish ? '#ffd95a' : '#7fe39a', px + p.w * .8 + 16, py - 46, 62); const on = p.finish || me.run?.o === p.obby && me.run.cp >= p.cp || me.back?.[0] === p.x + p.w / 2 && me.back[1] === p.y - 1, fx = px + p.w / 2 + p.w * .3; x.fillStyle = '#e8ecea'; x.fillRect(fx, py - 58, 4, 58); x.fillStyle = p.finish ? '#ffd95a' : on ? '#7fe39a' : '#8a9a94'; const f = still ? 0 : Math.sin(now / 200) * 3; x.beginPath(); x.moveTo(fx + 4, py - 58); x.lineTo(fx + 36, py - 48 + f); x.lineTo(fx + 4, py - 36); x.fill(); if (p.finish) { x.fillStyle = '#ffd95a'; x.font = `800 15px ${font}`; x.fillText('FINISH', px + p.w / 2, py - 108); } }
    x.restore();
  }
  for (const p of M.PADS) if (see(p.x - 60, p.x + 60, p.y - 70, p.y)) {
    const up = sprung[0] === p && now - sprung[1] < 180 ? 16 : 0;
    if (p.vx) { x.save(); x.translate(p.x, p.y - 16); x.rotate(Math.atan2(p.vy, p.vx)); x.fillStyle = '#3a4a5c'; pill(-22, -20, 74 + up, 40, 12); x.fill(); x.fillStyle = '#ffd95a'; x.fillRect(38 + up, -22, 9, 44); x.restore(); x.fillStyle = '#26323f'; x.beginPath(); x.arc(p.x, p.y - 12, 20, 0, 7); x.fill(); }
    else { x.fillStyle = '#ff9ab3'; pill(p.x - 45, p.y - 12 - up, 90, 12, 6); x.fill(); x.fillStyle = '#a34a63'; x.fillRect(p.x - 30, p.y - up, 60, up); }
  }
  // traps
  for (const l of M.LASERS) if (see(l.x - 20, l.x + l.w + 20, l.y - 20, l.y + l.h + 20)) {
    const on = M.firing(l, t), tall = l.h > l.w; x.fillStyle = '#55606c'; if (tall) { x.fillRect(l.x - 9, l.y - 14, l.w + 18, 14); x.fillRect(l.x - 9, l.y + l.h, l.w + 18, 10); } else { x.fillRect(l.x - 12, l.y - 9, 12, l.h + 18); x.fillRect(l.x + l.w, l.y - 9, 12, l.h + 18); }
    if (on) { tall ? shine(x, '#ff3b5c', l.x + l.w / 2, l.y + l.h / 2, 60, l.h * .62) : shine(x, '#ff3b5c', l.x + l.w / 2, l.y + l.h / 2, l.w * .62, 60); x.fillStyle = '#ff3b5c55'; tall ? x.fillRect(l.x - 7, l.y, l.w + 14, l.h) : x.fillRect(l.x, l.y - 7, l.w, l.h + 14); x.fillStyle = '#ff5a75'; x.fillRect(l.x, l.y, l.w, l.h); x.fillStyle = '#fff'; tall ? x.fillRect(l.x + l.w / 2 - 1.5, l.y, 3, l.h) : x.fillRect(l.x, l.y + l.h / 2 - 1.5, l.w, 3); }
    else if (M.warning(l, t)) { x.fillStyle = '#ff5a7599'; tall ? x.fillRect(l.x + l.w / 2 - 1, l.y, 2, l.h) : x.fillRect(l.x, l.y + l.h / 2 - 1, l.w, 2); }
  }
  for (const s of M.SAWS) { const [sx, sy] = M.spot(s, t); if (!see(sx - 40, sx + 40, sy - 40, sy + 40)) continue; x.save(); x.translate(sx, sy); x.rotate(t * 7); x.fillStyle = '#d5dde4'; x.beginPath(); for (let i = 0; i < 20; i++) { const r = i % 2 ? s.r + 5 : s.r - 3; x.lineTo(Math.cos(i * Math.PI / 10) * r, Math.sin(i * Math.PI / 10) * r); } x.fill(); x.fillStyle = '#5a6672'; x.beginPath(); x.arc(0, 0, s.r * .35, 0, 7); x.fill(); x.restore(); }
  for (const s of M.BARS) if (see(s.x - 120, s.x + 120, s.y - 120, s.y + 120)) { const a = t / s.per * Math.PI * 2; shine(x, '#ff7a3c', s.x + Math.cos(a) * s.len * .6, s.y + Math.sin(a) * s.len * .6, s.len * .8); for (let r = 14; r <= s.len; r += 11) { x.fillStyle = r / 11 % 2 < 1 ? '#ff7a3c' : '#ffc14d'; x.beginPath(); x.arc(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, 8, 0, 7); x.fill(); } x.fillStyle = '#3a2620'; x.beginPath(); x.arc(s.x, s.y, 10, 0, 7); x.fill(); }
  // portals, coins, gates and signs
  for (const p of M.PORTALS) if (see(p.x - 60, p.x + 60, p.y - 120, p.y)) { shine(x, p.c, p.x, p.y - 42, 92, 108); if (!still) { x.fillStyle = p.c; for (let i = 0; i < 9; i++) { const a = now / 700 + i * .698, r = 1 - (now / 1600 + i / 9) % 1; x.globalAlpha = 1 - r * .7; x.beginPath(); x.arc(p.x + Math.cos(a) * 50 * r, p.y - 42 + Math.sin(a) * 68 * r, 2.6, 0, 7); x.fill(); } x.globalAlpha = 1; } x.lineWidth = 6; x.strokeStyle = p.c; x.fillStyle = p.c + '44'; x.beginPath(); x.ellipse(p.x, p.y - 42, 24 + (still ? 0 : Math.sin(now / 250) * 2), 42, 0, 0, 7); x.fill(); x.stroke(); sign(p.n, p.x, p.y - 104, p.c); }
  for (const c of M.COINS) if (see(c.x, c.x, c.y, c.y) && !(t - me.coins.get(c) < M.COIN_BACK)) { const k = still ? 1 : Math.abs(Math.cos(now / 320 + c.x / 60)); shine(x, '#ffd95a', c.x, c.y, 24); x.fillStyle = '#ffd95a'; x.beginPath(); x.ellipse(c.x, c.y, Math.max(2, 9 * k), 9, 0, 0, 7); x.fill(); x.fillStyle = '#c9962a'; x.beginPath(); x.ellipse(c.x, c.y, Math.max(1, 4.5 * k), 5, 0, 0, 7); x.fill(); }
  function sign(s, sx, sy, col) { x.font = `800 15px ${font}`; const tw = x.measureText(s).width + 22; x.fillStyle = '#0b1814d9'; pill(sx - tw / 2, sy - 14, tw, 28, 9); x.fill(); x.fillStyle = col; x.fillText(s, sx, sy + 1); }
  for (const o of M.OBBIES) { const [gx, gy] = o.gate; if (!see(gx - 120, gx + 120, gy - 170, gy)) continue; x.fillStyle = o.color; x.fillRect(gx - 40, gy - 116, 7, 116); x.fillRect(gx + 33, gy - 116, 7, 116); x.fillRect(gx - 40, gy - 122, 80, 10); x.globalAlpha = .16; x.fillRect(gx - 33, gy - 112, 66, 112); x.globalAlpha = 1; sign(o.name, gx, gy - 142, o.color); }
  for (const [sx, s, col] of [[4560, '← Lava Run', '#ff8a4d'], [5150, 'Sky Tower →', '#b69cff'], [6240, 'Laser Lab: portal →', '#5fe0d2'], [3560, '← Lava Run', '#ff8a4d']]) if (see(sx - 100, sx + 100, M.FLOOR - 80, M.FLOOR)) { x.fillStyle = '#6b5136'; x.fillRect(sx - 3, M.FLOOR - 52, 6, 52); sign(s, sx, M.FLOOR - 62, col); }
  // best times of the people who are here now
  const [bx, by] = BOARD; if (see(bx - 260, bx + 260, by - 20, M.FLOOR)) {
    x.fillStyle = '#6b5136'; x.fillRect(bx - 210, by + 100, 9, 202); x.fillRect(bx + 201, by + 100, 9, 202); x.fillStyle = '#0f221dee'; pill(bx - 235, by, 470, 200, 14); x.fill(); x.lineWidth = 3; x.strokeStyle = '#6b5136'; x.stroke();
    x.fillStyle = '#f4f2e8'; x.font = `800 14px ${font}`; x.fillText('Best times', bx, by + 17);
    M.OBBIES.forEach((o, i) => { const ox = bx + (i - 1) * 154; x.fillStyle = o.color; x.font = `800 13px ${font}`; x.fillText(o.name, ox, by + 41); x.font = `600 12px ${font}`; if (!boards[i].length) { x.fillStyle = '#a9beb6'; x.fillText('No times yet', ox, by + 62); } const who = (u, v) => { const n = [...name(u)]; return `${n.length > 12 ? n.slice(0, 11).join('') + '…' : n.join('')} ${clock(v)}`; }; boards[i].forEach(([u, v], k) => { x.fillStyle = k ? '#d5dedb' : '#ffd95a'; x.fillText(`${k ? `${k + 1}.` : 'WR:'} ${who(u, v)}`, ox, by + (k ? 106 + k * 20 : 62), 148); });
      x.fillStyle = '#8fe6ff'; x.fillText('No Gears WR:', ox, by + 84); x.fillText(bares[i] ? who(bares[i].u, bares[i].t) : 'nobody yet', ox, by + 100, 148); if (plays[i]) { x.fillStyle = o.color; pill(ox - 48, by + 168, 96, 24, 12); x.fill(); x.fillStyle = '#10211c'; x.font = `800 13px ${font}`; x.fillText('▶ Watch', ox, by + 180.5); } });
  }
}
