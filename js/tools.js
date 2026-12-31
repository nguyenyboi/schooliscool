import { el, store, calc } from './util.js';
import { initTools2 } from './tools2.js';

const ICONS = { 'Graphing calculator': '📈', Calculator: '🧮', Timer: '⏱️', Notes: '📝', 'Unit converter': '📏', 'Word counter': '🔢', 'Random picker': '🎯', 'Drawing pad': '🎨', 'Color picker': '🌈', 'Password maker': '🔑', 'File reader': '📂', 'Math solver': '➗', 'To-do list': '✅', Flashcards: '🗂️', 'Focus timer': '🍅', 'What do I need on the final?': '🎓', 'GPA calculator': '🏅', 'Typing test': '⌨️', 'Dice and coins': '🎲', 'Text changer': '🔤', 'Days until': '📅' };

export function initTools(root) {
  const tool = (title, html) => { const d = el('section', { className: 'tool', innerHTML: `<h2><i aria-hidden="true">${ICONS[title] || '🧰'}</i>${title}</h2>${html}` }); d.dataset.name = title; root.append(d); return [s => d.querySelector(s), s => [...d.querySelectorAll(s)]]; };

  { // Calculator
    const [q] = tool('Calculator', '<input inputmode="decimal" autocomplete="off" aria-label="Calculation"><div class="keys"></div>'), inp = q('input');
    const solve = () => { if (!inp.value.trim()) return; try { inp.value = calc(inp.value); } catch { inp.value = 'Error'; } };
    for (const k of ['C', '(', ')', '⌫', '7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '0', '.', '^', '+', '√', '%', '=']) {
      const b = el('button', { className: 'btn' + (k === '=' ? ' main' : ''), textContent: k });
      if (k === '=') b.style.gridColumn = 'span 2';
      if (k === '⌫') b.setAttribute('aria-label', 'Backspace'); if (k === '%') b.title = 'Remainder';
      b.onclick = () => { if (inp.value === 'Error') inp.value = ''; if (k === '=') solve(); else if (k === 'C') inp.value = ''; else if (k === '⌫') inp.value = inp.value.slice(0, -1); else inp.value += k; };
      q('.keys').append(b);
    }
    inp.onfocus = () => { if (inp.value === 'Error') inp.value = ''; };
    inp.onkeydown = e => { if (e.key === 'Enter') solve(); };
  }
  { // Timer: countdown and stopwatch
    const [q, all] = tool('Timer', '<select aria-label="Mode"><option value="down">Countdown</option><option value="up">Stopwatch</option></select><div class="row"><input type="number" min="0" max="999" value="5" aria-label="Minutes"><span>min</span><input type="number" min="0" max="59" value="0" aria-label="Seconds"><span>sec</span></div><output>5:00</output><div class="bar"><button class="btn main">Start</button><button class="btn">Reset</button></div>');
    all('.row span').forEach(s => s.style.flex = '0');
    const [min, sec] = all('input'), [go, reset] = all('button'), mode = q('select'), out = q('output');
    let from = 0, spent = 0, id, ac;
    const total = () => Math.max(0, (+min.value || 0) * 60 + (+sec.value || 0)) * 1000, used = () => spent + (from ? Date.now() - from : 0);
    const fmt = (ms, tenths) => { const s = ms / 1000, m = Math.floor(s / 60); return m + ':' + (tenths ? (Math.floor(s % 60 * 10) / 10).toFixed(1).padStart(4, '0') : String(Math.floor(s % 60)).padStart(2, '0')); };
    const beep = () => { for (let i = 0; i < 3; i++) { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * .3; o.frequency.value = 880; g.gain.setValueAtTime(.15, t); g.gain.exponentialRampToValueAtTime(.001, t + .22); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .25); } };
    const stop = () => { spent = used(); from = 0; clearInterval(id); go.textContent = 'Start'; };
    const draw = () => {
      if (mode.value === 'up') { out.textContent = fmt(used(), true); return; }
      const left = total() - used();
      if (from && left <= 0) { stop(); spent = 0; out.textContent = "Time's up!"; try { beep(); } catch {} return; }
      out.textContent = fmt(Math.ceil(Math.max(0, left) / 1000) * 1000);
    };
    go.onclick = () => {
      if (from) { stop(); draw(); return; }
      if (mode.value === 'down' && !total()) { out.textContent = 'Set a time first'; return; }
      try { ac ??= new AudioContext(); ac.resume(); } catch {}
      from = Date.now(); go.textContent = 'Pause'; id = setInterval(draw, 100); draw();
    };
    const clear = () => { stop(); spent = 0; draw(); };
    reset.onclick = min.oninput = sec.oninput = clear;
    mode.onchange = () => { q('.row').hidden = mode.value === 'up'; clear(); };
  }
  { // Notes
    const [q] = tool('Notes', '<textarea rows="6" placeholder="Saved in this browser" aria-label="Notes"></textarea>'), t = q('textarea');
    t.value = store.get('notes', ''); t.oninput = () => store.set('notes', t.value);
  }
  { // Unit converter
    const U = { 'Miles to kilometers': v => v * 1.609344, 'Kilometers to miles': v => v / 1.609344, 'Feet to meters': v => v * .3048, 'Meters to feet': v => v / .3048, 'Inches to centimeters': v => v * 2.54, 'Centimeters to inches': v => v / 2.54, 'Pounds to kilograms': v => v * .45359237, 'Kilograms to pounds': v => v / .45359237, '°F to °C': v => (v - 32) * 5 / 9, '°C to °F': v => v * 9 / 5 + 32, 'Gallons to liters': v => v * 3.785411784, 'Liters to gallons': v => v / 3.785411784 };
    const [q] = tool('Unit converter', '<div class="row"><input type="number" value="1" aria-label="Amount"></div><select aria-label="Units"></select><output></output>');
    q('select').append(...Object.keys(U).map(k => new Option(k)));
    const go = () => q('output').textContent = +U[q('select').value](+q('input').value).toFixed(4);
    q('input').oninput = q('select').onchange = go; go();
  }
  { // Word counter
    const [q] = tool('Word counter', '<textarea rows="4" placeholder="Paste your essay" aria-label="Text to count"></textarea><output>0 words</output><p class="muted">0 characters</p>');
    q('textarea').oninput = e => { const v = e.target.value, w = (v.match(/\S+/g) || []).length; q('output').textContent = `${w} ${w === 1 ? 'word' : 'words'}`; q('p').textContent = `${v.length} characters, about ${Math.ceil(w / 200)} min to read`; };
  }
  { // Random picker
    const [q] = tool('Random picker', '<textarea rows="4" placeholder="One choice per line" aria-label="Choices"></textarea><button class="btn main">Pick one</button><output></output>');
    q('button').onclick = () => { const a = q('textarea').value.split('\n').filter(l => l.trim()); q('output').textContent = a.length ? a[Math.random() * a.length | 0] : 'Add some choices first'; };
  }
  { // Drawing pad
    const [q, all] = tool('Drawing pad', '<div class="row"><input type="color" value="#1b6b8f" aria-label="Pen color"><input type="range" min="2" max="40" value="6" aria-label="Pen size"></div><canvas width="600" height="420"></canvas><div class="bar"><button class="btn">Clear</button><button class="btn">Save image</button></div>');
    const cv = q('canvas'), g = cv.getContext('2d'), [color, width] = all('input'); let last;
    const wipe = () => { g.fillStyle = '#f4f2e8'; g.fillRect(0, 0, 600, 420); }; wipe();
    const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * 600 / r.width, (e.clientY - r.top) * 420 / r.height]; };
    const line = p => { g.strokeStyle = color.value; g.lineWidth = width.value; g.lineCap = 'round'; g.beginPath(); g.moveTo(...last); g.lineTo(...p); g.stroke(); last = p; };
    cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); last = at(e); line(last); };
    cv.onpointermove = e => { if (last) line(at(e)); };
    cv.onpointerup = cv.onpointercancel = () => last = null;
    all('button')[0].onclick = wipe;
    all('button')[1].onclick = () => el('a', { href: cv.toDataURL(), download: 'drawing.png' }).click();
  }
  { // Color picker
    const [q] = tool('Color picker', '<input type="color" value="#86ccff" aria-label="Color"><output></output><p class="muted"></p>');
    const go = () => { const h = q('input').value; q('output').textContent = h; q('p').textContent = `rgb(${[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(', ')})`; };
    q('input').oninput = go; go();
  }
  { // Password maker
    const [q] = tool('Password maker', '<div class="row"><input type="number" value="16" min="8" max="64" aria-label="Length"><button class="btn main">Generate</button></div><output class="small"></output>');
    const ch = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%&*?-+_=';
    q('button').onclick = () => {
      const n = Math.min(64, Math.max(8, +q('input').value || 16)), lim = 256 - 256 % ch.length; let s = ''; q('input').value = n;
      while (s.length < n) for (const b of crypto.getRandomValues(new Uint8Array(64))) if (b < lim && s.length < n) s += ch[b % ch.length];
      q('output').textContent = s;
    };
  }
  { // File reader
    const [q] = tool('File reader', '<input type="file" aria-label="File"><output class="small">Opens text, images, audio, video and PDFs. Files stay on your device.</output>'); let url;
    q('input').onchange = async e => {
      const f = e.target.files[0], o = q('output'); if (!f) return;
      URL.revokeObjectURL(url); url = URL.createObjectURL(f); o.textContent = `${f.name} (${(f.size / 1024).toFixed(1)} KB)\n`;
      const kind = { image: 'img', audio: 'audio', video: 'video' }[f.type.split('/')[0]];
      if (kind) o.append(el(kind, { src: url, controls: true }));
      else if (/^text|json|javascript|xml/.test(f.type) || /\.(txt|md|csv|log|lua|py|js|json|html|css)$/i.test(f.name)) o.append(await f.slice(0, 200000).text());
      else if (f.type === 'application/pdf') { const a = el('a', { href: url, target: '_blank', textContent: 'Open PDF' }); a.style.color = 'var(--blue)'; o.append(a); }
      else o.append("This file type can't be previewed.");
    };
  }
  initTools2(tool);
  // Find a tool by name.
  const q = el('input', { type: 'search', placeholder: 'Find a tool', oninput: () => { const t = q.value.trim().toLowerCase(); let n = 0; for (const s of root.querySelectorAll('.tool')) { s.hidden = !s.dataset.name.toLowerCase().includes(t); n += !s.hidden; } none.hidden = !!n; } }), none = el('p', { className: 'muted', textContent: 'No tool has that name.', hidden: true });
  q.setAttribute('aria-label', 'Find a tool'); root.prepend(el('div', { className: 'toolhead' }, q, none));
}
