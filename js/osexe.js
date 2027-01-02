// Runs real Windows programs (.exe) as part of Test OS. Each window of the program is a window here, the program sees the C: drive of Test OS, and what it changes or deletes there really changes.
// 32-bit programs use Boxedwine: Wine on a small computer made of WebAssembly (vendor/wine). 64-bit ones use a whole little 64-bit PC (Bochs) with Linux and Wine, saved while already switched on (vendor/wine64). That's slower.
// The program itself is in a sealed, hidden frame: it can't reach this site, the accounts, or the real computer. It gets a copy of the C: drive, and everything it does comes here first.
import { el } from './util.js';
import { files } from './osapps.js';
import { addDir, appPath, builtIn, dirs, fixed, gone, HOME, isDir, join, kindOfExe, last, locked, mine, PARTS, real, same, setDirs, short, under, up, user } from './osdisk.js';
import { asPic, bin, within } from './osfiles.js';

const ROOT = 'vendor/wine/', ROOT64 = 'vendor/wine64/', V = '?v=2', MAX = 250e6, MAX64 = 100e6, W = 1024, H = 768, FRAME = 36; // how big the program's own screen is, and the title bar and edges here
const WHY = { net: 'This program needs .NET, which isn\'t in here. Programs without .NET work.', dos: 'This is a very old DOS or Windows 3 program. Only newer Windows programs can run here.', '': 'This isn\'t a Windows program, or the file is damaged.' };
const get = async (root, name, as, more) => { const r = await fetch(root + name + V); if (!r.ok) throw Error('offline'); if (!more) return r[as](); const all = +r.headers.get('content-length') || 0, read = r.body.getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await read.read(); if (done) break; parts.push(value); more(n += value.length, all); } return new Blob(parts).arrayBuffer(); };
const sessions = new Map(); let count = 0;
export const endPrograms = () => { for (const s of [...sessions.values()]) s.stop(); };

// ---- the C: drive, there and back ----
const plain = () => /^[\x20-\x7e]{1,40}$/.test(user()) ? user() : 'User'; // old Windows programs can't read every symbol in a name
const out = p => p.slice(3).replace(/\\/g, '/').replace(/^users(?=\/|$)/i, 'users').replace(/^windows(?=\/|$)/i, 'windows').replace(/^windows\/system32/i, 'windows/system32').replace(/^users\/[^/]+/, m => same('C:\\' + m.replace('/', '\\'), HOME()) ? `users/${plain()}` : m);
const guest = p => 'C:\\' + out(p).replace(/\//g, '\\');
const into = p => { p = 'C:\\' + p.replace(/^[a-z]:[\\/]/i, '').replace(/\//g, '\\'); const me = `C:\\Users\\${plain()}`; if (under(p, me)) p = HOME() + p.slice(me.length); let a = p; while (a.length > 3 && !isDir(a)) a = up(a); return real(a).replace(/\\$/, '') + p.slice(a.length === 3 ? 2 : a.length); };
// Everything the program can see. Its own folder always comes along, and the other files until it's too much to carry.
async function drive(f, big, name) {
  const dir = files.dir(f), max = big ? MAX64 : MAX, near = fixed(dir) ? [] : within(dir).filter(([, x]) => x.id !== f.id).map(x => x[1]); if (near.reduce((n, x) => n + files.size(x), files.size(f)) > max) throw Error(`Its folder is too big. Up to ${max / 1e6} MB works.`);
  const own = new Set([f.id, ...near.map(x => x.id)]), take = [...near]; let left = big ? 40e6 : 80e6; for (const x of files.all().filter(x => !x.bin && !own.has(x.id)).sort((a, b) => files.size(a) - files.size(b))) { if ((left -= files.size(x)) < 0 || take.length > 1500) break; take.push(x); }
  const list = [{ path: `${out(dir)}/${name}`, data: await (await files.blob(f)).arrayBuffer() }]; for (const x of take) try { list.push({ path: out(join(files.dir(x), files.label(x))), data: await (await files.blob(x)).arrayBuffer() }); } catch {} return list;
}

// ---- one running program ----
// In the list of its windows: id, x y w h (without the title bar), and f: 1 has a title bar, 2 can be resized, 4 minimized, 8 maximized, 16 can't be used right now, 32 is a menu or a tip, 64 is in front.
function session(os, f, { big, admin }, wait) {
  const sid = ++count, label = f.name, wins = new Map(), tips = new Map(), cmds = [], toast = (t, bad) => os.toast('').end(t, bad); let frame, dead = false, list = [], seq = 0, ended = null, empty = 0, held = null, queue = [], any = false, asked = 0, told = 0;
  const screen = Object.assign(document.createElement('canvas'), { width: W, height: H }), sc = screen.getContext('2d', { alpha: false }), key = id => `exe-${sid}-${id}`, at = id => list.find(x => x.id === id);
  const send = m => frame?.contentWindow?.postMessage(m, '*'), cmd = (c, id, a = 0, b = 0) => { cmds.push(`${++seq} ${c} ${id} ${a} ${b}\n`); while (cmds.length > 60) cmds.shift(); send({ cmd: cmds.join('') }); };
  const s = { big, label, stop() { if (dead) return; dead = true; sessions.delete(sid); removeEventListener('message', hear); clearInterval(beat); clearTimeout(held?.t); frame?.remove(); for (const t of tips.values()) t.remove(); tips.clear(); for (const t of [...wins.values()]) os.shut(t.key); wins.clear(); } }; sessions.set(sid, s);
  const finish = (why, bad) => { if (!dead) { s.stop(); wait.end(why, bad); } };

  // ---- its windows ---- Only what nothing covers is copied, so a window that's behind another one keeps its last picture.
  const outer = x => x.f & 1 ? [x.x - 5, x.y - 27, x.w + 10, x.h + 32] : [x.x, x.y, x.w, x.h];
  function paint(x, cv) {
    if (cv.width !== x.w || cv.height !== x.h) { const old = Object.assign(document.createElement('canvas'), { width: cv.width, height: cv.height }); old.getContext('2d').drawImage(cv, 0, 0); cv.width = x.w; cv.height = x.h; cv.getContext('2d').drawImage(old, 0, 0); }
    const c = cv.getContext('2d'); c.save(); for (const o of list) { if (o === x) break; if (o.f & 4) continue; const [a, b, w, h] = outer(o); c.beginPath(); c.rect(a - x.x, b - x.y, w, h); c.rect(-9999, -9999, 19998, 19998); c.clip('evenodd'); } c.beginPath(); c.rect(-x.x, -x.y, W, H); c.clip(); c.drawImage(screen, -x.x, -x.y); c.restore();
  }
  const draw = () => { for (const x of list) { const cv = wins.get(x.id)?.canvas || tips.get(x.id); if (cv && !(x.f & 4)) paint(x, cv); } };
  const covered = (id, x, y) => { for (const o of list) { if (o.id === id) return false; const r = outer(o); if (!(o.f & 4) && x >= r[0] && y >= r[1] && x < r[0] + r[2] && y < r[1] + r[3]) return true; } return false; };
  const flush = force => { if (!held || !force && covered(held.id, held.x, held.y)) return; clearTimeout(held.t); held = null; const q = queue; queue = []; q.forEach(send); };
  // The mouse and keyboard of a window go to the same spot on the program's own screen. A click on a window that's still behind another one waits until it's in front.
  function input(cv, id) {
    let buttons = 0, fresh = true, block = false;
    const go = (e, down) => { const x = at(id), r = cv.getBoundingClientRect(); if (!x || !r.width) return; const X = Math.max(0, Math.min(W - 1, Math.round(x.x + (e.clientX - r.left) / r.width * x.w))), Y = Math.max(0, Math.min(H - 1, Math.round(x.y + (e.clientY - r.top) / r.height * x.h))), m = { mouse: [X, Y, buttons, fresh && !buttons] }; fresh = false; if (down && covered(id, X, Y)) { clearTimeout(held?.t); held = { id, x: X, y: Y, t: setTimeout(() => flush(true), 900) }; } held ? queue.push(m) : send(m); };
    cv.onpointerenter = () => { fresh = true; }; cv.onpointermove = e => block || go(e);
    cv.onpointerdown = e => { e.preventDefault(); const x = at(id), box = x && x.f & 16 && list.find(o => o.owner === id && !(o.f & 48) && wins.has(o.id)); block = !!box; if (box) return setTimeout(() => os.openApp(key(box.id))); if (!tips.has(id)) cv.focus({ preventScroll: true }); try { cv.setPointerCapture(e.pointerId); } catch {} if (fresh) go(e); buttons = e.pointerType === 'touch' ? 1 : e.buttons & 7; go(e, true); };
    cv.onpointerup = cv.onpointercancel = e => { if (block) { block = false; return; } buttons = e.pointerType === 'touch' ? 0 : e.buttons & 7; go(e); }; cv.oncontextmenu = e => e.preventDefault(); cv.addEventListener('wheel', e => { e.preventDefault(); if (e.deltaY) send({ wheel: e.deltaY < 0 ? 1 : -1 }); }, { passive: false });
    const press = up => e => { if (e.isComposing || e.altKey && e.shiftKey) return; e.preventDefault(); send({ key: e.code, up, name: e.key, num: e.keyCode, loc: e.location, mods: { shiftKey: e.shiftKey, ctrlKey: e.ctrlKey, altKey: e.altKey, metaKey: e.metaKey } }); }; cv.onkeydown = press(false); cv.onkeyup = press(true); cv.onblur = () => send({ loose: true });
  }
  const canvas = (x, cls) => { const cv = el('canvas', { className: cls, width: x.w, height: x.h }); cv.style.cursor = big ? 'none' : 'default'; input(cv, x.id); return cv; };
  const boss = x => { for (let o = at(x.owner), n = 0; o && n++ < 9; o = at(o.owner)) if (wins.has(o.id)) return wins.get(o.id); return wins.get(list.find(o => o.id !== x.id && wins.has(o.id))?.id); };
  const spot = (x, b) => { const r = b.canvas.getBoundingClientRect(), o = at(b.id) || b.x, k = r.width / o.w || 1; return [r.left + (x.x - o.x) * k, r.top + (x.y - o.y) * k, k]; };
  // Menus, lists and tips float right where the program put them.
  function tip(x) { let cv = tips.get(x.id); if (!cv) { cv = canvas(x, 'oexetip'); tips.set(x.id, cv); os.root().append(cv); } const b = boss(x), [a, c, k] = b ? spot(x, b) : [(innerWidth - x.w) / 2, (innerHeight - x.h) / 2, 1]; for (const [p, v] of [['left', a], ['top', c], ['width', x.w * k], ['height', x.h * k]]) cv.style[p] = `${v}px`; }
  const phone = () => innerWidth < 700;
  function open(x) {
    const t = { id: x.id, x, key: key(x.id), canvas: canvas(x, 'oprog'), want: '', until: Date.now() + 1200, late: 0 }, grows = !!(x.f & 2), b = boss(x), p = b && spot(x, b), n = wins.size % 6; wins.set(x.id, t); t.grows = grows; t.canvas.tabIndex = 0; t.canvas.setAttribute('aria-label', x.title || label);
    // The program's window follows the size of the one here. On a phone or when it can't be resized, its picture is stretched instead.
    t.size = () => { const o = at(x.id), w = t.w, bw = w?.body.clientWidth, bh = w?.body.clientHeight; if (!o || !bw || !bh) return; const z = Math.max(1, bw / (W - 12), bh / (H - 34)), a = Math.round(bw / z), c = Math.round(bh / z), k = Math.min(bw / o.w, bh / o.h, w.max || phone() ? 4 : grows ? z : 1); t.canvas.style.width = `${Math.round(o.w * k)}px`; t.canvas.style.height = `${Math.round(o.h * k)}px`; if (!grows || Date.now() < t.until && !t.want && !w.max || o.w === a && o.h === c || t.want === `${a}x${c}`) return; clearTimeout(t.late); t.late = setTimeout(() => { t.want = `${a}x${c}`; t.until = Date.now() + 1500; cmd('s', x.id, a, c); }, 120); };
    const make = w => { t.w = w; w.body.classList.add('oexebox'); if (x.owner && at(x.owner) && !grows) w.box.classList.add('odialog'); w.body.append(t.canvas); w.first = t.canvas; w.fixed = !grows; w.ask = () => cmd('c', x.id); w.kill = () => s.stop(); w.focused = () => { const o = at(x.id); if (o && !(o.f & 16)) cmd('f', x.id); }; const ro = new ResizeObserver(t.size); ro.observe(w.body); w.stop = () => { ro.disconnect(); clearTimeout(t.late); wins.delete(x.id); }; };
    const w = x.w + 2, h = x.h + FRAME; os.addProgram(t.key, [x.title || label, '🪟', '#bfe3ff,#3f7fd0', make, w, h], label); any = true; wait.opened(); os.openApp(t.key, { place: { w, h, least: [Math.min(w, 120), Math.min(h, 60)], ...(p ? { x: p[0] - 1, y: p[1] - FRAME + 1 } : { x: Math.max(0, (innerWidth - w) / 2 - 40 + n * 26), y: Math.max(0, (innerHeight - 48 - h) / 2 - 20 + n * 26) }), max: !!(x.f & 8) } });
  }
  function windows(text) {
    const end = text.startsWith('.\n') ? 0 : text.indexOf('\n.\n') + 1; if (!end && !text.startsWith('.\n')) return; // half written
    list = text.slice(0, end).split('\n').map(l => /^(\d+) (-?\d+) (-?\d+) (\d+) (\d+) (\d+) (\d+) \d+ ?(.*)$/.exec(l)).filter(m => m && +m[4] > 0 && +m[5] > 0 && +m[4] < 4000 && +m[5] < 4000).slice(0, 40).map(m => ({ id: +m[1], x: +m[2], y: +m[3], w: +m[4], h: +m[5], f: +m[6], owner: +m[7], title: m[8].slice(0, 120) }));
    for (const [id, t] of [...wins]) if (!at(id)) { wins.delete(id); os.shut(t.key); } for (const [id, cv] of tips) if (!at(id)) { cv.remove(); tips.delete(id); }
    for (const x of [...list].reverse()) { // the one at the back first
      const t = wins.get(x.id); if (!t) { if (x.f & 32 || !(x.f & 1) && at(x.owner) && (x.w < 60 || x.h < 30)) tip(x); else if (!(x.f & 4) && x.w > 1 && x.h > 1) open(x); continue; }
      const o = t.x; t.x = x; if (x.title !== o.title) os.nameProgram(t.key, x.title || label); if (x.f & 4 && !(o.f & 4)) os.hide(t.key); if (o.f & 4 && !(x.f & 4) && t.w?.min) os.openApp(t.key);
      const mine = Date.now() < t.until; if (!mine && !t.w?.max && !phone()) { if (x.w !== o.w || x.h !== o.h) { t.want = `${x.w}x${x.h}`; os.sizeProgram(t.key, x.w + 2, x.h + FRAME); } if (x.x !== o.x || x.y !== o.y) os.moveProgram(t.key, x.x - o.x, x.y - o.y); } t.size();
    }
    flush(); draw();
  }
  // Now and then: has everything closed, and did a window end up with another size than asked for?
  const beat = setInterval(() => {
    for (const t of wins.values()) if (t.want && Date.now() > t.until && t.w && !t.w.max && !t.w.min && !phone()) { const x = at(t.id), now = x && `${x.w}x${x.h}`; if (x && now !== t.want && t.grows) { t.want = now; os.sizeProgram(t.key, x.w + 2, x.h + FRAME); } }
    if (list.length) { empty = 0; return; } empty ||= Date.now(); const ms = Date.now() - empty; if (ended !== null && ms > 1500 || any && ms > 20000) { const why = ended || '', code = /(\d+)/.exec(why)?.[1]; any || /^exit 0/.test(why) ? finish(any ? '' : 'The program finished. It didn\'t open a window.') : finish(/fail 126/.test(why) || code === '3221225781' ? 'The program couldn\'t start: it needs extra files (.dll) that aren\'t here. Put them in its folder.' : /^fail/.test(why) ? 'Windows couldn\'t start that program.' : 'The program stopped without opening a window.', true); }
  }, 300);

  // ---- what it does to Test OS ----
  const own = new Map(), stay = (p, what) => { if (admin || !(locked(p) || under(p, 'C:\\Users') && !under(p, HOME()) || Object.keys(PARTS).some(x => same(x, p)))) return false; if (Date.now() - told > 4000) { told = Date.now(); toast(`${label} tried to ${what} ${last(p)}. Blocked: it isn't running as administrator.`, true); } return true; };
  const find = p => files.all().find(x => !x.bin && same(files.dir(x), up(p)) && same(files.label(x), last(p)));
  let line = Promise.resolve(); const later = f => { line = line.then(f).catch(() => {}); }; // one thing at a time, in order
  async function keep(path, data) {
    const p = into(path); if (stay(p, 'change')) return; const b = new Blob([data]), old = find(p);
    if (old?.kind === 'note') return void (data.length < 40000 && files.save({ ...old, data: new TextDecoder().decode(data), at: Date.now() })); if (old?.kind === 'pic') { const k = data[0] === 0x89 ? 'png' : data[0] === 0xff ? 'jpeg' : ''; if (k && data.length < 2e6) { let t = ''; for (let i = 0; i < data.length; i += 8192) t += String.fromCharCode(...data.subarray(i, i + 8192)); files.save({ ...old, data: `data:image/${k};base64,${btoa(t)}`, at: Date.now() }); } return; }
    if (old) return void await files.put(old, b); if (Object.keys(PARTS).some(x => same(x, p)) || builtIn(up(p), os).some(x => same(x.path, p))) return; addDir(up(p)); if (!await files.add([[last(p), up(p), b]])) toast(`There's no room left for ${last(p)}.`, true);
  }
  // Your files go to the recycle bin. Parts of Test OS are really gone, until you press Fix OS.
  async function lose(paths) {
    const all = paths.map(into), toBin = [], parts = [], folders = []; for (const p of all) { const x = find(p); if (x) { if (!stay(p, 'delete')) toBin.push(x); } else if (builtIn(up(p), os).some(x => same(x.path, p))) { if (!gone.has(p) && !stay(p, 'delete')) parts.push(p); } else if (isDir(p) && !fixed(p) && !stay(p, 'delete')) folders.push(p); }
    if (toBin.length) bin(os, toBin); if (folders.length) setDirs(mine().filter(d => !folders.some(p => same(p, d.replace(/^~/, () => HOME()))))); if (parts.length) { for (const k of Object.keys(os.APPS)) if (!os.APPS[k].hidden && parts.some(p => same(p, appPath(os, k)))) os.close(k); gone.add(parts); }
    if (toBin.length || parts.length) toast(`${label} deleted ${toBin.length + parts.length === 1 ? toBin[0] ? files.label(toBin[0]) : last(parts[0]) : `${toBin.length + parts.length} files`}.`);
  }
  // It opened a web page or an app of Test OS, or asked to restart.
  function ask(text) {
    const [exe, line = ''] = text.split('\n'), p = into(exe); if (/wineboot\.exe$/i.test(exe)) { if (!/--init|-i\b|-u\b/.test(line)) { toast(`${label} is restarting Test OS.`); setTimeout(() => { if (!dead) os.restart(); }, 900); } return; } if (Date.now() - asked < 400) return; asked = Date.now();
    const url = /https?:\/\/[^\s"]+/i.exec(line)?.[0]; if (/^c:\\sic\\/i.test(exe)) { if (url) { if (os.wins.has('browser')) os.close('browser'); os.openApp('browser', { at: { url: url.replace(/^http:/i, 'https:') } }); } return; }
    const x = builtIn(up(p), os).find(x => same(x.path, p)); if (x?.app) os.openApp(x.app, x.game ? { game: x.game } : {});
  }
  const paper = async p => { for (let i = 0; i < 8 && !dead; i++) { const x = find(into(p)); if (x) return x.kind === 'pic' ? os.setLook({ wall: `pic:${x.id}` }) : asPic(os, x, y => os.setLook({ wall: `pic:${y.id}` })); await new Promise(r => setTimeout(r, 1000)); } };

  // ---- starting ----
  let parts, job; const hear = e => {
    if (dead || !frame || e.source !== frame.contentWindow) return; const d = e.data || {}, text = typeof d.text === 'string' ? d.text : '';
    if (d.exe === 'ready' && parts) { const [, a, b, c, ...bins] = parts; parts = null; if (big) { const [state, disk, memory] = bins; send2({ go: { worker: a, pc: b, wasm: c, state, disk, memory, ...job } }, [c, state, disk, memory]); } else send2({ browserfs: a, boxedwine: b, wasm: c, zip: bins[0], sound: true, ...job }, [c, bins[0]]); job = null; }
    if (d.exe === 'start') wait.say(big ? `Opening ${label}…\n64-bit programs are slow here: small ones take about 10 seconds, big ones a few minutes.` : `Opening ${label}…`);
    if (d.exe === 'draw') { try { if (d.pic instanceof ImageBitmap) { sc.drawImage(d.pic, 0, 0); d.pic.close(); } else if (d.px instanceof ArrayBuffer && d.px.byteLength === W * H * 4) sc.putImageData(new ImageData(new Uint8ClampedArray(d.px), W, H), 0, 0); } catch { return; } draw(); }
    if (d.exe === 'wins') windows(text); if (d.exe === 'ended') ended = text.split('\n')[0]; if (d.exe === 'ask') ask(text); if (d.exe === 'paper') paper(text.split('\n')[0]);
    if (d.exe === 'file' && typeof d.path === 'string' && d.data instanceof Uint8Array) later(() => keep(d.path, d.data)); if (d.exe === 'dir' && typeof d.path === 'string') later(() => { const p = into(d.path); if (!isDir(p) && !stay(p, 'change')) addDir(p); }); if (d.exe === 'gone' && Array.isArray(d.paths)) later(() => lose(d.paths.map(String)));
    if (d.exe === 'end') later(() => finish(any ? '' : 'The program stopped without opening a window.', !any)); if (d.exe === 'crash') { const why = /CompileError|WebAssembly.*(compile|instantiate)|invalid.*opcode/i.test(text) ? 'This browser is too old for 64-bit programs. Update it and try again.' : /memory|alloc/i.test(text) ? 'This device doesn\'t have enough free memory for this program. Close other tabs and try again.' : 'The program crashed.'; if (any) toast(`${label}: ${why}`, true); finish(why, true); }
  }, send2 = (m, move) => frame.contentWindow.postMessage(m, '*', move); addEventListener('message', hear);
  s.start = async text => {
    const name = /^(?!(con|prn|aux|nul|com\d|lpt\d)\.)[\w .()-]{1,60}$/i.test(f.name) ? f.name : 'program.exe', root = big ? ROOT64 : ROOT, seen = {}, part = key => (n, all) => { seen[key] = [n, all]; if (dead) return; const sum = k => Object.values(seen).reduce((t, x) => t + x[k], 0) / 1e6; wait.say(`Getting ${big ? '64-bit ' : ''}Windows parts… ${sum(0).toFixed(0)}${Object.values(seen).every(x => x[1]) ? ` of ${sum(1).toFixed(0)}` : ''} MB`); };
    const load = (big ? [['frame.html', 'text'], ['worker.js', 'text'], ['pc.js', 'text'], ['pc.wasm', 'arrayBuffer'], ['state.bin', 'arrayBuffer'], ['disk.bin'], ['memory.bin']] : [['frame.html', 'text'], ['browserfs.min.js', 'text'], ['boxedwine.js', 'text'], ['boxedwine.wasm', 'arrayBuffer'], ['root.zip']]).map(([n, as]) => get(root, n, as, as ? null : part(n)));
    const [got, list, stub, helper] = await Promise.all([Promise.all(load), drive(f, big, name), get(root, 'open.exe', 'arrayBuffer'), big ? null : get(root, 'helper.exe', 'arrayBuffer')]); if (dead) return;
    // The parts of Test OS are there too: its apps, games and system files. Starting an app in there opens the real one.
    const note = new TextEncoder().encode('This is a part of Test OS.\r\n'), watch = ['windows/explorer.exe']; for (const d of ['C:\\', 'C:\\Windows', 'C:\\Windows\\Fonts', 'C:\\Windows\\Web', 'C:\\Windows\\System32', 'C:\\Windows\\System32\\drivers', 'C:\\Program Files', 'C:\\Program Files\\Games']) for (const x of builtIn(d, os)) { if (x.cmd || gone.has(x.path) || /explorer\.exe$/i.test(x.path)) continue; const path = out(x.path); list.push({ path, data: x.app ? stub : note }); if (x.sys) watch.push(path); }
    const go = `${text ? 'con' : 'win'}\n${guest(files.dir(f))}\n${guest(files.dir(f))}\\${name}\n${guest(HOME())}`; for (const path of ['sic/open.exe', 'windows/system32/wineboot.exe']) list.push({ path, data: stub }); if (helper) list.push({ path: 'sic/helper.exe', data: helper });
    job = { files: list, dirs: dirs().map(out).filter(Boolean), watch, go }; parts = got; frame = el('iframe', { title: label, className: 'oexeframe', tabIndex: -1 }); frame.setAttribute('sandbox', 'allow-scripts'); frame.allow = 'autoplay'; frame.setAttribute('aria-hidden', 'true'); frame.srcdoc = got[0]; os.root().append(frame);
  };
  return s;
}

// ---- the small window that's there until the program's own windows open ----
export function exeApp(w, os) {
  const view = el('div', { className: 'oexe' }); let now = null, turn = 0; w.body.append(view);
  const card = (...kids) => view.replaceChildren(el('div', { className: 'ocover' }, ...kids)), btn = (t, f) => el('button', { type: 'button', className: 'btn main', textContent: t, onclick: f });
  const fail = (t, head = 'That program can\'t run') => { now = null; card(el('h2', { textContent: head }), el('p', { textContent: t }), btn('Close', () => os.close('exe'))); };
  w.open = async id => {
    now?.stop(); now = null; const me = ++turn, f = id && files.get(id); w.file = f?.id; if (!f) return fail('The file is gone.'); w.title(`${w.admin ? 'Administrator: ' : ''}${f.name}`); const p = el('p', { textContent: 'Getting ready…' }); p.setAttribute('role', 'status'); card(el('div', { className: 'ospin' }), p); let s = null;
    try {
      const { kind, text } = await kindOfExe(await files.blob(f)); if (me !== turn) return; if (kind !== '32' && kind !== '64') return fail(WHY[kind]); const big = kind === '64', busy = [...sessions.values()].filter(x => x.big === big); if (busy.length >= (big ? 1 : 3)) return fail(`Close ${busy[0].label} first. ${big ? 'Only one 64-bit program' : 'Only three programs'} can run at a time.`);
      s = now = session(os, f, { big, admin: w.admin }, { say: t => { if (me === turn) p.textContent = t; }, opened: () => { if (now !== s) return; now = null; os.close('exe'); }, end: (t, bad) => { if (now === s && t) fail(t, bad ? undefined : 'Done'); } }); await s.start(text);
    } catch (e) { const mine = now === s; s?.stop(); if (me === turn && (mine || !s)) fail(e.message === 'offline' || e instanceof TypeError ? 'The Windows parts couldn\'t be downloaded. Connect to the internet and try again.' : e.message); }
  };
  w.stop = () => { turn++; now?.stop(); now = null; }; w.open(w.file);
}
