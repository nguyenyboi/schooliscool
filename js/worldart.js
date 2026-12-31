// Draws the 2D world's map: the sky, platforms, traps, coins, signs and the board with the best times. The map itself is in worldmap.js.
import * as M from './worldmap.js';
import { calm } from './util.js';

const SKY = { plaza: [[16, 28, 61], [44, 74, 120], [107, 127, 174]], lava: [[38, 12, 24], [104, 34, 34], [226, 112, 60]], tower: [[20, 12, 52], [58, 38, 118], [142, 112, 196]], lab: [[6, 26, 34], [14, 70, 78], [70, 156, 150]] };
const mix = (a, b, k) => a.map((c, i) => c.map((v, j) => v + (b[i][j] - v) * k)), css = c => `rgb(${c.map(Math.round)})`, ease = k => Math.max(0, Math.min(1, k));
const SKIN = [['#4a2018', '#ff8a4d'], ['#2a1f52', '#b69cff'], ['#123a3c', '#5fe0d2']];
const clock = v => `${Math.floor(v / 60)}:${(v % 60).toFixed(1).padStart(4, '0')}`;

export function scenery(x, { now, t, vw, vh, DPR, z, w, h, cx, cy, me, sprung, boards, name, stars, pill, font }) {
  const still = calm.matches || !prefs.motion, mid = cx + w / 2, see = (ax, bx, ay, by) => bx > cx - 40 && ax < cx + w + 40 && by > cy - 60 && ay < cy + h + 60;
  let sky = mix(SKY.plaza, SKY.lava, ease((3300 - mid) / 700)); sky = mix(sky, SKY.tower, ease((mid - 6300) / 500)); sky = mix(sky, SKY.lab, ease((mid - 7500) / 400));
  x.setTransform(DPR, 0, 0, DPR, 0, 0); const g = x.createLinearGradient(0, 0, 0, vh); g.addColorStop(0, css(sky[0])); g.addColorStop(.6, css(sky[1])); g.addColorStop(1, css(sky[2])); x.fillStyle = g; x.fillRect(0, 0, vw, vh);
  x.fillStyle = '#fff'; for (const [sx, sy, r] of stars) { x.globalAlpha = .35 + (still ? 0 : .3 * Math.sin(now / 900 + sx * 40)); x.fillRect(sx * vw, sy * vh, r, r); } x.globalAlpha = 1;
  x.setTransform(DPR * z, 0, 0, DPR * z, 0, 0);
  const lift = Math.max(0, M.H - h - cy); // how far the camera is above the ground
  for (const [far, base, amp, dim] of [[.12, 300, 70, .55], [.3, 190, 50, .4]]) { x.fillStyle = css(sky[1].map(v => v * dim + 14)); x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= w + 40; i += 40) x.lineTo(i, h - base + lift * far + Math.sin((i + cx * far) / 190) * amp + Math.sin((i + cx * far) / 77) * amp * .3); x.lineTo(w + 40, h); x.fill(); }
  x.translate(-cx, -cy); x.textAlign = 'center'; x.textBaseline = 'middle';

  // wind and low gravity
  for (const f of M.WINDS) if (see(f.x, f.x + f.w, f.y, f.y + f.h)) {
    x.fillStyle = f.g ? '#b69cff1c' : '#ffffff14'; x.fillRect(f.x, f.y, f.w, f.h); x.fillStyle = f.g ? '#d9c8ff88' : '#ffffff66'; const m = still ? 0 : t;
    for (let i = 0; i < 16; i++) { const a = (i * 0.618) % 1, b = (((i * .377 + m * (f.g ? .06 : .8)) % 1) + 1) % 1; if (f.fx) x.fillRect(f.x + f.w * (1 - b), f.y + f.h * a, 34, 2.5); else if (f.fy) x.fillRect(f.x + f.w * a, f.y + f.h * (1 - b), 2.5, 34); else x.fillRect(f.x + f.w * a, f.y + f.h * (1 - b), 4, 4); }
  }
  // the ground, and what you shouldn't touch
  const G = M.GROUND; x.fillStyle = '#17332a'; x.fillRect(G.x, G.y, G.w, 400); x.fillStyle = '#4fae74'; x.fillRect(G.x, G.y, G.w, 12);
  for (const l of M.LAVA) if (see(l.x, l.x + l.w, l.y - 20, l.y + l.h)) {
    const top = l.c === 'lava' ? '#ffb04d' : '#b8ff6a', deep = x.createLinearGradient(0, l.y, 0, l.y + 90); deep.addColorStop(0, l.c === 'lava' ? '#ff6a2b' : '#5fc93a'); deep.addColorStop(1, l.c === 'lava' ? '#8a1c10' : '#1d5a24');
    const a = Math.max(l.x, cx - 20), b = Math.min(l.x + l.w, cx + w + 20), up = i => l.y + Math.sin(i / 46 + (still ? 0 : t * 2)) * 5; x.beginPath(); x.moveTo(a, l.y + l.h); for (let i = a; i < b; i += 16) x.lineTo(i, up(i)); x.lineTo(b, up(b)); x.lineTo(b, l.y + l.h); x.fillStyle = deep; x.fill(); x.strokeStyle = top; x.lineWidth = 4; x.beginPath(); for (let i = a; i < b; i += 16) x.lineTo(i, up(i)); x.stroke();
    if (!still) { x.fillStyle = top; for (let i = 0; i < 40; i++) { const bx = l.x + (i * 379) % l.w, k = (t * .35 + i * .27) % 1; if (bx > a && bx < b) { x.globalAlpha = 1 - k; x.fillRect(bx, l.y - k * 90, 4, 4); } } x.globalAlpha = 1; }
  }
  for (const s of M.WALLS) if (see(s.x, s.x + s.w, s.y, s.y + s.h)) { x.fillStyle = '#2a1f52'; pill(s.x, s.y, s.w, s.h, 7); x.fill(); x.fillStyle = '#4b3a86'; for (let y = Math.max(s.y + 12, Math.floor((cy - 40) / 34) * 34 + s.y % 34); y < Math.min(s.y + s.h - 14, cy + h + 40); y += 34) x.fillRect(s.x + 6, y, s.w - 12, 5); }

  for (const p of M.PLATFORMS) {
    if (p.ground) continue; const [px, py] = M.spot(p, t); if (!see(px, px + p.w, py, py + 30)) continue;
    const here = M.there(p, t, me), fell = p.crumble && me.fell.get(p), [body, edge] = p.obby === undefined ? ['#17332a', '#4fae74'] : SKIN[p.obby]; x.save();
    if (!here) x.globalAlpha = .13; else if (p.gone) x.globalAlpha = 1 - .55 * M.fading(p, t); const shake = fell && here && !still ? Math.sin(now / 18) * 2.5 : 0;
    x.fillStyle = body; pill(px + shake, py, p.w, 26, 9); x.fill(); x.fillStyle = p.ice ? '#d8f6ff' : p.finish ? '#ffd95a' : edge; pill(px + shake, py, p.w, 11, 6); x.fill();
    if (p.crumble) { x.strokeStyle = body; x.lineWidth = 2.5; x.beginPath(); for (let i = 18; i < p.w - 8; i += 22) { x.moveTo(px + i + shake, py); x.lineTo(px + i - 5 + shake, py + 11); } x.stroke(); }
    if (p.belt) { x.fillStyle = body; const d = Math.sign(p.belt), o = still ? 0 : ((t * p.belt) % 30 + 30) % 30; for (let i = o; i < p.w - 10; i += 30) { x.beginPath(); x.moveTo(px + i, py + 2); x.lineTo(px + i + 7 * d, py + 5.5); x.lineTo(px + i, py + 9); x.fill(); } }
    if (p.cp || p.finish) { const on = p.finish || me.run?.o === p.obby && me.run.cp >= p.cp || me.back?.[0] === p.x + p.w / 2 && me.back[1] === p.y - 1, fx = px + p.w / 2 + p.w * .3; x.fillStyle = '#e8ecea'; x.fillRect(fx, py - 58, 4, 58); x.fillStyle = p.finish ? '#ffd95a' : on ? '#7fe39a' : '#8a9a94'; const f = still ? 0 : Math.sin(now / 200) * 3; x.beginPath(); x.moveTo(fx + 4, py - 58); x.lineTo(fx + 36, py - 48 + f); x.lineTo(fx + 4, py - 36); x.fill(); if (p.finish) { x.fillStyle = '#ffd95a'; x.font = `800 15px ${font}`; x.fillText('FINISH', px + p.w / 2, py - 108); } }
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
    if (on) { x.fillStyle = '#ff3b5c55'; tall ? x.fillRect(l.x - 7, l.y, l.w + 14, l.h) : x.fillRect(l.x, l.y - 7, l.w, l.h + 14); x.fillStyle = '#ff5a75'; x.fillRect(l.x, l.y, l.w, l.h); x.fillStyle = '#fff'; tall ? x.fillRect(l.x + l.w / 2 - 1.5, l.y, 3, l.h) : x.fillRect(l.x, l.y + l.h / 2 - 1.5, l.w, 3); }
    else if (M.warning(l, t)) { x.fillStyle = '#ff5a7599'; tall ? x.fillRect(l.x + l.w / 2 - 1, l.y, 2, l.h) : x.fillRect(l.x, l.y + l.h / 2 - 1, l.w, 2); }
  }
  for (const s of M.SAWS) { const [sx, sy] = M.spot(s, t); if (!see(sx - 40, sx + 40, sy - 40, sy + 40)) continue; x.save(); x.translate(sx, sy); x.rotate(t * 7); x.fillStyle = '#d5dde4'; x.beginPath(); for (let i = 0; i < 20; i++) { const r = i % 2 ? s.r + 5 : s.r - 3; x.lineTo(Math.cos(i * Math.PI / 10) * r, Math.sin(i * Math.PI / 10) * r); } x.fill(); x.fillStyle = '#5a6672'; x.beginPath(); x.arc(0, 0, s.r * .35, 0, 7); x.fill(); x.restore(); }
  for (const s of M.BARS) if (see(s.x - 120, s.x + 120, s.y - 120, s.y + 120)) { const a = t / s.per * Math.PI * 2; for (let r = 14; r <= s.len; r += 11) { x.fillStyle = r / 11 % 2 < 1 ? '#ff7a3c' : '#ffc14d'; x.beginPath(); x.arc(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, 8, 0, 7); x.fill(); } x.fillStyle = '#3a2620'; x.beginPath(); x.arc(s.x, s.y, 10, 0, 7); x.fill(); }
  // portals, coins, gates and signs
  for (const p of M.PORTALS) if (see(p.x - 60, p.x + 60, p.y - 120, p.y)) { x.lineWidth = 6; x.strokeStyle = p.c; x.fillStyle = p.c + '44'; x.beginPath(); x.ellipse(p.x, p.y - 42, 24 + (still ? 0 : Math.sin(now / 250) * 2), 42, 0, 0, 7); x.fill(); x.stroke(); sign(p.n, p.x, p.y - 104, p.c); }
  for (const c of M.COINS) if (see(c.x, c.x, c.y, c.y) && !(t - me.coins.get(c) < M.COIN_BACK)) { const k = still ? 1 : Math.abs(Math.cos(now / 320 + c.x / 60)); x.fillStyle = '#ffd95a'; x.beginPath(); x.ellipse(c.x, c.y, Math.max(2, 9 * k), 9, 0, 0, 7); x.fill(); x.fillStyle = '#c9962a'; x.beginPath(); x.ellipse(c.x, c.y, Math.max(1, 4.5 * k), 5, 0, 0, 7); x.fill(); }
  function sign(s, sx, sy, col) { x.font = `800 15px ${font}`; const tw = x.measureText(s).width + 22; x.fillStyle = '#0b1814d9'; pill(sx - tw / 2, sy - 14, tw, 28, 9); x.fill(); x.fillStyle = col; x.fillText(s, sx, sy + 1); }
  for (const o of M.OBBIES) { const [gx, gy] = o.gate; if (!see(gx - 120, gx + 120, gy - 170, gy)) continue; x.fillStyle = o.color; x.fillRect(gx - 40, gy - 116, 7, 116); x.fillRect(gx + 33, gy - 116, 7, 116); x.fillRect(gx - 40, gy - 122, 80, 10); x.globalAlpha = .16; x.fillRect(gx - 33, gy - 112, 66, 112); x.globalAlpha = 1; sign(o.name, gx, gy - 142, o.color); }
  for (const [sx, s, col] of [[4560, '← Lava Run', '#ff8a4d'], [5150, 'Sky Tower →', '#b69cff'], [6240, 'Laser Lab: portal →', '#5fe0d2'], [3560, '← Lava Run', '#ff8a4d']]) if (see(sx - 100, sx + 100, M.FLOOR - 80, M.FLOOR)) { x.fillStyle = '#6b5136'; x.fillRect(sx - 3, M.FLOOR - 52, 6, 52); sign(s, sx, M.FLOOR - 62, col); }
  // best times of the people who are here now
  const bx = 4860, by = M.FLOOR - 236; if (see(bx - 260, bx + 260, by - 20, M.FLOOR)) {
    x.fillStyle = '#6b5136'; x.fillRect(bx - 210, by + 100, 9, 136); x.fillRect(bx + 201, by + 100, 9, 136); x.fillStyle = '#0f221dee'; pill(bx - 235, by, 470, 122, 14); x.fill(); x.lineWidth = 3; x.strokeStyle = '#6b5136'; x.stroke();
    x.fillStyle = '#f4f2e8'; x.font = `800 14px ${font}`; x.fillText('Best times of everyone here', bx, by + 17);
    M.OBBIES.forEach((o, i) => { const ox = bx + (i - 1) * 154; x.fillStyle = o.color; x.font = `800 13px ${font}`; x.fillText(o.name, ox, by + 41); x.font = `600 12px ${font}`; if (!boards[i].length) { x.fillStyle = '#a9beb6'; x.fillText('No times yet', ox, by + 62); } boards[i].forEach(([u, v], k) => { x.fillStyle = k ? '#d5dedb' : '#ffd95a'; const n = [...name(u)]; x.fillText(`${n.length > 12 ? n.slice(0, 11).join('') + '…' : n.join('')} ${clock(v)}`, ox, by + 62 + k * 20, 148); }); });
  }
}
