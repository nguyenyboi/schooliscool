// The 2D world the owner can teleport everyone to: one place, no levels, just running around and talking.
// Your own movement runs here. It's written down 10 times a second and sent in small batches, which the others play back.
// The free server passes on about 100 messages a second in total, and each one counts once per player, so with more players the batches get longer.
import { $, el } from './util.js';
import { realName } from './people.js';
import { KINDS, kindOf, picOf } from './looks.js';

const W = 3200, H = 1000, FLOOR = 880, TICK = 1 / 60, NOTE = 100;
const PLATFORMS = [[180, 740, 220], [470, 620, 180], [740, 500, 160], [430, 390, 180], [980, 700, 260], [1330, 580, 160], [1120, 420, 200], [1560, 460, 240], [1500, 720, 160], [1880, 640, 200], [2160, 520, 180], [1930, 370, 160], [2230, 270, 220], [2430, 700, 240], [2740, 570, 180], [2560, 420, 160], [2880, 400, 200], [760, 250, 200], [1400, 260, 160]]; // x, y, width
const PADS = [[620, FLOOR], [1760, FLOOR], [2700, FLOOR]]; // these throw you up high
const MODES = { normal: {}, moon: { g: .35, jump: .85 }, speed: { run: 2.2 }, tiny: { size: .5 }, giant: { size: 2.2, jump: 1.15 }, freeze: { frozen: true } };
const NAMES = { normal: '', moon: 'Moon gravity', speed: 'Super speed', tiny: 'Everyone is tiny', giant: 'Everyone is giant', freeze: 'Everyone is frozen' };

// { rt, me, color, who(ids), note, onleave, powers } come from global.js.
export function openWorld(o) {
  const players = new Map(), unknown = new Set(), keys = new Set(), c = el('canvas'), x = c.getContext('2d'), top = el('div', { className: 'wtop' }), info = el('p', { className: 'winfo' });
  const button = (label, name, key) => { const b = el('button', { type: 'button', className: 'btn', textContent: label }); b.setAttribute('aria-label', name); const off = () => { keys.delete(key); b.classList.remove('down'); }; b.onpointerdown = e => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); b.classList.add('down'); press(key); }; b.onpointerup = b.onpointercancel = b.onlostpointercapture = off; b.oncontextmenu = e => e.preventDefault(); return b; };
  const pads = el('div', { className: 'wpads' }, el('div', {}, button('◀', 'Left', 'left'), button('▶', 'Right', 'right')), button('▲', 'Jump', 'jump'));
  const box = el('div', { id: 'world', tabIndex: -1 }, c, top, pads); box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '2D world');
  const parts = ['plog', 'pstate', 'pform'].map($), homes = parts.map(p => { const mark = document.createComment(''); p.before(mark); return mark; }); // the real chat moves in here and goes back after
  top.append(el('div', { className: 'whead' }, info, ...(o.powers ? [el('button', { type: 'button', className: 'btn', textContent: 'Powers', onclick: o.powers })] : []), el('button', { type: 'button', className: 'btn', textContent: 'Leave', onclick: () => close(true) })), ...parts);
  const rest = [...document.querySelectorAll('body > header, body > main, body > footer')]; rest.forEach(e => e.inert = true); document.body.append(box); box.focus(); $('plog').scrollTop = 1e6;
  let mode = 'normal', set = MODES.normal, until = 0, open = true, raf = 0, last = performance.now(), debt = 0, jumps = 0, batch = [], noted = 0, sent = 0, timer = 0, cam = null, live = false, sprung = 0;
  const me = { u: o.me, x: 300 + Math.random() * (W - 600), y: 120, vx: 0, vy: 0, face: 1, ground: false, n: 'You', tags: [], say: null, q: [] }; players.set(o.me, me); unknown.add(o.me);
  const size = () => 44 * (set.size || 1);

  // ---- controls ----
  const KEY = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'jump', w: 'jump', ' ': 'jump' }, key = e => KEY[e.key] || KEY[e.key.toLowerCase()];
  function press(k) { if (k === 'jump' && !keys.has(k)) jump(); keys.add(k); }
  function jump() { if (set.frozen || jumps > 1) return; jumps++; me.vy = -760 * (set.jump || 1); me.ground = false; } // twice in the air
  const typing = e => e.target.closest?.('input,textarea,select,dialog') || e.ctrlKey || e.metaKey || e.altKey;
  const down = e => {
    if (document.querySelector('dialog[open]')) return; if (e.key === 'Escape' && e.target === $('pin')) return box.focus();
    if (typing(e)) return; const k = key(e); if (k && !(e.key === ' ' && e.target.closest('button'))) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) press(k); } else if (e.key === 'Enter' && !e.target.closest('button,a')) { e.preventDefault(); $('pin').focus(); }
  }, up = e => { const k = key(e); if (k) keys.delete(k); }, still = () => keys.clear();
  addEventListener('keydown', down, true); addEventListener('keyup', up); addEventListener('blur', still); $('pin').addEventListener('focus', still); c.onpointerdown = () => box.focus();

  // ---- you ----
  function step() {
    const dir = set.frozen ? 0 : (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0), half = size() / 2, was = me.y; if (dir) me.face = dir;
    me.vx += (dir * 330 * (set.run || 1) - me.vx) * (me.ground ? .25 : .12); if (Math.abs(me.vx) < 2) me.vx = 0;
    me.vy = Math.min(1100, me.vy + 1900 * (set.g || 1) * TICK); me.x = Math.max(half, Math.min(W - half, me.x + me.vx * TICK)); me.y += me.vy * TICK; me.ground = false;
    if (me.vy >= 0) for (const [px, py, w] of [...PLATFORMS, [0, FLOOR, W]]) if (was <= py + .01 && me.y >= py && me.x > px - half * .6 && me.x < px + w + half * .6) { me.y = py; me.vy = 0; me.ground = true; jumps = 0; break; } // solid from above only
    if (me.ground) for (const [px, py] of PADS) if (me.y === py && Math.abs(me.x - px) < 45 && !set.frozen) { me.vy = -1350 * (set.g ? .7 : 1); me.ground = false; jumps = 1; sprung = performance.now(); }
  }
  function record(now) {
    if (now - noted < NOTE) return; noted = now; const p = [Math.round(me.x), Math.round(me.y)], l = me.l;
    if (l && l[0] === p[0] && l[1] === p[1] && !batch.length) return; me.l = p; batch.push(...p); if (batch.length > 160) batch.splice(0, batch.length - 160); flush();
  }
  const gap = () => Math.min(8000, Math.max(200, players.size ** 2 * 14));
  function flush() {
    if (timer || !live) return; const wait = sent + gap() - Date.now();
    timer = setTimeout(() => { timer = 0; if (!open || !batch.length) return; sent = Date.now(); chan.send({ type: 'broadcast', event: 'go', payload: { u: o.me, p: batch } }); batch = []; }, Math.max(0, wait));
  }
  const hello = spread => setTimeout(() => { if (open && !batch.length) { batch.push(Math.round(me.x), Math.round(me.y)); flush(); } }, Math.random() * spread);

  // ---- everyone else ----
  const chan = o.rt.channel('world:main', { config: { private: true, presence: { key: o.me } } });
  chan.on('broadcast', { event: 'go' }, ({ payload }) => {
    const { u, p } = payload || {}; if (typeof u !== 'string' || u === o.me || !Array.isArray(p) || p.length > 200 || p.some(n => !Number.isFinite(n))) return;
    let q = players.get(u); if (!q) { if (!online.has(u) || players.size > 150) return; q = { u, x: p[0], y: p[1], face: 1, n: '…', tags: [], say: null, q: [] }; players.set(u, q); unknown.add(u); names(); }
    for (let i = 0; i + 1 < p.length; i += 2) q.q.push([Math.max(0, Math.min(W, p[i])), Math.max(-2000, Math.min(H, p[i + 1]))]);
    if (q.q.length > 100) q.q.splice(0, q.q.length - 20);
  });
  const online = new Set(); let asked = 0;
  chan.on('presence', { event: 'sync' }, () => {
    const now = Object.keys(chan.presenceState()), fresh = now.some(u => u !== o.me && !online.has(u)); online.clear(); now.forEach(u => online.add(u));
    for (const u of players.keys()) if (u !== o.me && !online.has(u)) players.delete(u); if (fresh) hello(1000 + online.size * 100); count();
  });
  chan.subscribe(s => { if (!open) return; live = s === 'SUBSCRIBED'; if (live) { chan.track({}); hello(100); names(); } count(); });
  const names = () => { clearTimeout(asked); asked = setTimeout(async () => { const ids = [...unknown]; if (!ids.length || !open) return; unknown.clear(); try { for (const w of await o.who(ids)) { const p = players.get(w.u); if (p) { p.n = realName(w.n) ? w.n : 'Someone'; p.role = w.r; p.tag = w.g; p.look = w.s; } } } catch { ids.forEach(u => unknown.add(u)); if (open) setTimeout(names, 5000); } }, 300); };
  function replay(p, dt) {
    if (!p.q.length) { p.t = 0; return; } const speed = Math.max(1, p.q.length * NOTE / 1000 / (gap() / 1000 + .4)); p.t = (p.t || 0) + dt * speed * 1000; // catches up if it falls behind
    while (p.q.length && p.t >= NOTE) { [p.x, p.y] = p.q.shift(); p.t -= NOTE; p.from = null; }
    if (p.q.length) { const [tx, ty] = p.q[0]; p.from ??= [p.x, p.y]; if (tx !== p.from[0]) p.face = tx > p.from[0] ? 1 : -1; const k = p.t / NOTE; p.x = p.from[0] + (tx - p.from[0]) * k; p.y = p.from[1] + (ty - p.from[1]) * k; }
  }

  // ---- drawing ----
  const DPR = Math.min(2, devicePixelRatio || 1); let vw = 0, vh = 0; const fit = () => { vw = innerWidth; vh = innerHeight; c.width = vw * DPR; c.height = vh * DPR; }; fit(); addEventListener('resize', fit);
  const stars = Array.from({ length: 70 }, (_, i) => [(i * 7919) % 1000 / 1000, (i * 104729) % 700 / 1000, 1 + i % 3 * .6]), font = "Figtree, system-ui, sans-serif";
  const pill = (px, py, w, h, r) => { x.beginPath(); x.roundRect(px, py, w, h, r); };
  function draw(now) {
    const z = Math.max(.55, Math.min(1.15, Math.min(vw / 620, vh / 700))), w = vw / z, h = vh / z, tx = Math.max(0, Math.min(W - w, me.x - w / 2)), ty = Math.min(H - h, me.y - h * .62); cam ??= [tx, ty]; cam[0] += (tx - cam[0]) * .14; cam[1] += (ty - cam[1]) * .14; const cx = w > W ? (W - w) / 2 : cam[0], cy = cam[1];
    x.setTransform(DPR, 0, 0, DPR, 0, 0); const sky = x.createLinearGradient(0, 0, 0, vh); sky.addColorStop(0, '#101c3d'); sky.addColorStop(.6, '#2c4a78'); sky.addColorStop(1, '#6b7fae'); x.fillStyle = sky; x.fillRect(0, 0, vw, vh);
    x.fillStyle = '#fff'; for (const [sx, sy, r] of stars) { x.globalAlpha = .35 + .3 * Math.sin(now / 900 + sx * 40); x.fillRect(sx * vw, sy * vh, r, r); } x.globalAlpha = 1;
    x.setTransform(DPR * z, 0, 0, DPR * z, 0, 0);
    for (const [far, col, base, amp] of [[.25, '#26406b', 330, 70], [.5, '#1f4a5c', 210, 50]]) { x.fillStyle = col; x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= w + 40; i += 40) x.lineTo(i, H - cy * far - base - 330 * (1 - far) + Math.sin((i + cx * far) / 190) * amp + Math.sin((i + cx * far) / 77) * amp * .3 - H * (far ? 0 : 1) + (h - 700) * .5); x.lineTo(w + 40, h); x.fill(); }
    x.translate(-cx, -cy);
    x.fillStyle = '#17332a'; x.fillRect(cx - 5, FLOOR, w + 10, 2000); x.fillStyle = '#4fae74'; x.fillRect(cx - 5, FLOOR, w + 10, 12);
    for (const [px, py, pw] of PLATFORMS) { x.fillStyle = '#17332a'; pill(px, py, pw, 26, 9); x.fill(); x.fillStyle = '#4fae74'; pill(px, py, pw, 11, 6); x.fill(); }
    for (const [px, py] of PADS) { x.fillStyle = '#ff9ab3'; const up = now - sprung < 180 && Math.abs(me.x - px) < 200 ? 16 : 0; pill(px - 45, py - 12 - up, 90, 12, 6); x.fill(); x.fillStyle = '#a34a63'; x.fillRect(px - 30, py - up, 60, up); }
    const all = [...players.values()].filter(p => p !== me); all.push(me); const s = size();
    for (const p of all) {
      const bob = Math.sin(now / 260 + p.x / 30) * 1.2; x.fillStyle = o.color(p.u); pill(p.x - s / 2, p.y - s + bob, s, s - bob, s * .32); x.fill(); if (p === me) { x.lineWidth = 2.5; x.strokeStyle = '#fff'; x.stroke(); }
      x.fillStyle = '#10211c'; for (const e of [-.13, .17]) { x.beginPath(); x.ellipse(p.x + (e * s + .1 * s) * (p.face || 1) - (p.face > 0 ? .02 * s : -.02 * s), p.y - s * .6 + bob, s * .065, s * .11, 0, 0, 7); x.fill(); }
    }
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#10211c'; x.font = `${Math.round(s * .4)}px ${font}`; for (const p of all) { const pic = picOf(p.look); if (pic) x.fillText(pic, p.x, p.y - s * .22); }
    for (const p of all) { // names and bubbles over everything
      let y = p.y - s - 16; x.font = `700 14px ${font}`; const t = [p.role === 'owner' ? ['OWNER', '#ffd95a'] : p.role === 'mod' ? ['MOD', '#9fd0ff'] : null, p.tag ? [p.tag, KINDS[kindOf(p.look)][1]] : null].filter(Boolean), nw = x.measureText(p.n).width; x.fillStyle = '#0009'; pill(p.x - nw / 2 - 7, y - 11, nw + 14, 21, 8); x.fill(); x.fillStyle = '#fff'; x.fillText(p.n, p.x, y);
      if (t.length) { y -= 21; x.font = `800 11px ${font}`; const ws = t.map(([k]) => x.measureText(k).width + 14); let q = p.x - (ws.reduce((a, b) => a + b) + 4 * (t.length - 1)) / 2; t.forEach(([k, col], i) => { x.fillStyle = col; pill(q, y - 8, ws[i], 16, 8); x.fill(); x.fillStyle = '#10211c'; x.fillText(k, q + ws[i] / 2, y + .5); q += ws[i] + 4; }); }
      if (p.say && now < p.say.end) { x.font = `600 15px ${font}`; const bw = Math.max(...p.say.lines.map(l => x.measureText(l).width)) + 22, bh = p.say.lines.length * 19 + 14, by = y - 18 - bh; x.fillStyle = '#fff'; pill(p.x - bw / 2, by, bw, bh, 12); x.fill(); x.beginPath(); x.moveTo(p.x - 6, by + bh - 1); x.lineTo(p.x + 6, by + bh - 1); x.lineTo(p.x, by + bh + 7); x.fill(); x.fillStyle = '#10211c'; p.say.lines.forEach((l, i) => x.fillText(l, p.x, by + 17 + i * 19)); }
    }
  }
  function frame(now) {
    if (!open) return; raf = requestAnimationFrame(frame); const dt = Math.min(.1, (now - last) / 1000); last = now; for (debt += dt; debt >= TICK; debt -= TICK) step();
    record(now); for (const p of players.values()) if (p !== me) replay(p, dt); draw(now);
  }
  const count = () => { const left = Math.max(0, Math.ceil((until - o.now()) / 60000)); info.textContent = [live ? `${Math.max(1, online.size)} here` : 'Connecting…', NAMES[mode], until && left < 100 ? `${left} min left` : ''].filter(Boolean).join(' · '); }, clock = setInterval(count, 10000);
  function close(byMe) {
    if (!open) return; open = false; cancelAnimationFrame(raf); clearInterval(clock); clearTimeout(timer); clearTimeout(asked); o.rt.removeChannel(chan); removeEventListener('keydown', down, true); removeEventListener('keyup', up); removeEventListener('blur', still); removeEventListener('resize', fit); $('pin').removeEventListener('focus', still);
    parts.forEach((p, i) => homes[i].replaceWith(p)); rest.forEach(e => e.inert = false); box.remove(); $('plog').scrollTop = 1e6; o.onleave(byMe);
  }
  raf = requestAnimationFrame(frame);
  return {
    close, at: () => `${Math.round(me.x)},${Math.max(0, Math.round(me.y))}`,
    update(w) { mode = MODES[w.mode] ? w.mode : 'normal'; set = MODES[mode]; until = w.until; count(); },
    rename(u) { if (players.has(u)) { unknown.add(u); names(); } },
    act({ k, at, u }) { if (k === 'launch') { me.vy = -1700; me.ground = false; jumps = 1; } else if (k === 'bring' && u !== o.me && /^\d+,\d+$/.test(at)) { const [ax, ay] = at.split(',').map(Number); me.x = Math.max(30, Math.min(W - 30, ax + Math.random() * 160 - 80)); me.y = Math.min(FLOOR, ay) - 60; me.vx = me.vy = 0; } },
    say(u, t) {
      const p = players.get(u); if (!p) return; x.font = `600 15px ${font}`; const lines = ['']; const long = [...t].length > 120 ? [...t].slice(0, 118).join('') + '…' : t;
      for (let w of long.split(' ')) { while (x.measureText(w).width > 230) { let n = w.length; while (n > 1 && x.measureText(w.slice(0, n)).width > 230) n--; lines.push(w.slice(0, n)); w = w.slice(n); } const l = lines.at(-1); if (l && x.measureText(`${l} ${w}`).width > 230) lines.push(w); else lines[lines.length - 1] = l ? `${l} ${w}` : w; }
      p.say = { lines: lines.filter(Boolean).slice(0, 6), end: performance.now() + 4000 + t.length * 50 };
    },
  };
}
