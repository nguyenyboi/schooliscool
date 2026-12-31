// "I'm not a robot": shown before the site starts, and again after a day. The tick looks at how it was done (how the mouse got there, how
// long the press took, what the browser says about itself). If that looks like a program, there's a puzzle to solve first.
// It runs in the visitor's browser, so it stops ordinary bots, not someone who rewrites the page. What people may do is checked on the server.
import { el, store, calm } from './util.js';

const DAY = 86400000, TAU = Math.PI * 2, rnd = n => Math.random() * n | 0, wait = ms => new Promise(r => setTimeout(r, ms)), shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// How much this looks like a program. 2 or more gets a puzzle, 4 or more gets two.
// p: { trusted, kind: 'mouse' | 'touch' | 'pen' | 'key' | '', hold, after, moves: [[x, y]], off: [x, y] from the middle of the box, driven, ua, langs }
export function suspicion(p) {
  let n = 0; if (p.driven) n += 4; if (/Headless|PhantomJS|Electron\/|jsdom/i.test(p.ua)) n += 4; if (!p.langs) n += 1; if (!p.trusted) n += 4;
  if (p.after < 300) n += 2; if (!p.kind) n += 2; // clicked without touching anything
  if (p.kind === 'mouse') {
    if (p.moves.length < 2) n += 2; // the mouse was suddenly there
    else if (p.moves.length > 5) { // people never move in a perfectly even, perfectly straight line
      const s = p.moves.slice(1).map(([x, y], i) => Math.hypot(x - p.moves[i][0], y - p.moves[i][1])), sum = s.reduce((a, b) => a + b, 0), mean = sum / s.length, spread = Math.sqrt(s.reduce((a, b) => a + (b - mean) ** 2, 0) / s.length), a = p.moves[0], b = p.moves.at(-1);
      if (mean > 1 && Math.hypot(b[0] - a[0], b[1] - a[1]) / sum > .999 && spread / mean < .06) n += 2;
    }
    if (Math.abs(p.off[0]) < .6 && Math.abs(p.off[1]) < .6) n += 1; if (p.hold < 8) n += 1;
  } else if (p.kind && p.hold < 8) n += 2;
  return n;
}

// ---- puzzles ---- each gives { ask, body, good() }. The answers are only in here, not on the page.
function upright() {
  const c = el('canvas', { width: 400, height: 400 }), x = c.getContext('2d'), start = 60 + rnd(240), what = rnd(3), sky = ['#86ccff', '#ffd0a6', '#cdb4ff'][rnd(3)], wall = ['#e8695a', '#f2b84b', '#5a8fe8'][rnd(3)], side = Math.random() < .5 ? -1 : 1;
  const s = el('input', { type: 'range', min: 0, max: 359, value: 0 }); s.setAttribute('aria-label', 'Turn the picture');
  const disc = (px, py, r, col) => { x.fillStyle = col; x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill(); }, draw = () => {
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 400, 400); x.translate(200, 200); x.rotate((start + +s.value) * Math.PI / 180); x.beginPath(); x.arc(0, 0, 192, 0, TAU); x.save(); x.clip(); x.fillStyle = sky; x.fillRect(-200, -200, 400, 400); x.fillStyle = '#4fae74'; x.fillRect(-200, 75, 400, 130); disc(105 * side, -105, 30, '#fff3b0');
    if (what === 0) { x.fillStyle = wall; x.fillRect(-65, -20, 130, 100); x.fillStyle = '#7a3b2e'; x.beginPath(); x.moveTo(-85, -20); x.lineTo(0, -95); x.lineTo(85, -20); x.fill(); x.fillStyle = '#4a2a1c'; x.fillRect(-16, 25, 32, 55); x.fillStyle = '#fff'; x.fillRect(-50, 0, 24, 24); x.fillRect(26, 0, 24, 24); }
    else if (what === 1) { x.fillStyle = '#7a4a2c'; x.fillRect(-14, 0, 28, 85); disc(0, -45, 58, '#2f8f55'); disc(-42, -12, 40, '#38a262'); disc(42, -12, 40, '#38a262'); for (const [a, b] of [[-20, -50], [25, -30], [5, -75]]) disc(a, b, 8, '#e8493f'); }
    else { disc(0, 45, 50, '#fff'); disc(0, -25, 37, '#fff'); disc(0, -78, 26, '#fff'); x.fillStyle = '#222'; x.fillRect(-32, -106, 64, 7); x.fillRect(-20, -138, 40, 34); disc(-9, -82, 4, '#222'); disc(9, -82, 4, '#222'); x.fillStyle = '#ff8a3c'; x.beginPath(); x.moveTo(0, -76); x.lineTo(26, -71); x.lineTo(0, -68); x.fill(); }
    x.restore(); x.lineWidth = 6; x.strokeStyle = '#0006'; x.stroke();
  };
  c.className = 'hturn'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'A picture that is turned the wrong way'); s.oninput = draw; draw();
  return { ask: 'Slide until the picture is the right way up', body: el('div', { className: 'hbody' }, c, s), good: () => { const a = (start + +s.value) % 360; return Math.min(a, 360 - a) <= 14; } };
}
const SETS = { animal: '🐶🐱🐸🐵🐧🦁🐮🐷🐔🐢', vehicle: '🚗🚌🚲🚂🚀🚁🚜🚚🚢🚑', food: '🍕🍔🍎🍌🍩🍓🥕🍇🍞🍉', ball: '⚽🏀🏈🎾🏐🎱' };
const NAMES = { animal: 'every animal', vehicle: 'everything you can travel in', food: 'everything you can eat', ball: 'every ball' };
function pictures() {
  const kind = Object.keys(SETS)[rnd(4)], n = 3 + rnd(3), mine = shuffle([...SETS[kind]]).slice(0, n), others = shuffle(Object.entries(SETS).filter(([k]) => k !== kind).flatMap(([, v]) => [...v])).slice(0, 9 - n);
  const tiles = shuffle([...mine.map(e => [e, true]), ...others.map(e => [e, false])]), on = new Set();
  const grid = el('div', { className: 'hgrid' }, ...tiles.map(([e], i) => {
    const c = el('canvas', { width: 160, height: 160 }), x = c.getContext('2d'); x.fillStyle = `hsl(${rnd(360)} 45% ${60 + rnd(20)}%)`; x.fillRect(0, 0, 160, 160); for (let k = 0; k < 14; k++) { x.strokeStyle = `hsl(${rnd(360)} 60% 50% / .35)`; x.lineWidth = 2 + rnd(5); x.beginPath(); x.moveTo(rnd(160), rnd(160)); x.lineTo(rnd(160), rnd(160)); x.stroke(); }
    x.translate(70 + rnd(20), 74 + rnd(20)); x.rotate((Math.random() - .5) * .9); x.font = `${84 + rnd(22)}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#000'; x.fillText(e, 0, 0);
    const b = el('button', { type: 'button', onclick: () => { on.has(i) ? on.delete(i) : on.add(i); b.setAttribute('aria-pressed', on.has(i)); } }, c); b.setAttribute('aria-pressed', 'false'); b.setAttribute('aria-label', `Picture ${i + 1}`); return b;
  }));
  return { ask: `Pick ${NAMES[kind]}`, body: grid, good: () => tiles.every(([, yes], i) => yes === on.has(i)) };
}
// For people who can't see the pictures. Read out by a screen reader.
function words() {
  const W = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'], a = 2 + rnd(8), b = 2 + rnd(8), things = ['apples', 'pencils', 'books', 'coins'][rnd(4)], who = ['Sam', 'Alex', 'Robin'][rnd(3)], i = el('input', { type: 'text', inputMode: 'numeric', autocomplete: 'off', maxLength: 12 }); i.setAttribute('aria-label', 'Your answer');
  const less = a > b && Math.random() < .5, n = less ? a - b : a + b; return { ask: `${who} has ${W[a]} ${things} and ${less ? 'gives away' : 'gets'} ${W[b]}${less ? '' : ' more'}. How many are there now?`, body: el('div', { className: 'hbody' }, i), good: () => i.value.trim() === String(n) || i.value.trim().toLowerCase() === W[n] };
}

// Resolves when the visitor may come in.
export function human() {
  const at = store.get('human', 0); if (at <= Date.now() && Date.now() - at < DAY) return Promise.resolve();
  return new Promise(done => {
    const shown = performance.now(), moves = []; let kind = '', from = 0, hold = 0, busy = false, wrong = 0;
    const box = el('button', { type: 'button', className: 'hbox' }), text = el('span', { textContent: 'I\'m not a robot' }), said = el('p', { className: 'muted' }), area = el('div'), card = el('div', { className: 'hcard' }, el('h1', { textContent: 'Quick check' }), el('div', { className: 'hrow' }, box, text), area, said), all = el('div', { id: 'human' }, card);
    box.setAttribute('role', 'checkbox'); box.setAttribute('aria-checked', 'false'); box.setAttribute('aria-label', 'I\'m not a robot'); said.setAttribute('role', 'status'); all.setAttribute('role', 'dialog'); all.setAttribute('aria-modal', 'true'); all.setAttribute('aria-label', 'Quick check');
    const rest = [...document.body.children].filter(e => e.tagName !== 'SCRIPT'), was = rest.map(e => e.inert); rest.forEach(e => e.inert = true); document.body.append(all);
    const track = e => { if (e.isTrusted && e.pointerType === 'mouse') { const l = moves.at(-1); if (!l || l[0] !== e.clientX || l[1] !== e.clientY) moves.push([e.clientX, e.clientY]); if (moves.length > 40) moves.shift(); } }; addEventListener('pointermove', track);
    const press = e => { if (e.isTrusted) { kind = e.pointerType || 'mouse'; from = e.timeStamp; } }, lift = e => { if (e.isTrusted) hold = e.timeStamp - from; };
    const row = card.querySelector('.hrow'); row.addEventListener('pointerdown', press); row.addEventListener('pointerup', lift);
    box.addEventListener('keydown', e => { if (e.isTrusted && !e.repeat && (e.key === ' ' || e.key === 'Enter')) { kind = 'key'; from = e.timeStamp; hold = 99; if (e.key === 'Enter') e.preventDefault(); } });
    box.addEventListener('keyup', e => { if (e.isTrusted && kind === 'key') { hold = e.timeStamp - from; if (e.key === 'Enter') tick(e); } }); // a space clicks by itself, after this
    row.onclick = e => tick(e);
    async function tick(e) {
      if (busy) return; busy = true; const r = box.getBoundingClientRect(), after = performance.now() - shown;
      const n = suspicion({ trusted: e.isTrusted, kind, hold, after, moves, off: [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2], driven: navigator.webdriver, ua: navigator.userAgent, langs: navigator.languages?.length });
      box.classList.add('spin'); said.textContent = 'Checking…'; await wait(700 + rnd(500)); box.classList.remove('spin');
      if (n < 2) return pass(); said.textContent = ''; row.hidden = true; card.querySelector('h1').textContent = 'One more thing'; puzzle(n >= 4 ? 2 : 1);
    }
    function puzzle(left, make = Math.random() < .5 ? upright : pictures) {
      const p = make(), began = performance.now(), go = el('button', { className: 'btn main', textContent: 'Check' }), other = el('button', { type: 'button', className: 'btn', textContent: 'New puzzle', onclick: () => puzzle(left) }), read = el('button', { type: 'button', className: 'btn', textContent: 'Can\'t see it?', onclick: () => puzzle(left, words) });
      const f = el('form', { className: 'hform' }, el('p', { className: 'hask', textContent: p.ask, tabIndex: -1 }), p.body, el('div', { className: 'bar' }, go, other, ...(make === words ? [] : [read])));
      f.onsubmit = async e => {
        e.preventDefault(); if (go.disabled) return; go.disabled = other.disabled = read.disabled = true;
        if (e.isTrusted && performance.now() - began > 900 && p.good()) { if (left > 1) { said.textContent = 'Right! One more.'; return puzzle(left - 1); } return pass(); }
        wrong++; if (wrong >= 3) for (let s = Math.min(60, 10 * 2 ** (wrong - 3)); s > 0; s--) { said.textContent = `Not quite. Try again in ${s} second${s === 1 ? '' : 's'}.`; await wait(1000); } // guessing gets slow
        said.textContent = 'Not quite. Here\'s a new one.'; puzzle(left, make === words ? words : undefined);
      };
      area.replaceChildren(f); f.querySelector('.hask').focus();
    }
    async function pass() {
      removeEventListener('pointermove', track); store.set('human', Date.now()); area.replaceChildren(); row.hidden = false; card.querySelector('h1').textContent = 'You\'re in'; box.setAttribute('aria-checked', 'true'); said.textContent = 'Thanks!';
      await wait(550); rest.forEach((e, i) => e.inert = was[i]); done(); all.classList.add('gone'); await wait(calm.matches ? 0 : 400); all.remove();
    }
    box.focus({ preventScroll: true });
  });
}
