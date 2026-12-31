// The panel for the owner and moderators: everyone in the chat, what can be done to them, and the history of it.
// The server checks who may do what (supabase/owner.sql), so opening this without being one of them does nothing.
import { el, store, emit } from './util.js';
import config, { rpc } from './chat-server.js';
import { mine, look } from './gate.js';
import { ROLES, newcomer } from './people.js';
import { emojis } from './notice.js';

export const tag = (role, own, s) => [...(role ? [el('span', { className: `tag ${role}`, textContent: role === 'owner' ? 'OWNER' : 'MOD' })] : []), ...(own ? [el('span', { className: `tag own${s?.k && /^[a-z]+$/.test(s.k) ? ` t-${s.k}` : ''}`, textContent: own })] : [])];
const TIMES = { 5: '5 minutes', 15: '15 minutes', 60: '1 hour', 360: '6 hours', 1440: '1 day', 10080: '1 week', 43200: '30 days' };
const DID = { ban: 'banned', unban: 'unbanned', kick: 'kicked from the website', back: 'brought back', mute: 'muted', unmute: 'unmuted', mod: 'made a moderator', unmod: 'no longer a moderator', clear: 'messages deleted', pause: 'Chat paused', open: 'Chat opened', warn: 'warned', tag: 'got a new tag', rename: 'got a new name', notice: 'Announcement changed', pin: 'Pinned message changed', slow: 'Slow mode changed', word: 'Word blocked', unword: 'Word unblocked', wipe: 'Global chat cleared', shout: 'Shouted', tp: 'Everyone teleported', untp: '2D world closed', disco: 'Disco started', undisco: 'Disco stopped', mode: '2D world changed', song: 'Song played', fresh: 'Everyone refreshed', name: 'changed their name' };
const call = (fn, args) => rpc(`chat_${fn}`, { p_secret: store.get('chatkey', ''), ...args });
const when = at => new Date(at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const btn = (text, onclick, main) => el('button', { type: 'button', className: 'btn' + (main ? ' main' : ''), textContent: text, onclick });
export const why = e => ({ denied: 'You can\'t do that to them.', already: 'That\'s already done.', tag: 'Tags are up to 12 characters, with no bad words, and can\'t look like OWNER or MOD.', name: 'That name is taken or isn\'t allowed.', word: 'Use 2 to 20 letters and numbers.', full: 'There\'s room for 20 songs. Delete one first.' })[e.code] || 'That didn\'t work. Check your internet and try again.';

const box = el('dialog', { id: 'powers' }), title = el('h2', { id: 'powerstitle' }), body = el('div'), said = el('p', { className: 'muted' }), tabs = el('div', { className: 'bar' });
said.setAttribute('role', 'status'); box.setAttribute('aria-labelledby', 'powerstitle'); box.append(el('div', { className: 'top' }, title, btn('Close', () => box.close())), tabs, said, body); document.body.append(box);
const say = t => said.textContent = t; let turn = 0;

// Asks for some text (or none) and for how long: a list of times, with "until I undo it" for bans. Resolves with { p_why, p_min }, or null if it was cancelled.
const ask = (head, text, go, reason, time, need, was = '') => new Promise(done => {
  const d = el('dialog', { className: 'sure' }), r = el('input', { type: 'text', maxLength: 100, autocomplete: 'off', required: !!need, value: was }), t = el('select', {}, ...(time === 'ban' ? [new Option('Until I undo it', '')] : []), ...Object.entries(TIMES).map(([v, l]) => new Option(l, v))); if (time === 'mute') t.value = 60; let out = null;
  const f = el('form', {}, el('h2', { textContent: head }), el('p', { textContent: text }), ...(time ? [el('label', { className: 'setting' }, el('span', { textContent: 'For how long' }), t)] : []), ...(reason ? [el('label', { className: 'setting' }, el('span', { textContent: reason }), r)] : []), el('div', { className: 'bar' }, btn('Cancel', () => d.close()), el('button', { className: 'btn main', textContent: go })));
  f.onsubmit = e => { e.preventDefault(); out = { p_why: reason ? r.value : null, p_min: time && t.value ? +t.value : null }; d.close(); };
  d.append(f); d.onclose = () => { d.remove(); done(out); }; document.body.append(d); d.showModal();
});
const WHY = 'Reason (optional)';
const ASK = {
  ban: n => [`Ban ${n}?`, 'They can\'t read or write in the chat. They\'ll see the reason.', 'Ban', WHY, 'ban'], kick: n => [`Kick ${n} off the whole website?`, 'The site closes for them. They\'ll see the reason.', 'Kick', WHY, 'ban'],
  mute: n => [`Mute ${n}?`, 'They can still read the chat.', 'Mute', WHY, 'mute'], mod: n => [`Make ${n} a moderator?`, 'They\'ll be able to warn, ban and mute people, delete messages, read reports, pause the chat and see this history. They can\'t kick people or touch you.', 'Make moderator'],
  clear: n => [`Delete everything ${n} said?`, 'Their messages disappear for everyone.', 'Delete messages'], warn: n => [`Warn ${n}`, 'It pops up on their screen. Nobody else sees it.', 'Send warning', 'Warning', '', true],
  tag: (n, w) => [`Tag for ${n}`, 'Everyone sees it beside their name. Leave it blank for no tag.', 'Save tag', 'Tag, like VIP', '', false, w.tag || ''], rename: n => [`Give ${n} a new name`, 'It changes on their old messages too.', 'Save name', 'New name (blank for a random one)'],
};
// Does one thing to one person. Resolves true if it happened.
export async function power(p_do, u, n, w = {}) { const extra = ASK[p_do] ? await ask(...ASK[p_do](n, w)) : {}; if (!extra) return false; if (p_do === 'rename') extra.p_why = extra.p_why.trim() || newcomer(ROLES[0], []).name; await call('power', { p_do, p_who: u, ...extra }); return true; }

function people(only = '') {
  const find = el('input', { type: 'search', placeholder: 'Find a name', autocomplete: 'off' }), pick = el('select', {}, new Option('Everyone', ''), new Option('Banned or kicked', 'banned'), new Option('Muted', 'muted'), new Option('Moderators', 'mods')), list = el('ul'); find.setAttribute('aria-label', 'Find a name'); pick.setAttribute('aria-label', 'Who to show'); pick.value = only;
  const load = async () => {
    const n = ++turn; try { const r = await call('people', { p_find: find.value.trim(), p_only: pick.value }); if (n !== turn) return; list.replaceChildren(...r.list.map(w => person(w, r.now))); if (!r.list.length) list.append(el('li', { className: 'muted', textContent: 'Nobody here.' })); } catch (e) { if (n === turn) say(why(e)); }
  };
  const person = (w, now) => {
    const boss = mine?.role === 'owner', act = (label, d) => btn(label, async () => { try { if (await power(d, w.u, w.n, w)) { await load(); say(`${w.n}: ${DID[d]}.`); } } catch (e) { say(why(e)); } });
    const self = boss && w.role === 'owner', can = w.role !== 'owner' && (boss || !w.role && !w.kicked), quiet = w.until > now, till = w.lift ? ` until ${when(w.lift)}` : '', status = [w.kicked ? `Kicked from the website${till}` : w.banned ? `Banned${till}` : quiet ? `Muted until ${when(w.until)}` : '', w.why && `Reason: ${w.why}`, w.account && `Account: ${w.account}`, `Last here ${when(w.seen)}`].filter(Boolean).join(' · ');
    return el('li', { className: w.banned ? 'off' : '' }, el('div', {}, el('b', { textContent: w.n }), ...tag(w.role, w.tag), el('small', { className: 'muted', textContent: status })), ...(can ? [el('div', { className: 'acts' },
      ...(w.kicked ? [act('Bring back', 'back')] : w.banned ? [act('Unban', 'unban'), ...(boss ? [act('Kick from website', 'kick')] : [])] : [act('Warn', 'warn'), quiet ? act('Unmute', 'unmute') : act('Mute', 'mute'), act('Ban', 'ban'), ...(boss ? [act('Kick from website', 'kick'), w.role ? act('Remove moderator', 'unmod') : act('Make moderator', 'mod')] : [])]), act('Delete messages', 'clear'), ...(boss ? [act('Tag', 'tag'), act('New name', 'rename')] : []))] : self ? [el('div', { className: 'acts' }, act('Tag', 'tag'), act('New name', 'rename'))] : []));
  };
  let wait; find.oninput = () => { clearTimeout(wait); wait = setTimeout(load, 250); }; pick.onchange = load; body.replaceChildren(el('div', { className: 'find' }, find, pick), list); load();
}
function history(bans = true) {
  const c = el('input', { type: 'checkbox', checked: bans, onchange: () => history(c.checked) }), list = el('ul'), more = btn('Show older', () => load()); let last = null; more.hidden = true;
  const load = async () => {
    const n = ++turn; try {
      const r = await call('log', { p_before: last, p_bans: bans }); if (n !== turn) return;
      list.append(...r.list.map(a => el('li', {}, el('div', {}, ...(a.n ? [el('b', { textContent: a.n }), ` ${DID[a.did]}`] : [DID[a.did]]), a.mins ? ` for ${TIMES[a.mins] || `${a.mins} minutes`}` : '', el('small', { className: 'muted', textContent: [`${when(a.at)} by ${a.by}`, a.why && (a.n && !['tag', 'rename', 'name'].includes(a.did) ? `Reason: ${a.why}` : `“${a.why}”`)].filter(Boolean).join(' · ') })))));
      if (!list.children.length) list.append(el('li', { className: 'muted', textContent: 'Nothing yet.' })); last = r.list.at(-1)?.id; more.hidden = r.list.length < 50;
    } catch (e) { if (n === turn) say(why(e)); }
  };
  body.replaceChildren(el('label', { className: 'switch' }, c, el('span', { textContent: 'Only bans, unbans, kicks and bring-backs' })), list, more); load();
}
// Things that affect everyone. Only the owner has this tab.
function everyone() {
  const wrap = el('div', { className: 'every' }); body.replaceChildren(wrap);
  const set = async (p_do, p_arg = null, p_min = null, ok = 'Done.') => { try { const s = await call('set', { p_do, p_arg, p_min }); if (p_do !== 'fx') { if (wrap.isConnected) draw(s); look(); } if (ok) say(ok); } catch (e) { say(why(e)); } };
  const line = (label, props, go, f, ...extra) => { const i = el('input', { type: 'text', autocomplete: 'off', ...props }), form = el('form', {}, el('label', { className: 'setting' }, el('span', { textContent: label }), i), el('div', { className: 'acts' }, ...extra, el('button', { className: 'btn main', textContent: go }))); form.onsubmit = e => { e.preventDefault(); f(i.value); }; return form; };
  const draw = s => {
    const time = el('select', {}, ...Object.entries(TIMES).map(([v, l]) => new Option(l, v)), new Option('Until I remove it', '')); time.value = 60; time.setAttribute('aria-label', 'How long the announcement stays');
    const party = el('select', { ariaLabel: 'How long the disco lasts' }, ...Object.entries({ 5: '5 minutes', 10: '10 minutes', 30: '30 minutes', 60: '1 hour', 180: '3 hours' }).map(([v, l]) => new Option(l, v))); party.value = 10;
    const slow = el('select', { onchange: () => set('slow', slow.value, null, slow.value === '0' ? 'Slow mode is off.' : 'Slow mode is on.') }, ...Object.entries({ 0: 'Off', 5: '5 seconds', 10: '10 seconds', 30: '30 seconds', 60: '1 minute', 300: '5 minutes' }).map(([v, l]) => new Option(l, v))); slow.value = s.slow;
    wrap.replaceChildren(
      el('p', { className: 'muted', textContent: `${s.people} people have joined, ${s.today} here in the last day, ${s.accounts} accounts, ${s.messages} messages, ${s.banned} banned.` }),
      el('div', { className: 'setting' }, el('span', { textContent: 'Give everyone the newest version of the site' }), el('div', { className: 'acts' }, btn('Refresh everyone', async () => { if (await ask('Refresh everyone?', 'The site reloads for everyone who has it open, you too, and they stay on the tab they\'re on. Games start over, but scores are saved.', 'Refresh everyone')) set('fresh', null, null, 'Refreshing everyone.'); }, true))),
      line('Announcement on the whole website', { maxLength: 200, required: true, value: s.notice?.t || '' }, 'Announce', t => set('notice', t, time.value ? +time.value : null, 'Announced. Everyone sees it within 30 seconds.'), time, ...(s.notice ? [btn('Remove', () => set('notice', '', null, 'Announcement removed.'))] : [])),
      line('Pinned message in the global chat', { maxLength: 200, required: true, value: s.pin || '' }, 'Pin', t => set('pin', t, null, 'Pinned.'), ...(s.pin ? [btn('Unpin', () => set('pin', '', null, 'Unpinned.'))] : [])),
      el('label', { className: 'setting' }, el('span', { textContent: 'Slow mode: time between messages' }), slow),
      line('Block a word in the chat', { maxLength: 20, required: true }, 'Block', t => set('word', t, null, 'Blocked.')),
      ...(s.words.length ? [el('div', { className: 'acts' }, ...s.words.map(w => { const b = btn(`${w} ✕`, () => set('unword', w, null, `"${w}" is allowed again.`)); b.setAttribute('aria-label', `Unblock ${w}`); return b; }))] : []),
      line('Rain any emoji on the global chat (up to 6)', { maxLength: 40, required: true, placeholder: '🦖🌮' }, 'Make it rain', t => { const e = emojis(t).join(''); if (e) set('fx', e, null, `Raining ${e}`); else say('Put in at least one emoji.'); }),
      el('div', { className: 'setting' }, el('span', { textContent: 'Effects on the global chat' }), el('div', { className: 'acts' }, ...[['🎉🎊✨', '🎉 Confetti'], ['❤️💖💛', '❤️ Hearts'], ['shake', 'Shake'], ['flip', 'Upside down'], ['rainbow', 'Rainbow']].map(([k, t]) => btn(t, () => set('fx', k, null, 'Sent.'))))),
      el('div', { className: 'setting' }, el('span', { textContent: 'Disco lights on the whole website' }), el('div', { className: 'acts' }, party, btn(s.disco ? 'Restart the disco' : 'Start the disco', () => set('disco', null, +party.value, 'Disco! Everyone sees it within 30 seconds.'), true), ...(s.disco ? [btn('Stop the disco', () => set('undisco', null, null, 'The disco is over.'))] : []))),
      line('Shout: giant text on the global chat', { maxLength: 80, required: true }, 'Shout', t => set('shout', t, null, 'Shouted.')),
      el('div', { className: 'acts' }, btn('Clear the global chat', async () => { if (await ask('Clear the global chat?', 'Every message in Global is deleted for everyone.', 'Clear it')) set('wipe', null, null, 'Cleared.'); })));
  };
  set('get', null, null, '');
}
// The 2D world. See world.js.
function world() {
  const wrap = el('div', { className: 'every' }); body.replaceChildren(wrap);
  const set = async (p_do, p_arg, p_min, ok) => { try { const s = await call('set', { p_do, p_arg: p_arg ?? null, p_min: p_min ?? null }); if (['tp', 'untp', 'mode', 'get'].includes(p_do)) { await look(); if (wrap.isConnected) draw(s); } if (ok) say(ok); } catch (e) { say(why(e)); } };
  const draw = s => {
    const time = el('select', {}, ...Object.entries({ 5: '5 minutes', 10: '10 minutes', 20: '20 minutes', 30: '30 minutes', 60: '1 hour' }).map(([v, l]) => new Option(l, v))); time.value = 10; time.setAttribute('aria-label', 'How long');
    wrap.replaceChildren(el('p', { textContent: 'Takes everyone who has the site open to a 2D world where they can run around and chat. People in the chat go right away, the rest within 30 seconds. They can leave, and teleporting again brings them back.' }),
      el('div', { className: 'acts' }, time, btn(s.world ? 'Teleport everyone again' : 'Teleport everyone', () => set('tp', null, +time.value, 'Teleporting everyone.'), true), ...(s.world ? [btn('Close the world', () => set('untp', null, null, 'The world is closed.'))] : [])),
      ...(s.world ? [el('div', { className: 'setting' }, el('span', { textContent: 'What the world is like' }), el('div', { className: 'acts' }, ...Object.entries({ normal: 'Normal', moon: 'Moon gravity', speed: 'Super speed', tiny: 'Tiny', giant: 'Giant', freeze: 'Freeze everyone' }).map(([k, t]) => { const b = btn(t, () => set('mode', k, null, `${t}.`)); b.setAttribute('aria-pressed', s.world.mode === k); return b; }))),
        el('div', { className: 'setting' }, el('span', { textContent: 'Do something to everyone in it' }), el('div', { className: 'acts' }, btn('Launch everyone', () => set('launch', null, null, 'Up they go.')), btn('Bring everyone to me', () => { const e = new CustomEvent('sic-world', { detail: {} }); dispatchEvent(e); if (e.detail.at) set('bring', e.detail.at, null, 'They\'re with you.'); else say('Go into the world first.'); })))] : []),
      el('p', { className: 'muted', textContent: 'The free server is best with up to about 10 players at once. With more, everyone still sees each other, but a few seconds late.' }));
  };
  set('get');
}
// Songs. The files are kept in the project's storage, and the server hands out one upload at a time.
function music() {
  const wrap = el('div', { className: 'every' }), list = el('ul'), file = el('input', { type: 'file', accept: '.mp3,audio/mpeg', multiple: true, hidden: true }), loop = el('input', { type: 'checkbox' }), drop = el('button', { type: 'button', className: 'drop', textContent: 'Drop MP3s here, or tap to choose', onclick: () => file.click() });
  const song = args => call('song', args), store3 = (path, o) => fetch(`${config.url}/storage/v1/object/songs/${path}`, { ...o, headers: { apikey: config.key, ...o.headers } });
  const show = s => list.replaceChildren(...(s.songs.length ? s.songs.map(g => el('li', { className: g.gone ? 'off' : '' }, el('b', { textContent: g.name }), ...(s.playing === g.id ? [el('small', { className: 'muted', textContent: 'Picked for everyone' })] : []), el('div', { className: 'acts' }, ...(g.gone ? [] : [btn('Play for everyone', () => go(() => song({ p_do: 'play', p_id: g.id, p_loop: loop.checked }), `Playing ${g.name}.`), true)]), btn('Delete', () => remove(g))))) : [el('li', { className: 'muted', textContent: 'No songs yet.' })]));
  const go = async (f, ok) => { try { show(await f()); look(); if (ok) say(ok); } catch (e) { say(why(e)); } };
  const remove = async g => { if (!await ask(`Delete ${g.name}?`, 'It stops playing and the file is gone.', 'Delete')) return; go(async () => { await song({ p_do: 'drop', p_id: g.id }); await store3(g.path, { method: 'DELETE' }); return song({ p_do: 'dropped', p_id: g.id }); }, 'Deleted.'); };
  const add = async files => {
    let bad = '', n = 0; for (const f of files) {
      if (!/\.mp3$/i.test(f.name) || f.size > 10485760) { bad = `${f.name} isn't an MP3 under 10 MB.`; continue; }
      const head = new Uint8Array(await f.slice(0, 3).arrayBuffer()); if (!(head[0] === 0x49 && head[1] === 0x44 && head[2] === 0x33) && !(head[0] === 0xff && (head[1] & 0xe0) === 0xe0)) { bad = `${f.name} isn't really an MP3.`; continue; }
      say(`Uploading ${f.name}…`);
      try { const g = await song({ p_do: 'add', p_name: f.name.replace(/\.mp3$/i, '').replace(/[_]+/g, ' ') }), res = await store3(g.path, { method: 'POST', body: f, headers: { 'Content-Type': 'audio/mpeg', 'cache-control': 'max-age=604800' } }); if (!res.ok) throw new Error(`Upload answered ${res.status}`); show(await song({ p_do: 'ready', p_id: g.id })); n++; } catch (e) { bad = why(e); if (e.code === 'full') break; }
    }
    say(bad || (n > 1 ? `${n} songs added.` : 'Song added.'));
  };
  file.onchange = () => { const f = [...file.files]; file.value = ''; if (f.length) add(f); };
  for (const t of ['dragover', 'drop', 'dragleave']) wrap.addEventListener(t, e => { e.preventDefault(); drop.classList.toggle('over', t === 'dragover'); if (t === 'drop' && e.dataTransfer.files.length) add([...e.dataTransfer.files]); });
  wrap.append(drop, file, el('div', { className: 'acts' }, el('label', { className: 'switch' }, loop, el('span', { textContent: 'Repeat the song' })), btn('Stop the music', () => go(() => song({ p_do: 'stop' }), 'Stopped.'))), list, el('p', { className: 'muted', textContent: 'Everyone with the site open hears it, and can mute it for themselves. Up to 20 songs, 10 MB each. Only use music you\'re allowed to share.' })); body.replaceChildren(wrap); go(() => song({ p_do: 'list' }));
}
export function openPowers(to = 'people') {
  title.textContent = mine?.role === 'owner' ? 'Owner powers' : 'Moderator powers'; const go = { people, everyone, world, music, history }, show = k => { say(''); [...tabs.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.k === k)); go[k](); };
  tabs.replaceChildren(...[['people', 'People'], ...(mine?.role === 'owner' ? [['everyone', 'Everyone'], ['world', '2D world'], ['music', 'Music']] : []), ['history', 'History']].map(([k, t]) => { const b = btn(t, () => show(k)); b.dataset.k = k; return b; })); if (!box.open) box.showModal(); show(to);
}

// The owner's button that floats over everything. It can be dragged anywhere (or moved with the arrow keys), and stays where it was left.
const spot = el('button', { type: 'button', id: 'powerbtn', textContent: '👑', title: 'Owner powers. Drag to move', hidden: true }); spot.setAttribute('aria-label', 'Owner powers'); document.body.append(spot);
let at = store.get('powerspot', null), grab = null, moved = false; // at: how far across and down the screen, from 0 to 1
const room = () => [innerWidth - spot.offsetWidth - 12, innerHeight - spot.offsetHeight - 12], fit = (v, max) => Math.max(6, Math.min(max, v));
function place() { if (spot.hidden) return; const [w, h] = room(); spot.style.left = `${fit(at ? at[0] * w : w, w)}px`; spot.style.top = `${fit(at ? at[1] * h : document.querySelector('header').offsetHeight + 10, h)}px`; }
const move = (x, y) => { const [w, h] = room(); at = [fit(x, w) / w, fit(y, h) / h]; place(); };
spot.onmousedown = e => e.preventDefault(); // a game or a text box keeps the keyboard
spot.onpointerdown = e => { if (e.button) return; const r = spot.getBoundingClientRect(); grab = { x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top }; moved = false; spot.setPointerCapture(e.pointerId); };
spot.onpointermove = e => { if (!grab || !moved && Math.hypot(e.clientX - grab.x, e.clientY - grab.y) < 6) return; moved = true; move(e.clientX - grab.dx, e.clientY - grab.dy); };
spot.onpointerup = spot.onpointercancel = () => { if (grab && moved) store.set('powerspot', at); grab = null; };
spot.onclick = () => { if (moved) return moved = false; emit('pause'); openPowers(); };
spot.onkeydown = e => { const d = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key]; moved = false; if (!d) return; e.preventDefault(); e.stopPropagation(); move(spot.offsetLeft + d[0], spot.offsetTop + d[1]); store.set('powerspot', at); };
const owns = () => { spot.hidden = window.sicApp || mine?.role !== 'owner'; place(); };
addEventListener('sic-look', owns); addEventListener('resize', place); owns();
document.addEventListener('fullscreenchange', () => { const f = document.fullscreenElement; (f && f.tagName !== 'IFRAME' ? f : document.body).append(spot); place(); }); // only what's inside the fullscreen part shows
