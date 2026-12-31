// Chat with real people, through Supabase. Nothing connects until you join.
// Rooms: "global", or a private one with an 8-character code. The rules (who may do what, the timeouts) are in supabase/schema.sql and
// run on the server; the checks here are for a quick, clear answer, and to filter what other people's messages show.
import { $, el, store } from './util.js';
import { check, HELP } from './safety.js';
import { ROLES, newcomer, realName } from './people.js';
import config, { rpc } from './chat-server.js';
import { look, mine as self, back } from './gate.js';
import { openPowers, power, tag, why as failed } from './powers.js';
import { effect } from './notice.js';
import { openWorld } from './world.js';
import './disco.js';
import { pickName, nameWhy } from './names.js';
import { editLook, card, colorOf, picOf } from './looks.js';
import { avatar, clock as when, group, reactions, reactRow, quote, flash, emojiButton, answering, jumper } from './bubble.js';
import './music.js';

const DAY = 86400000, HIDE_AT = 3; // reports from this many people hide a message
// No waiting between messages, but 6 within 5 seconds is a timeout: 1 minute, then 5, 10, 15... The server counts.
const LINK = /\b(?:https?:\/\/|www\.)[^\s<>"]+|\b(?:[a-z0-9-]+\.)+(?:com|net|org|gg|io|me|tv|ly|xyz|link|app|dev|edu|gov|co|fun)\b(?:\/[^\s<>"]*)?/gi;
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', CODE = /^[A-HJ-NP-Z2-9]{8}$/;

// Things that could lead a stranger to you, or you to them. Returns why, or ''.
export function personal(t) {
  if (/[\w.+-]+\s?(?:@|\(at\))\s?[\w-]+\.\w{2,}/.test(t)) return 'That looks like contact info. Keep it private.'; // before links are taken out, or gmail.com would go with them
  t = t.replace(LINK, ' ').replace(/(^|\s)@(?![\w-]+\s?\.\s?\w)[^\s@]+/g, ' '); // numbers inside a link are fine, and so is @someone
  if (/[\w.]+\s?(?:@|\(at\))\s?\w+/.test(t) || /(?:\d[\s().-]{0,2}){7,}/.test(t) || /\b\d+ \w+(?: \w+)? (?:street|st|avenue|ave|road|rd|drive|lane|blvd|court)\b/i.test(t)) return 'That looks like contact info. Keep it private.';
  if (/\bmy (?:real |full |last |phone |home |snap\w*|insta\w*|discord|tik ?tok|whats ?app|telegram|cell)?\s?(?:name|number|address|user ?name|snap\w*|insta\w*|discord|tik ?tok|whats ?app|telegram|school)\b(?: \w+)? is\b|\bi (?:live (?:in|at|on|near)|go to \w+(?: \w+)? (?:school|high|middle|elementary|academy))\b|\b(?:add|dm|text|call|message|follow) me (?:on|at)\b/i.test(t)) return 'Don\'t share personal info with strangers.';
  if (/\b(?:where (?:do|are) (?:you|u|ya) (?:live|from|at)|(?:what|which) (?:school|city|town|state) (?:do|are|r)|how old (?:are|r) (?:you|u|ya)|what(?:'?s| is) (?:your|ur) (?:real name|age|address|number|snap\w*|insta\w*|discord|school)|send (?:me )?(?:a |your |ur )?(?:pics?|photos?|selfies?|pictures?)|a\/?s\/?l\b|meet (?:up|me|irl)|in real life)\b/i.test(t)) return 'Asking for personal info isn\'t allowed here.';
  return '';
}

export function initPeople(bots) {
  if (!config) return bots; // not set up: only the bots
  const log = $('plog'), state = $('pstate'), input = $('pin');
  let on = false, tab = store.get('chatside', 'bots'), rt = null, chan = null, starting = null, me = null, secret = '', name = '', admin = false, role = null, label = null, mylook = null, by = false, slowed = false, reason = '', banned = false, closed = false, live = false, reports = [], room = back.room || 'global', until = 0, sending = Promise.resolve(), ticking = 0, lastText = '', clock = 0, wanted = '';
  const muted = store.get('muted', {}), shown = new Map(); // message id -> { m, row }
  const names = new Map(), jump = jumper(log), answer = answering($('pform'), input); emojiButton($('pform'), input); // names: everyone seen so far, { n, r, g, s }
  const color = u => colorOf(u, names.get(u)?.s), face = (u, n) => avatar(n, color(u), picOf(names.get(u)?.s));
  let typing = 0, asked = 0, tidying = 0; const regroup = () => { cancelAnimationFrame(tidying); tidying = requestAnimationFrame(() => { group(log); jump.draw(); }); };
  const left = s => (s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}` : Math.floor(s / 60)) + `:${String(s % 60).padStart(2, '0')}`;
  const say = t => state.textContent = t, now = () => Date.now() + clock;
  $('sides').hidden = false;

  // ---- connecting ----
  const call = (fn, args) => rpc(`chat_${fn}`, { p_secret: secret, ...args });
  const connect = () => starting ??= (async () => {
    say('Connecting…'); secret = store.get('chatkey', ''); let who;
    for (let i = 0; !who; i++) try { who = await call('join', { p_name: wanted || newcomer(ROLES[0], []).name }); } catch (e) { if (wanted || !['name', 'bad'].includes(e.code) || i > 4) throw e; } // that name was taken: try another
    if (who.secret) store.set('chatkey', secret = who.secret); // this is what makes you the same person next time
    ({ id: me, name, admin, role, by, banned, closed } = who); reason = who.why; clock = who.now - Date.now(); until = who.until || 0;
    badge(); look();
    const { RealtimeClient } = await import('../vendor/supabase-realtime.js');
    rt = new RealtimeClient(config.url.replace(/^http/, 'ws') + '/realtime/v1', { params: { apikey: config.key } });
  })().catch(e => { starting = null; throw e; });
  function badge() { $('pme').replaceChildren('You are ', el('b', { textContent: name }), ...tag(role, label, mylook), el('button', { type: 'button', className: 'btn', textContent: 'Change name', onclick: () => pickName(name) }), el('button', { type: 'button', className: 'btn', textContent: 'Edit profile', onclick: () => editLook(me) })); $('pme').style.setProperty('--c', color(me)); $('padmin').hidden = !admin; $('ppowers').textContent = role === 'owner' ? 'Owner powers' : 'Moderator powers'; if (admin) owner('reports').catch(() => {}); }
  // The owner or a moderator changed something about you: banned, unbanned, muted, made moderator...
  addEventListener('sic-look', () => {
    if (!me || !self?.known) return; const was = banned; clock = self.now - Date.now(); ({ banned, by } = self); reason = self.why; if (self.until) { until = self.until; slowed = false; } else if (!slowed) until = 0;
    if (self.name !== name || self.tag !== label || JSON.stringify(self.look) !== JSON.stringify(mylook)) { ({ name, tag: label, look: mylook } = self); names.set(me, { n: name, r: self.role, g: label, s: mylook }); here(); badge(); dress(me); world?.rename(me); } pin();
    if (self.role !== role) { role = self.role; admin = !!role; badge(); shown.forEach((_, k) => judge(k)); }
    if (banned && !was) out(); else if (was && !banned && on && tab === 'people') enter(room); else if (tab === 'people') ready();
  });
  function pin() { const t = room === 'global' && !banned && self?.pin; $('ppin').hidden = !t; if (t) $('ppin').replaceChildren(el('b', { textContent: 'Pinned: ' }), ...linked(t)); }
  function ready() {
    clearTimeout(ticking); const ms = until - now(); if (ms > 0) ticking = setTimeout(ready, 1000);
    const why = banned ? `You're banned from this chat.${reason ? ` Reason: ${reason}` : ''}` : !live ? 'Connecting…' : closed && !admin ? 'The chat is paused right now.' : ms > 0 ? `${slowed ? 'Slow mode is on.' : by ? 'You were muted by a moderator.' : 'You went too fast, so you\'re muted.'} You can talk again in ${left(Math.ceil(ms / 1000))}` : '';
    say(why); $('psend').disabled = !!why; $('ppause').textContent = closed ? 'Open chat' : 'Pause chat';
  }

  // ---- rooms ----
  function leave() { if (chan) rt.removeChannel(chan); chan = null; live = false; typed.was = false; clearTimeout(typing); $('ptyping').textContent = ''; $('pwho').replaceChildren(); }
  function enter(to) {
    const again = to === room && log.children.length; leave(); if (to !== room) answer.set(null); room = to; names.set(me, { n: name, r: role, g: label, s: mylook }); const priv = to !== 'global';
    $('roomname').textContent = priv ? `Room ${to}` : 'Global'; $('pglobal').hidden = $('pcopy').hidden = !priv; $('pmake').hidden = priv;
    if (!again) { log.replaceChildren(); shown.clear(); note(priv ? 'Private room. Only people with the code can get in.' : 'You joined the global chat. Say hi!'); }
    pin(); ready(); if (banned) return;
    const c = chan = rt.channel(`room:${to}`, { config: { private: true, presence: { key: me } } }), hear = (event, f) => c.on('broadcast', { event }, ({ payload }) => { if (c === chan) f(payload); });
    hear('msg', add); hear('del', ({ id }) => gone(id)); hear('flag', ({ id, f }) => { const s = shown.get(id); if (s) { s.m.f = f; judge(id); } if (admin) owner('reports'); });
    hear('closed', p => { closed = p.closed; ready(); }); hear('you', ({ u }) => { if (u === me) look(); });
    hear('site', () => setTimeout(look, Math.random() * 1500)); hear('fx', ({ k, t }) => effect(k, t)); hear('world', e => world?.act(e)); hear('name', ({ u, n }) => { if (!realName(n)) return; if (u === me) look(); if (names.has(u)) { names.get(u).n = n; here(); } shown.forEach(({ m, row }) => { if (m.u === u) { m.n = n; if (u !== me) { row.querySelector('.who').firstChild.data = n; row.querySelector('.av')?.replaceWith(face(u, n)); } } }); world?.rename(u); });
    const changed = (u, what) => { if (typeof u !== 'string') return; if (u === me) look(); if (names.has(u)) Object.assign(names.get(u), what); here(); dress(u); world?.rename(u); };
    hear('tag', ({ u, g }) => { if (g === null || typeof g === 'string') changed(u, { g }); }); hear('look', ({ u, s }) => { if (typeof s === 'object') changed(u, { s }); });
    hear('wipe', () => { log.replaceChildren(); shown.clear(); note('The owner cleared the chat.'); }); // a little spread out, so everyone doesn't ask at once
    hear('react', ({ id, u, e, on }) => { const s = shown.get(id); if (s) reacted(s, u, e, on); });
    c.on('presence', { event: 'sync' }, () => { if (c === chan) here(); });
    c.subscribe(async status => {
      if (c !== chan) return;
      live = status === 'SUBSCRIBED'; ready(); if (!live) return;
      c.track({});
      // Loaded after listening has started, and again after every reconnect, so nothing falls in between.
      try { const { list } = await call('history', { p_room: to }); if (c === chan) { const ids = new Set(list.map(m => m.id)), first = list[0]?.id; for (const id of [...shown.keys()]) if (!ids.has(id) && (list.length < 100 || id >= first) && id <= (list.at(-1)?.id ?? 0)) gone(id); list.forEach(add); log.scrollTop = log.scrollHeight; regroup(); } }
      catch (e) { if (e.code === 'denied') { look(); out(); } else say('Couldn\'t load the older messages.'); }
    });
  }
  function out() { banned = true; world?.close(); leave(); log.replaceChildren(); shown.clear(); $('ponline').textContent = 'Not connected'; ready(); }
  const gone = id => { shown.get(id)?.row.remove(); shown.delete(id); regroup(); };
  // Someone changed their tag, color or picture: their messages that are already here follow.
  function dress(u) {
    const w = names.get(u); if (!w) return;
    shown.forEach(({ m, row }) => { if (m.u !== u) return; row.style.setProperty('--c', color(u)); row.querySelector('.av')?.replaceWith(face(u, realName(m.n) ? m.n : 'Someone')); row.querySelectorAll('.who .tag').forEach(t => t.remove()); row.querySelector('.who').firstChild.after(...tag(m.r, w.g, w.s)); });
  }
  // The card you see when you click someone. What's known already shows if the server can't be asked.
  async function profile(u, m) {
    let w = { u, ...names.get(u) }; try { w = (await call('who', { p_ids: [u] })).list[0] || w; } catch {} const n = realName(w.n) ? w.n : 'Someone', p = { u, n };
    if (u === me) return card(w, [['Edit profile', () => editLook(me)], ['Change name', () => pickName(name)]]);
    card(w, [['Mention', () => mention(n)], [muted[u] ? 'Unmute' : admin ? 'Hide for me' : 'Mute', () => { if (muted[u]) delete muted[u]; else muted[u] = n; store.set('muted', muted); shown.forEach((_, k) => judge(k)); mutes(); }], ...(m ? [['Report', () => report(m.id, m).catch(() => say('That didn\'t work. Try again.'))]] : []),
      ...(admin && w.r !== 'owner' ? [['Warn', () => punish('warn', p)], ['Mute for everyone', () => punish('mute', p)], ['Ban', () => punish('ban', p)], ...(role === 'owner' ? [['Kick from website', () => punish('kick', p)]] : [])] : [])]);
  }
  log.addEventListener('click', e => { const row = e.target.closest('.av, .who')?.closest('.msg'); if (row) profile(row.dataset.by, [...shown.values()].find(s => s.row === row)?.m); });
  // Who's in the room and who's typing. Names of people who haven't said anything are asked for, a few at a time.
  function here() {
    if (!chan) return; const st = chan.presenceState(), ids = Object.keys(st), known = ids.filter(u => names.has(u) && realName(names.get(u).n)), more = ids.filter(u => !names.has(u) && u !== me);
    $('ponline').textContent = `${ids.length} online`; known.sort((a, b) => (b === me) - (a === me) || !!names.get(b).r - !!names.get(a).r || names.get(a).n.localeCompare(names.get(b).n));
    $('pwho').replaceChildren(...known.slice(0, 40).map(u => { const { n, r, g, s } = names.get(u), b = el('button', { type: 'button', title: u === me ? 'Your profile' : `${n}'s profile`, onclick: () => profile(u) }, face(u, n), el('span', { textContent: u === me ? `${n} (you)` : n }), ...tag(r, g, s)), li = el('li', {}, b); li.style.setProperty('--c', color(u)); return li; }), ...(known.length > 40 ? [el('li', { className: 'muted', textContent: `and ${known.length - 40} more` })] : []));
    const now3 = known.filter(u => u !== me && !muted[u] && st[u].some(p => p.t)).map(u => names.get(u).n); $('ptyping').textContent = !now3.length ? '' : now3.length === 1 ? `${now3[0]} is typing…` : now3.length === 2 ? `${now3[0]} and ${now3[1]} are typing…` : 'Several people are typing…';
    if (more.length && !asked) asked = setTimeout(async () => { try { for (const w of (await call('who', { p_ids: more.slice(0, 200) })).list) names.set(w.u, w); } catch {} asked = 0; for (const u of more.slice(0, 200)) if (!names.has(u)) names.set(u, { n: '' }); here(); }, 600);
  }
  const mention = n => { const v = input.value; input.value = (v && !/\s$/.test(v) ? v + ' ' : v) + `@${n} `; input.focus(); };
  const typed = on => { clearTimeout(typing); if (on) typing = setTimeout(() => typed(false), 4000); else typing = 0; if (live && chan && !!on !== typed.was) { typed.was = !!on; chan.track(on ? { t: 1 } : {}); } }; typed.was = false;
  input.addEventListener('input', () => { if (!$('psend').disabled) typed(input.value.trim() !== ''); });
  // ---- reactions ----
  function reacted(s, u, e, on) { const map = s.m.e ||= {}, end = log.scrollHeight - log.scrollTop - log.clientHeight < 80, list = (map[e] || []).filter(x => x !== u); map[e] = on ? [...list, u] : list; reactions(s.row, map, me, x => react(s.m.id, x)); if (end) log.scrollTop = log.scrollHeight; }
  async function react(id, e) {
    const s = shown.get(id); if (!s || $('psend').disabled) return; const on = !s.m.e?.[e]?.includes(me); reacted(s, me, e, on);
    try { const r = await call('react', { p_room: room, p_id: id, p_e: e }); if (r.on !== on) reacted(s, me, e, r.on); } catch (err) { reacted(s, me, e, !on); if (err.code === 'fast') { until = err.until; by = err.by; ready(); } else say(err.code === 'many' ? 'Slow down a little with the reactions.' : 'That didn\'t work. Try again.'); }
  }
  const note = t => { log.append(el('p', { className: 'sys', textContent: t })); log.scrollTop = log.scrollHeight; };

  // ---- the 2D world ----
  // The owner sent everyone there: the site switches to the global chat and the world opens over it. Leaving lasts until the next teleport.
  let world = null, away = back.away || 0, asking = false;
  async function teleport(asked) {
    const w = self?.world; $('pworld').hidden = !w || banned; if (!w) return world?.close(); if (window.sicApp) return; // the page around this window goes there
    if (world) return world.update(w); if (banned || self.banned || away === w.id || asking) return;
    asking = true;
    try {
      while ($('loader') || document.querySelector('dialog[open]:not(#powers)')) await new Promise(r => setTimeout(r, 500)); // not in the middle of something else
      if (!store.get('peopleok', false) && !await invite()) { away = w.id; return; }
      store.set('peopleok', true); $('powers')?.close(); if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
      if (!on) $('t-chat').click(); side('people'); await join(); if (room !== 'global') enter('global');
      if (!rt || banned || !self?.world) return;
      world = openWorld({ rt, me, color, now, who: async p_ids => { const { list } = await call('who', { p_ids }); list.forEach(w => names.set(w.u, w)); return list; }, powers: admin ? () => openPowers() : null, call, role: () => role, ban: p => punish('ban', p), onleave: byMe => { world = null; if (byMe) away = self?.world?.id || 0; $('pworld').hidden = !self?.world || banned; } });
      world.update(self.world);
    } finally { asking = false; }
  }
  const invite = () => new Promise(done => {
    const d = el('dialog', { className: 'sure' }), yes = el('button', { type: 'button', className: 'btn main', textContent: 'Let\'s go', onclick: () => { ok = true; d.close(); } }); let ok = false;
    d.append(el('h2', { textContent: 'You\'re being teleported!' }), el('p', { textContent: 'The owner is taking everyone to a 2D world. The others in there are real people. Be kind, and don\'t share your real name, school, address, phone number, photos or accounts.' }), el('div', { className: 'bar' }, el('button', { type: 'button', className: 'btn', textContent: 'Stay here', onclick: () => d.close() }), yes));
    d.onclose = () => { d.remove(); done(ok); }; document.body.append(d); d.showModal(); yes.focus();
  });
  addEventListener('sic-look', () => teleport()); addEventListener('sic-world', e => { if (world) e.detail.at = world.at(); });

  input.value = back.draft || ''; addEventListener('sic-keep', e => Object.assign(e.detail, { away, draft: input.value, room }));

  // ---- messages ----
  function add(m) {
    const id = m.id, mine = m.u === me; if (shown.has(id) || typeof m.t !== 'string' || m.at < now() - DAY) return;
    // Someone could skip the checks on their side, so everything is checked again on yours. Swearing and links are allowed; slurs, sexual and dangerous things aren't.
    if (!mine && (check(m.t, { safe: true }) || personal(m.t))) return; if (realName(m.n)) names.set(m.u, { n: m.n, r: m.r, g: m.g, s: m.s });
    const end = log.scrollHeight - log.scrollTop - log.clientHeight < 80 || mine;
    const row = el('div', { className: 'msg' + (mine ? ' me' : ' has') + (!mine && m.t.toLowerCase().includes(`@${name.toLowerCase()}`) ? ' hey' : '') }), time = when(m.at), shownName = realName(m.n) ? m.n : 'Someone', q = m.q;
    row.dataset.by = m.u; row.dataset.at = m.at;
    row.style.setProperty('--c', color(m.u)); row.append(...(mine ? [] : [face(m.u, shownName)]), el('span', { className: 'who' }, mine ? 'You' : shownName, ...tag(m.r, m.g, m.s), time));
    if (q && typeof q.t === 'string' && !muted[q.u] && !(q.u !== me && (check(q.t, { safe: true }) || personal(q.t)))) row.append(quote(q.u === me ? 'You' : realName(q.n) ? q.n : 'Someone', q.t, () => { const s = shown.get(q.id); s ? flash(s.row) : say('That message is gone.'); }));
    const dots = el('button', { type: 'button', className: 'dots', textContent: '⋯' }), body = el('div', { className: 'b' }, ...linked(m.t));
    dots.setAttribute('aria-label', 'Options for this message'); dots.onclick = () => options(id); row.append(...(mine ? [dots, body] : [body, dots])); 
    const after = [...shown].find(([k]) => k > id)?.[1].row; after ? after.before(row) : log.append(row); // messages can arrive out of order
    shown.set(id, { m, row }); if (after) { const s = [...shown].sort((a, b) => a[0] - b[0]); shown.clear(); s.forEach(([k, v]) => shown.set(k, v)); }
    judge(id); while (shown.size > 200) gone(shown.keys().next().value);
    if (m.e) reactions(row, m.e, me, e => react(id, e)); regroup();
    if (end) log.scrollTop = log.scrollHeight; else if (!row.hidden) jump.missed();
    if (world && !row.hidden && m.at > now() - 10000) world.say(m.u, m.t);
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
  function judge(id) { const { m, row } = shown.get(id), n = m.f || 0; row.hidden = m.u !== me && (!!muted[m.u] || !admin && n >= HIDE_AT); row.style.display = row.hidden ? 'none' : ''; row.classList.toggle('flagged', admin && n > 0); regroup(); }
  function options(id) {
    const { m, row } = shown.get(id), open = row.querySelector('.acts'); if (open) return open.remove();
    const act = (label, f) => el('button', { type: 'button', className: 'btn', textContent: label, onclick: () => { box.remove(); Promise.resolve(f()).catch(() => say('That didn\'t work. Try again.')); } }), box = el('div', { className: 'acts' }); box.append(reactRow(e => { box.remove(); react(id, e); }), act('Profile', () => profile(m.u, m)), act('Reply', () => answer.set({ id, name: m.u === me ? 'yourself' : realName(m.n) ? m.n : 'Someone', text: m.t })));
    if (m.u !== me) box.append(act(admin ? 'Hide for me' : 'Mute', () => { muted[m.u] = m.n; store.set('muted', muted); shown.forEach((_, k) => judge(k)); mutes(); }), act('Report', () => report(id, m)));
    if (m.u === me || admin) box.append(act('Delete', () => call('delete', { p_id: id }).then(() => gone(id))));
    if (admin && m.u !== me && m.r !== 'owner') box.append(act('Warn', () => punish('warn', m)), act('Mute for everyone', () => punish('mute', m)), act('Ban', () => punish('ban', m)), ...(role === 'owner' ? [act('Kick from website', () => punish('kick', m))] : []));
    row.append(box); box.scrollIntoView({ block: 'nearest' });
  }
  const punish = async (what, { u, n }) => { try { if (await power(what, u, n)) note(`${n} is ${{ ban: 'banned', mute: 'muted', warn: 'warned', kick: 'kicked from the website' }[what]}.`); } catch (e) { note(failed(e)); } };
  async function report(id, m) {
    await call('report', { p_id: id });
    muted[m.u] = m.n; store.set('muted', muted); shown.forEach((_, k) => judge(k)); mutes(); note(`Thanks. ${realName(m.n) ? m.n : 'They'} got reported and muted for you.`);
  }
  function mutes() { const n = Object.keys(muted).length; $('pnote').replaceChildren('Messages are deleted after a day. ', ...(n ? [el('button', { type: 'button', className: 'btn', textContent: `Unmute all (${n})`, onclick: () => { for (const k in muted) delete muted[k]; store.set('muted', muted); shown.forEach((_, k) => judge(k)); mutes(); } })] : [])); }
  async function send() {
    const t = input.value.trim().replace(/\s+/g, ' '); if (!t || $('psend').disabled) return;
    const bad = check(t, { safe: true }) || check(`${lastText} ${t}`, { safe: true }), info = personal(t) || personal(`${lastText} ${t}`);
    if (bad?.kind === 'help') { input.value = ''; ready(); return note(`Only you can see this, and your message wasn't sent. ${HELP}`); }
    if (bad) { lastText = ''; return say('That can\'t be sent here.'); }
    if (info) { lastText = ''; return say(info); }
    lastText = t; input.value = ''; typed(false); ready();
    const to = room, re = answer.take()?.id ?? null; return sending = sending.then(() => deliver(to, t, re)); // one after another, so they stay in order
  }
  async function deliver(to, t, re) {
    try { const r = await call('send', { p_room: to, p_text: t, p_re: re }); if (r.until) { until = r.until; by = slowed = false; ready(); } else if (self?.slow && !admin) { until = now() + self.slow * 1000; slowed = true; ready(); } }
    catch (e) {
      if (e.code === 'fast' || e.code === 'slow') { until = e.until; by = e.by; slowed = e.code === 'slow'; } if (e.code === 'closed') closed = true; if (e.code === 'denied') { look(); return out(); }
      input.value ||= t; ready(); if (!$('psend').disabled) say(e.code === 'text' ? 'That can\'t be sent here.' : 'That didn\'t send. Check your internet and try again.');
    }
  }

  // ---- for the owner ----
  async function owner(p_do, p_arg = null) { reports = (await call('admin', { p_do, p_arg })).reports; $('preports').textContent = `Reports (${reports.length})`; }
  $('ppowers').onclick = () => openPowers();
  $('pworld').onclick = () => { if (window.sicApp) return parent.document.getElementById('pworld').click(); away = 0; teleport(true); };
  $('preports').onclick = () => {
    if (!reports.length) return note('No reports.');
    for (const r of reports) {
      const act = (label, f) => el('button', { type: 'button', className: 'btn', textContent: label, onclick: () => Promise.resolve(f()).catch(() => say('That didn\'t work. Try again.')) }), done = async () => { await owner('dismiss', String(r.id)); row.remove(); };
      const row = el('div', { className: 'msg flagged' }, el('span', { className: 'who', textContent: `${r.n} in ${r.room}` }), el('div', { className: 'b', textContent: r.t }), el('div', { className: 'acts' }, act('Delete message', async () => { await call('delete', { p_id: r.id }).catch(e => { if (e.code !== 'denied') throw e; }); gone(r.id); await done(); }), act('Ban', () => punish('ban', r)), act('Dismiss', done)));
      log.append(row);
    }
    log.scrollTop = log.scrollHeight;
  };
  $('ppause').onclick = () => { const to = !closed; return owner(to ? 'pause' : 'open').then(() => { closed = to; ready(); }).catch(() => say('That didn\'t work. Try again.')); };

  // ---- buttons ----
  $('pform').onsubmit = e => { e.preventDefault(); send(); };
  $('pmake').onclick = () => { if (rt) enter([...crypto.getRandomValues(new Uint8Array(8))].map(n => LETTERS[n % 32]).join('')); };
  $('pmore').onclick = () => $('pmore').setAttribute('aria-expanded', $('people').querySelector('aside').classList.toggle('open')); // on small screens this part is folded away
  $('pglobal').onclick = () => enter('global');
  $('pcopy').onclick = () => navigator.clipboard.writeText(room).then(() => say('Code copied.'), () => say(`The code is ${room}`));
  $('pjoin').onsubmit = e => { e.preventDefault(); const c = $('pcode').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!rt) return; if (!CODE.test(c)) return say('Room codes have 8 letters and numbers.'); $('pcode').value = ''; enter(c); };
  async function join() {
    $('prules').hidden = true; log.hidden = $('pform').hidden = false; mutes();
    try { await connect(); if (on && tab === 'people' && !chan) enter(room); }
    catch (e) {
      if (wanted && e.code) { $('prules').hidden = false; log.hidden = $('pform').hidden = true; say(''); $('pnamesaid').textContent = nameWhy(e); store.set('peopleok', false); return $('pname').focus(); }
      console.error(e); say('Couldn\'t connect. Your school\'s network might block it. '); state.append(el('button', { type: 'button', className: 'btn', textContent: 'Try again', onclick: join }));
    }
  }
  if (store.get('chatkey', '')) $('pnamerow').hidden = $('pnamesaid').hidden = true; // they already have one
  $('pok').onclick = () => { wanted = $('pname').value.trim(); store.set('peopleok', true); join(); };

  function side(to) {
    tab = to; store.set('chatside', to); const p = to === 'people';
    $('people').hidden = !p; $('bots').hidden = p; $('topeople').setAttribute('aria-pressed', p); $('tobots').setAttribute('aria-pressed', !p);
    if (!on) return;
    if (p) { bots.hide(); if (store.get('peopleok', false)) join(); } else { leave(); bots.show(); }
  }
  $('tobots').onclick = () => side('bots'); $('topeople').onclick = () => side('people');
  side(tab);
  return {
    show() { on = true; side(tab); },
    hide() { on = false; world?.close(true); tab === 'people' ? leave() : bots.hide(); }, // no connection is used while you're elsewhere
  };
}
