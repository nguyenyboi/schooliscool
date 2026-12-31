// Starts the website, unless the owner has kicked this person off it. Also keeps an eye on that while the page is open.
// Only people who have joined the chat or have an account can be recognized. The rules are in supabase/owner.sql.
import { $, el, store } from './util.js';
import config, { rpc } from './chat-server.js';
import { human } from './human.js';

// What was open before the owner refreshed everyone: { game, proxy, room, away, draft, y }. The tab is in the address already.
const app = window.sicApp, KEEP = app ? `sic_back_${app}` : 'sic_back'; // each window in Test OS has its own
export const back = (() => { try { const b = JSON.parse(sessionStorage.getItem(KEEP)); sessionStorage.removeItem(KEEP); return b || {}; } catch { return {}; } })();
let fresh = null;
export function refresh() {
  const keep = { y: scrollY }; dispatchEvent(new CustomEvent('sic-keep', { detail: keep })); // every part adds what it has open
  try { sessionStorage.setItem(KEEP, JSON.stringify(keep)); sessionStorage.setItem('sic_noload', 1); } catch {}
  location.reload();
}

export let mine = null; // the last answer: { known, kicked, banned, why, role, until, by, now, name, tag, warn, slow, pin, notice, world, song }
export async function look() {
  const p_secret = store.get('chatkey', ''); if (!config) return;
  try { const r = await rpc('chat_look', { p_secret }); if (p_secret === store.get('chatkey', '')) settle(r); } catch {} // offline: stay as we were
}
function settle(r) {
  const was = !!out; mine = r;
  if (r.kicked) { store.set('out', { why: r.why }); if (!was) return location.reload(); }
  else if (was) { localStorage.removeItem('sic_out'); return location.reload(); }
  if (!app && r.fresh > (fresh ??= r.fresh)) return refresh();
  dispatchEvent(new Event('sic-look')); // everyone asks, joined or not, because of announcements
}
const out = store.get('out', null);
if (out) {
  document.body.replaceChildren(el('main', { id: 'kicked' }, el('h1', { textContent: 'You were kicked from this website' }), ...(out.why ? [el('p', { textContent: `Reason: ${out.why}` })] : []), el('p', { className: 'muted', textContent: 'Only the owner can bring you back. If that happens, this page opens again by itself.' })));
} else human().then(() => import('./main.js')).then(() => { if (mine) dispatchEvent(new Event('sic-look')); }); // what the server said while the check was open
if (!app || app === 'chat' || app === 'settings') { // the page around the other windows already asks
  look(); setInterval(() => { if (!document.hidden) look(); }, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) look(); });
}
if (!app) addEventListener('storage', e => { if (e.key === 'sic_chatkey') look(); });
