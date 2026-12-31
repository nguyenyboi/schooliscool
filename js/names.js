// Picking your own name for the chat, and a tag to go beside it. The server decides if they're allowed (supabase/names.sql, supabase/tags.sql).
import { el, store } from './util.js';
import { rpc } from './chat-server.js';
import { look } from './gate.js';

export const RULES = '2 to 20 characters. Symbols, emoji and faces like (┬┬﹏┬┬) are fine. No slurs, sexual words or cussing.';
export const nameWhy = e => ({ shape: 'Names are 2 to 20 characters, not only numbers, with nothing invisible in them.', bad: 'That name isn\'t allowed. No slurs, sexual words or cussing, and don\'t pretend to run the site.', taken: 'Someone already has that name, or one that looks the same.', name: 'Someone already has that name, or one that looks the same.',
  wait: `You can change it again in ${Math.max(1, Math.ceil((e.until - Date.now()) / 60000))} minutes.`, denied: 'You can\'t change your name right now.' })[e.code] || 'That didn\'t work. Check your internet and try again.';
export function pickName(now) {
  const d = el('dialog', { className: 'sure' }), i = el('input', { type: 'text', required: true, minLength: 2, maxLength: 60, autocomplete: 'off', autocapitalize: 'none', spellcheck: false, value: now || '' }), said = el('p', { className: 'muted', textContent: RULES }), go = el('button', { className: 'btn main', textContent: 'Save name' }); said.setAttribute('role', 'status');
  const f = el('form', {}, el('h2', { textContent: 'Change your name' }), el('label', { className: 'setting' }, el('span', { textContent: 'Name in the chat' }), i), said, el('p', { className: 'muted', textContent: 'Everyone sees it, so don\'t use your real name.' }), el('div', { className: 'bar' }, el('button', { type: 'button', className: 'btn', textContent: 'Cancel', onclick: () => d.close() }), go));
  f.onsubmit = async e => { e.preventDefault(); go.disabled = true; try { await rpc('chat_name', { p_secret: store.get('chatkey', ''), p_name: i.value.trim() }); look(); d.close(); } catch (x) { said.textContent = nameWhy(x); } go.disabled = false; };
  d.append(f); d.onclose = () => d.remove(); document.body.append(d); d.showModal(); i.select();
}

const tagWhy = e => ({ long: 'Tags are up to 12 characters.', bad: 'That tag isn\'t allowed. No slurs, sexual words or cussing, and don\'t pretend to run the site.', wait: 'You just changed it. Wait a minute and try again.', denied: 'Join the chat first. You can\'t change your tag while you\'re banned.' })[e.code] || 'That didn\'t work. Check your internet and try again.';
export function pickTag(now) {
  const d = el('dialog', { className: 'sure' }), i = el('input', { type: 'text', maxLength: 40, autocomplete: 'off', autocapitalize: 'none', spellcheck: false, value: now || '', placeholder: 'Like Pro Gamer or 🔥' }), said = el('p', { className: 'muted', textContent: 'Up to 12 characters. Symbols and emoji are fine. No slurs, sexual words or cussing. Leave it blank for no tag.' }), go = el('button', { className: 'btn main', textContent: 'Save tag' }); said.setAttribute('role', 'status');
  const f = el('form', {}, el('h2', { textContent: 'Your tag' }), el('label', { className: 'setting' }, el('span', { textContent: 'Shown beside your name' }), i), said, el('div', { className: 'bar' }, el('button', { type: 'button', className: 'btn', textContent: 'Cancel', onclick: () => d.close() }), go));
  f.onsubmit = async e => { e.preventDefault(); go.disabled = true; try { await rpc('chat_tag', { p_secret: store.get('chatkey', ''), p_tag: i.value.trim() }); look(); d.close(); } catch (x) { said.textContent = tagWhy(x); } go.disabled = false; };
  d.append(f); d.onclose = () => d.remove(); document.body.append(d); d.showModal(); i.select();
}
