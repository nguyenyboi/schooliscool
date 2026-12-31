// The panel for the owner and moderators: everyone in the chat, what can be done to them, and the history of it.
// The server checks who may do what (supabase/owner.sql), so opening this without being one of them does nothing.
import { el, store } from './util.js';
import { rpc } from './chat-server.js';
import { mine } from './gate.js';

export const tag = role => role ? [el('span', { className: `tag ${role}`, textContent: role === 'owner' ? 'OWNER' : 'MOD' })] : [];
const TIMES = { 5: '5 minutes', 15: '15 minutes', 60: '1 hour', 360: '6 hours', 1440: '1 day', 10080: '1 week', 43200: '30 days' };
const DID = { ban: 'banned', unban: 'unbanned', kick: 'kicked from the website', back: 'brought back', mute: 'muted', unmute: 'unmuted', mod: 'made a moderator', unmod: 'no longer a moderator', clear: 'messages deleted', pause: 'Chat paused', open: 'Chat opened' };
const call = (fn, args) => rpc(`chat_${fn}`, { p_secret: store.get('chatkey', ''), ...args });
const when = at => new Date(at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const btn = (text, onclick, main) => el('button', { type: 'button', className: 'btn' + (main ? ' main' : ''), textContent: text, onclick });
export const why = e => ({ denied: 'You can\'t do that to them.', already: 'That\'s already done.' })[e.code] || 'That didn\'t work. Check your internet and try again.';

const box = el('dialog', { id: 'powers' }), title = el('h2', { id: 'powerstitle' }), body = el('div'), said = el('p', { className: 'muted' }), tabs = el('div', { className: 'bar' });
said.setAttribute('role', 'status'); box.setAttribute('aria-labelledby', 'powerstitle'); box.append(el('div', { className: 'top' }, title, btn('Close', () => box.close())), tabs, said, body); document.body.append(box);
const say = t => said.textContent = t; let turn = 0;

// Asks for a reason (and for how long, for a mute). Resolves with { p_why, p_min }, or null if it was cancelled.
const ask = (head, text, go, reason, mute) => new Promise(done => {
  const d = el('dialog', { className: 'sure' }), r = el('input', { type: 'text', maxLength: 100, autocomplete: 'off' }), t = el('select', {}, ...Object.entries(TIMES).map(([v, l]) => new Option(l, v))); t.value = 60; let out = null;
  const f = el('form', {}, el('h2', { textContent: head }), el('p', { textContent: text }), ...(mute ? [el('label', { className: 'setting' }, el('span', { textContent: 'For how long' }), t)] : []), ...(reason ? [el('label', { className: 'setting' }, el('span', { textContent: 'Reason (optional)' }), r)] : []), el('div', { className: 'bar' }, btn('Cancel', () => d.close()), el('button', { className: 'btn main', textContent: go })));
  f.onsubmit = e => { e.preventDefault(); out = { p_why: reason ? r.value : null, p_min: mute ? +t.value : null }; d.close(); };
  d.append(f); d.onclose = () => { d.remove(); done(out); }; document.body.append(d); d.showModal();
});
const ASK = {
  ban: n => [`Ban ${n}?`, 'They can\'t read or write in the chat until you unban them. They\'ll see the reason.', 'Ban', true], kick: n => [`Kick ${n} off the whole website?`, 'The site closes for them until you bring them back. They\'ll see the reason.', 'Kick', true],
  mute: n => [`Mute ${n}?`, 'They can still read the chat.', 'Mute', true, true], mod: n => [`Make ${n} a moderator?`, 'They\'ll be able to ban and mute people, delete messages, read reports, pause the chat and see this history. They can\'t kick people or touch you.', 'Make moderator'],
  clear: n => [`Delete everything ${n} said?`, 'Their messages disappear for everyone.', 'Delete messages'],
};
// Does one thing to one person. Resolves true if it happened.
export async function power(p_do, u, n) { const extra = ASK[p_do] ? await ask(...ASK[p_do](n)) : {}; if (!extra) return false; await call('power', { p_do, p_who: u, ...extra }); return true; }

function people(only = '') {
  const find = el('input', { type: 'search', placeholder: 'Find a name', autocomplete: 'off' }), pick = el('select', {}, new Option('Everyone', ''), new Option('Banned or kicked', 'banned'), new Option('Muted', 'muted'), new Option('Moderators', 'mods')), list = el('ul'); find.setAttribute('aria-label', 'Find a name'); pick.setAttribute('aria-label', 'Who to show'); pick.value = only;
  const load = async () => {
    const n = ++turn; try { const r = await call('people', { p_find: find.value.trim(), p_only: pick.value }); if (n !== turn) return; list.replaceChildren(...r.list.map(w => person(w, r.now))); if (!r.list.length) list.append(el('li', { className: 'muted', textContent: 'Nobody here.' })); } catch (e) { if (n === turn) say(why(e)); }
  };
  const person = (w, now) => {
    const boss = mine?.role === 'owner', act = (label, d) => btn(label, async () => { try { if (await power(d, w.u, w.n)) { await load(); say(`${w.n}: ${DID[d]}.`); } } catch (e) { say(why(e)); } });
    const can = w.role !== 'owner' && (boss || !w.role && !w.kicked), quiet = w.until > now, status = [w.kicked ? 'Kicked from the website' : w.banned ? 'Banned' : quiet ? `Muted until ${when(w.until)}` : '', w.why && `Reason: ${w.why}`, w.account && `Account: ${w.account}`, `Last here ${when(w.seen)}`].filter(Boolean).join(' · ');
    return el('li', { className: w.banned ? 'off' : '' }, el('div', {}, el('b', { textContent: w.n }), ...tag(w.role), el('small', { className: 'muted', textContent: status })), ...(can ? [el('div', { className: 'acts' },
      ...(w.kicked ? [act('Bring back', 'back')] : w.banned ? [act('Unban', 'unban'), ...(boss ? [act('Kick from website', 'kick')] : [])] : [quiet ? act('Unmute', 'unmute') : act('Mute', 'mute'), act('Ban', 'ban'), ...(boss ? [act('Kick from website', 'kick'), w.role ? act('Remove moderator', 'unmod') : act('Make moderator', 'mod')] : [])]), act('Delete messages', 'clear'))] : []));
  };
  let wait; find.oninput = () => { clearTimeout(wait); wait = setTimeout(load, 250); }; pick.onchange = load; body.replaceChildren(el('div', { className: 'find' }, find, pick), list); load();
}
function history(bans = true) {
  const c = el('input', { type: 'checkbox', checked: bans, onchange: () => history(c.checked) }), list = el('ul'), more = btn('Show older', () => load()); let last = null; more.hidden = true;
  const load = async () => {
    const n = ++turn; try {
      const r = await call('log', { p_before: last, p_bans: bans }); if (n !== turn) return;
      list.append(...r.list.map(a => el('li', {}, el('div', {}, ...(a.n ? [el('b', { textContent: a.n }), ` ${DID[a.did]}`] : [DID[a.did]]), a.mins ? ` for ${TIMES[a.mins] || `${a.mins} minutes`}` : '', el('small', { className: 'muted', textContent: [`${when(a.at)} by ${a.by}`, a.why && `Reason: ${a.why}`].filter(Boolean).join(' · ') })))));
      if (!list.children.length) list.append(el('li', { className: 'muted', textContent: 'Nothing yet.' })); last = r.list.at(-1)?.id; more.hidden = r.list.length < 50;
    } catch (e) { if (n === turn) say(why(e)); }
  };
  body.replaceChildren(el('label', { className: 'switch' }, c, el('span', { textContent: 'Only bans, unbans, kicks and bring-backs' })), list, more); load();
}
export function openPowers(to = 'people') {
  title.textContent = mine?.role === 'owner' ? 'Owner powers' : 'Moderator powers'; const go = { people, history }, show = k => { say(''); [...tabs.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.k === k)); go[k](); };
  tabs.replaceChildren(...[['people', 'People'], ['history', 'History']].map(([k, t]) => { const b = btn(t, () => show(k)); b.dataset.k = k; return b; })); if (!box.open) box.showModal(); show(to);
}
