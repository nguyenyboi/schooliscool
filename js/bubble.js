// Things both chat rooms (the bots and the real people) use: pictures, grouping, reactions, the emoji picker and "new messages".
import { el } from './util.js';

export const REACTS = ['👍', '❤️', '😂', '😮', '😢', '🔥'];
const EMOJI = '😀 😂 🤣 😅 😊 😍 😎 🤔 🙄 😭 😡 🥶 🤯 😴 🤡 💀 👻 👽 🤖 👍 👎 👏 🙏 💪 👀 🧠 ❤️ 💔 🔥 ✨ ⭐ 🎉 🏆 🎮 🎧 ⚽ 🏀 🍕 🍔 🍟 🍪 🌮 🥤 🐶 🐱 🐸 🐢 🦆 🌈 ⚡ ❄️ 🚀 🚗 📚 ✏️ 🎒 🏫 ⏰ 💯 ✅ ❌ ❓ ❗ 👋'.split(' ');

// The picture they picked, or the first letter or number of the name, in a circle. Names made of symbols use their first symbol.
export function avatar(name, color, pic = '') {
  const a = el('span', { className: 'av' + (pic ? ' pic' : ''), textContent: pic || (name.match(/[\p{L}\p{N}]/u)?.[0] || [...name][0] || '?').toUpperCase() });
  a.setAttribute('aria-hidden', 'true'); if (color) a.style.setProperty('--c', color); return a;
}
export const clock = at => el('time', { textContent: new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) });

// Messages from the same person within 5 minutes hang together: only the first shows the name and picture.
export function group(log) {
  let last = null;
  for (const r of log.children) {
    if (r.hidden) continue; if (!r.dataset.by) { last = null; continue; }
    r.classList.toggle('cont', !!last && last.by === r.dataset.by && r.dataset.at - last.at < 300000 && !r.querySelector('.quote')); last = { by: r.dataset.by, at: r.dataset.at };
  }
}

// "map" is { emoji: [who, ...] }. Tapping one adds yours or takes it back.
export function reactions(row, map, me, tap) {
  row.querySelector('.reacts')?.remove(); const list = REACTS.filter(e => map[e]?.length); if (!list.length) return;
  row.append(el('div', { className: 'reacts' }, ...list.map(e => { const b = el('button', { type: 'button', textContent: `${e} ${map[e].length}`, onclick: () => tap(e) }); b.setAttribute('aria-pressed', map[e].includes(me)); b.setAttribute('aria-label', `${e}, ${map[e].length}`); return b; })));
}
export const reactRow = tap => el('div', { className: 'pickreact' }, ...REACTS.map(e => { const b = el('button', { type: 'button', textContent: e, onclick: () => tap(e) }); b.setAttribute('aria-label', `React with ${e}`); return b; }));

export function quote(name, text, go) { const q = el('button', { type: 'button', className: 'quote', onclick: go }, el('b', { textContent: name }), ' ', text); q.title = 'Go to that message'; return q; }
export function flash(row) { row.scrollIntoView({ block: 'center' }); row.classList.add('look'); setTimeout(() => row.classList.remove('look'), 1400); }

// A button to pick an emoji, in front of the text box.
export function emojiButton(form, input) {
  const box = el('div', { className: 'emojis', hidden: true }, ...EMOJI.map(e => el('button', { type: 'button', textContent: e, onclick: () => {
    const i = input.selectionStart ?? input.value.length; if (input.value.length + e.length > (input.maxLength > 0 ? input.maxLength : 1e4)) return;
    input.value = input.value.slice(0, i) + e + input.value.slice(input.selectionEnd ?? i); input.setSelectionRange(i + e.length, i + e.length); input.dispatchEvent(new Event('input'));
  } })));
  const b = el('button', { type: 'button', className: 'btn smile', textContent: '😊', onclick: () => { box.hidden = !box.hidden; b.setAttribute('aria-expanded', !box.hidden); } }); b.setAttribute('aria-label', 'Emoji'); b.setAttribute('aria-expanded', 'false');
  const shut = () => { box.hidden = true; b.setAttribute('aria-expanded', 'false'); };
  form.addEventListener('submit', shut); document.addEventListener('pointerdown', e => { if (!box.hidden && !box.contains(e.target) && e.target !== b) shut(); });
  form.addEventListener('keydown', e => { if (e.key === 'Escape' && !box.hidden) { e.stopPropagation(); shut(); b.focus(); } }); form.prepend(b, box);
}

// "Answering ..." above the text box. set(null) puts it away.
export function answering(form, input) {
  const text = el('span'), bar = el('div', { className: 'answering', hidden: true }, text, el('button', { type: 'button', textContent: '✕', onclick: () => { api.set(null); input.focus(); } })); bar.lastChild.setAttribute('aria-label', 'Stop answering'); form.prepend(bar);
  const api = { to: null, set(to) { api.to = to; bar.hidden = !to; if (to) { text.replaceChildren(el('b', { textContent: `Answering ${to.name}: ` }), to.text); input.focus(); } }, take() { const to = api.to; api.set(null); return to; } }; return api;
}

// While you're reading older messages, new ones don't pull you down: they're counted on this button instead.
export function jumper(log) {
  let n = 0; const b = el('button', { type: 'button', className: 'btn main', hidden: true, onclick: () => { log.scrollTop = log.scrollHeight; } }); log.after(el('div', { className: 'jump' }, b));
  const far = () => log.scrollHeight - log.scrollTop - log.clientHeight > 80, draw = () => { const f = far(); if (!f) n = 0; b.hidden = !f || log.hidden; b.textContent = n ? `↓ ${n} new` : '↓ Latest'; }; log.addEventListener('scroll', draw, { passive: true });
  return { missed() { n++; draw(); }, draw };
}
