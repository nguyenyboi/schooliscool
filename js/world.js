// The 2D world the owner can teleport everyone to: a plaza to hang out in, and three obbies around it. The map and the movement are in worldmap.js.
// Your own movement runs here. It's written down 10 times a second and sent in small batches, which the others play back.
// The free server passes on about 100 messages a second in total, and each one counts once per player, so with more players the batches get longer.
import { $, el, store, emit, calm } from './util.js';
import { realName } from './people.js';
import { KINDS, kindOf, picOf } from './looks.js';
import * as M from './worldmap.js';
import { person, scenery, watchAt, bareAt } from './worldart.js';
const { W, H, FLOOR, TICK } = M;

const NOTE = 100, SPOTS = ['👋', '😂', '😎', '😡', '❤️', 'GG'];
const OB = M.OBBIES, fair = v => Number.isFinite(v) && v > 3 && v < 3600, clockText = v => `${Math.floor(v / 60)}:${(v % 60).toFixed(1).padStart(4, '0')}`;
const CHANNEL = 'https://www.youtube.com/@Nguyen_playz_official', SLAP = 3000, REC = 20; // REC: how often a second a run is written down
const JOKES = { fling: ['Fling', 0], spin: ['Spin', 6], flip: ['Upside down', 8], swap: ['Backwards keys', 8], freeze: ['Freeze', 5], tiny: ['Tiny', 15], giant: ['Giant', 15], chicken: ['Chicken', 15], fakeban: ['Fake ban', 5] };
// What playing gives you. at: seconds in the world. They stay unlocked, except free admin, which needs its 15 minutes in one visit and is gone when you leave the website.
const ITEMS = { slap: ['✋', 'Slap hand', 'q', 60], gravity: ['🌀', 'Gravity coil', 'g', 120], speed: ['⚡', 'Speed coil', 'e', 180], ultra: ['💫', 'Ultra coil', 'u', 300], inv: ['👻', 'Invisible', 'v', 420], fly: ['🕊️', 'Fly', 'f', 600], admin: ['🛠️', 'Free admin', 'b', 900] };
const COILS = [null, 'gravity', 'speed', 'ultra'], PULL = [1, .42, 1, .42], RUN = [1, 1, 1.75, 1.75], TIMED = { inv: [10, 5], fly: [10, 15] }; // TIMED: how long, and how long until the next one
const GIFTS = { admin: ['Free admin', 0], lowg: ['Low gravity', 60], fly: ['Fly', 60], inv: ['Invisible', 60], god: ['Forcefield', 60], chicken: ['Chicken', 30], dance: ['Dance', 20], rainbow: ['Rainbow', 60], crown: ['Crown', 300], giant: ['Giant', 30], tiny: ['Tiny', 30], slap: ['Slap hand', 0], gravity: ['Gravity coil', 0], speed: ['Speed coil', 0], ultra: ['Ultra coil', 0] };
const MODES = { normal: {}, moon: { g: .35, jump: .85 }, speed: { run: 2.2 }, tiny: { size: .5 }, giant: { size: 2.2, jump: 1.15 }, freeze: { frozen: true } };
const NAMES = { normal: '', moon: 'Moon gravity', speed: 'Super speed', tiny: 'Everyone is tiny', giant: 'Everyone is giant', freeze: 'Everyone is frozen' };

// { rt, me, color, who(ids), onleave, powers, call(name, args), role(), ban(player) } come from global.js.
export function openWorld(o) {
  const players = new Map(), unknown = new Set(), keys = new Set(), c = el('canvas'), x = c.getContext('2d'), top = el('div', { className: 'wtop' }), info = el('p', { className: 'winfo' });
  const button = (label, name, key) => { const b = el('button', { type: 'button', className: 'btn', textContent: label }); b.setAttribute('aria-label', name); const off = () => { keys.delete(key); b.classList.remove('down'); }; b.onpointerdown = e => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); b.classList.add('down'); press(key); }; b.onpointerup = b.onpointercancel = b.onlostpointercapture = off; b.oncontextmenu = e => e.preventDefault(); return b; };
  const pads = el('div', { className: 'wpads' }, el('div', {}, button('◀', 'Left', 'left'), button('▶', 'Right', 'right')), el('div', {}, button('»', 'Dash', 'dash'), button('▲', 'Jump', 'jump')));
  const tool = (text, name, f) => { const b = el('button', { type: 'button', className: 'btn', textContent: text, title: name, onclick: () => { f(); box.focus(); } }); b.setAttribute('aria-label', name); return b; };
  const faces = el('div', { className: 'wfaces', hidden: true }, ...SPOTS.map((t, i) => tool(t, `Show ${t}`, () => { faces.hidden = true; emote(i); })));
  const slots = Object.fromEntries(Object.entries(ITEMS).map(([k, [icon, name, key]]) => { const b = tool('', name, () => use(k)); b.append(el('span', { textContent: icon }), el('kbd', { textContent: key.toUpperCase() }), el('small')); return [k, b]; })), bar = el('div', { className: 'wbar' }, ...Object.values(slots));
  const tools = el('div', { className: 'wtools' }, faces, el('div', {}, tool('😀', 'Emotes (1 to 6)', () => faces.hidden = !faces.hidden), tool('↺', 'Back to the checkpoint (R)', () => again()), tool('⏭', 'Skip to the next checkpoint, without a time (N)', () => ahead1()), tool('⌂', 'Back to the plaza (H)', () => home()), tool('▶', 'Watch the best runs (P)', () => pickRun())));
  const box = el('div', { id: 'world', tabIndex: -1 }, c, top, tools, bar, pads); box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '2D world');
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
  const joked = k => me.joke?.k === k && performance.now() < me.joke.end, rules = () => { const light = lowg > performance.now(), fair = !light && !Object.keys(set).length, s = coil || light ? { ...set, run: (set.run || 1) * RUN[coil], g: (set.g || 1) * PULL[coil] * (light ? .5 : 1), fair } : set; return joked('freeze') ? { ...s, frozen: true, troll: fair } : s; };
  function press(k) {
    if (show) return stopShow(); if (!keys.has(k) && !me.free) { if (k === 'jump') { if (M.jump(me, rules())) puff(me.x, me.y, '#ffffff', 5); } else if (k === 'dash') { if (M.dash(me, rules())) puff(me.x, me.y - size() / 2, o.color(o.me), 8); } else if (k === 'drop') M.drop(me); } keys.add(k);
  }
  const say2 = (t, col = '#ffd95a') => news = { t, col, end: performance.now() + 3200 };
  function again() { if (show) return stopShow(); if (rules().frozen) return; M.respawn(me, o.now() / 1000); if (me.run && !me.run.cp) me.run = null; cam = null; }
  function home() { if (show) return stopShow(); if (rules().frozen) return; me.back = me.run = null; again(); }
  function ahead1() { // skip a checkpoint
    if (show) return stopShow(); if (rules().frozen) return; if (!me.run) return say2('Go through an obby\'s gate first. Then you can skip checkpoints.');
    const n = M.skip(me, o.now() / 1000); cam = null; say2(n ? `Skipped to checkpoint ${n}. This run won't get a time.` : 'That was the last checkpoint. Go for the finish!', n ? '#93eaae' : '#ffd95a');
  }
  const cast = (event, payload) => { if (live && !hidden) chan.send({ type: 'broadcast', event, payload: { u: o.me, ...payload } }); };

  // ---- what you get for playing ----
  const saved = store.get('played', 0), owned = store.get('items', null) || {}; if (store.get('slap', false)) owned.slap = 1; // from when it came with the channel
  const visitOf = () => { try { return +sessionStorage.getItem('sic_visit') || 0; } catch { return 0; } }, gifted = () => { try { return !!sessionStorage.getItem('sic_freeadmin'); } catch { return false; } };
  let slapped = 0, hidden = false, coil = 0, lowg = 0, godEnd = 0, played = Number.isFinite(saved) ? saved : 0, visit = visitOf(), free1 = gifted(); const timed = { inv: { end: 0, ready: 0 }, fly: { end: 0, ready: 0 } };
  const admin = () => !!o.role() || free1 || visit >= ITEMS.admin[3], left = k => k === 'admin' ? admin() ? 0 : ITEMS.admin[3] - visit : admin() || owned[k] ? 0 : Math.max(0, ITEMS[k][3] - played), mmss = v => `${Math.floor(v / 60)}:${String(Math.floor(v % 60)).padStart(2, '0')}`;
  const isOn = k => k === 'fly' ? !!me.free : k === 'inv' ? hidden : COILS.indexOf(k) > 0 && coil === COILS.indexOf(k);
  const turn = (k, v) => k === 'fly' ? free(v) : vanish(v), stop1 = k => { const t = timed[k]; if (t.end) { t.end = 0; t.ready = performance.now() + TIMED[k][1] * 1000; } turn(k, false); };
  function use(k) {
    if (show) return stopShow(); const l = left(k), now = performance.now(); if (isOn(k) && timed[k]) return stop1(k); if (l > 0) return say2(`${ITEMS[k][1]} unlocks after ${mmss(Math.ceil(l))} more in here.`, '#f4f2e8');
    if (k === 'slap') return slap(); if (k === 'admin') return staff();
    if (timed[k]) { const t = timed[k]; if (admin()) { t.end = t.ready = 0; return turn(k, true); } if (now < t.ready) return say2(`${ITEMS[k][1]} is ready in ${Math.ceil((t.ready - now) / 1000)} seconds.`, '#f4f2e8'); turn(k, true); t.end = now + TIMED[k][0] * 1000; return; }
    coil = isOn(k) ? 0 : COILS.indexOf(k); me.coil = coil; gear(); say2(coil ? `${ITEMS[k][1]} on.` : `${ITEMS[k][1]} off.`);
  }
  const gear = () => cast('gear', { g: me.god ? 1 : 0, c: coil });
  function god(v) { me.god = v; if (!v) godEnd = 0; gear(); say2(v ? 'Forcefield on. Nothing can hurt or slap you.' : 'Forcefield off.'); }
  const clip = v => { me.noclip = v; free(v); };
  let ticked = performance.now(), kept = 0;
  const ticker = setInterval(() => {
    const now = performance.now(), dt = Math.min(1, (now - ticked) / 1000); ticked = now;
    if (!document.hidden) { const was = Object.keys(ITEMS).filter(k => left(k) > 0); played += dt; visit += dt; for (const k of was) if (left(k) <= 0 && !(k !== 'admin' && was.includes('admin') && left('admin') <= 0 && played < ITEMS[k][3])) say2(k === 'admin' ? 'You got free admin until you leave the website! Press 🛠️ or B.' : `You unlocked: ${ITEMS[k][1]} ${ITEMS[k][0]}`, '#93eaae'); if ((kept += dt) > 4) { kept = 0; keep(); } }
    for (const k in timed) if (timed[k].end && now >= timed[k].end) stop1(k); if (godEnd && now >= godEnd) god(false);
    for (const k in slots) {
      const b = slots[k], l = left(k), t = timed[k], cool = l > 0 ? 0 : k === 'slap' ? Math.max(0, SLAP - Date.now() + slapped) / SLAP : t && now < t.ready ? (t.ready - now) / TIMED[k][1] / 1000 : 0, run = t?.end ? (t.end - now) / 1000 : 0;
      b.classList.toggle('locked', l > 0); b.classList.toggle('cool', cool > 0); b.style.setProperty('--cd', `${(cool || (l > 0 ? l / ITEMS[k][3] : 0)) * 360}deg`); b.setAttribute('aria-pressed', isOn(k)); const s = l > 0 ? mmss(Math.ceil(l)) : run ? Math.ceil(run) : cool && t ? Math.ceil((t.ready - now) / 1000) : ''; if (b.lastChild.textContent !== String(s)) { b.lastChild.textContent = s; b.setAttribute('aria-label', `${ITEMS[k][1]}${l > 0 ? `, unlocks in ${s}` : ''}`); }
    }
  }, 200);
  const keep = () => { store.set('played', Math.round(played)); try { sessionStorage.setItem('sic_visit', Math.round(visit)); } catch {} };

  function slap() {
    const now = Date.now(); if (now - slapped < SLAP || rules().frozen) return; slapped = now;
    const near = [...players.values()].filter(p => p !== me && Math.abs(p.x - me.x) < size() * 2.6 && Math.abs(p.y - me.y) < size() * 1.6).sort((a, b) => Math.abs(a.x - me.x) - Math.abs(b.x - me.x))[0], f = near ? Math.sign(near.x - me.x) || me.face : me.face;
    me.face = f; me.slap = { at: performance.now(), f }; if (near) puff(near.x, near.y - size() / 2, '#ffd95a', 10); cast('slap', { f, to: near?.u || null });
  }
  function promo() { // the owner's channel. Nothing is given for it: YouTube doesn't allow rewards for subscribing
    const bye = () => { d.remove(); box.focus(); }, go = el('a', { className: 'btn main', href: CHANNEL, target: '_blank', rel: 'noopener', textContent: 'Open YouTube', onclick: () => { store.set('ytseen', true); setTimeout(bye, 300); } });
    const d = el('div', { className: 'wpromo' }, el('h2', { textContent: 'Like this world?' }), el('p', { textContent: 'Subscribe to @Nguyen_playz_official on YouTube!' }), el('div', { className: 'bar' }, go, el('button', { type: 'button', className: 'btn', textContent: 'Not now', onclick: bye }))); d.setAttribute('role', 'region'); d.setAttribute('aria-label', 'YouTube channel'); box.append(d);
  }
  // gifts from the owner
  function gift(p, k, n, by) {
    const now = performance.now(), [name, secs] = GIFTS[k] || [], end = now + secs * 1000; if (!name && k !== 'coins') return; if (JOKES[k] || k === 'dance') p.joke = { k, end }; if (k === 'rainbow' || k === 'crown') p[k] = end; if (p !== me) return;
    if (k === 'coins') { if (!Number.isInteger(n) || n < 1 || n > 1e6) return; coins += n; store.set('coins', coins); }
    else if (k === 'admin') { free1 = true; try { sessionStorage.setItem('sic_freeadmin', 1); } catch {} }
    else if (k === 'lowg') lowg = end; else if (k === 'god') { if (!me.god || godEnd) { me.god = true; godEnd = end; gear(); } }
    else if (timed[k]) { if (!isOn(k) || timed[k].end) { if (!isOn(k)) turn(k, true); timed[k].end = end; } } else if (ITEMS[k]) { owned[k] = 1; store.set('items', owned); }
    for (let i = 0; i < 3; i++) puff(me.x, me.y - 40, ['#ffd95a', '#ff9ab3', '#86ccff'][i], 10); const who = players.get(by)?.n; say2(`${who && who !== '…' ? who : 'The owner'} gave you ${k === 'coins' ? `${n} coins` : name}${k === 'admin' ? ' until you leave the website! Press 🛠️ or B' : secs ? ` for ${secs < 60 ? `${secs} seconds` : secs === 60 ? '1 minute' : `${secs / 60} minutes`}` : ''}!`, '#93eaae');
  }
  // typed in the chat: ;fly ;noclip ;ff ;god ;invisible, and ;un… to stop
  const typed = e => {
    const m = $('pin').value.trim().toLowerCase().match(/^[;/:](un)?(fly|noclip|clip|ff|forcefield|god|godmode|invisible|invis|visible)$/); if (!m) return; e.preventDefault(); e.stopImmediatePropagation(); $('pin').value = ''; box.focus(); if (show) stopShow(); if (!admin()) return use('admin');
    const w = m[2], v = !m[1]; if (w === 'fly') { me.noclip = false; timed.fly.end = 0; free(v); } else if (w === 'noclip') clip(v); else if (w === 'clip') clip(!v); else if (/invis/.test(w)) { timed.inv.end = 0; if (hidden !== v) vanish(v); } else if (w === 'visible') { timed.inv.end = 0; if (hidden === v) vanish(!v); } else { godEnd = 0; god(v); }
  }; $('pform').addEventListener('submit', typed, true);

  // ---- watching the best run ---- the world is shown as it was then, so moving platforms are where they were
  let show = null, tops = OB.map(() => []), bares = [], mine = {}, mine0 = {}, rec = null, asking = false;
  async function runs() { try { const r = await o.call('runs', {}); if (!open) return; mine = r.mine; mine0 = r.mine0 || {}; bares = OB.map((_, i) => r.bare?.find(x => x.o === i && fair(x.t))); tops = OB.map((_, i) => r.list.filter(x => x.o === i && fair(x.t))); for (const x of [...r.list, ...r.bare || []]) known.set(x.u, realName(x.n) ? x.n : 'Someone'); board(); } catch {} }
  async function watch(i, bare = false) { // bare: the No Gears WR
    if (asking) return; if (!(bare ? bares[i] : tops[i]?.length)) return say2(`Nobody has a recorded run of ${OB[i].name}${bare ? ' without a coil' : ''} yet. Be the first!`, OB[i].color); asking = true;
    try { const r = await o.call('run', { p_o: i, p_bare: bare }); if (!open || !Array.isArray(r.path) || r.path.length < 4) return; still(); me.run = null; show = { o: i, path: r.path, t0: r.t0, t: r.t, began: performance.now(), body: { ...M.newBody(r.path[0], r.path[1]), u: r.u, n: realName(r.n) ? r.n : 'Someone', look: r.s } }; cam = null; news = null; }
    catch { say2('Couldn\'t load that run. Try again.'); } finally { asking = false; }
  }
  function stopShow() { show = null; cam = null; still(); }
  function pickRun() {
    if (show) return stopShow(); const d = el('dialog', { className: 'sure' }); d.append(el('h2', { textContent: 'Watch the best runs' }), el('div', { className: 'wlist' }, ...OB.flatMap((b, i) => [false, true].map(bare => { const r = bare ? bares[i] : tops[i][0], q = el('button', { type: 'button', className: 'btn', disabled: !r, onclick: () => { d.close(); watch(i, bare); } }, el('b', { textContent: `▶ ${b.name}${bare ? ', No Gears WR' : ' WR'}` }), el('span', { textContent: r ? `${known.get(r.u)}, ${clockText(r.t)}` : 'No recorded run yet' })); q.style.setProperty('--c', b.color); return q; }))), el('div', { className: 'bar' }, el('button', { type: 'button', className: 'btn', textContent: 'Close', onclick: () => d.close() }))); d.onclose = () => { d.remove(); box.focus(); }; document.body.append(d); d.showModal();
  }
  function replayShow(now) {
    const b = show.body, at = Math.max(0, now - show.began) / 1000 * REC, i = Math.floor(at) * 2, p = show.path, x0 = b.x; if (i + 3 >= p.length) { [b.x, b.y] = p.slice(-2); if (at * 2 > p.length + REC * 4) { const n = b.n, k = show.o; stopShow(); say2(`That was ${n} on ${OB[k].name}. Your turn!`, OB[k].color); } return; }
    const far = Math.abs(p[i + 2] - p[i]) > 130 || Math.abs(p[i + 3] - p[i + 1]) > 130, k = far ? 0 : at % 1; b.x = p[i] + (p[i + 2] - p[i]) * k; b.y = p[i + 1] + (p[i + 3] - p[i + 1]) * k; b.vx = far ? 0 : (p[i + 2] - p[i]) * REC; if (Math.abs(b.x - x0) > .3) b.face = Math.sign(b.x - x0);
  }

  // ---- moderators and the owner ----
  const boss = () => o.role() === 'owner', free = v => { me.free = v; if (!v) me.noclip = false; me.vx = me.vy = 0; me.run = null; pads.querySelector('[aria-label=Dash],[aria-label=Down]').textContent = v ? '▼' : '»'; say2(v ? `${me.noclip ? 'Noclip: through walls and traps.' : 'Flying.'} ${touch ? '▲ is up, ▼ is down.' : 'W is up, S is down. F stops.'}` : 'Not flying anymore.'); };
  const vanish = v => { hidden = v; batch = []; me.l = null; if (live) { if (v) chan.untrack(); else { chan.track(best.some(Boolean) ? { b: best } : {}); hello(100); } } if (!v) gear(); say2(v ? 'You\'re invisible. Only you can see yourself in here.' : 'Everyone can see you again.'); count(); };
  function ban(p) {
    if (p.role === 'owner') return say2('Nobody can ban the owner.'); if (p.role === 'mod' && !boss()) return say2('Only the owner can ban moderators.'); still(); o.ban({ u: p.u, n: p.n });
  }
  function staff(p) {
    if (show) stopShow(); if (!admin()) return; still(); const mod = !!o.powers, d = el('dialog', { className: 'sure wstaff' }), said = el('p', { className: 'muted' }), sel = el('select', { ariaLabel: 'Player' }), ok = q => q !== me && (boss() || !q.role), list = [...players.values()].filter(ok); said.setAttribute('role', 'status');
    const own = [['Fly (F)', () => me.free && !me.noclip, v => { me.noclip = false; timed.fly.end = 0; free(v); }], ['Noclip', () => me.noclip, clip], ['Forcefield', () => me.god, v => { godEnd = 0; god(v); }], ['Invisible (V)', () => hidden, v => { timed.inv.end = 0; vanish(v); }]].map(([text, on, f]) => { const b = el('button', { type: 'button', className: 'btn', textContent: text, onclick: () => { f(!on()); own.forEach(q => q.now()); } }); b.now = () => b.setAttribute('aria-pressed', !!on()); b.now(); return b; });
    sel.append(...(boss() ? [el('option', { value: '', textContent: 'Everyone else' })] : []), ...list.map(q => el('option', { value: q.u, textContent: q.n }))); if (p && ok(p)) sel.value = p.u; else if (p) said.textContent = p.role === 'owner' ? 'You can\'t do that to the owner.' : 'Only the owner can do that to moderators.';
    const kick = el('button', { type: 'button', className: 'btn', textContent: 'Ban this player', onclick: () => { const q = players.get(sel.value); if (!q) return said.textContent = 'Pick one player first.'; d.close(); ban(q); } });
    const jokes = Object.entries(JOKES).map(([k, [t]]) => el('button', { type: 'button', className: 'btn', textContent: t, disabled: !sel.options.length, onclick: async () => { try { await o.call('troll', { p_do: k, p_who: sel.value || null }); said.textContent = `${t}: done to ${sel.selectedOptions[0].textContent}.`; } catch (e) { said.textContent = { wait: 'Wait a second between trolls.', denied: 'You can\'t do that to them.' }[e.code] || 'That didn\'t work. Try again.'; } } }));
    const give = async (k, n = null) => { try { await o.call('give', { p_what: k, p_who: sel.value || null, p_n: n }); said.textContent = `Gave ${k === 'coins' ? `${n} coins` : GIFTS[k][0]} to ${sel.selectedOptions[0].textContent}.`; } catch (e) { said.textContent = e.code ? 'You can\'t give them that.' : 'That didn\'t work. Try again.'; } };
    const many = el('input', { type: 'number', min: 1, max: 1000000, step: 1, value: 100, ariaLabel: 'How many coins' }), pay = el('form', { className: 'acts' }, many, el('button', { className: 'btn', textContent: 'Give coins', disabled: !sel.options.length })); pay.onsubmit = e => { e.preventDefault(); give('coins', +many.value); };
    d.append(el('h2', { textContent: boss() ? 'Owner tools' : mod ? 'Moderator tools' : 'Free admin' }), el('div', { className: 'acts' }, ...own),
      ...(mod ? [el('label', { className: 'setting' }, el('span', { textContent: 'Player' }), sel)] : [el('p', { className: 'muted', textContent: 'Yours until you leave the website. You can also type ;fly ;noclip ;ff ;god or ;invisible in the chat, and ;unfly and so on to stop.' })]),
      ...(boss() ? [el('h3', { textContent: 'Give' }), el('div', { className: 'acts' }, ...Object.entries(GIFTS).map(([k, [t]]) => el('button', { type: 'button', className: 'btn', textContent: t, disabled: !sel.options.length, onclick: () => give(k) }))), pay] : []),
      ...(mod ? [el('h3', { textContent: 'Troll' }), el('div', { className: 'acts' }, ...jokes), el('p', { className: 'muted', textContent: `${touch ? 'Hold your finger on a player' : 'Right-click a player'} to pick them. Ctrl+click a player to ban them.` })] : []), said, el('div', { className: 'bar' }, el('button', { type: 'button', className: 'btn main', textContent: 'Close', onclick: () => d.close() }), ...(mod ? [kick] : []))); d.onclose = () => { d.remove(); box.focus(); }; document.body.append(d); d.showModal();
  }
  function joke(p, k, by) {
    if (!JOKES[k]) return; p.joke = { k, end: performance.now() + JOKES[k][1] * 1000 }; if (p !== me) return; const n = players.get(by)?.n; say2(`${n && n !== '…' ? n : 'Someone'} trolled you: ${JOKES[k][0]}!`, '#ff9ab3');
    if (k === 'fling') { me.joke = null; me.vy = -1300; me.vx = (Math.random() < .5 ? -1 : 1) * 700; me.fly = .8; me.ground = false; me.on = null; me.jumps = 1; if (me.run) me.run.odd = true; }
    if (k === 'flip' && calm.matches) me.joke.k = 'swap'; else if (k === 'flip') { c.style.rotate = '180deg'; setTimeout(() => c.style.rotate = '', 8000); }
    if (k === 'fakeban') { const b = el('div', { className: 'wban' }, el('b', { textContent: 'YOU ARE BANNED' }), el('span', { textContent: 'Reason: too cool' })); box.append(b); setTimeout(() => { b.firstChild.textContent = 'Just kidding!'; b.lastChild.textContent = 'You got trolled.'; }, 3000); setTimeout(() => b.remove(), 5000); }
  }
  // clicks on the world: the board's play buttons, and players for moderators
  let view = null, holding = 0; const at2 = e => view && [view.cx + e.offsetX / view.z, view.cy + e.offsetY / view.z], hit = e => { const q = at2(e), s = size(); return q && [...players.values()].filter(p => p !== me && Math.abs(p.x - q[0]) < s * .8 && q[1] < p.y + s * .3 && q[1] > p.y - s * 1.9).sort((a, b) => Math.abs(a.x - q[0]) - Math.abs(b.x - q[0]))[0]; };
  const click = e => {
    box.focus(); if (show) return stopShow(); const p = o.powers && hit(e); if (p && e.button === 0 && (e.ctrlKey || e.metaKey)) { e.preventDefault(); return ban(p); }
    if (p && e.pointerType !== 'mouse') { clearTimeout(holding); holding = setTimeout(() => staff(p), 550); return; } if (e.button) return; const q = at2(e), i = q ? watchAt(...q) : -1; if (i >= 0) return watch(i); const j = q ? bareAt(...q) : -1; if (j >= 0) watch(j, true);
  };

  function emote(i) { const now = Date.now(); if (now - waved < 1000) return; waved = now; me.mood = { t: SPOTS[i], end: performance.now() + 2500 }; cast('em', { e: i }); }
  const typing = e => e.target.closest?.('input,textarea,select,dialog') || e.ctrlKey || e.metaKey || e.altKey;
  const down = e => {
    if (document.querySelector('dialog[open]')) return; if (e.key === 'Escape' && e.target === $('pin')) return box.focus();
    if (typing(e)) return; if (!e.repeat && e.key.length === 1) { if (e.key.toLowerCase() === 'r') return again(); if (e.key.toLowerCase() === 'h') return home(); const l = e.key.toLowerCase(); const it = Object.keys(ITEMS).find(k => ITEMS[k][2] === l); if (it) return use(it); if (l === 'n') return ahead1(); if (l === 'p') return pickRun(); if (/[1-6]/.test(e.key)) return emote(e.key - 1); } if (show && e.key === 'Escape') return stopShow(); const k = key(e); if (k && !(e.key === ' ' && e.target.closest('button'))) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) press(k); } else if (e.key === 'Enter' && !e.target.closest('button,a')) { e.preventDefault(); if (top.classList.contains('folded')) folded(false); $('pin').focus(); }
  }, up = e => { const k = key(e); if (k) keys.delete(k); }, still = () => keys.clear();
  addEventListener('keydown', down, true); addEventListener('keyup', up); addEventListener('blur', still); $('pin').addEventListener('focus', still); c.onpointerdown = click; c.onpointerup = c.onpointercancel = c.onpointerleave = () => clearTimeout(holding); c.oncontextmenu = e => { e.preventDefault(); const p = o.powers && !e.ctrlKey && hit(e); if (p && matchMedia('(pointer:fine)').matches) staff(p); };

  // ---- you ----
  const puff = (px, py, col, n) => { if (still3) return; for (let i = 0; i < n && stars2.length < 120; i++) stars2.push({ x: px, y: py, vx: (Math.random() - .5) * 260, vy: -Math.random() * 200, col, life: .5 }); };
  const still3 = calm.matches || !prefs.motion;
  function step(t) {
    if (show) return; const held = joked('swap') ? new Set([...keys].map(k => ({ left: 'right', right: 'left' })[k] || k)) : keys;
    const from = [me.x, me.y - size() / 2]; if (me.run && me.god) me.run.odd = true; if (me.run && coil) me.run.gear = true;
    for (const [what, a, b, ok] of M.step(me, held, rules(), t)) {
      if (what === 'coin') { coins++; store.set('coins', coins); puff(...from, '#ffd95a', 4); }
      else if (what === 'die') { puff(...from, o.color(o.me), 18); cam = null; }
      else if (what === 'portal') cam = null; else if (what === 'pad') sprung = [a, performance.now()];
      else if (what === 'gate') say2(`${OB[a].name}: go!`, OB[a].color); else if (what === 'checkpoint') { say2(`Checkpoint ${a} of ${b}`, '#93eaae'); puff(...from, '#93eaae', 10); }
      else if (what === 'finish') {
        const record = ok && fair(b) && (!best[a] || b < best[a]); say2(!ok ? `You finished ${OB[a].name}! (No time: you used Skip or a power, or the world was changed)` : `${OB[a].name} in ${clockText(b)}${record ? '. New best!' : ''}`, OB[a].color); for (let i = 0; i < 3; i++) puff(me.x, me.y - 60, ['#ffd95a', '#ff9ab3', '#86ccff'][i], 14);
        if (ok) { emit('obby', { n: a }); if (record) { best[a] = Math.round(b * 10) / 10; store.set('obby', best); } if (fair(b)) { if (record && live && !hidden) chan.track({ b: best }); cast('win', { o: a, t: Math.round(b * 10) / 10, g: rec?.run.gear ? 1 : 0 }); save(a, b); } }
      }
    }
    if (me.run !== rec?.run) rec = me.run ? { run: me.run, path: [], n: 0 } : null; if (rec && rec.n++ % (60 / REC) === 0 && rec.path.length < 24000) rec.path.push(Math.round(me.x), Math.round(me.y));
    if (me.vy > 150 && !me.free && !set.frozen) for (const p of players.values()) if (p !== me && Math.abs(p.x - me.x) < size() * .75 && me.y > p.y - size() * 1.15 && me.y < p.y - size() * .55) { me.vy = -680; me.jumps = 1; me.dash = true; puff(me.x, me.y, '#ffffff', 5); break; } // bounce off someone's head
  }
  async function save(i, t) { // the recording goes to the server. It checks that it could be real
    if (!rec || t < 4 || t > 600) return; const gear = !!rec.run.gear; if ((gear ? mine : mine0)[i] <= t) return; const path = [...rec.path, Math.round(me.x), Math.round(me.y)], t0 = rec.run.t0; if (Math.abs(path.length / 2 - t * REC) > 25) return;
    try { await o.call('run_save', { p_o: i, p_t: Math.round(t * 100) / 100, p_t0: t0, p_path: path, p_gear: gear }); await runs(); if (!open) return; const is = r => r?.u === o.me && Math.abs(r.t - t) < .02; if (!is(tops[i][0]) && is(bares[i])) say2(`You have the No Gears WR on ${OB[i].name}!`, '#8fe6ff'); else if (is(tops[i][0])) say2(`You have the best time on ${OB[i].name}! Everyone can watch your run now.`, OB[i].color); } catch {}
  }
  function record(now) {
    if (hidden) return;
    if (now - noted < NOTE) return; noted = now; const p = [Math.round(me.x), Math.round(me.y)], l = me.l;
    if (l && l[0] === p[0] && l[1] === p[1] && !batch.length) return; me.l = p; batch.push(...p); if (batch.length > 160) batch.splice(0, batch.length - 160); flush();
  }
  const gap = () => Math.min(8000, Math.max(200, players.size ** 2 * 14));
  function flush() {
    if (timer || !live || hidden) return; const wait = sent + gap() - Date.now();
    timer = setTimeout(() => { timer = 0; if (!open || hidden || !batch.length) return; sent = Date.now(); chan.send({ type: 'broadcast', event: 'go', payload: { u: o.me, p: batch } }); batch = []; }, Math.max(0, wait));
  }
  const hello = spread => setTimeout(() => { if (open && !hidden && !batch.length) { batch.push(Math.round(me.x), Math.round(me.y)); flush(); if (me.god || coil) gear(); } }, Math.random() * spread);

  // ---- everyone else ----
  const chan = o.rt.channel('world:main', { config: { private: true, presence: { key: o.me } } });
  chan.on('broadcast', { event: 'go' }, ({ payload }) => {
    const { u, p } = payload || {}; if (typeof u !== 'string' || u === o.me || !Array.isArray(p) || p.length > 200 || p.some(n => !Number.isFinite(n))) return;
    let q = players.get(u); if (!q) { if (!online.has(u) || players.size > 150) return; q = { u, x: p[0], y: p[1], face: 1, n: '…', tags: [], say: null, q: [] }; players.set(u, q); unknown.add(u); names(); }
    for (let i = 0; i + 1 < p.length; i += 2) q.q.push([Math.max(0, Math.min(W, p[i])), Math.max(-2000, Math.min(H, p[i + 1]))]);
    if (q.q.length > 100) q.q.splice(0, q.q.length - 20);
  });
  chan.on('broadcast', { event: 'em' }, ({ payload }) => { const p = players.get(payload?.u); if (p && p !== me && SPOTS[payload.e]) p.mood = { t: SPOTS[payload.e], end: performance.now() + 2500 }; });
  chan.on('broadcast', { event: 'gear' }, ({ payload }) => { const p = players.get(payload?.u); if (p && p !== me) { p.god = payload.g === 1; p.coil = COILS[payload.c] ? payload.c : 0; } });
  chan.on('broadcast', { event: 'win' }, ({ payload }) => { const p = players.get(payload?.u), b = OB[payload?.o]; if (p && p !== me && b && fair(payload.t) && !(p.won > Date.now() - 4000)) { p.won = Date.now(); say2(`${p.n} finished ${b.name} in ${clockText(payload.t)}`, b.color); if (!(tops[payload.o][2]?.t <= payload.t) || payload.g === 0 && !(bares[payload.o]?.t <= payload.t)) { clearTimeout(later); later = setTimeout(runs, 1500 + Math.random() * 4000); } } }); let later = 0;
  chan.on('broadcast', { event: 'slap' }, ({ payload }) => {
    const p = players.get(payload?.u), f = payload?.f === -1 ? -1 : 1, now = performance.now(); if (!p || p === me || now - (p.hit || -1e9) < SLAP - 400) return; p.hit = now; p.face = f; p.slap = { at: now, f };
    if (payload.to !== o.me || me.free || me.god || show || hidden || rules().frozen || Math.abs(p.x - me.x) > 500 || Math.abs(p.y - me.y) > 400) return;
    me.vx = f * 880; me.vy = -520; me.fly = .55; me.dashing = 0; me.ground = false; me.on = null; me.jumps = 1; puff(me.x, me.y - size() / 2, '#ffd95a', 12); say2(`${p.n} slapped you!`, '#ff9ab3');
  });
  let here1 = OB.map(() => []); // times of whoever is here. The board also has the best recorded ones
  const board = () => { boards = OB.map((_, i) => { const m = new Map(); for (const [u, v] of [...here1[i], ...tops[i].map(r => [r.u, r.t])]) if (!(m.get(u) <= v)) m.set(u, v); return [...m].sort((a, b) => a[1] - b[1]).slice(0, 3); }); };
  const known = new Map(), online = new Set(); let asked = 0;
  chan.on('presence', { event: 'sync' }, () => {
    const st = chan.presenceState(), now = Object.keys(st), fresh = now.some(u => u !== o.me && !online.has(u)); online.clear(); now.forEach(u => online.add(u));
    for (const u of players.keys()) if (u !== o.me && !online.has(u)) players.delete(u); if (fresh) hello(1000 + online.size * 100); count();
    here1 = OB.map((_, i) => now.map(u => [u, u === o.me ? best[i] : st[u].at(-1)?.b?.[i]]).filter(([, v]) => fair(v))); board();
    for (const [u] of boards.flat()) if (!players.has(u) && !known.has(u)) { known.set(u, '…'); unknown.add(u); names(); }
  });
  chan.subscribe(s => { if (!open) return; live = s === 'SUBSCRIBED'; if (live && hidden) names(); else if (live) { chan.track(best.some(Boolean) ? { b: best } : {}); hello(100); names(); } count(); });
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
    const eye = show ? show.body : me;
    const z = Math.max(.55, Math.min(1.15, Math.min(vw / 620, vh / 700))), w = vw / z, h = vh / z, tx = Math.max(0, Math.min(W - w, eye.x + ahead - w / 2)), low2 = touch && vh > 480 ? vw <= 1080 ? 168 : 112 : 0, ty = Math.min(H - h + low2 / z, eye.y - (low + (vh - low - low2) * .62) / z); // you stay in the part that the chat and the buttons leave free
     if (!prefs.motion || calm.matches) { cam = [tx - ahead, ty]; ahead = 0; } cam ??= [tx, ty]; ahead += (Math.max(-1, Math.min(1, eye.vx / 420)) * Math.min(90, w * .1) - ahead) * (1 - Math.exp(-dt * 2.2)); cam[0] += (tx - cam[0]) * (1 - Math.exp(-dt * 9)); cam[1] += (ty - cam[1]) * (1 - Math.exp(-dt * 9)); const cx = w > W ? (W - w) / 2 : cam[0], cy = cam[1]; view = { cx, cy, z };
    scenery(x, { now, t: show ? show.t0 + Math.min(Math.max(0, now - show.began) / 1000, show.t) : o.now() / 1000 - 2 * TICK, plays: tops.map(t => t.length), vw, vh, DPR, z, w, h, cx, cy, me: eye, sprung, boards, bares, name: u => u === o.me ? me.n : players.get(u)?.n || known.get(u) || '…', stars, pill, font });
    const dt2 = dt; stars2 = stars2.filter(p => (p.life -= dt2) > 0); for (const p of stars2) { p.vy += 500 * dt2; p.x += p.vx * dt2; p.y += p.vy * dt2; x.globalAlpha = Math.min(1, p.life * 3); x.fillStyle = p.col; x.beginPath(); x.arc(p.x, p.y, 1.5 + 3.5 * Math.min(1, p.life * 2), 0, 7); x.fill(); } x.globalAlpha = 1;
    const all = show ? [show.body] : [...players.values()].filter(p => p !== me); if (!show) all.push(me); const s = size();
    for (const p of all) person(x, p, { s, now, dt, col: o.color(p.u), mine: p === me, pic: picOf(p.look), font, pill, alpha: p === me && hidden ? .4 : 1 }); x.textAlign = 'center'; x.textBaseline = 'middle';
    for (const p of all) { // names and bubbles over everything
      let y = p.y - s * (p.joke?.k === 'giant' && now < p.joke.end ? 2.2 : 1) * (p.crown > now ? 1.4 : 1) - 16; x.font = `700 14px ${font}`; const t = [p.role === 'owner' ? ['OWNER', '#ffd95a'] : p.role === 'mod' ? ['MOD', '#9fd0ff'] : null, p.tag ? [p.tag, KINDS[kindOf(p.look)][1]] : null].filter(Boolean), nw = x.measureText(p.n).width; x.fillStyle = '#0009'; pill(p.x - nw / 2 - 7, y - 11, nw + 14, 21, 8); x.fill(); x.fillStyle = '#fff'; x.fillText(p.n, p.x, y);
      if (t.length) { y -= 21; x.font = `800 11px ${font}`; const ws = t.map(([k]) => x.measureText(k).width + 14); let q = p.x - (ws.reduce((a, b) => a + b) + 4 * (t.length - 1)) / 2; t.forEach(([k, col], i) => { x.fillStyle = col; pill(q, y - 8, ws[i], 16, 8); x.fill(); x.fillStyle = '#10211c'; x.fillText(k, q + ws[i] / 2, y + .5); q += ws[i] + 4; }); }
      if (p.mood && now < p.mood.end) { x.font = `800 30px ${font}`; x.fillStyle = '#ffd95a'; x.fillText(p.mood.t, p.x, y - 32 - Math.abs(Math.sin(now / 160)) * 8); }
      if (p.say && now < p.say.end) { x.font = `600 15px ${font}`; const bw = Math.max(...p.say.lines.map(l => x.measureText(l).width)) + 22, bh = p.say.lines.length * 19 + 14, by = y - 18 - bh; x.fillStyle = '#fff'; pill(p.x - bw / 2, by, bw, bh, 12); x.fill(); x.beginPath(); x.moveTo(p.x - 6, by + bh - 1); x.lineTo(p.x + 6, by + bh - 1); x.lineTo(p.x, by + bh + 7); x.fill(); x.fillStyle = '#10211c'; p.say.lines.forEach((l, i) => x.fillText(l, p.x, by + 17 + i * 19)); }
    }
    // on the glass: the time of your run, coins, and news
    x.setTransform(DPR, 0, 0, DPR, 0, 0); if (now - boxed > 500) { boxed = now; ({ bottom: low, left: side } = top.getBoundingClientRect()); } const line = (t, yy, col, f) => { x.font = f; const tw = Math.min(vw - 24, x.measureText(t).width + 26); x.fillStyle = '#0b1814d9'; pill(vw / 2 - tw / 2, yy, tw, 30, 15); x.fill(); x.fillStyle = col; x.fillText(t, vw / 2, yy + 16, vw - 40); };
    const run = show ? null : me.run, under = low + (run ? 46 : 10); if (run) line(`${OB[run.o].name}  ${clockText(Math.max(0, o.now() / 1000 - run.t0))}  ·  ${run.cp}/${OB[run.o].at.length}${run.odd ? '  ·  no time' : best[run.o] ? `  ·  best ${clockText(best[run.o])}` : ''}`, low + 10, OB[run.o].color, `700 15px ${font}`);
    // coins: the top left corner, or the bottom left one where the chat takes the whole width
    x.font = `800 16px ${font}`; const cw = x.measureText(coins).width + 46, cyy = side > cw + 20 ? 12 : vh - (touch ? vw <= 1080 && vh > 480 ? 198 : 142 : 44); x.fillStyle = '#0b1814d9'; pill(12, cyy, cw, 32, 16); x.fill(); x.fillStyle = '#ffd95a'; x.beginPath(); x.arc(29, cyy + 16, 9, 0, 7); x.fill(); x.textAlign = 'left'; x.fillText(coins, 45, cyy + 17); x.textAlign = 'center'; x.fillStyle = '#c9962a'; x.beginPath(); x.arc(29, cyy + 16, 4.5, 0, 7); x.fill();
    if (show) line(`Watching ${show.body.n}: ${OB[show.o].name}  ${clockText(Math.min(show.t, Math.max(0, now - show.began) / 1000))} / ${clockText(show.t)}  ·  ${touch ? 'tap' : 'any key'} to stop`, under, OB[show.o].color, `700 15px ${font}`); else if (news && now < news.end) line(news.t, under, news.col, `800 16px ${font}`); else if (now - began < 14000) line(touch ? '» dashes. Slide down walls and jump off them.' : 'X or Shift: dash · S: drop down · R: checkpoint · N: skip one · P: watch the best', under, '#f4f2e8', `600 14px ${font}`);
  }
  let old = [me.x, me.y];
  function frame(now) {
    if (!open) return; raf = requestAnimationFrame(frame); const dt = Math.min(.1, (now - last) / 1000); last = now; for (debt += dt; debt >= TICK; debt -= TICK) { old = [me.x, me.y]; step(o.now() / 1000 - debt); }
    record(now); for (const p of players.values()) if (p !== me) replay(p, dt); if (show) replayShow(now);
    // The world moves in fixed steps. What you see is in between the last two, so it's smooth on fast and slow screens.
    const real = [me.x, me.y], k = debt / TICK; if (Math.hypot(real[0] - old[0], real[1] - old[1]) < 90) { me.x = old[0] + (real[0] - old[0]) * k; me.y = old[1] + (real[1] - old[1]) * k; } draw(now, dt); [me.x, me.y] = real;
  }
  const count = () => { const left = Math.max(0, Math.ceil((until - o.now()) / 60000)); info.textContent = [live ? `${Math.max(1, online.size)} here` : 'Connecting…', hidden ? 'You\'re invisible' : '', NAMES[mode], until && left < 100 ? `${left} min left` : ''].filter(Boolean).join(' · '); }, clock = setInterval(count, 10000);
  function close(byMe) {
    if (!open) return; open = false; cancelAnimationFrame(raf); clearInterval(clock); clearTimeout(timer); clearTimeout(asked); clearTimeout(later); clearTimeout(holding); clearInterval(ticker); keep(); $('pform').removeEventListener('submit', typed, true); o.rt.removeChannel(chan); removeEventListener('keydown', down, true); removeEventListener('keyup', up); removeEventListener('blur', still); sizes.disconnect(); $('pin').removeEventListener('focus', still);
    parts.forEach((p, i) => homes[i].replaceWith(p)); rest.forEach(e => e.inert = false); box.remove(); $('plog').scrollTop = 1e6; o.onleave(byMe);
  }
  raf = requestAnimationFrame(frame); runs(); if (!store.get('ytseen', false)) setTimeout(() => { if (open) promo(); }, 1200);
  return {
    close, at: () => `${Math.round(me.x)},${Math.max(0, Math.round(me.y))}`,
    update(w) { mode = MODES[w.mode] ? w.mode : 'normal'; set = MODES[mode]; until = w.until; count(); },
    rename(u) { if (players.has(u)) { unknown.add(u); names(); } },
    act({ k, at, u, d, who, n }) { if (k === 'gift') { for (const p of players.values()) if (who ? p.u === who : p.u !== u) gift(p, d, n, u); return; } if (k === 'troll') { for (const p of players.values()) if (who ? p.u === who : p.u !== u) joke(p, d, u); return; } if (k === 'launch') { me.vy = -1700; me.ground = false; me.on = null; me.jumps = 1; if (me.run) me.run.odd = true; } else if (k === 'bring' && u !== o.me && /^\d+,\d+$/.test(at)) { const [ax, ay] = at.split(',').map(Number); me.x = Math.max(30, Math.min(W - 30, ax + Math.random() * 160 - 80)); me.y = Math.min(FLOOR, ay) - 60; me.vx = me.vy = 0; me.on = null; me.ground = false; me.run = me.back = null; } },
    say(u, t) {
      if (u !== o.me && top.classList.contains('folded')) { missed++; label(); }
      const p = players.get(u); if (!p) return; x.font = `600 15px ${font}`; const lines = ['']; const long = [...t].length > 120 ? [...t].slice(0, 118).join('') + '…' : t;
      for (let w of long.split(' ')) { while (x.measureText(w).width > 230) { let n = w.length; while (n > 1 && x.measureText(w.slice(0, n)).width > 230) n--; lines.push(w.slice(0, n)); w = w.slice(n); } const l = lines.at(-1); if (l && x.measureText(`${l} ${w}`).width > 230) lines.push(w); else lines[lines.length - 1] = l ? `${l} ${w}` : w; }
      p.say = { lines: lines.filter(Boolean).slice(0, 6), end: performance.now() + 4000 + t.length * 50 };
    },
  };
}
