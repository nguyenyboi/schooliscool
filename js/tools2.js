// More tools. "tool" builds a card and returns [find one, find all] for the things inside it.
import { el, store } from './util.js';
import { solve } from './math.js';

// "x^2 + sin(x)" -> a function of x, without eval.
export function compile(src) {
  const t = src.toLowerCase().replace(/^\s*(?:y|f\(x\))\s*=/, '').replace(/×/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').replace(/√/g, 'sqrt').replace(/²/g, '^2').replace(/³/g, '^3').match(/\d+\.?\d*|\.\d+|pi|[a-z]+|\S/g) || [];
  const F = { sin: Math.sin, cos: Math.cos, tan: Math.tan, sqrt: Math.sqrt, abs: Math.abs, log: Math.log10, ln: Math.log, exp: Math.exp, floor: Math.floor }; let i = 0;
  const bad = m => { throw new Error(m || "That formula doesn't look right."); };
  const sum = () => { let a = term(); while (t[i] === '+' || t[i] === '-') { const o = t[i++], l = a, r = term(); a = o === '+' ? x => l(x) + r(x) : x => l(x) - r(x); } return a; };
  const term = () => { let a = sign(); for (;;) { const o = t[i], l = a; if (o === '*' || o === '/') { i++; const r = sign(); a = o === '*' ? x => l(x) * r(x) : x => l(x) / r(x); } else if (o !== undefined && /^[a-z(\d.]/.test(o)) { const r = pow(); a = x => l(x) * r(x); } else return a; } };
  const sign = () => { if (t[i] === '-') { i++; const a = sign(); return x => -a(x); } if (t[i] === '+') i++; return pow(); };
  const pow = () => { const b = atom(); if (t[i] !== '^') return b; i++; const e = sign(); return x => b(x) ** e(x); };
  const atom = () => {
    const k = t[i++]; if (k === undefined) bad();
    if (k === '(') { const a = sum(); if (t[i++] !== ')') bad('A bracket is missing.'); return a; }
    if (k === 'x') return x => x; if (k === 'pi') return () => Math.PI; if (k === 'e') return () => Math.E;
    if (Object.hasOwn(F, k)) { const f = F[k], a = atom(); return x => f(a(x)); }
    return /^[\d.]/.test(k) ? () => +k : bad(/^[a-z]+$/.test(k) ? `I don't know "${k}". Use x.` : '');
  };
  const f = sum(); if (i < t.length) bad(); return f;
}

const PASSAGES = [
  'The bell rang twice, but nobody moved, because the hamster was out again and everyone wanted to see who would catch it first.',
  'If you fold a map wrong once, it will never forgive you, and every road trip after that will start with an argument.',
  'My grandmother says the secret to good soup is patience, but I have watched her, and the secret is a lot of butter.',
  'On the last day of school we found a time capsule from 1998 with a calculator, three stickers and a very confident letter inside.',
  'The robot learned to paint, then to dance, and finally to say no, which turned out to be the hardest one of all.',
];

export function initTools2(tool) {
  { // Math solver
    const [q] = tool('Math solver', '<input autocomplete="off" placeholder="solve 2x + 5 = 15" aria-label="Math question"><output></output><p class="muted">Try "20% of 50", "average of 4, 8 and 9" or "5 km to miles".</p>'), hint = q('p').textContent;
    q('input').oninput = e => { const s = e.target.value.trim(); let r = null; try { r = s && solve(s); } catch {} q('output').textContent = r ? r.text : ''; q('p').textContent = r?.how ? 'How: ' + r.how : s && !r ? "Can't work that one out yet. Keep typing or word it another way." : hint; };
  }
  { // Graphing calculator
    const [q, all] = tool('Graphing calculator', '<input autocomplete="off" value="x^2 - 4" aria-label="y equals"><canvas width="600" height="420" aria-label="Graph"></canvas><div class="bar"><button class="btn">Zoom in</button><button class="btn">Zoom out</button><button class="btn">Center</button></div><p class="muted" role="status"></p>');
    const cv = q('canvas'), g = cv.getContext('2d'), inp = q('input'), say = q('p'); let cx = 0, cy = 0, span = 20, drag = null; cv.style.cursor = 'grab';
    const draw = () => {
      const k = 600 / span, X = x => 300 + (x - cx) * k, Y = y => 210 - (y - cy) * k;
      g.fillStyle = '#f4f2e8'; g.fillRect(0, 0, 600, 420);
      const p = 10 ** Math.floor(Math.log10(span / 5)), gap = [1, 2, 5, 10].map(m => m * p).find(s => span / s <= 10); g.font = '15px Figtree, sans-serif'; g.lineWidth = 1;
      const tag = v => String(+v.toPrecision(6));
      for (let n = Math.ceil((cx - span / 2) / gap); n * gap <= cx + span / 2; n++) { g.strokeStyle = n ? '#cfd8d0' : '#31524a'; g.beginPath(); g.moveTo(X(n * gap), 0); g.lineTo(X(n * gap), 420); g.stroke(); if (n) { g.fillStyle = '#4a6159'; g.fillText(tag(n * gap), X(n * gap) + 3, Math.min(414, Math.max(16, Y(0) - 4))); } }
      for (let n = Math.ceil((cy - span * .35) / gap); n * gap <= cy + span * .35; n++) { g.strokeStyle = n ? '#cfd8d0' : '#31524a'; g.beginPath(); g.moveTo(0, Y(n * gap)); g.lineTo(600, Y(n * gap)); g.stroke(); if (n) { g.fillStyle = '#4a6159'; g.fillText(tag(n * gap), Math.min(556, Math.max(3, X(0) + 4)), Y(n * gap) - 3); } }
      let f; try { f = compile(inp.value); say.textContent = 'Drag to move. Works with sin, cos, tan, sqrt, abs, log, ln, pi and e.'; } catch (e) { say.textContent = inp.value.trim() ? e.message : 'Type a formula with x in it.'; return; }
      g.strokeStyle = '#c2410c'; g.lineWidth = 3; g.lineJoin = 'round'; g.beginPath(); let last = null;
      for (let s = 0; s <= 1200; s++) { const x = cx + (s / 1200 - .5) * span, v = Y(f(x)); if (!Number.isFinite(v)) { last = null; continue; } const c = Math.max(-2000, Math.min(2400, v)); last === null || Math.abs(c - last) > 1200 ? g.moveTo(s / 2, c) : g.lineTo(s / 2, c); last = c; }
      g.stroke();
    };
    const [inn, out, mid] = all('button'); inn.onclick = () => { span = Math.max(.01, span / 1.6); draw(); }; out.onclick = () => { span = Math.min(1e5, span * 1.6); draw(); }; mid.onclick = () => { cx = cy = 0; span = 20; draw(); };
    cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); drag = [e.clientX, e.clientY]; };
    cv.onpointermove = e => { if (!drag) return; const s = span / cv.getBoundingClientRect().width; cx -= (e.clientX - drag[0]) * s; cy += (e.clientY - drag[1]) * s; drag = [e.clientX, e.clientY]; draw(); };
    cv.onpointerup = cv.onpointercancel = () => drag = null; inp.oninput = draw; draw();
  }
  { // To-do list
    const [q] = tool('To-do list', '<form class="row"><input autocomplete="off" maxlength="120" placeholder="Add something" aria-label="New task"><button class="btn main" style="flex:0 0 auto">Add</button></form><ul class="todo"></ul><p class="muted"></p>'); let list = store.get('todo', []);
    const draw = () => {
      store.set('todo', list);
      q('ul').replaceChildren(...list.map((t, i) => { const c = el('input', { type: 'checkbox', checked: t.done, onchange: () => { t.done = c.checked; draw(); q('ul').children[i].querySelector('input').focus(); } }), x = el('button', { type: 'button', className: 'btn', textContent: 'Remove', onclick: () => { list.splice(i, 1); draw(); } }); x.setAttribute('aria-label', 'Remove ' + t.text); return el('li', {}, el('label', { className: 'switch' }, c, el('span', { textContent: t.text, className: t.done ? 'done' : '' })), x); }));
      const left = list.filter(t => !t.done).length; q('p').textContent = list.length ? left ? `${left} left to do` : 'All done. Nice.' : 'Nothing here yet.';
    };
    q('form').onsubmit = e => { e.preventDefault(); const v = q('input').value.trim(); if (!v) return; list.push({ text: v, done: false }); q('form input').value = ''; draw(); }; draw();
  }
  { // Flashcards
    const [q, all] = tool('Flashcards', '<textarea rows="4" placeholder="One card per line, like&#10;mitosis = cell division" aria-label="Cards, one per line"></textarea><button class="btn main">Study</button><div class="study" hidden><button class="btn flip"></button><div class="bar"><button class="btn">Again</button><button class="btn main">Got it</button></div></div><p class="muted" role="status"></p>');
    const text = q('textarea'), go = q('.tool>.btn, :scope>.btn'), study = q('.study'), flip = q('.flip'), [again, got] = [...study.querySelectorAll('.bar .btn')], say = q('p'); let deck = [], total = 0, back = false;
    text.value = store.get('cards', ''); text.oninput = () => store.set('cards', text.value);
    const draw = () => { if (!deck.length) { end(`You got through all ${total}.`); return; } flip.textContent = deck[0][back ? 1 : 0]; again.disabled = got.disabled = !back; say.textContent = back ? 'Did you know it?' : `${deck.length} to go. Tap the card to flip it.`; };
    const end = m => { study.hidden = true; text.hidden = false; go.textContent = 'Study'; say.textContent = m; };
    go.onclick = () => {
      if (!study.hidden) return end('');
      deck = text.value.split('\n').map(l => l.split(/\s*(?:=|\t| - )\s*/)).filter(p => p[0]?.trim() && p[1]?.trim()).map(([a, ...b]) => [a.trim(), b.join(' = ').trim()]).sort(() => Math.random() - .5); total = deck.length;
      if (!total) { say.textContent = 'Add at least one card first, like: hola = hello'; return; }
      back = false; study.hidden = false; text.hidden = true; go.textContent = 'Stop'; draw();
    };
    flip.onclick = () => { back = !back; draw(); };
    again.onclick = () => { deck.push(deck.shift()); back = false; draw(); flip.focus(); }; got.onclick = () => { deck.shift(); back = false; draw(); flip.focus(); };
  }
  { // Focus timer
    const [q, all] = tool('Focus timer', '<div class="row"><label class="setting"><span>Focus minutes</span><input type="number" min="1" max="180" value="25"></label><label class="setting"><span>Break minutes</span><input type="number" min="1" max="60" value="5"></label></div><output>25:00</output><p class="muted" role="status">Work, then take a break. It repeats by itself.</p><div class="bar"><button class="btn main">Start</button><button class="btn">Reset</button></div>');
    const [w, b] = all('input'), [go, reset] = all('button'), out = q('output'), say = q('p'); let work = true, left = 0, end = 0, id, rounds = 0, ac;
    const len = () => Math.max(1, +(work ? w : b).value || 1) * 60000, fmt = ms => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
    const ding = () => { try { [660, 880].forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * .25; o.frequency.value = f; g.gain.setValueAtTime(.15, t); g.gain.exponentialRampToValueAtTime(.001, t + .5); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .5); }); } catch {} };
    const tick = () => { let r = end - Date.now(); if (r <= 0) { if (work) rounds++; work = !work; end = Date.now() + (r = len()); ding(); say.textContent = work ? `Back to work. ${rounds} done so far.` : `Break time. ${rounds} ${rounds === 1 ? 'round' : 'rounds'} done.`; } out.textContent = fmt(r); };
    const stop = () => { clearInterval(id); id = null; go.textContent = 'Start'; };
    go.onclick = () => { if (id) { left = end - Date.now(); stop(); return; } try { ac ??= new AudioContext(); ac.resume(); } catch {} end = Date.now() + (left || len()); left = 0; go.textContent = 'Pause'; if (work) say.textContent = 'Focus. You can switch tabs, it keeps going.'; id = setInterval(tick, 250); tick(); };
    reset.onclick = () => { stop(); work = true; left = rounds = 0; out.textContent = fmt(len()); say.textContent = 'Work, then take a break. It repeats by itself.'; }; w.oninput = b.oninput = () => { if (!id && !left) out.textContent = fmt(len()); };
  }
  { // Final grade
    const [q, all] = tool('What do I need on the final?', '<label class="setting"><span>Grade now (%)</span><input type="number" value="86"></label><label class="setting"><span>Final is worth (%)</span><input type="number" value="20" min="1" max="100"></label><label class="setting"><span>Grade I want (%)</span><input type="number" value="90"></label><output></output><p class="muted"></p>');
    const go = () => { const [now, w, want] = all('input').map(i => i.valueAsNumber), ok = [now, w, want].every(Number.isFinite) && w > 0 && w <= 100, n = ok ? (want - now * (1 - w / 100)) / (w / 100) : 0; q('output').textContent = !ok ? '' : n <= 0 ? 'Nothing' : `${+n.toFixed(1)}%`; q('p').textContent = !ok ? 'Fill in all three.' : n <= 0 ? "You're already there, even with a zero." : n > 100 ? 'Over 100, so you would need extra credit.' : n > 90 ? 'Tough, but possible.' : 'Very doable.'; };
    all('input').forEach(i => i.oninput = go); go();
  }
  { // GPA
    const [q] = tool('GPA calculator', '<input autocomplete="off" placeholder="A, B+, A-, C" aria-label="Your grades"><output></output><p class="muted">Type your grades with commas. 4.0 scale, unweighted.</p>'), P = { 'A+': 4, A: 4, 'A-': 3.7, 'B+': 3.3, B: 3, 'B-': 2.7, 'C+': 2.3, C: 2, 'C-': 1.7, 'D+': 1.3, D: 1, 'D-': .7, F: 0 };
    q('input').oninput = e => { const g = e.target.value.toUpperCase().match(/[A-Z][+-]?/g) || [], n = g.filter(x => Object.hasOwn(P, x)).map(x => P[x]); q('output').textContent = n.length ? (n.reduce((a, b) => a + b, 0) / n.length).toFixed(2) : ''; q('p').textContent = n.length ? `${n.length} ${n.length === 1 ? 'class' : 'classes'}${n.length < g.length ? `. Skipped ${g.length - n.length} I don't know` : ''}` : 'Type your grades with commas. 4.0 scale, unweighted.'; };
  }
  { // Typing test
    const [q, all] = tool('Typing test', '<p class="passage"></p><textarea rows="3" placeholder="Start typing the text above" aria-label="Type the text here" autocapitalize="off" autocorrect="off" spellcheck="false"></textarea><output></output><button class="btn">New text</button>');
    const show = q('.passage'), t = q('textarea'), out = q('output'); let text = '', t0 = 0; t.onpaste = e => e.preventDefault();
    const fresh = () => { let n; do n = PASSAGES[Math.random() * PASSAGES.length | 0]; while (n === text); text = n; t.value = ''; t.disabled = false; t0 = 0; const b = store.get('wpm', 0); out.textContent = b ? `Best: ${b} words a minute` : ''; draw(); };
    const draw = () => { const v = t.value; let i = 0; while (i < v.length && v[i] === text[i]) i++; show.replaceChildren(el('span', { className: 'right', textContent: text.slice(0, i) }), el('span', { className: 'wrong', textContent: text.slice(i, v.length) }), text.slice(Math.max(i, v.length))); return i; };
    t.oninput = () => { t0 ||= performance.now(); if (draw() < text.length || t.value.length < text.length) return; const wpm = Math.round(text.length / 5 / ((performance.now() - t0) / 60000)), b = store.get('wpm', 0); t.disabled = true; if (wpm > b) store.set('wpm', wpm); out.textContent = `${wpm} words a minute${wpm > b ? ', new best!' : ''}`; };
    q('button').onclick = () => { fresh(); t.focus(); }; fresh();
  }
  { // Dice and coins
    const [q, all] = tool('Dice and coins', '<div class="bar"><button class="btn">Flip a coin</button><button class="btn">Roll a die</button><button class="btn">Roll two</button><button class="btn">1 to 100</button></div><output></output>'), r = n => 1 + Math.floor(Math.random() * n);
    const say = [() => r(2) === 1 ? 'Heads' : 'Tails', () => r(6), () => { const a = r(6), b = r(6); return `${a} + ${b} = ${a + b}`; }, () => r(100)]; all('button').forEach((b, i) => b.onclick = () => q('output').textContent = say[i]());
  }
  { // Text changer
    const [q, all] = tool('Text changer', '<textarea rows="3" placeholder="Type or paste text" aria-label="Text"></textarea><div class="bar"><button class="btn">UPPER</button><button class="btn">lower</button><button class="btn">Title Case</button><button class="btn">Reverse</button><button class="btn">Copy</button></div>'), t = q('textarea');
    const fns = [s => s.toUpperCase(), s => s.toLowerCase(), s => s.toLowerCase().replace(/(^|\s)\S/g, c => c.toUpperCase()), s => [...s].reverse().join('')];
    all('button').forEach((b, i) => b.onclick = async () => { if (fns[i]) { t.value = fns[i](t.value); return; } try { await navigator.clipboard.writeText(t.value); b.textContent = 'Copied'; } catch { t.select(); b.textContent = 'Press Ctrl+C'; } setTimeout(() => b.textContent = 'Copy', 1500); });
  }
  { // Days until
    const [q, all] = tool('Days until', '<input type="date" aria-label="Date"><output></output>'), i = q('input'); i.value = store.get('until', '');
    const go = () => { store.set('until', i.value); const [y, m, d] = i.value.split('-').map(Number), n = new Date(), k = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())) / 864e5); q('output').textContent = !i.value ? 'Pick a date' : k === 0 ? 'Today!' : k > 0 ? `${k} ${k === 1 ? 'day' : 'days'} to go` : `${-k} ${k === -1 ? 'day' : 'days'} ago`; };
    i.onchange = go; go();
  }
}
