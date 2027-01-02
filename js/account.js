// Signing in, in Settings. An account keeps your save (scores, level, notes, settings) and who you are in the chat, on any device.
// The password goes to the server once, which stores only a scrambled form of it (supabase/accounts.sql). This device keeps a sign-in key instead.
import { $, el, store } from './util.js';
import { ROLES, newcomer } from './people.js';
import config, { rpc } from './chat-server.js';
import { mine, refresh } from './gate.js';
import { openPowers, tag } from './powers.js';
import { pickName } from './names.js';
import { editLook } from './looks.js';

const MINE = ['sic_human', 'sic_account', 'sic_chatkey', 'sic_peopleok', 'sic_chatside', 'sic_out', 'sic_noticeseen', 'sic_musicoff', 'sic_volume', 'sic_powerspot', 'sic_ospics', 'sic_osraw', 'sic_osdirsmore', 'sic_osgone', 'sic_osdesk', 'sic_aimodel']; // about this device, so not part of the save
const WHY = {
  user: 'Usernames are 3 to 16 letters, numbers or _.', pass: 'Pick a longer or less common password. It needs at least 8 characters.', taken: 'That username is taken.', bad: 'That username isn\'t allowed. No slurs, sexual words or cussing.', wrong: 'Wrong username or password.',
  locked: 'Too many wrong tries. Wait 5 minutes.', busy: 'Too many tries from here. Wait a while.', kicked: 'That account was kicked from this website.', denied: 'You\'ve been signed out. Sign in again.', data: 'Your save is too big for an account.',
};
const why = e => WHY[e.code] || 'Couldn\'t reach the server. Check your internet, or your school may block it.';

export const cloudKeys = () => Object.keys(localStorage).filter(k => /^sic_[a-z]+$/.test(k) && !MINE.includes(k)).sort();
function snapshot() {
  const data = Object.fromEntries(cloudKeys().map(k => [k, localStorage.getItem(k)])), size = () => new Blob([JSON.stringify(JSON.stringify(data))]).size;
  if (size() > 230000) delete data.sic_sand; // a big sandbox drawing stays on this device
  if (size() > 230000 && data.sic_prefs) data.sic_prefs = JSON.stringify({ ...JSON.parse(data.sic_prefs), logo: '' }); // and so does a big logo picture
  return data;
}
const sum = data => { let h = 7; for (const c of JSON.stringify(data)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };
const good = data => Object.entries(data || {}).filter(([k, v]) => { try { return /^sic_[a-z]+$/.test(k) && !MINE.includes(k) && typeof v === 'string' && (JSON.parse(v), true); } catch { return false; } });
// Puts a save on this device. It can't switch restrictions off, since that needs both confirmations, and the screen type belongs to the device.
function put(data) {
  cloudKeys().filter(k => k !== 'sic_prefs').forEach(k => localStorage.removeItem(k));
  good(data).forEach(([k, v]) => localStorage.setItem(k, k === 'sic_prefs' ? JSON.stringify({ ...JSON.parse(v), safe: prefs.safe, screen: prefs.screen }) : v));
}
// Played on two devices at once: keep the best of both.
function blend(mine, theirs) {
  const out = { ...theirs, ...mine }, read = (d, k) => { try { return JSON.parse(d[k]) || {}; } catch { return {}; } };
  const a = read(mine, 'sic_best'), b = read(theirs, 'sic_best'); if (theirs.sic_best) out.sic_best = JSON.stringify(Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map(k => [k, Math.max(a[k] || 0, b[k] || 0)])));
  if ((read(theirs, 'sic_me').xp || 0) > (read(mine, 'sic_me').xp || 0)) out.sic_me = theirs.sic_me;
  return out;
}

export function initAccount(root) {
  if (!config || window.sicApp && window.sicApp !== 'settings') return; // one window keeps the save up to date
  const box = el('section', { className: 'tool', id: 'account' }), title = el('h2', { textContent: 'Account' }), body = el('div'), said = el('p', { className: 'muted' }); said.setAttribute('role', 'status');
  box.append(title, body, said); root.prepend(box);
  let account = store.get('account', null), busy = false, stopped = false;
  const token = () => store.get('chatkey', ''), say = t => said.textContent = t;
  const keep = data => { account = { ...account, sum: sum(data) }; store.set('account', account); };
  const restart = () => { stopped = true; try { sessionStorage.setItem('sic_noload', 1); } catch {} location.reload(); }; // everything reads its save when the page opens
  const field = (label, props) => { const i = el('input', { required: true, autocapitalize: 'none', spellcheck: false, ...props }); return [i, el('label', { className: 'setting' }, el('span', { textContent: label }), i)]; };
  const button = (text, f, main) => el('button', { type: 'button', className: 'btn' + (main ? ' main' : ''), textContent: text, onclick: f });
  // Runs one thing at a time, with the buttons off, and says what went wrong.
  const run = async (f, doing) => { if (busy) return; busy = true; box.inert = true; say(doing); try { await f(); } catch (e) { say(why(e)); if (e.code === 'denied') forget(); else if (!e.code) console.error(e); } busy = false; box.inert = false; };
  function forget() { localStorage.removeItem('sic_account'); localStorage.removeItem('sic_chatkey'); account = null; draw(); }
  function signedIn(r, data) { store.set('chatkey', r.token); account = { user: r.user, ver: r.ver }; keep(data); }

  // ---- keeping the save up to date ----
  async function push(last) {
    if (!account || stopped) return; const data = snapshot(); if (sum(data) === account.sum) return;
    try { const { ver } = await rpc('account_save', { p_token: token(), p_ver: account.ver, p_data: data }, last); account.ver = ver; keep(data); }
    catch (e) {
      if (e.code !== 'behind') throw e;
      const r = await rpc('account_load', { p_token: token(), p_ver: 0 }), both = blend(data, r.data), { ver } = await rpc('account_save', { p_token: token(), p_ver: r.ver, p_data: both });
      if (stopped) return; for (const [k, v] of good(both)) if (k !== 'sic_prefs' && k !== 'sic_me') localStorage.setItem(k, v);
      account.ver = ver; keep(data);
    }
  }
  addEventListener('storage', e => { // another window or tab saved, or signed in or out
    if (e.key !== 'sic_account') return; if (!e.newValue !== !e.oldValue) { if (!window.sicApp) refresh(); return; }
    if (account && e.newValue) try { account = JSON.parse(e.newValue); } catch {}
  });
  const quiet = last => { if (!busy) push(last).then(() => { if (account && !busy) $('saved') && ($('saved').textContent = 'Saved.'); }, e => { if (e.code === 'denied') { say(why(e)); forget(); } else if (e.code === 'data') say(why(e)); }); };
  setInterval(() => { if (!document.hidden) quiet(); }, 15000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) quiet(true); });
  // On opening: if another device saved something newer, use that.
  if (account) (async () => {
    try {
      const r = await rpc('account_load', { p_token: token(), p_ver: account.ver }); if (!r.data) return quiet();
      const mine = snapshot(), data = sum(mine) === account.sum ? r.data : blend(mine, r.data), same = sum(data) === sum(r.data);
      put(data); account.ver = r.ver; account.sum = same ? sum(snapshot()) : 0; store.set('account', account); restart();
    } catch (e) { if (e.code === 'denied') { say(why(e)); forget(); } }
  })();

  // ---- the forms ----
  function draw(mode = 'in') {
    if (account) return inside();
    const up = mode === 'up', [user, r1] = field('Username', { name: 'username', autocomplete: 'username', maxLength: 16, pattern: '[A-Za-z0-9_]{3,16}', title: WHY.user });
    const [pass, r2] = field('Password', { name: 'password', type: 'password', autocomplete: up ? 'new-password' : 'current-password', minLength: up ? 8 : 1, maxLength: 100 }), [again, r3] = field('Password again', { name: 'again', type: 'password', autocomplete: 'new-password', maxLength: 100 });
    const see = el('input', { type: 'checkbox', onchange: () => { pass.type = again.type = see.checked ? 'text' : 'password'; } });
    const form = el('form', {}, el('p', { className: 'muted', textContent: up ? 'Your scores, level, notes, settings and chat name get saved to your account.' : 'Sign in to get your scores, level, notes, settings and chat name on any device.' }), r1, r2, ...(up ? [r3] : []), el('label', { className: 'switch' }, see, el('span', { textContent: 'Show password' })),
      ...(up ? [el('p', { className: 'muted', textContent: "Don't use your real name, or a password you use anywhere else. Write it down: there's no email, so you can't reset it yourself." })] : []),
      el('div', { className: 'row' }, el('button', { className: 'btn main', textContent: up ? 'Create account' : 'Sign in' }), button(up ? 'I have an account' : 'Create account', () => { say(''); draw(up ? 'in' : 'up'); box.querySelector('input').focus(); })));
    form.onsubmit = e => {
      e.preventDefault(); const p_user = user.value.trim(), p_pass = pass.value;
      if (up && p_pass !== again.value) return say('The two passwords are different.');
      if (!up && (store.get('me', {}).xp || 0) > 0 && !confirm('Signing in replaces the scores, level and notes on this device with the ones in your account. Continue?')) return;
      run(async () => {
        if (up) {
          const data = snapshot(); let r;
          for (let i = 0; !r; i++) try { r = await rpc('account_up', { p_user, p_pass, p_secret: token(), p_name: newcomer(ROLES[0], []).name, p_data: data }); } catch (e) { if (e.code !== 'name' || i > 4) throw e; }
          signedIn(r, data); restart();
        } else { const r = await rpc('account_in', { p_user, p_pass }); put(r.data); signedIn(r, snapshot()); restart(); }
      }, up ? 'Creating your account…' : 'Signing in…');
    };
    body.replaceChildren(form);
  }
  function inside() {
    const leave = all => run(async () => {
      if (!confirm(all ? 'Sign out on every device? This device\'s copy of your save is removed. It stays in your account.' : 'Sign out? This device\'s copy of your save is removed. It stays in your account.')) return say('');
      await push(); await rpc('account_out', { p_token: token(), p_all: all }); wipe();
    }, 'Saving and signing out…');
    body.replaceChildren(el('p', {}, 'Signed in as ', el('b', { textContent: account.user }), ...tag(mine?.role)), ...(mine?.role ? [button(mine.role === 'owner' ? 'Owner powers' : 'Moderator powers', () => openPowers())] : []), el('p', { id: 'saved', className: 'muted', textContent: 'Your save is kept in your account.' }),
      el('div', { className: 'row' }, button('Sign out', () => leave(false), true), button('Sign out everywhere', () => leave(true)), button('Change chat name', () => pickName(mine?.name)), button('Edit chat profile', () => editLook()), button('Change password', change), button('Delete account', remove)), el('p', { className: 'muted', textContent: 'On a shared computer, sign out when you\'re done.' }));
  }
  function wipe() { stopped = true; put({}); prefs.reset(); localStorage.removeItem('sic_account'); localStorage.removeItem('sic_chatkey'); restart(); }
  const small = (go, fields, f, doing) => { const form = el('form', {}, el('input', { type: 'text', name: 'username', autocomplete: 'username', value: account.user, hidden: true }), ...fields, el('div', { className: 'row' }, el('button', { className: 'btn main', textContent: go }), button('Cancel', () => { say(''); draw(); }))); form.onsubmit = e => { e.preventDefault(); run(f, doing); }; say(''); body.replaceChildren(form); form.querySelector('input:not([hidden])').focus(); };
  function change() {
    const [old, r1] = field('Current password', { type: 'password', autocomplete: 'current-password' }), [pass, r2] = field('New password', { type: 'password', autocomplete: 'new-password', minLength: 8, maxLength: 100 }), [again, r3] = field('New password again', { type: 'password', autocomplete: 'new-password' });
    small('Change password', [r1, r2, r3], async () => { if (pass.value !== again.value) return say('The two new passwords are different.'); try { await rpc('account_pass', { p_token: token(), p_old: old.value, p_new: pass.value }); } catch (e) { if (e.code === 'wrong') return say('The current password is wrong.'); throw e; } draw(); say('Password changed. Other devices are signed out.'); }, 'Changing…');
  }
  function remove() {
    const [pass, r1] = field('Password', { type: 'password', autocomplete: 'current-password' });
    small('Delete my account', [el('p', { textContent: 'This deletes your account, its save, and your chat messages for good.' }), r1], async () => { try { await rpc('account_delete', { p_token: token(), p_pass: pass.value }); } catch (e) { if (e.code === 'wrong') return say('Wrong password.'); throw e; } wipe(); }, 'Deleting…');
  }
  draw();
  let role = mine?.role; addEventListener('sic-look', () => { if (mine?.role === role) return; role = mine?.role; if (account && $('saved')) draw(); });
}
