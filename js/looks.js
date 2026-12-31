// Chat profiles: a tag with a style, a color for the name, a picture, and the card you see when you click someone.
// The server only accepts what's on the same lists in supabase/looks.sql.
import { el, store } from './util.js';
import { rpc } from './chat-server.js';
import { look, mine } from './gate.js';
import { avatar } from './bubble.js';
import { tag } from './powers.js';
import { realName } from './people.js';

export const COLORS = ['#ffd95a', '#86ccff', '#ff9ab3', '#ffb27a', '#93eaae', '#cdb4ff', '#7fe5e0', '#f7a8ff', '#d3e86b', '#a9c1ff'];
const COLOR_NAMES = ['Yellow', 'Blue', 'Pink', 'Orange', 'Green', 'Purple', 'Teal', 'Magenta', 'Lime', 'Periwinkle'];
export const KINDS = { '': ['Purple', '#d9b8ff'], pink: ['Pink', '#ff9ac8'], red: ['Red', '#ff8c84'], orange: ['Orange', '#ffb066'], green: ['Green', '#8ee6a4'], teal: ['Teal', '#74e0d8'], white: ['White', '#f3f6f4'], dark: ['Dark', '#c4ccd6'], neon: ['Neon', '#6dffb0'], rainbow: ['Rainbow', '#ffb3e6'], fire: ['Fire', '#ffa04d'], ice: ['Ice', '#b8ecff'], galaxy: ['Galaxy', '#b69cff'] }; // the color is for the 2D world, which draws plain tags
const PICS = '🐶 🐱 🐸 🐢 🦆 🐼 🦊 🐯 🦁 🐨 🐵 🐧 🦉 🦄 🐝 🦋 🐙 🦈 🐬 🦖 🐲 👻 👽 🤖 😎 🤓 🥶 🤠 🥷 🧙 🧟 💀 🎃 ⛄ ⚽ 🏀 🏈 ⚾ 🎮 🎧 🎸 🎨 🚀 🚗 🍕 🍔 🍟 🌮 🍩 🍪 🍉 🌵 🌈 ⚡ 🔥 🌙 ⭐ 💎'.split(' ');
const hue = u => COLORS[[...u].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % COLORS.length];
export const colorOf = (u, s) => COLORS[s?.c] || hue(u);
export const kindOf = s => Object.hasOwn(KINDS, s?.k ?? '') ? s?.k ?? '' : '';
export const picOf = s => PICS.includes(s?.p) ? s.p : '';

const why = e => ({ long: 'Tags are up to 12 characters.', bad: 'That tag isn\'t allowed. No slurs, sexual words or cussing, and don\'t pretend to run the site.', wait: 'You just changed it. Wait a minute and try again.', denied: 'Join the chat first. You can\'t change this while you\'re banned.' })[e.code] || 'That didn\'t work. Check your internet and try again.';
const RULES = 'Tags are up to 12 characters. No slurs, sexual words or cussing.';
export function editLook(u = '') {
  const s = { ...mine?.look }, name = mine?.name || 'You', d = el('dialog', { className: 'sure looks' }), show = el('div', { className: 'lookshow' }), said = el('p', { className: 'muted', textContent: RULES }), go = el('button', { className: 'btn main', textContent: 'Save' });
  const i = el('input', { type: 'text', maxLength: 40, autocomplete: 'off', autocapitalize: 'none', spellcheck: false, value: mine?.tag || '', placeholder: 'Like Pro Gamer or 🔥', oninput: () => { said.textContent = RULES; draw(); } }); said.setAttribute('role', 'status');
  // One row of choices. key: what it changes; each choice is [value, name, what it shows].
  const row = (label, key, cls, list) => { const all = list.map(([v, t, inside]) => { const b = el('button', { type: 'button', title: t, onclick: () => { if (v === null) delete s[key]; else s[key] = v; draw(); } }, inside); b.setAttribute('aria-label', t); return [v, b]; }), box = el('div', { className: `pick ${cls}` }, ...all.map(a => a[1])); box.setAttribute('role', 'group'); box.setAttribute('aria-label', label); marks.push(() => all.forEach(([v, b]) => b.setAttribute('aria-pressed', (s[key] ?? null) === v))); return el('div', { className: 'setting' }, el('span', { textContent: label }), box); };
  const marks = [], dot = c => { const e = el('i'); e.style.background = c; return e; };
  const draw = () => { const c = colorOf(u, s), who = el('b', { textContent: name }); show.style.setProperty('--c', c); show.replaceChildren(avatar(name, c, picOf(s)), who, ...tag(mine?.role, i.value.trim(), s)); marks.forEach(f => f()); };
  const f = el('form', {}, el('h2', { textContent: 'Your chat profile' }), show, el('label', { className: 'setting' }, el('span', { textContent: 'Tag beside your name (blank for none)' }), i),
    row('Tag style', 'k', 'kinds', Object.entries(KINDS).map(([k, [t]]) => [k || null, t, tag(null, t, { k })[0]])),
    row('Name color', 'c', 'dots3', [[null, 'Automatic', 'Auto'], ...COLORS.map((c, n) => [n, COLOR_NAMES[n], dot(c)])]),
    row('Picture', 'p', 'pics', [[null, 'First letter of your name', 'Aa'], ...PICS.map(p => [p, p, p])]),
    said, el('div', { className: 'bar' }, el('button', { type: 'button', className: 'btn', textContent: 'Cancel', onclick: () => d.close() }), go));
  f.onsubmit = async e => { e.preventDefault(); go.disabled = true; try { await rpc('chat_dress', { p_secret: store.get('chatkey', ''), p_tag: i.value.trim(), p_look: s }); look(); d.close(); } catch (x) { said.textContent = why(x); said.scrollIntoView({ block: 'nearest' }); } go.disabled = false; };
  d.append(f); d.onclose = () => d.remove(); document.body.append(d); draw(); d.showModal(); i.focus();
}

// Someone's card. w: { u, n, r, g, s, m }, acts: [label, what it does].
export function card(w, acts) {
  const n = realName(w.n) ? w.n : 'Someone', c = colorOf(w.u, w.s), d = el('dialog', { className: 'sure card3' }); d.style.setProperty('--c', c); d.setAttribute('aria-label', `${n}'s profile`);
  d.append(avatar(n, c, picOf(w.s)), el('h2', { textContent: n }), el('div', {}, ...tag(w.r, w.g, w.s)), ...(w.m ? [el('p', { className: 'muted', textContent: `Here since ${new Date(w.m).toLocaleDateString([], { month: 'long', day: 'numeric', year: 'numeric' })}` })] : []),
    el('div', { className: 'bar' }, ...acts.map(([t, f], k) => el('button', { type: 'button', className: 'btn' + (k ? '' : ' main'), textContent: t, onclick: () => { d.close(); f(); } })), el('button', { type: 'button', className: 'btn', textContent: 'Close', onclick: () => d.close() })));
  d.onclick = e => { if (e.target === d) d.close(); }; d.onclose = () => d.remove(); document.body.append(d); d.showModal();
}
