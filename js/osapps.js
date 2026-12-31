// The apps that only exist in Test OS: Notepad, Paint, Files, Terminal, Task Manager and Personalize. Each gets its window (w) and what os.js offers (os).
// Notes are part of the save, so an account keeps them. Pictures are too big for that and stay on this device.
import { el, store, calc } from './util.js';

// ---- files ----
const KEYS = { note: 'osnotes', pic: 'ospics' };
const list = kind => { const l = store.get(KEYS[kind], []); return Array.isArray(l) ? l.filter(f => f && typeof f.id === 'string' && typeof f.name === 'string' && typeof f.data === 'string' && (kind === 'note' || /^data:image\/(png|jpeg|webp);base64,/.test(f.data))).map(f => ({ ...f, kind })) : []; };
const write = (kind, l) => { try { localStorage.setItem('sic_' + KEYS[kind], JSON.stringify(l.map(({ kind, ...f }) => f))); dispatchEvent(new Event('os-files')); return true; } catch { return false; } };
const clean = n => String(n).replace(/[\u0000-\u001f\\/:*?"<>|]/g, '').trim().slice(0, 40);
export const files = {
  all: () => [...list('note'), ...list('pic')].sort((a, b) => b.at - a.at), get: id => files.all().find(f => f.id === id),
  make: (kind, name, data) => ({ id: crypto.randomUUID?.() || `${Date.now()}${Math.random()}`, kind, name: files.free(name), data, at: Date.now() }),
  free: name => { const used = files.all().map(f => f.name); let n = name, i = 2; while (used.includes(n)) n = `${name} ${i++}`; return n; },
  save: f => { const l = list(f.kind), i = l.findIndex(x => x.id === f.id); if (i < 0) l.push(f); else l[i] = f; return write(f.kind, l); }, // false when the browser's storage is full
  drop: ids => { for (const k in KEYS) { const l = list(k), rest = l.filter(f => !ids.includes(f.id)); if (rest.length < l.length) write(k, rest); } },
  url: f => f.kind === 'pic' ? f.data : URL.createObjectURL(new Blob([f.data], { type: 'text/plain' })),
  download: f => { const a = el('a', { href: files.url(f), download: `${f.name}.${f.kind === 'pic' ? (/^data:image\/(\w+)/.exec(f.data)[1]) : 'txt'}` }); a.click(); if (f.kind !== 'pic') setTimeout(() => URL.revokeObjectURL(a.href), 5000); },
};
addEventListener('storage', e => { if (Object.values(KEYS).includes(e.key?.slice(4))) dispatchEvent(new Event('os-files')); });
const FULL = 'There\'s no room left in this browser. Delete some pictures in Files.';
const btn = (text, onclick, main) => el('button', { type: 'button', className: 'btn' + (main ? ' main' : ''), textContent: text, onclick });
const later = (f, ms) => { let t = 0; const go = () => { t = 0; f(); }; return { soon() { clearTimeout(t); t = setTimeout(go, ms); }, now() { if (t) { clearTimeout(t); go(); } } }; };
const labelled = (node, name) => { node.setAttribute('aria-label', name); return node; };

// ---- Notepad: saves by itself while you type ----
function notepad(w, os) {
  let file = null; const name = labelled(el('input', { type: 'text', maxLength: 40, placeholder: 'Untitled', autocomplete: 'off' }), 'Name of the note'), text = labelled(el('textarea', { maxLength: 40000, placeholder: 'Type something. It saves by itself.' }), 'Note'), said = el('p', { className: 'osaid' }); said.setAttribute('role', 'status');
  const count = () => { const n = text.value.trim() ? text.value.trim().split(/\s+/).length : 0; return `${n} word${n === 1 ? '' : 's'}, ${text.value.length} characters`; };
  const save = later(() => {
    if (!file && !text.value.trim() && !name.value.trim()) return; file = (file && files.get(file.id)) || file || files.make('note', clean(name.value) || clean(text.value.split('\n')[0]).slice(0, 24) || 'Untitled', '');
    file = { ...file, name: clean(name.value) || file.name, data: text.value, at: Date.now() }; w.file = file.id; said.textContent = files.save(file) ? `${count()}. Saved.` : FULL;
  }, 500);
  text.oninput = name.oninput = () => { said.textContent = count(); save.soon(); };
  text.onkeydown = e => { if (e.key === 'Tab' && !e.shiftKey && !e.altKey) { e.preventDefault(); text.setRangeText('  ', text.selectionStart, text.selectionEnd, 'end'); text.oninput(); } };
  w.open = id => { save.now(); const f = id && files.get(id); file = f?.kind === 'note' ? f : null; w.file = file?.id; name.value = file?.name || ''; text.value = file?.data || ''; said.textContent = count(); text.focus(); };
  w.body.append(el('div', { className: 'otools' }, btn('New', () => w.open()), btn('Open', () => os.openApp('files', { show: 'note' })), name, btn('Download', () => { save.now(); file ? files.download(file) : said.textContent = 'Write something first.'; })), text, said);
  w.flush = save.now; w.first = text; w.open(w.file);
}

// ---- Paint: saves by itself after every stroke ----
const INKS = ['#000000', '#ffffff', '#7f8a99', '#e5392b', '#ff8a1f', '#ffd21f', '#33b24a', '#19b5c9', '#2b6ff0', '#7a45e0', '#ff6fae', '#8a5a33'];
function paint(w, os) {
  const cv = labelled(el('canvas', { className: 'opaint' }), 'Drawing'), c = cv.getContext('2d', { willReadFrequently: true }), said = el('p', { className: 'osaid' }), ink = labelled(el('input', { type: 'color', value: '#2b6ff0' }), 'Any color'), size = labelled(el('input', { type: 'range', min: 1, max: 60, value: 8 }), 'Thickness'); said.setAttribute('role', 'status');
  let file = null, tool = 'Brush', undo = [], redo = [], from = null, last = null, before = null;
  const blank = () => { cv.width = 960; cv.height = 600; c.fillStyle = '#fff'; c.fillRect(0, 0, 960, 600); undo = []; redo = []; };
  const snap = () => c.getImageData(0, 0, cv.width, cv.height);
  const save = later(() => { file = (file && files.get(file.id)) || file || files.make('pic', 'Drawing', ''); file = { ...file, data: cv.toDataURL('image/png'), at: Date.now() }; w.file = file.id; said.textContent = files.save(file) ? `Saved as ${file.name}.` : FULL; }, 700);
  const mark = () => { undo.push(before); if (undo.length > 20) undo.shift(); redo = []; save.soon(); };
  const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
  const pen = () => { c.strokeStyle = c.fillStyle = tool === 'Eraser' ? '#ffffff' : ink.value; c.lineWidth = +size.value; c.lineCap = c.lineJoin = 'round'; };
  const line = (a, b) => { c.beginPath(); c.moveTo(...a); c.lineTo(b[0] + .01, b[1]); c.stroke(); };
  function fill([x, y]) {
    x |= 0; y |= 0; const W = cv.width, H = cv.height, im = snap(), d = new Uint32Array(im.data.buffer), rgb = parseInt(ink.value.slice(1), 16), to = (255 << 24 | (rgb & 255) << 16 | (rgb >> 8 & 255) << 8 | rgb >> 16) >>> 0, old = d[y * W + x]; if (old === to || x < 0 || y < 0 || x >= W || y >= H) return;
    const near = p => { const q = d[p]; return q !== to && Math.abs((q & 255) - (old & 255)) + Math.abs((q >> 8 & 255) - (old >> 8 & 255)) + Math.abs((q >> 16 & 255) - (old >> 16 & 255)) < 60; }, stack = [y * W + x];
    while (stack.length) { let p = stack.pop(); if (!near(p)) continue; const row = p - p % W; while (p > row && near(p - 1)) p--; for (let up = false, down = false; p < row + W && near(p); p++) { d[p] = to; if (p >= W) { const n = near(p - W); if (n && !up) stack.push(p - W); up = n; } if (p < W * (H - 1)) { const n = near(p + W); if (n && !down) stack.push(p + W); down = n; } } }
    c.putImageData(im, 0, 0);
  }
  cv.onpointerdown = e => { if (e.button) return; before = snap(); from = last = at(e); cv.setPointerCapture(e.pointerId); pen(); if (tool === 'Fill') { fill(from); from = null; return mark(); } if (tool === 'Brush' || tool === 'Eraser') line(from, from); };
  cv.onpointermove = e => {
    if (!from) return; const p = at(e); pen();
    if (tool === 'Brush' || tool === 'Eraser') { for (const q of e.getCoalescedEvents?.() || [e]) { const n = at(q); line(last, n); last = n; } return; }
    c.putImageData(before, 0, 0); if (tool === 'Line') return line(from, p); c.beginPath(); const [x, y] = from, dx = p[0] - x, dy = p[1] - y; if (tool === 'Box') c.rect(x, y, dx, dy); else c.ellipse(x + dx / 2, y + dy / 2, Math.abs(dx / 2), Math.abs(dy / 2), 0, 0, 7); c.stroke();
  };
  cv.onpointerup = cv.onpointercancel = () => { if (from) { from = null; mark(); } };
  const step = (a, b) => { if (!a.length) return; b.push(snap()); const im = a.pop(); c.putImageData(im, 0, 0); save.soon(); };
  const tools = ['Brush', 'Eraser', 'Fill', 'Line', 'Box', 'Circle'].map(t => btn(t, () => { tool = t; tools.forEach(b => b.setAttribute('aria-pressed', b.textContent === t)); })); tools[0].setAttribute('aria-pressed', true);
  w.open = id => { save.now(); const f = id && files.get(id); file = f?.kind === 'pic' ? f : null; w.file = file?.id; blank(); said.textContent = file ? file.name : 'New drawing'; if (file) { const im = new Image(), mine = file; im.onload = () => { if (file !== mine) return; cv.width = im.naturalWidth; cv.height = im.naturalHeight; c.drawImage(im, 0, 0); }; im.src = file.data; } };
  w.body.append(el('div', { className: 'otools' }, btn('New', () => w.open()), btn('Open', () => os.openApp('files', { show: 'pic' })), btn('Undo', () => step(undo, redo)), btn('Redo', () => step(redo, undo)), btn('Use as wallpaper', () => { save.now(); if (!file) return said.textContent = 'Draw something first.'; os.setLook({ wall: `pic:${file.id}` }); })),
    el('div', { className: 'otools' }, ...tools, size, ink, ...INKS.map(k => { const b = labelled(btn('', () => { ink.value = k; if (tool === 'Eraser') tools[0].click(); }), `Color ${k}`); b.className = 'oink'; b.style.background = k; return b; })), el('div', { className: 'ocanvas' }, cv), said);
  w.key = e => { if ((e.ctrlKey || e.metaKey) && /^[zy]$/i.test(e.key)) { e.preventDefault(); /y/i.test(e.key) || e.shiftKey ? step(redo, undo) : step(undo, redo); } };
  w.flush = save.now; w.open(w.file);
}

// ---- Files, with a recycle bin ----
async function shrink(f) { // big photos wouldn't fit in the browser's storage
  const im = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(im.width, im.height)), cv = el('canvas', { width: Math.max(1, im.width * k | 0), height: Math.max(1, im.height * k | 0) }); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
  const see = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let clear = false; for (let i = 3; i < see.length; i += 4 * 97) if (see[i] < 250) { clear = true; break; } return cv.toDataURL(clear ? 'image/png' : 'image/jpeg', .85);
}
function filesApp(w, os) {
  let where = 'all'; const grid = el('ul', { className: 'ofiles' }), side = el('div', { className: 'oside' }), said = el('p', { className: 'osaid' }), up = el('input', { type: 'file', accept: 'image/*,.txt,.md,text/plain', multiple: true, hidden: true }), empty = btn('Empty the bin', async () => { const l = files.all().filter(f => f.bin); if (l.length && await os.ask('Empty the bin?', `${l.length} file${l.length > 1 ? 's are' : ' is'} deleted for good.`, 'Empty it')) files.drop(l.map(f => f.id)); }); said.setAttribute('role', 'status');
  const PLACES = { all: 'All files', note: 'Notes', pic: 'Pictures', bin: 'Recycle bin' }, open = f => os.openApp(f.kind === 'pic' ? 'paint' : 'notepad', { file: f.id });
  const acts = f => f.bin ? [['Put back', () => files.save({ ...f, bin: undefined })], ['Delete for good', async () => { if (await os.ask(`Delete ${f.name}?`, 'It can\'t be brought back.', 'Delete')) files.drop([f.id]); }]] : [['Open', () => open(f)], ['Rename', async () => { const n = await os.ask(`Rename ${f.name}`, '', 'Rename', f.name); if (n && clean(n) && clean(n) !== f.name) files.save({ ...files.get(f.id), name: files.free(clean(n)) }); }], ...(f.kind === 'pic' ? [['Use as wallpaper', () => os.setLook({ wall: `pic:${f.id}` })]] : []), ['Download', () => files.download(f)], ['Move to the bin', () => files.save({ ...f, bin: true })]];
  const draw = () => {
    const all = files.all(), here = all.filter(f => where === 'bin' ? f.bin : !f.bin && (where === 'all' || f.kind === where)); empty.hidden = where !== 'bin' || !here.length;
    side.replaceChildren(...Object.entries(PLACES).map(([k, t]) => { const b = btn(t, () => { where = k; draw(); }); b.setAttribute('aria-pressed', k === where); return b; }));
    grid.replaceChildren(...here.map(f => {
      const pic = f.kind === 'pic' ? el('img', { src: f.data, alt: '', loading: 'lazy' }) : el('span', { className: 'opage', textContent: f.data.slice(0, 90) }), more = labelled(btn('⋯', e => { const r = e.currentTarget.getBoundingClientRect(); os.ctx(r.left, r.bottom, acts(f)); }), `Options for ${f.name}`);
      const b = el('button', { type: 'button', className: 'ofile', onclick: () => f.bin ? os.ctx(...mid(b), acts(f)) : open(f) }, pic, el('span', { textContent: f.name })), li = el('li', {}, b, more); li.oncontextmenu = e => { e.preventDefault(); e.stopPropagation(); os.ctx(e.clientX, e.clientY, acts(f)); }; return li;
    }));
    said.textContent = here.length ? `${here.length} file${here.length > 1 ? 's' : ''}` : where === 'bin' ? 'The bin is empty.' : 'Nothing here yet. Write a note, draw something, or add a file.';
  }, mid = b => { const r = b.getBoundingClientRect(); return [r.left + 20, r.top + 40]; };
  const add = async l => { for (const f of l) try { const pic = f.type.startsWith('image/'); if (!pic && f.size > 40000) { said.textContent = `${f.name} is too long.`; continue; } if (!files.save(files.make(pic ? 'pic' : 'note', clean(f.name.replace(/\.\w+$/, '')) || 'File', pic ? await shrink(f) : await f.text()))) { said.textContent = FULL; return; } } catch { said.textContent = `${f.name} couldn't be opened.`; } };
  up.onchange = () => { const l = [...up.files]; up.value = ''; add(l); }; w.body.ondragover = e => e.preventDefault(); w.body.ondrop = e => { e.preventDefault(); add([...e.dataTransfer.files]); };
  w.body.append(el('div', { className: 'otools' }, btn('Add files', () => up.click(), true), btn('New note', () => os.openApp('notepad', { file: '' })), btn('New drawing', () => os.openApp('paint', { file: '' })), empty, up), el('div', { className: 'osplit' }, side, grid), said);
  w.show = k => { if (PLACES[k]) { where = k; draw(); } }; addEventListener('os-files', draw); w.stop = () => removeEventListener('os-files', draw); draw();
}

// ---- Terminal ----
function terminal(w, os) {
  const out = el('div', { className: 'oterm' }), line = labelled(el('input', { type: 'text', autocomplete: 'off', autocapitalize: 'none', spellcheck: false }), 'Command'), past = []; let at = 0, rain = 0; out.setAttribute('role', 'log');
  const say = (t, c = '') => { out.append(el('p', { textContent: t, className: c })); while (out.children.length > 400) out.firstChild.remove(); out.scrollTop = out.scrollHeight; };
  const find = n => files.all().find(f => !f.bin && f.name.toLowerCase() === n.toLowerCase()), app = n => Object.keys(os.APPS).find(k => k === n.toLowerCase() || os.APPS[k][0].toLowerCase() === n.toLowerCase());
  const DO = {
    help: ['Show this list', () => Object.entries(DO).forEach(([k, v]) => say(`${k.padEnd(10)}${v[0]}`))], ls: ['List your files', () => { const l = files.all().filter(f => !f.bin); l.length ? l.forEach(f => say(`${f.kind === 'pic' ? 'picture' : 'note   '}  ${f.name}`)) : say('No files yet.'); }],
    cat: ['Read a note: cat name', a => { const f = find(a); say(!f ? 'No file has that name.' : f.kind === 'pic' ? 'That\'s a picture. Try: open ' + f.name : f.data || '(empty)'); }], write: ['Make a note: write name = text', a => { const [n, ...t] = a.split('='); if (!clean(n) || !t.length) return say('Like this: write shopping = milk, eggs'); const old = find(clean(n)); if (old && old.kind !== 'note') return say('A picture has that name.'); say(files.save(old ? { ...old, data: t.join('=').trim(), at: Date.now() } : files.make('note', clean(n), t.join('=').trim())) ? 'Saved.' : FULL); }],
    rm: ['Move a file to the bin: rm name', a => { const f = find(a); if (!f) return say('No file has that name.'); files.save({ ...f, bin: true }); say(`${f.name} is in the bin.`); }], open: ['Open an app, game or file', a => { const k = app(a), f = find(a), g = os.games().find(n => n.toLowerCase() === a.toLowerCase()); if (k) os.openApp(k); else if (g) os.openApp('games', { game: g }); else if (f) os.openApp(f.kind === 'pic' ? 'paint' : 'notepad', { file: f.id }); else say('Nothing is called that. Try: apps'); }],
    apps: ['List the apps', () => say(Object.values(os.APPS).map(x => x[0]).join(', '))], close: ['Close an app: close name', a => { const k = app(a); if (k && os.wins.has(k)) os.close(k); else say('That isn\'t open.'); }], calc: ['Do math: calc 2 * (3 + 4)', a => { try { say(String(calc(a))); } catch { say('I can\'t work that out.'); } }],
    date: ['The date and time', () => say(new Date().toLocaleString())], echo: ['Say something back', a => say(a)], coin: ['Flip a coin', () => say(Math.random() < .5 ? 'Heads' : 'Tails')], roll: ['Roll a die', () => say(String(1 + Math.random() * 6 | 0))], sysinfo: ['About this device', () => { say(`Test OS on ${document.getElementById('device').textContent}`); say(`Screen     ${innerWidth} x ${innerHeight}`); say(`Processor  ${navigator.hardwareConcurrency || '?'} threads`); say(`Site       ${document.getElementById('version').textContent}`); say(`Files      ${files.all().length}`); }],
    matrix: ['You know what this does', () => { clearInterval(rain); let n = 0; rain = setInterval(() => { say(Array.from({ length: Math.min(70, out.clientWidth / 9 | 0) }, () => Math.random() < .35 ? String.fromCharCode(0x30a0 + Math.random() * 90) : ' ').join('')); if (++n > 60) clearInterval(rain); }, 60); }], lock: ['Lock the screen', () => os.lock()], clear: ['Clear the screen', () => { clearInterval(rain); out.replaceChildren(); }], exit: ['Close the terminal', () => os.close('terminal')],
  };
  const run = t => { say(`> ${t}`, 'you'); const [, c, a] = /^(\S+)\s*([\s\S]*)$/.exec(t) || []; if (!c) return; if (Object.hasOwn(DO, c.toLowerCase())) DO[c.toLowerCase()][1](a.trim()); else say(`"${c}" isn't a command. Type help.`); };
  line.onkeydown = e => { if (e.key === 'Enter') { const t = line.value.trim(); line.value = ''; if (t) { past.push(t); at = past.length; run(t); } } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); at = Math.max(0, Math.min(past.length, at + (e.key === 'ArrowUp' ? -1 : 1))); line.value = past[at] || ''; } };
  w.body.classList.add('ocmd'); w.body.append(out, el('label', {}, '> ', line)); out.onclick = () => { if (!String(getSelection())) line.focus(); }; w.first = line; w.stop = () => clearInterval(rain); say('Test OS terminal. Type help to see the commands.');
}

// ---- Task Manager ----
function manager(w, os) {
  const stats = el('div', { className: 'ostats' }), rows = el('ul', { className: 'oprocs' }), t0 = performance.now(); let frames = 0, last = performance.now(), raf = 0, was = '';
  const count = () => { frames++; raf = requestAnimationFrame(count); }; count();
  const draw = () => {
    const now = performance.now(), fps = Math.round(frames * 1000 / (now - last)), m = performance.memory, used = Object.keys(localStorage).reduce((n, k) => n + k.length + localStorage[k].length, 0) / 1024, up = (now - os.since()) / 1000 | 0; frames = 0; last = now;
    stats.replaceChildren(...[['Smoothness', now - t0 < 900 ? '…' : `${fps} fps`], ...(m ? [['Memory', `${Math.round(m.usedJSHeapSize / 1048576)} MB`]] : []), ['Saved here', `${used < 1024 ? Math.round(used) + ' KB' : (used / 1024).toFixed(1) + ' MB'} of about 5 MB`], ['Running for', `${up / 60 | 0}:${String(up % 60).padStart(2, '0')}`]].map(([a, b]) => el('div', {}, el('small', { textContent: a }), el('b', { textContent: b }))));
    const key = [...os.wins.values()].map(x => x.app + x.min + (x === os.front())).join(); if (key === was) return; was = key;
    rows.replaceChildren(...[...os.wins.values()].map(x => el('li', {}, os.icon(x.app), el('span', {}, os.APPS[x.app][0], el('small', { textContent: x.min ? 'Minimized' : 'Open' })), btn('Switch to', () => os.openApp(x.app)), labelled(btn('End task', () => { os.close(x.app); draw(); }), `End ${os.APPS[x.app][0]}`))));
  };
  const tick = setInterval(draw, 1000); w.stop = () => { clearInterval(tick); cancelAnimationFrame(raf); }; w.body.append(stats, rows, el('div', { className: 'otools' }, btn('Close everything else', () => { for (const k of [...os.wins.keys()]) if (k !== 'manager') os.close(k); draw(); }))); draw();
}

// ---- Personalize ----
const ACCENTS = ['#60cdff', '#4f8cff', '#a78bfa', '#ff7eb6', '#ff6b6b', '#ff9f43', '#ffd95a', '#5fd38d', '#2ec4b6'];
function personalize(w, os) {
  const box = el('div', { className: 'opers' }), part = (t, ...kids) => el('section', {}, el('h2', { textContent: t }), ...kids), flip = (k, t, note) => el('label', { className: 'switch' }, el('input', { type: 'checkbox', checked: !!os.look()[k], onchange: e => os.setLook({ [k]: e.target.checked }) }), el('span', {}, t, ...(note ? [el('small', { className: 'muted', textContent: note })] : [])));
  const draw = () => {
    const L = os.look(), top = box.scrollTop, was = [...box.querySelectorAll('button,input')].indexOf(document.activeElement), pics = files.all().filter(f => f.kind === 'pic' && !f.bin);
    const wall = (k, name, css) => { const b = labelled(btn('', () => os.setLook({ wall: k })), `${name} wallpaper`); b.className = 'owallpick'; b.title = name; b.style.background = css; b.setAttribute('aria-pressed', L.wall === k); return b; };
    box.replaceChildren(
      part('Wallpaper', el('div', { className: 'owalls' }, ...Object.entries(os.WALLS).map(([k, [n, css]]) => wall(k, n, css)), ...pics.map(f => wall(`pic:${f.id}`, f.name, `center/cover url("${f.data}")`))), el('p', { className: 'muted', textContent: 'Your own pictures show up here. Add them in Files, or draw one in Paint.' }), el('div', { className: 'otools' }, btn('Add a picture', () => os.openApp('files', { show: 'pic' })))),
      part('Colors', el('div', { className: 'otools' }, ...ACCENTS.map(k => { const b = labelled(btn('', () => os.setLook({ accent: k })), `Accent color ${k}`); b.className = 'oink'; b.style.background = k; b.setAttribute('aria-pressed', L.accent === k); return b; }), labelled(el('input', { type: 'color', value: L.accent, onchange: e => os.setLook({ accent: e.target.value }) }), 'Any accent color')), flip('dark', 'Dark mode'), flip('glass', 'See-through taskbar and menus', 'Turn this off if the desktop feels slow.')),
      part('Taskbar', flip('left', 'Start button on the left'), flip('secs', 'Show seconds on the clock')), part('Apps', flip('again', 'Open my apps again next time', 'Test OS starts with the windows you had open.'), el('div', { className: 'otools' }, btn('Put the icons back in order', os.tidy))),
      part('Shortcuts', el('dl', { className: 'okeys' }, ...os.KEYS.flatMap(([k, t]) => [el('dt', { textContent: k }), el('dd', { textContent: t })])))); box.scrollTop = top; if (was >= 0) box.querySelectorAll('button,input')[was]?.focus({ preventScroll: true });
  };
  addEventListener('os-look', draw); addEventListener('os-files', draw); w.stop = () => { removeEventListener('os-look', draw); removeEventListener('os-files', draw); }; w.body.append(box); draw();
}

// Name, picture, colors, what builds it, and the size its window starts with.
export const EXTRA = {
  notepad: ['Notepad', '📝', '#e8f4ff,#6aa9e0', notepad, 640, 480], paint: ['Paint', '🎨', '#fff1d6,#e58ac0', paint, 940, 680], files: ['Files', '📁', '#fff0b0,#e9b23c', filesApp, 780, 520],
  terminal: ['Terminal', '⌨️', '#4a5268,#171b26', terminal, 700, 440], manager: ['Task Manager', '📊', '#c9f0ff,#3e8fb8', manager, 560, 480], personalize: ['Personalize', '🖌️', '#ffd3ec,#9a6be0', personalize, 720, 600],
};
