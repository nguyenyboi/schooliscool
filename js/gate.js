// Starts the website, unless the owner has kicked this person off it. Also keeps an eye on that while the page is open.
// Only people who have joined the chat or have an account can be recognized. The rules are in supabase/owner.sql.
import { $, el, store } from './util.js';
import config, { rpc } from './chat-server.js';

export let mine = null; // the last answer: { known, kicked, banned, why, role, until, by, now, name, tag, warn, slow, pin, notice, world, song }
export async function look() {
  const p_secret = store.get('chatkey', ''); if (!config) return;
  try { const r = await rpc('chat_look', { p_secret }); if (p_secret === store.get('chatkey', '')) settle(r); } catch {} // offline: stay as we were
}
function settle(r) {
  const was = !!store.get('out', null); mine = r;
  if (r.kicked) { store.set('out', { why: r.why }); if (!was) return location.reload(); }
  else if (was) { localStorage.removeItem('sic_out'); return location.reload(); }
  dispatchEvent(new Event('sic-look')); // everyone asks, joined or not, because of announcements
}
const out = store.get('out', null);
if (out) {
  document.body.replaceChildren(el('main', { id: 'kicked' }, el('h1', { textContent: 'You were kicked from this website' }), ...(out.why ? [el('p', { textContent: `Reason: ${out.why}` })] : []), el('p', { className: 'muted', textContent: 'Only the owner can bring you back. If that happens, this page opens again by itself.' })));
} else import('./main.js');
look(); setInterval(() => { if (!document.hidden) look(); }, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) look(); });
