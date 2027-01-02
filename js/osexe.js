// Runs real Windows programs (.exe) in a window of Test OS. 32-bit ones use Boxedwine: Wine on a small computer made of WebAssembly (vendor/wine).
// 64-bit ones use a whole little 64-bit PC (Bochs) with Linux and Wine, saved while already switched on (vendor/wine64). That's slower.
// The program runs in a sealed frame, so it can't reach this site, the saves, or the real computer. It only gets the files in its own folder.
import { el } from './util.js';
import { files } from './osapps.js';
import { fixed, join, kindOfExe, same, up } from './osdisk.js';
import { within } from './osfiles.js';

const ROOT = 'vendor/wine/', ROOT64 = 'vendor/wine64/', V = '?v=1', MAX = 250e6, MAX64 = 100e6;
const WHY = { net: 'This program needs .NET, which isn\'t in here. Programs without .NET work.', dos: 'This is a very old DOS or Windows 3 program. Only newer Windows programs can run here.', '': 'This isn\'t a Windows program, or the file is damaged.' };
const NOISE = /^(fixme|err|warn|trace):|^wine: cannot find L"C:.*wineboot|^(Starting \.\.\.|Using root directory|Launching )/;
const get = async (name, as, more, root = ROOT) => { const r = await fetch(root + name + V); if (!r.ok) throw Error('offline'); if (!more) return r[as](); const all = +r.headers.get('content-length') || 0, read = r.body.getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await read.read(); if (done) break; parts.push(value); more(n += value.length, all); } return new Blob(parts).arrayBuffer(); };
export function exeApp(w, os) {
  const view = el('div', { className: 'oexe' }), said = el('p', { className: 'osaid' }), log = el('pre', { className: 'oexelog', hidden: true }); said.setAttribute('role', 'status'); let turn = 0, frame = null, hear = null;
  const btn = (t, f) => el('button', { type: 'button', className: 'btn', textContent: t, onclick: f }), card = (...kids) => view.replaceChildren(el('div', { className: 'ocover' }, ...kids)), stop = () => { turn++; if (hear) removeEventListener('message', hear); hear = null; frame?.remove(); frame = null; };
  const fail = t => { stop(); card(el('h2', { textContent: 'That program can\'t run' }), el('p', { textContent: t })); said.textContent = ''; };
  w.open = async id => {
    stop(); const me = ++turn, f = id && files.get(id), live = () => me === turn; w.file = f?.id; log.textContent = ''; log.hidden = true; if (!f) return fail('The file is gone.'); w.title(`${w.admin ? 'Administrator: ' : ''}${f.name}`);
    const p = el('p', { textContent: 'Getting ready…' }); card(el('div', { className: 'ospin' }), p); said.textContent = '';
    try {
      const own = await files.blob(f), { kind, text } = await kindOfExe(own); if (!live()) return; if (kind !== '32' && kind !== '64') return fail(WHY[kind]); const big = kind === '64', max = big ? MAX64 : MAX;
      const dir = files.dir(f), name = /^(?!(con|prn|aux|nul|com\d|lpt\d)\.)[\w.-]{1,40}$/i.test(f.name) ? f.name : 'program.exe', near = fixed(dir) ? [] : within(dir).filter(([, x]) => x.id !== f.id); if (near.reduce((n, [, x]) => n + files.size(x), own.size) > max) return fail(`Its folder is too big. Up to ${max / 1e6} MB works.`);
      const got = {}, part = key => (n, all) => { got[key] = [n, all]; if (!live()) return; const sum = k => Object.values(got).reduce((t, x) => t + x[k], 0) / 1e6; p.textContent = `Getting ${big ? '64-bit ' : ''}Windows parts… ${sum(0).toFixed(0)}${Object.values(got).every(x => x[1]) ? ` of ${sum(1).toFixed(0)}` : ''} MB`; };
      const load = Promise.all(big ? [get('frame.html', 'text', null, ROOT64), get('worker.js', 'text', null, ROOT64), get('pc.js', 'text', null, ROOT64), get('pc.wasm', 'arrayBuffer', null, ROOT64), get('state.bin', 'arrayBuffer', null, ROOT64), get('disk.bin', '', part('disk'), ROOT64), get('memory.bin', '', part('memory'), ROOT64)] : [get('frame.html', 'text'), get('browserfs.min.js', 'text'), get('boxedwine.js', 'text'), get('boxedwine.wasm', 'arrayBuffer'), get('root.zip', '', part('root'))]), list = [{ path: name, data: await own.arrayBuffer() }]; for (const [path, x] of near) list.push({ path, data: await (await files.blob(x)).arrayBuffer() });
      const parts = await load, html = parts[0]; if (!live()) return; p.textContent = 'Starting…'; let drew = false; const show = () => { if (drew) return; drew = true; view.querySelector('.ocover')?.remove(); };
      frame = el('iframe', { title: f.name }); frame.setAttribute('sandbox', 'allow-scripts allow-pointer-lock'); frame.allow = 'autoplay; fullscreen'; frame.srcdoc = html; w.frame = frame;
      hear = e => {
        if (!live() || e.source !== frame?.contentWindow) return; const d = e.data || {};
        if (d.exe === 'ready') {
          if (big) { const [, worker, pc, wasm, state, disk, memory] = parts; frame.contentWindow.postMessage({ go: { worker, pc, wasm, state, disk, memory, how: text ? 'con' : 'win', name, files: list } }, '*', [wasm, state, disk, memory]); }
          else { const [, browserfs, boxedwine, wasm, zip] = parts; frame.contentWindow.postMessage({ browserfs, boxedwine, wasm, zip, sound: true, run: text ? ['wineconsole', 'cmd', '/k', name] : [name], files: list }, '*', [wasm, zip]); }
        }
        if (big && d.exe === 'start') { show(); frame.focus(); said.textContent = 'Opening it. 64-bit programs are slow here: small ones take about 10 seconds, big ones a few minutes.'; }
        if (big && d.exe === 'open') said.textContent = 'Running on a little 64-bit PC. Small programs work best. No sound or 3D. What it saves next to itself is kept.';
        if (!big && d.exe === 'start') setTimeout(() => { if (live()) { show(); frame.focus(); said.textContent = 'Running on Wine. Old and small programs work best. What it saves next to itself is kept.'; } }, 2500);
        if (d.exe === 'out' && d.text && !NOISE.test(d.text)) { log.hidden = false; log.textContent = (log.textContent + d.text + '\n').slice(-8000); log.scrollTop = 1e9; }
        if (d.exe === 'touch' && os.front() !== w) os.openApp('exe'); if (d.exe === 'end') said.textContent = /3221225781|fail 126/.test(d.why) ? 'The program couldn\'t start: it needs extra files (.dll) that aren\'t here. Put them in its folder.' : /^fail/.test(d.why || '') ? 'Windows couldn\'t start that program.' : 'The program closed.'; if (d.exe === 'crash') { show(); said.textContent = /CompileError|WebAssembly.*(compile|instantiate)|invalid.*opcode/i.test(d.text) ? 'This browser is too old for 64-bit programs. Update it and try again.' : /memory|alloc/i.test(d.text) ? 'This device doesn\'t have enough free memory for 64-bit programs. Close other tabs, then press Restart.' : 'The program crashed. Press Restart to try again.'; }
        if (d.exe === 'file' && typeof d.path === 'string' && d.data instanceof Uint8Array) keep(f, dir, name, d.path, d.data);
      }; addEventListener('message', hear); view.append(frame);
    } catch (e) { if (live()) fail(e.message === 'offline' || e instanceof TypeError ? 'The Windows parts couldn\'t be downloaded. Connect to the internet and try again.' : e.message); }
  };
  // A file the program made or changed goes back to its folder.
  async function keep(f, dir, name, path, data) {
    if (path === name || data.length > 2e7) return; const parts = path.split('/'), to = [dir, ...parts.slice(0, -1)].reduce((a, b) => join(a, b)), b = new Blob([data]), old = files.all().find(x => !x.bin && same(files.dir(x), to) && same(files.label(x), parts.at(-1)));
    if (old?.kind === 'pic') return; if (old?.kind === 'note') { if (data.length < 40000) files.save({ ...old, data: new TextDecoder().decode(data), at: Date.now() }); return; } if (old) return files.put(old, b); os.addDir(to); await files.add([[parts.at(-1), to, b]]);
  }
  w.stop = stop; w.body.append(el('div', { className: 'otools' }, btn('Restart', () => w.open(w.file)), btn('Full screen', () => view.requestFullscreen?.().catch(() => {})), btn('Show its folder', () => { const f = files.get(w.file); if (f) os.openApp('files', { show: files.dir(f) }); })), view, log, said); w.open(w.file);
}
