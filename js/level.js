// Levels, daily challenges, streaks and achievements. Saved in this browser as "me".
// Other files report things with emit('round', {...}); this one listens and keeps score.
import { $, el, store, emit } from './util.js';
import { gameNames, ENDLESS } from './arcade.js';

const need = l => 50 * l * (l - 1), levelOf = xp => Math.floor((1 + Math.sqrt(1 + .08 * xp)) / 2);
const RANKS = [[1, 'New kid'], [3, 'Hall walker'], [5, 'Button masher'], [8, 'Lunch table legend'], [12, 'Honor roll'], [16, 'Class champion'], [21, 'Principal of games'], [30, 'Final boss']];
const rank = l => RANKS.findLast(r => l >= r[0])[1];
const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const BLANK = { xp: 0, streak: 0, last: '', games: [], rounds: 0, bests: 0, chats: 0, asks: 0, quiz: 0, obbies: [], tools: [], dailies: 0, searches: 0, got: [], daily: null };
const me = { ...BLANK, ...store.get('me', {}) };
addEventListener('storage', e => { if (e.key === 'sic_me' && e.newValue) { Object.assign(me, store.get('me', {})); draw(); } }); // played in another window or tab

// id, name, what to do, progress so far, target
const AWARDS = [
  ['g1', 'First bell', 'Play a game', () => me.games.length, 1], ['g10', 'Sampler', 'Play 10 different games', () => me.games.length, 10], ['g50', 'Regular', 'Play 50 different games', () => me.games.length, 50],
  ['g100', 'Obsessed', 'Play 100 different games', () => me.games.length, 100], ['g150', 'Every single one', 'Play all 172 games', () => me.games.length, 172],
  ['r25', 'Warmed up', 'Finish 25 rounds', () => me.rounds, 25], ['r100', 'One more round', 'Finish 100 rounds', () => me.rounds, 100], ['r500', 'Thumbs of steel', 'Finish 500 rounds', () => me.rounds, 500],
  ['b5', 'Improving', 'Beat your best 5 times', () => me.bests, 5], ['b50', 'Record breaker', 'Beat your best 50 times', () => me.bests, 50],
  ['s3', 'Three in a row', 'Play 3 days in a row', () => me.streak, 3], ['s7', 'Perfect week', 'Play 7 days in a row', () => me.streak, 7], ['s30', 'Perfect month', 'Play 30 days in a row', () => me.streak, 30],
  ['d1', 'Daily done', 'Finish all three daily challenges', () => me.dailies, 1], ['d10', 'Never misses', 'Finish all three on 10 days', () => me.dailies, 10],
  ['q5', 'Human calculator', 'Say "quiz me" in chat and get 5 right', () => me.quiz, 5], ['q50', 'Math legend', 'Get 50 of them right', () => me.quiz, 50],
  ['c20', 'Chatty', 'Send 20 chat messages', () => me.chats, 20], ['c200', 'Seventh member', 'Send 200 chat messages', () => me.chats, 200],
  ['a1', 'Hello, computer', 'Ask the offline AI something', () => me.asks, 1], ['t5', 'Handy', 'Use 5 different tools', () => me.tools.length, 5], ['t15', 'Whole toolbox', 'Use 15 different tools', () => me.tools.length, 15],
  ['o1', 'Parkour', 'Finish an obby in the 2D world', () => me.obbies.length, 1], ['o3', 'Obby master', 'Finish all three obbies', () => me.obbies.length, 3],
  ['f1', 'Shortcut', 'Open something from search', () => me.searches, 1],
  ['l10', 'Double digits', 'Reach level 10', () => levelOf(me.xp), 10],
];

// Everyone gets the same three challenges on the same date.
function daily() {
  const date = day(); if (me.daily?.date === date) return me.daily;
  let seed = [...date].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
  const rnd = n => { seed = Math.imul(seed ^ seed >>> 15, 2246822507) >>> 0; seed = (seed ^ seed >>> 13) >>> 0; return seed % n; };
  const names = gameNames().filter(n => !ENDLESS.includes(n)), game = names[rnd(names.length)];
  const pool = [['rounds', 'Finish 5 rounds of anything', 5], ['bests', 'Beat your best in any game', 1], ['fresh', 'Play 3 different games', 3], ['quiz', 'Get 3 "quiz me" problems right in Chat', 3], ['chats', 'Send 5 messages in Chat', 5]];
  const a = pool.splice(rnd(pool.length), 1)[0], b = pool[rnd(pool.length)];
  return me.daily = { date, game, tasks: [['game', `Finish a round of ${game}`, 1], a, b].map(([k, text, goal]) => ({ k, text, goal, n: 0 })), seen: [], chatXp: 0, done: false };
}

const toasts = []; let showing = false;
function toast(title, text) { toasts.push([title, text]); if (!showing) nextToast(); }
function nextToast() {
  const t = toasts.shift(), box = $('toast'); showing = !!t; if (!t) { box.className = ''; return; }
  box.replaceChildren(el('b', { textContent: t[0] }), el('span', { textContent: t[1] })); box.className = 'on';
  setTimeout(() => { box.className = ''; setTimeout(nextToast, 300); }, 3200);
}

function add(xp) {
  const before = levelOf(me.xp); me.xp += xp; const now = levelOf(me.xp);
  if (now > before) toast(`Level ${now}!`, rank(now) !== rank(before) ? `New rank: ${rank(now)}` : `${need(now + 1) - me.xp} XP to the next one`);
}
function step(k, by = 1) {
  const d = daily(); let hit = false;
  for (const t of d.tasks) if (t.k === k && t.n < t.goal) { t.n = Math.min(t.goal, t.n + by); if (t.n === t.goal) { hit = true; toast('Challenge done, +40 XP', t.text); add(40); } }
  if (hit && !d.done && d.tasks.every(t => t.n >= t.goal)) { d.done = true; me.dailies++; toast('All three done, +60 XP', 'Come back tomorrow for new ones'); add(60); }
}
function finish() {
  for (const [id, name, what, n, goal] of AWARDS) if (!me.got.includes(id) && n() >= goal) { me.got.push(id); toast(`Achievement: ${name}`, what + '. +30 XP'); add(30); }
  store.set('me', me); draw();
}
const ON = {
  play({ name }) {
    const d = daily(), today = day(), y = new Date(); y.setDate(y.getDate() - 1);
    if (me.last !== today) { me.streak = me.last === day(y) ? me.streak + 1 : 1; me.last = today; if (me.streak > 1) toast(`${me.streak} days in a row`, `+${Math.min(50, me.streak * 5)} XP`); add(me.streak > 1 ? Math.min(50, me.streak * 5) : 5); }
    if (!me.games.includes(name)) { me.games.push(name); add(20); }
    if (!d.seen.includes(name)) { d.seen.push(name); step('fresh'); }
  },
  round({ name, score, record }) {
    if (name === daily().game) step('game');
    if (!(score > 0)) return; // losing instantly on purpose earns nothing else
    me.rounds++; add(8); step('rounds');
    if (record) { me.bests++; add(12); step('bests'); }
  },
  chat() { const d = daily(); me.chats++; if (d.chatXp < 40) { d.chatXp += 2; add(2); } step('chats'); },
  ask() { me.asks++; add(3); },
  obby({ n }) { if (me.obbies.includes(n)) return add(5); me.obbies.push(n); add(40); },
  quiz() { me.quiz++; add(15); step('quiz'); },
  tool({ name }) { if (me.tools.includes(name)) return; me.tools.push(name); add(10); },
  search() { me.searches++; },
};
export const dailyGame = () => daily().game;
// Three games a day for the Main page: the challenge game, plus two more that are the same for everyone.
export function dailyGames() {
  const d = daily(), names = gameNames().filter(n => n !== d.game); let seed = [...d.date + 'more'].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
  const next = () => { seed = Math.imul(seed ^ seed >>> 15, 2246822507) >>> 0; seed = (seed ^ seed >>> 13) >>> 0; return names.splice(seed % names.length, 1)[0]; };
  return [d.game, next(), next()].map((name, i) => ({ name, note: i || d.tasks[0].n ? (d.seen.includes(name) ? 'Played today' : 'Play today') : 'Finish for +40 XP', done: i ? d.seen.includes(name) : d.tasks[0].n > 0 }));
}

const bar = (n, goal, label) => { const b = el('div', { className: 'track thin' }, el('i')); b.style.setProperty('--p', Math.min(1, n / goal)); b.setAttribute('role', 'progressbar'); b.setAttribute('aria-label', label); b.setAttribute('aria-valuemin', 0); b.setAttribute('aria-valuemax', goal); b.setAttribute('aria-valuenow', Math.min(n, goal)); return b; };
let play = () => {};
function draw() {
  const l = levelOf(me.xp), into = me.xp - need(l), size = need(l + 1) - need(l), alive = me.last === day() || me.last === day(new Date(Date.now() - 864e5));
  $('lvl').textContent = `Level ${l}`; $('lvl').style.setProperty('--p', into / size); $('lvl').setAttribute('aria-label', `Level ${l}. Open your progress`);
  if (!$('me').open) return;
  const d = daily();
  $('mebody').replaceChildren(
    el('div', { className: 'mehead' }, el('div', {}, el('h2', { textContent: `Level ${l}` }), el('p', { className: 'muted', textContent: rank(l) })), el('p', { className: 'muted', textContent: `${into} of ${size} XP` })),
    bar(into, size, 'Progress to the next level'),
    el('p', { className: 'muted', textContent: [`${me.games.length} of ${gameNames().length} games played`, `${me.rounds} ${me.rounds === 1 ? 'round' : 'rounds'}`, `${alive ? me.streak : 0} day streak`].join(', ') }),
    el('div', { className: 'mehead' }, el('h3', { textContent: 'Today' }), el('button', { className: 'btn', textContent: `Play ${d.game}`, onclick: () => { $('me').close(); play(d.game); } })),
    el('ul', {}, ...d.tasks.map(t => el('li', { className: t.n >= t.goal ? 'got' : '' }, el('span', { textContent: t.text }), el('small', { textContent: t.n >= t.goal ? 'Done' : `${t.n} of ${t.goal}` }), bar(t.n, t.goal, t.text)))),
    el('h3', { textContent: `Achievements, ${me.got.length} of ${AWARDS.length}` }),
    el('ul', {}, ...AWARDS.map(([id, name, what, n, goal]) => { const got = me.got.includes(id); return el('li', { className: got ? 'got' : '' }, el('span', {}, el('b', { textContent: name }), ' ' + what), el('small', { textContent: got ? 'Done' : `${Math.min(n(), goal)} of ${goal}` }), bar(got ? goal : n(), goal, name)); })));
}

export function initLevel(startGame) {
  play = startGame;
  addEventListener('sic', e => { ON[e.detail.type]?.(e.detail); finish(); });
  // Forms and tools don't need to know about levels, so watch for them here.
  document.addEventListener('submit', e => { const f = { chatform: ['chatin', 'chat'], aiform: ['aiin', 'ask'] }[e.target.id]; if (f && $(f[0]).value.trim()) emit(f[1]); }, true);
  const used = e => { const t = e.target.closest?.('#tools .tool'); if (t && e.target.closest('button,input,select,textarea,canvas')) { const name = t.dataset.name; if (!me.tools.includes(name)) emit('tool', { name }); } };
  $('tools').addEventListener('click', used); $('tools').addEventListener('input', used);
  $('lvl').onclick = () => { $('me').showModal(); draw(); emit('pause'); };
  draw();
}
