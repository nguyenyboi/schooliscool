// Chat with real people, through Firebase (Realtime Database + anonymous sign-in). The library only loads once you join.
// Rooms: "global", or a private one with an 8-character code. What anyone may read or write is enforced by firebase/database.rules.json;
// the checks here are for a quick, clear answer, and to filter what other people's messages show.
import { $, el, store } from './util.js';
import { check, HELP } from './safety.js';
import { ROLES, newcomer, realName } from './people.js';
import config from './firebase-config.js';

const DAY = 86400000, HIDE_AT = 3; // reports from this many people hide a message
// No waiting between messages, but BURST of them within WINDOW ms is a timeout: 1 minute, then 5, 10, 15... It starts over a day after the last one.
// The same numbers are in database.rules.json, so nobody can skip it.
const BURST = 6, WINDOW = 5000, timeout = strikes => (strikes === 1 ? 1 : (strikes - 1) * 5) * 60000;
const LINK = /\b(?:https?:\/\/|www\.)[^\s<>"]+|\b(?:[a-z0-9-]+\.)+(?:com|net|org|gg|io|me|tv|ly|xyz|link|app|dev|edu|gov|co|fun)\b(?:\/[^\s<>"]*)?/gi;
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', CODE = /^[A-HJ-NP-Z2-9]{8}$/;
const COLORS = ['#ffd95a', '#86ccff', '#ff9ab3', '#ffb27a', '#93eaae', '#cdb4ff', '#7fe5e0', '#f7a8ff', '#d3e86b', '#a9c1ff'];
const color = uid => COLORS[[...uid].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % COLORS.length];

// Things that could lead a stranger to you, or you to them. Returns why, or ''.
export function personal(t) {
  t = t.replace(LINK, ' '); // numbers inside a link are fine
  if (/[\w.]+\s?(?:@|\(at\))\s?\w+/.test(t) || /(?:\d[\s().-]{0,2}){7,}/.test(t) || /\b\d+ \w+(?: \w+)? (?:street|st|avenue|ave|road|rd|drive|lane|blvd|court)\b/i.test(t)) return 'That looks like contact info. Keep it private.';
  if (/\bmy (?:real |full |last |phone |home |snap\w*|insta\w*|discord|tik ?tok|whats ?app|telegram|cell)?\s?(?:name|number|address|user ?name|snap\w*|insta\w*|discord|tik ?tok|whats ?app|telegram|school)\b(?: \w+)? is\b|\bi (?:live (?:in|at|on|near)|go to \w+(?: \w+)? (?:school|high|middle|elementary|academy))\b|\b(?:add|dm|text|call|message|follow) me (?:on|at)\b/i.test(t)) return 'Don\'t share personal info with strangers.';
  if (/\b(?:where (?:do|are) (?:you|u|ya) (?:live|from|at)|(?:what|which) (?:school|city|town|state) (?:do|are|r)|how old (?:are|r) (?:you|u|ya)|what(?:'?s| is) (?:your|ur) (?:real name|age|address|number|snap\w*|insta\w*|discord|school)|send (?:me )?(?:a |your |ur )?(?:pics?|photos?|selfies?|pictures?)|a\/?s\/?l\b|meet (?:up|me|irl)|in real life)\b/i.test(t)) return 'Asking for personal info isn\'t allowed here.';
  return '';
}

export function initPeople(bots) {
  if (!config) return bots; // not set up: only the bots
  const log = $('plog'), state = $('pstate'), input = $('pin');
  let on = false, tab = store.get('chatside', 'bots'), fb = null, starting = null, me = null, name = '', admin = false, closed = false, room = 'global', off = [], rate = {}, sending = Promise.resolve(), ticking = 0, lastText = '', clock = 0;
  const muted = store.get('muted', {}), shown = new Map(), flags = {}; // message id -> { m, row }
  const say = t => state.textContent = t, at = path => fb.ref(fb.db, path), now = () => Date.now() + clock;
  $('sides').hidden = false;

  // ---- connecting ----
  const connect = () => starting ??= (async () => {
    say('Connecting…');
    const [A, U, D] = await Promise.all(['app', 'auth', 'database'].map(n => import(`../vendor/firebase/firebase-${n}.js`)));
    const app = A.initializeApp(config), auth = U.initializeAuth(app, { persistence: [U.indexedDBLocalPersistence, U.browserLocalPersistence] }), db = D.getDatabase(app);
    if (config.emulator) { U.connectAuthEmulator(auth, config.emulator.auth, { disableWarnings: true }); D.connectDatabaseEmulator(db, '127.0.0.1', config.emulator.db); } // for testing
    await auth.authStateReady(); me = (auth.currentUser || (await U.signInAnonymously(auth)).user).uid; fb = { ...D, db };
    name = (await D.get(at(`users/${me}`))).val();
    if (!name) { name = newcomer(ROLES[0], []).name; await D.set(at(`users/${me}`), name); }
    $('pme').replaceChildren('You are ', el('b', { textContent: name, title: 'Click to copy your ID', onclick: () => navigator.clipboard.writeText(me).then(() => say('Your ID is copied.'), () => say(`Your ID: ${me}`)) })); $('pme').style.setProperty('--c', color(me));
    D.onValue(at('.info/serverTimeOffset'), s => clock = s.val() || 0);
    D.onValue(at('closed'), s => { closed = s.val() === true; $('ppause').textContent = closed ? 'Open chat' : 'Pause chat'; ready(); });
    D.onValue(at(`last/${me}`), s => { rate = s.val() || {}; ready(); });
    D.onValue(at(`bans/${me}`), s => { if (s.val()) { leave(); log.replaceChildren(); fb.banned = true; ready(); } });
    D.onValue(at(`admins/${me}`), s => { admin = s.val() === true; $('padmin').hidden = !admin; if (admin) D.onValue(at('reports'), r => { reports = r.val() || {}; $('preports').textContent = `Reports (${Object.keys(reports).length})`; }); });
    // Counted as online while connected; Firebase clears it when the connection drops.
    D.onValue(at('.info/connected'), s => { live = s.val() === true; if (live) here(); ready(); });
  })().catch(e => { starting = null; throw e; });
  let live = false, reports = {};
  const here = () => { const r = at(`rooms/${room}/online/${me}`); fb.onDisconnect(r).remove().then(() => fb.set(r, true)).catch(() => {}); };
  const left = () => rate.d ? rate.d + timeout(rate.s) - now() : 0;
  function ready() {
    clearTimeout(ticking); const ms = left(); if (ms > 0) ticking = setTimeout(ready, 1000);
    const why = fb?.banned ? 'You can\'t use this chat anymore.' : !live ? 'Connecting…' : closed && !admin ? 'The chat is paused right now.' : ms > 0 ? `You went too fast, so you're muted. You can talk again in ${Math.floor(Math.ceil(ms / 1000) / 60)}:${String(Math.ceil(ms / 1000) % 60).padStart(2, '0')}` : '';
    say(why); $('psend').disabled = !!why;
  }

  // ---- rooms ----
  function leave() { off.forEach(f => f()); off = []; shown.clear(); for (const k in flags) delete flags[k]; if (me && live) { const r = at(`rooms/${room}/online/${me}`); fb.onDisconnect(r).cancel(); fb.remove(r).catch(() => {}); } }
  function enter(to) {
    leave(); room = to; const priv = to !== 'global', msgs = at(`rooms/${to}/msgs`), gone = () => say('This room can\'t be opened.');
    $('roomname').textContent = priv ? `Room ${to}` : 'Global'; $('pglobal').hidden = $('pcopy').hidden = !priv; $('pmake').hidden = priv; log.replaceChildren();
    const last = fb.query(msgs, fb.orderByKey(), fb.limitToLast(100));
    off = [
      fb.onChildAdded(last, s => add(s.key, s.val()), gone), fb.onChildRemoved(last, s => { shown.get(s.key)?.row?.remove(); shown.delete(s.key); }),
      fb.onValue(at(`rooms/${to}/flags`), s => { const all = s.val() || {}; for (const k in flags) delete flags[k]; for (const k in all) flags[k] = Object.keys(all[k]).length; shown.forEach((_, id) => judge(id)); }, () => {}),
      fb.onValue(at(`rooms/${to}/online`), s => $('ponline').textContent = `${s.size} online`, () => {}),
    ];
    if (live) here();
    note(priv ? 'Private room. Only people with the code can get in.' : 'You joined the global chat. Say hi!');
    // The free plan has no server to tidy up, so whoever joins clears out what's over a day old.
    fb.get(fb.query(msgs, fb.orderByChild('at'), fb.endAt(now() - DAY - 60000), fb.limitToFirst(50))).then(s => { const u = {}; s.forEach(c => { u[`msgs/${c.key}`] = u[`flags/${c.key}`] = null; }); if (s.size) return fb.update(at(`rooms/${to}`), u); }).catch(() => {});
  }
  const note = t => { log.append(el('p', { className: 'sys', textContent: t })); log.scrollTop = log.scrollHeight; };

  // ---- messages ----
  function add(id, m) {
    const mine = m.u === me; if (typeof m.t !== 'string' || m.at < now() - DAY) return;
    // Someone could skip the checks on their side, so everything is checked again on yours. Swearing and links are allowed; slurs, sexual and dangerous things aren't.
    if (!mine && (check(m.t, { safe: true }) || personal(m.t))) return;
    const end = log.scrollHeight - log.scrollTop - log.clientHeight < 80 || mine;
    const row = el('div', { className: 'msg' + (mine ? ' me' : '') }), time = el('time', { textContent: new Date(m.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) });
    row.style.setProperty('--c', color(m.u)); row.append(el('span', { className: 'who' }, mine ? 'You' : realName(m.n) ? m.n : 'Someone', time));
    const dots = el('button', { type: 'button', className: 'dots', textContent: '⋯' }), body = el('div', { className: 'b' }, ...linked(m.t));
    dots.setAttribute('aria-label', 'Options for this message'); dots.onclick = () => options(id); row.append(...(mine ? [dots, body] : [body, dots])); log.append(row); shown.set(id, { m, row }); judge(id);
    if (end) log.scrollTop = log.scrollHeight;
  }
  // Links can be clicked, after a look at where they really go.
  function linked(t) {
    const out = []; let i = 0;
    for (const m of t.matchAll(LINK)) {
      let url; try { url = new URL(/^https?:/i.test(m[0]) ? m[0] : 'https://' + m[0]); } catch { continue; }
      out.push(t.slice(i, m.index), el('a', { href: url.href, target: '_blank', rel: 'noopener noreferrer nofollow', textContent: m[0], onclick: e => { if (!confirm(`A stranger posted this link. Open ${url.host}?`)) e.preventDefault(); } })); i = m.index + m[0].length;
    }
    return [...out, t.slice(i)];
  }
  function judge(id) { const { m, row } = shown.get(id), n = flags[id] || 0; row.hidden = m.u !== me && (!!muted[m.u] || !admin && n >= HIDE_AT); row.style.display = row.hidden ? 'none' : ''; row.classList.toggle('flagged', admin && n > 0); }
  function options(id) {
    const { m, row } = shown.get(id), open = row.querySelector('.acts'); if (open) return open.remove();
    const act = (label, f) => el('button', { type: 'button', className: 'btn', textContent: label, onclick: () => { box.remove(); Promise.resolve(f()).catch(() => say('That didn\'t work. Try again.')); } }), box = el('div', { className: 'acts' });
    if (m.u !== me) box.append(act('Mute', () => { muted[m.u] = m.n; store.set('muted', muted); shown.forEach((_, k) => judge(k)); mutes(); }), act('Report', () => report(id, m)));
    if (m.u === me || admin) box.append(act('Delete', () => erase(room, id)));
    if (admin && m.u !== me) box.append(act('Ban', () => ban(m.u, m.n)));
    row.append(box); box.scrollIntoView({ block: 'nearest' });
  }
  const erase = (r, id) => fb.update(at(`rooms/${r}`), { [`msgs/${id}`]: null, [`flags/${id}`]: null });
  const ban = async (u, n) => { if (!confirm(`Ban ${n}?`)) return; await fb.set(at(`bans/${u}`), true); note(`${n} is banned.`); };
  async function report(id, m) {
    // The first report also keeps a copy for the owner; that fails if there's already one, which is fine.
    await fb.set(at(`reports/${id}`), { room, u: m.u, n: m.n, t: m.t, by: me, at: fb.serverTimestamp() }).catch(() => {});
    await fb.set(at(`rooms/${room}/flags/${id}/${me}`), true).catch(() => {}); // already reported by you
    muted[m.u] = m.n; store.set('muted', muted); shown.forEach((_, k) => judge(k)); mutes(); note(`Thanks. ${realName(m.n) ? m.n : 'They'} got reported and muted for you.`);
  }
  function mutes() { const n = Object.keys(muted).length; $('pnote').replaceChildren('Messages are deleted after a day. ', ...(n ? [el('button', { type: 'button', className: 'btn', textContent: `Unmute all (${n})`, onclick: () => { for (const k in muted) delete muted[k]; store.set('muted', muted); shown.forEach((_, k) => judge(k)); mutes(); } })] : [])); }
  async function send() {
    const t = input.value.trim().replace(/\s+/g, ' '); if (!t || $('psend').disabled) return;
    const bad = check(t, { safe: true }) || check(`${lastText} ${t}`, { safe: true }), info = personal(t) || personal(`${lastText} ${t}`);
    if (bad?.kind === 'help') { input.value = ''; ready(); return note(`Only you can see this, and your message wasn't sent. ${HELP}`); }
    if (bad) { lastText = ''; return say('That can\'t be sent here.'); }
    if (info) { lastText = ''; return say(info); }
    lastText = t; input.value = ''; ready();
    const to = room; sending = sending.then(() => deliver(to, t)).catch(() => { input.value ||= t; if (left() <= 0) say('That message wasn\'t accepted. Change it and try again.'); }); // one after another, so the count stays right
    return sending;
  }
  async function deliver(to, t) {
    const stamp = fb.serverTimestamp(), go = fresh => {
      const id = fb.push(at(`rooms/${to}/msgs`)).key, c = fresh ? 1 : rate.c + 1, r = { id, at: stamp, w: fresh ? stamp : rate.w, c, s: rate.s ?? null, d: rate.d ?? null };
      if (c >= BURST) { r.s = rate.d && now() - rate.d < DAY ? rate.s + 1 : 1; r.d = stamp; }
      return fb.update(at('/'), { [`rooms/${to}/msgs/${id}`]: { u: me, n: name, t, at: stamp }, [`last/${me}`]: r });
    };
    if (left() > 0) throw 0;
    const fresh = !rate.w || now() - rate.w >= WINDOW;
    try { await go(fresh); } catch (e) { if (!fresh || !rate.w) throw e; await go(false); } // our clock was slightly ahead of the server's
  }

  // ---- for the owner ----
  $('preports').onclick = () => {
    const list = Object.entries(reports); if (!list.length) return note('No reports.');
    for (const [id, r] of list) {
      const act = (label, f) => el('button', { type: 'button', className: 'btn', textContent: label, onclick: () => Promise.resolve(f()).catch(() => say('That didn\'t work. Try again.')) }), done = async () => { await fb.remove(at(`reports/${id}`)); row.remove(); };
      const row = el('div', { className: 'msg flagged' }, el('span', { className: 'who', textContent: `${r.n} in ${r.room}` }), el('div', { className: 'b', textContent: r.t }), el('div', { className: 'acts' }, act('Delete message', async () => { await erase(r.room, id); await done(); }), act('Ban', () => ban(r.u, r.n)), act('Dismiss', done)));
      log.append(row);
    }
    log.scrollTop = log.scrollHeight;
  };
  $('ppause').onclick = () => fb.set(at('closed'), !closed).catch(() => say('That didn\'t work. Try again.'));

  // ---- buttons ----
  $('pform').onsubmit = e => { e.preventDefault(); send(); };
  $('pmake').onclick = () => { if (fb) enter([...crypto.getRandomValues(new Uint8Array(8))].map(n => LETTERS[n % 32]).join('')); };
  $('pglobal').onclick = () => enter('global');
  $('pcopy').onclick = () => navigator.clipboard.writeText(room).then(() => say('Code copied.'), () => say(`The code is ${room}`));
  $('pjoin').onsubmit = e => { e.preventDefault(); const c = $('pcode').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!fb) return; if (!CODE.test(c)) return say('Room codes have 8 letters and numbers.'); $('pcode').value = ''; enter(c); };
  async function join() {
    $('prules').hidden = true; log.hidden = $('pform').hidden = false; mutes();
    const first = !fb;
    try { await connect(); if (first) enter(room); if (!on || tab !== 'people') return fb.goOffline(fb.db); fb.goOnline(fb.db); }
    catch (e) { console.error(e); say('Couldn\'t connect. Your school\'s network might block it. '); state.append(el('button', { type: 'button', className: 'btn', textContent: 'Try again', onclick: join })); }
  }
  $('pok').onclick = () => { store.set('peopleok', true); join(); };

  function side(to) {
    tab = to; store.set('chatside', to); const p = to === 'people';
    $('people').hidden = !p; $('bots').hidden = p; $('topeople').setAttribute('aria-pressed', p); $('tobots').setAttribute('aria-pressed', !p);
    if (!on) return;
    if (p) { bots.hide(); if (store.get('peopleok', false)) join(); } else { if (fb) fb.goOffline(fb.db); bots.show(); }
  }
  $('tobots').onclick = () => side('bots'); $('topeople').onclick = () => side('people');
  side(tab);
  return {
    show() { on = true; side(tab); },
    hide() { on = false; tab === 'people' ? fb && fb.goOffline(fb.db) : bots.hide(); }, // no connection is used while you're elsewhere
  };
}
