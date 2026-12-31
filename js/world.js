// The 2D world the owner can teleport everyone to: a plaza to hang out in, and three obbies around it. The map and the movement are in worldmap.js.
// Your own movement runs here. It's written down 10 times a second and sent in small batches, which the others play back.
// The free server passes on about 100 messages a second in total, and each one counts once per player, so with more players the batches get longer.
import { $, el, store, emit, calm } from './util.js';
import { realName } from './people.js';
import { KINDS, kindOf, picOf } from './looks.js';
import * as M from './worldmap.js';
import { person, scenery } from './worldart.js';
const { W, H, FLOOR, TICK } = M;

const NOTE = 100, SPOTS = ['👋', '😂', '😎', '😡', '❤️', 'GG'];
const OB = M.OBBIES, fair = v => Number.isFinite(v) && v > 3 && v < 3600, clockText = v => `${Math.floor(v / 60)}:${(v % 60).toFixed(1).padStart(4, '0')}`;
const MODES = { normal: {}, moon: { g: .35, jump: .85 }, speed: { run: 2.2 }, tiny: { size: .5 }, giant: { size: 2.2, jump: 1.15 }, freeze: { frozen: true } };
const NAMES = { normal: '', moon: 'Moon gravity', speed: 'Super speed', tiny: 'Everyone is tiny', giant: 'Everyone is giant', freeze: 'Everyone is frozen' };

// { rt, me, color, who(ids), note, onleave, powers } come from global.js.
export function openWorld(o) {
  const players = new Map(), unknown = new Set(), keys = new Set(), c = el('canvas'), x = c.getContext('2d'), top = el('div', { className: 'wtop' }), info = el('p', { className: 'winfo' });
  const button = (label, name, key) => { const b = el('button', { type: 'button', className: 'btn', textContent: label }); b.setAttribute('aria-label', name); const off = () => { keys.delete(key); b.classList.remove('down'); }; b.onpointerdown = e => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); b.classList.add('down'); press(key); }; b.onpointerup = b.onpointercancel = b.onlostpointercapture = off; b.oncontextmenu = e => e.preventDefault(); return b; };
  const pads = el('div', { className: 'wpads' }, el('div', {}, button('◀', 'Left', 'left'), button('▶', 'Right', 'right')), el('div', {}, button('»', 'Dash', 'dash'), button('▲', 'Jump', 'jump')));
  const tool = (text, name, f) => { const b = el('button', { type: 'button', className: 'btn', textContent: text, title: name, onclick: () => { f(); box.focus(); } }); b.setAttribute('aria-label', name); return b; };
  const faces = el('div', { className: 'wfaces', hidden: true }, ...SPOTS.map((t, i) => tool(t, `Show ${t}`, () => { faces.hidden = true; emote(i); })));
  const tools = el('div', { className: 'wtools' }, faces, el('div', {}, tool('😀', 'Emotes (1 to 6)', () => faces.hidden = !faces.hidden), tool('↺', 'Back to the checkpoint (R)', () => again()), tool('⌂', 'Back to the plaza (H)', () => home())));
  const box = el('div', { id: 'world', tabIndex: -1 }, c, top, tools, pads); box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '2D world');
  const parts = ['plog', 'pstate', 'pform'].map($), homes = parts.map(p => { const mark = document.createComment(''); p.before(mark); return mark; }); // the real chat moves in here and goes back after
  // The chat can be folded away. New messages still pop up over people's heads, and the button counts them.
  const fold = el('button', { type: 'button', className: 'btn', onclick: () => { folded(!top.classList.contains('folded')); box.focus(); } }); let missed = 0;
  const folded = v => { top.classList.toggle('folded', v); store.set('worldchat', !v); missed = 0; label(); if (!v) $('plog').scrollTop = 1e6; }, label = () => { const v = top.classList.contains('folded'); fold.textContent = v ? `Show chat${missed ? ` (${missed})` : ''}` : 'Hide chat'; fold.setAttribute('aria-expanded', !v); };
  top.append(el('div', { className: 'whead' }, info, fold, ...(o.powers ? [el('button', { type: 'button', className: 'btn', textContent: 'Powers', onclick: o.powers })] : []), el('button', { type: 'button', className: 'btn', textContent: 'Leave', onclick: () => close(true) })), ...parts);
  const rest = [...document.querySelectorAll('body > header, body > main, body > footer')]; rest.forEach(e => e.inert = true); document.body.append(box); folded(!store.get('worldchat', true)); box.focus(); $('plog').scrollTop = 1e6;
  let mode = 'normal', set = MODES.normal, until = 0, open = true, raf = 0, last = performance.now(), debt = 0, batch = [], noted = 0, sent = 0, timer = 0, cam = null, live = false, sprung = [], boxed = 0, news = null, waved = 0;
  const best = (b => OB.map((_, i) => fair(b?.[i]) ? b[i] : 0))(store.get('obby', null)), found = store.get('coins', 0); let coins = Number.isFinite(found) ? found : 0, stars2 = [], boards = OB.map(() => []);
  const me = { ...M.newBody(...M.START()), u: o.me, n: 'You', tags: [], say: null, q: [] }; players.set(o.me, me); unknown.add(o.me);
  const size = () => 44 * (set.size || 1);

  // ---- controls ----
  const KEY = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'jump', w: 'jump', ' ': 'jump', Shift: 'dash', x: 'dash', ArrowDown: 'drop', s: 'drop' }, key = e => KEY[e.key] || KEY[e.key.toLowerCase()];
  function press(k) {
    if (!keys.has(k)) { if (k === 'jump') { if (M.jump(me, set)) puff(me.x, me.y, '#ffffff', 5); } else if (k === 'dash') { if (M.dash(me, set)) puff(me.x, me.y - size() / 2, o.color(o.me), 8); } else if (k === 'drop') M.drop(me); } keys.add(k);
  }
  const say2 = (t, col = '#ffd95a') => news = { t, col, end: performance.now() + 3200 };
  function again() { if (set.frozen) return; M.respawn(me, o.now() / 1000); if (me.run && !me.run.cp) me.run = null; cam = null; }
  function home() { if (set.frozen) return; me.back = me.run = null; again(); }
  function emote(i) { const now = Date.now(); if (now - waved < 1000) return; waved = now; me.mood = { t: SPOTS[i], end: performance.now() + 2500 }; if (live) chan.send({ type: 'broadcast', event: 'em', payload: { u: o.me, e: i } }); }
  const typing = e => e.target.closest?.('input,textarea,select,dialog') || e.ctrlKey || e.metaKey || e.altKey;
  const down = e => {
    if (document.querySelector('dialog[open]')) return; if (e.key === 'Escape' && e.target === $('pin')) return box.focus();
    if (typing(e)) return; if (!e.repeat && e.key.length === 1) { if (e.key.toLowerCase() === 'r') return again(); if (e.key.toLowerCase() === 'h') return home(); if (/[1-6]/.test(e.key)) return emote(e.key - 1); } const k = key(e); if (k && !(e.key === ' ' && e.target.closest('button'))) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) press(k); } else if (e.key === 'Enter' && !e.target.closest('button,a')) { e.preventDefault(); if (top.classList.contains('folded')) folded(false); $('pin').focus(); }
  }, up = e => { const k = key(e); if (k) keys.delete(k); }, still = () => keys.clear();
  addEventListener('keydown', down, true); addEventListener('keyup', up); addEventListener('blur', still); $('pin').addEventListener('focus', still); c.onpointerdown = () => box.focus();

  // ---- you ----
  const puff = (px, py, col, n) => { if (still3) return; for (let i = 0; i < n && stars2.length < 120; i++) stars2.push({ x: px, y: py, vx: (Math.random() - .5) * 260, vy: -Math.random() * 200, col, life: .5 }); };
  const still3 = calm.matches || !prefs.motion;
  function step(t) {
    const from = [me.x, me.y - size() / 2];
    for (const [what, a, b, ok] of M.step(me, keys, set, t)) {
      if (what === 'coin') { coins++; store.set('coins', coins); puff(...from, '#ffd95a', 4); }
      else if (what === 'die') { puff(...from, o.color(o.me), 18); cam = null; }
      else if (what === 'portal') cam = null; else if (what === 'pad') sprung = [a, performance.now()];
      else if (what === 'gate') say2(`${OB[a].name}: go!`, OB[a].color); else if (what === 'checkpoint') { say2(`Checkpoint ${a} of ${b}`, '#93eaae'); puff(...from, '#93eaae', 10); }
      else if (what === 'finish') {
        const record = ok && fair(b) && (!best[a] || b < best[a]); say2(!ok ? `You finished ${OB[a].name}! (No time: you skipped a part, or the world was changed)` : `${OB[a].name} in ${clockText(b)}${record ? '. New best!' : ''}`, OB[a].color); for (let i = 0; i < 3; i++) puff(me.x, me.y - 60, ['#ffd95a', '#ff9ab3', '#86ccff'][i], 14);
        if (ok) { emit('obby', { n: a }); if (record) { best[a] = Math.round(b * 10) / 10; store.set('obby', best); } if (live && fair(b)) { if (record) chan.track({ b: best }); chan.send({ type: 'broadcast', event: 'win', payload: { u: o.me, o: a, t: Math.round(b * 10) / 10 } }); } }
      }
    }
    if (me.vy > 150 && !set.frozen) for (const p of players.values()) if (p !== me && Math.abs(p.x - me.x) < size() * .75 && me.y > p.y - size() * 1.15 && me.y < p.y - size() * .55) { me.vy = -680; me.jumps = 1; me.dash = true; puff(me.x, me.y, '#ffffff', 5); break; } // bounce off someone's head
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
  chan.on('broadcast', { event: 'em' }, ({ payload }) => { const p = players.get(payload?.u); if (p && p !== me && SPOTS[payload.e]) p.mood = { t: SPOTS[payload.e], end: performance.now() + 2500 }; });
  chan.on('broadcast', { event: 'win' }, ({ payload }) => { const p = players.get(payload?.u), b = OB[payload?.o]; if (p && p !== me && b && fair(payload.t) && !(p.won > Date.now() - 4000)) { p.won = Date.now(); say2(`${p.n} finished ${b.name} in ${clockText(payload.t)}`, b.color); } });
  const known = new Map(), online = new Set(); let asked = 0;
  chan.on('presence', { event: 'sync' }, () => {
    const st = chan.presenceState(), now = Object.keys(st), fresh = now.some(u => u !== o.me && !online.has(u)); online.clear(); now.forEach(u => online.add(u));
    for (const u of players.keys()) if (u !== o.me && !online.has(u)) players.delete(u); if (fresh) hello(1000 + online.size * 100); count();
    boards = OB.map((_, i) => now.map(u => [u, u === o.me ? best[i] : st[u].at(-1)?.b?.[i]]).filter(([, v]) => fair(v)).sort((a, b) => a[1] - b[1]).slice(0, 3)); // the best times of whoever is here
    for (const [u] of boards.flat()) if (!players.has(u) && !known.has(u)) { known.set(u, '…'); unknown.add(u); names(); }
  });
  chan.subscribe(s => { if (!open) return; live = s === 'SUBSCRIBED'; if (live) { chan.track(best.some(Boolean) ? { b: best } : {}); hello(100); names(); } count(); });
  const names = () => { clearTimeout(asked); asked = setTimeout(async () => { const ids = [...unknown]; if (!ids.length || !open) return; unknown.clear(); try { for (const w of await o.who(ids)) { known.set(w.u, realName(w.n) ? w.n : 'Someone'); const p = players.get(w.u); if (p) { p.n = realName(w.n) ? w.n : 'Someone'; p.role = w.r; p.tag = w.g; p.look = w.s; } } } catch { ids.forEach(u => unknown.add(u)); if (open) setTimeout(names, 5000); } }, 300); };
  function replay(p, dt) {
    if (!p.q.length) { p.t = 0; return; } const speed = Math.max(1, p.q.length * NOTE / 1000 / (gap() / 1000 + .4)); p.t = (p.t || 0) + dt * speed * 1000; // catches up if it falls behind
    while (p.q.length && p.t >= NOTE) { [p.x, p.y] = p.q.shift(); p.t -= NOTE; p.from = null; }
    if (p.q.length) { const [tx, ty] = p.q[0]; p.from ??= [p.x, p.y]; if (tx !== p.from[0]) p.face = tx > p.from[0] ? 1 : -1; const k = p.t / NOTE; p.x = p.from[0] + (tx - p.from[0]) * k; p.y = p.from[1] + (ty - p.from[1]) * k; }
  }

  // ---- drawing ----
  const DPR = Math.min(2, devicePixelRatio || 1); let vw = 0, vh = 0; const fit = () => { vw = box.clientWidth; vh = box.clientHeight; if (c.width !== Math.round(vw * DPR) || c.height !== Math.round(vh * DPR)) { c.width = Math.round(vw * DPR); c.height = Math.round(vh * DPR); } }; fit(); const sizes = new ResizeObserver(() => { fit(); boxed = 0; }); sizes.observe(box); sizes.observe(top);
  let low = 60, side = 0; const began = performance.now(), touch = matchMedia('(pointer:coarse)').matches || /phone|tablet/.test(document.documentElement.dataset.screen || '');
  const stars = Array.from({ length: 70 }, (_, i) => [(i * 7919) % 1000 / 1000, (i * 104729) % 700 / 1000, 1 + i % 3 * .6]), font = "Figtree, system-ui, sans-serif";
  const pill = (px, py, w, h, r) => { x.beginPath(); x.roundRect(px, py, w, h, r); };
  let ahead = 0;
  function draw(now, dt) {
    const z = Math.max(.55, Math.min(1.15, Math.min(vw / 620, vh / 700))), w = vw / z, h = vh / z, tx = Math.max(0, Math.min(W - w, me.x + ahead - w / 2)), low2 = touch && vh > 480 ? 112 : 0, ty = Math.min(H - h + low2 / z, me.y - (low + (vh - low - low2) * .62) / z); // you stay in the part that the chat and the buttons leave free
     cam ??= [tx, ty]; ahead += (Math.max(-1, Math.min(1, me.vx / 420)) * Math.min(90, w * .1) - ahead) * (1 - Math.exp(-dt * 2.2)); cam[0] += (tx - cam[0]) * (1 - Math.exp(-dt * 9)); cam[1] += (ty - cam[1]) * (1 - Math.exp(-dt * 9)); const cx = w > W ? (W - w) / 2 : cam[0], cy = cam[1];
    scenery(x, { now, t: o.now() / 1000 - 2 * TICK, vw, vh, DPR, z, w, h, cx, cy, me, sprung, boards, name: u => u === o.me ? me.n : players.get(u)?.n || known.get(u) || '…', stars, pill, font });
    const dt2 = dt; stars2 = stars2.filter(p => (p.life -= dt2) > 0); for (const p of stars2) { p.vy += 500 * dt2; p.x += p.vx * dt2; p.y += p.vy * dt2; x.globalAlpha = Math.min(1, p.life * 3); x.fillStyle = p.col; x.beginPath(); x.arc(p.x, p.y, 1.5 + 3.5 * Math.min(1, p.life * 2), 0, 7); x.fill(); } x.globalAlpha = 1;
    const all = [...players.values()].filter(p => p !== me); all.push(me); const s = size();
    for (const p of all) person(x, p, { s, now, dt, col: o.color(p.u), mine: p === me, pic: picOf(p.look), font, pill }); x.textAlign = 'center'; x.textBaseline = 'middle';
    for (const p of all) { // names and bubbles over everything
      let y = p.y - s - 16; x.font = `700 14px ${font}`; const t = [p.role === 'owner' ? ['OWNER', '#ffd95a'] : p.role === 'mod' ? ['MOD', '#9fd0ff'] : null, p.tag ? [p.tag, KINDS[kindOf(p.look)][1]] : null].filter(Boolean), nw = x.measureText(p.n).width; x.fillStyle = '#0009'; pill(p.x - nw / 2 - 7, y - 11, nw + 14, 21, 8); x.fill(); x.fillStyle = '#fff'; x.fillText(p.n, p.x, y);
      if (t.length) { y -= 21; x.font = `800 11px ${font}`; const ws = t.map(([k]) => x.measureText(k).width + 14); let q = p.x - (ws.reduce((a, b) => a + b) + 4 * (t.length - 1)) / 2; t.forEach(([k, col], i) => { x.fillStyle = col; pill(q, y - 8, ws[i], 16, 8); x.fill(); x.fillStyle = '#10211c'; x.fillText(k, q + ws[i] / 2, y + .5); q += ws[i] + 4; }); }
      if (p.mood && now < p.mood.end) { x.font = `800 30px ${font}`; x.fillStyle = '#ffd95a'; x.fillText(p.mood.t, p.x, y - 32 - Math.abs(Math.sin(now / 160)) * 8); }
      if (p.say && now < p.say.end) { x.font = `600 15px ${font}`; const bw = Math.max(...p.say.lines.map(l => x.measureText(l).width)) + 22, bh = p.say.lines.length * 19 + 14, by = y - 18 - bh; x.fillStyle = '#fff'; pill(p.x - bw / 2, by, bw, bh, 12); x.fill(); x.beginPath(); x.moveTo(p.x - 6, by + bh - 1); x.lineTo(p.x + 6, by + bh - 1); x.lineTo(p.x, by + bh + 7); x.fill(); x.fillStyle = '#10211c'; p.say.lines.forEach((l, i) => x.fillText(l, p.x, by + 17 + i * 19)); }
    }
    // on the glass: the time of your run, coins, and news
    x.setTransform(DPR, 0, 0, DPR, 0, 0); if (now - boxed > 500) { boxed = now; ({ bottom: low, left: side } = top.getBoundingClientRect()); } const line = (t, yy, col, f) => { x.font = f; const tw = Math.min(vw - 24, x.measureText(t).width + 26); x.fillStyle = '#0b1814d9'; pill(vw / 2 - tw / 2, yy, tw, 30, 15); x.fill(); x.fillStyle = col; x.fillText(t, vw / 2, yy + 16, vw - 40); };
    const run = me.run, under = low + (run ? 46 : 10); if (run) line(`${OB[run.o].name}  ${clockText(Math.max(0, o.now() / 1000 - run.t0))}  ·  ${run.cp}/${OB[run.o].at.length}${run.odd ? '  ·  no time' : best[run.o] ? `  ·  best ${clockText(best[run.o])}` : ''}`, low + 10, OB[run.o].color, `700 15px ${font}`);
    // coins: the top left corner, or the bottom left one where the chat takes the whole width
    x.font = `800 16px ${font}`; const cw = x.measureText(coins).width + 46, cyy = side > cw + 20 ? 12 : vh - (touch ? 142 : 44); x.fillStyle = '#0b1814d9'; pill(12, cyy, cw, 32, 16); x.fill(); x.fillStyle = '#ffd95a'; x.beginPath(); x.arc(29, cyy + 16, 9, 0, 7); x.fill(); x.textAlign = 'left'; x.fillText(coins, 45, cyy + 17); x.textAlign = 'center'; x.fillStyle = '#c9962a'; x.beginPath(); x.arc(29, cyy + 16, 4.5, 0, 7); x.fill();
    if (news && now < news.end) line(news.t, under, news.col, `800 16px ${font}`); else if (now - began < 14000) line(touch ? '» dashes. Slide down walls and jump off them.' : 'X or Shift: dash · S: drop down · R: checkpoint · jump off walls', under, '#f4f2e8', `600 14px ${font}`);
  }
  let old = [me.x, me.y];
  function frame(now) {
    if (!open) return; raf = requestAnimationFrame(frame); const dt = Math.min(.1, (now - last) / 1000); last = now; for (debt += dt; debt >= TICK; debt -= TICK) { old = [me.x, me.y]; step(o.now() / 1000 - debt); }
    record(now); for (const p of players.values()) if (p !== me) replay(p, dt);
    // The world moves in fixed steps. What you see is in between the last two, so it's smooth on fast and slow screens.
    const real = [me.x, me.y], k = debt / TICK; if (Math.hypot(real[0] - old[0], real[1] - old[1]) < 90) { me.x = old[0] + (real[0] - old[0]) * k; me.y = old[1] + (real[1] - old[1]) * k; } draw(now, dt); [me.x, me.y] = real;
  }
  const count = () => { const left = Math.max(0, Math.ceil((until - o.now()) / 60000)); info.textContent = [live ? `${Math.max(1, online.size)} here` : 'Connecting…', NAMES[mode], until && left < 100 ? `${left} min left` : ''].filter(Boolean).join(' · '); }, clock = setInterval(count, 10000);
  function close(byMe) {
    if (!open) return; open = false; cancelAnimationFrame(raf); clearInterval(clock); clearTimeout(timer); clearTimeout(asked); o.rt.removeChannel(chan); removeEventListener('keydown', down, true); removeEventListener('keyup', up); removeEventListener('blur', still); sizes.disconnect(); $('pin').removeEventListener('focus', still);
    parts.forEach((p, i) => homes[i].replaceWith(p)); rest.forEach(e => e.inert = false); box.remove(); $('plog').scrollTop = 1e6; o.onleave(byMe);
  }
  raf = requestAnimationFrame(frame);
  return {
    close, at: () => `${Math.round(me.x)},${Math.max(0, Math.round(me.y))}`,
    update(w) { mode = MODES[w.mode] ? w.mode : 'normal'; set = MODES[mode]; until = w.until; count(); },
    rename(u) { if (players.has(u)) { unknown.add(u); names(); } },
    act({ k, at, u }) { if (k === 'launch') { me.vy = -1700; me.ground = false; me.on = null; me.jumps = 1; if (me.run) me.run.odd = true; } else if (k === 'bring' && u !== o.me && /^\d+,\d+$/.test(at)) { const [ax, ay] = at.split(',').map(Number); me.x = Math.max(30, Math.min(W - 30, ax + Math.random() * 160 - 80)); me.y = Math.min(FLOOR, ay) - 60; me.vx = me.vy = 0; me.on = null; me.ground = false; me.run = me.back = null; } },
    say(u, t) {
      if (u !== o.me && top.classList.contains('folded')) { missed++; label(); }
      const p = players.get(u); if (!p) return; x.font = `600 15px ${font}`; const lines = ['']; const long = [...t].length > 120 ? [...t].slice(0, 118).join('') + '…' : t;
      for (let w of long.split(' ')) { while (x.measureText(w).width > 230) { let n = w.length; while (n > 1 && x.measureText(w.slice(0, n)).width > 230) n--; lines.push(w.slice(0, n)); w = w.slice(n); } const l = lines.at(-1); if (l && x.measureText(`${l} ${w}`).width > 230) lines.push(w); else lines[lines.length - 1] = l ? `${l} ${w}` : w; }
      p.say = { lines: lines.filter(Boolean).slice(0, 6), end: performance.now() + 4000 + t.length * 50 };
    },
  };
}
