// What the owner can show people: the announcement bar on the whole site, a warning only you see, and effects over the chat.
import { el, store, calm } from './util.js';
import { rpc } from './chat-server.js';
import { mine } from './gate.js';

const bar = el('div', { id: 'notice', hidden: true }), words = el('p'), shut = el('button', { type: 'button', className: 'btn', textContent: 'Got it' }); bar.setAttribute('role', 'status');
bar.append(el('b', { textContent: 'Announcement' }), words, shut); document.body.append(bar);
let id = 0, warned = false; shut.onclick = () => { store.set('noticeseen', id); bar.hidden = true; };

const box = el('dialog', { className: 'sure' }), text = el('p'); box.setAttribute('aria-label', 'Warning');
box.append(el('h2', { textContent: 'You got a warning' }), text, el('p', { className: 'muted', textContent: 'From the people who run the chat. Keep it up and you could get muted, banned or kicked.' }), el('div', { className: 'bar' }, el('button', { type: 'button', className: 'btn main', textContent: 'I understand', onclick: () => box.close() }))); document.body.append(box);
box.onclose = () => { rpc('chat_ok', { p_secret: store.get('chatkey', '') }).catch(() => {}).finally(() => warned = false); };

function show() {
  const n = mine?.notice; bar.hidden = !n || store.get('noticeseen', 0) === n.id; if (n) { id = n.id; if (words.textContent !== n.t) words.textContent = n.t; }
  if (mine?.warn && !warned) { warned = true; text.textContent = mine.warn; box.showModal(); }
}
if (!window.sicApp) { addEventListener('sic-look', show); show(); }

// Rain of any emoji, or one of the named effects. Only the owner's come through the server.
const SHAKE = [0, 1, 2, 3, 4, 5, 6, 7].map(i => ({ transform: `translate(${i % 2 ? 9 : -9}px, ${i % 3 * 5 - 5}px) rotate(${i % 2 ? .6 : -.6}deg)` }));
export const emojis = t => [...new Intl.Segmenter().segment(t)].map(s => s.segment).filter(s => /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(s)).slice(0, 6);
export function effect(k, t) {
  if (k === 'shout') { if (typeof t !== 'string' || document.querySelector('.shout')) return; const e = el('div', { className: 'shout', textContent: t }); e.setAttribute('role', 'alert'); document.body.append(e); return setTimeout(() => e.remove(), 4500); }
  if (calm.matches || !prefs.motion) return; const page = document.getElementById('world') || document.querySelector('main');
  if (k === 'shake') return page.animate([...SHAKE, { transform: 'none' }], { duration: 900 });
  if (k === 'flip') return page.animate([{ transform: 'none' }, { transform: 'rotate(180deg)', offset: .08 }, { transform: 'rotate(180deg)', offset: .92 }, { transform: 'rotate(360deg)' }], { duration: 6000, easing: 'ease-in-out' });
  if (k === 'rainbow') return page.animate([{ filter: 'hue-rotate(0deg)' }, { filter: 'hue-rotate(360deg)' }], { duration: 4000, iterations: 2 });
  const set = typeof k === 'string' ? emojis(k) : []; if (!set.length || document.querySelectorAll('.fx').length > 2) return;
  const all = el('div', { className: 'fx' }); all.setAttribute('aria-hidden', 'true'); document.body.append(all);
  for (let i = 0; i < 45; i++) { const e = el('span', { textContent: set[i % set.length] }); e.style.cssText = `left:${Math.random() * 100}%;font-size:${18 + Math.random() * 26}px`; all.append(e); e.animate([{ transform: 'translateY(-60px)' }, { transform: `translate(${Math.random() * 160 - 80}px, 110vh) rotate(${Math.random() * 720 - 360}deg)` }], { duration: 2500 + Math.random() * 2500, delay: Math.random() * 1200, fill: 'both', easing: 'ease-in' }); }
  setTimeout(() => all.remove(), 6500);
}
