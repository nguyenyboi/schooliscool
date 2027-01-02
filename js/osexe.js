// Runs real Windows programs (.exe) in a window of Test OS, with Boxedwine: Wine on a small computer made of WebAssembly (vendor/wine).
// The program runs in a sealed frame, so it can't reach this site, the saves, or the real computer. It only gets the files in its own folder.
import { el } from './util.js';
import { files } from './osapps.js';
import { fixed, join, kindOfExe, same, up } from './osdisk.js';
import { within } from './osfiles.js';

const ROOT = 'vendor/wine/', V = '?v=1', MAX = 250e6;
const WHY = { '64': 'This is a 64-bit program. Only 32-bit Windows programs can run here. If its website has an "x86" or "32-bit" download, try that one.', net: 'This program needs .NET, which isn\'t in here. Programs without .NET work.', dos: 'This is a very old DOS or Windows 3 program. Only 32-bit Windows programs can run here.', '': 'This isn\'t a Windows program, or the file is damaged.' };
const NOISE = /^(fixme|err|warn|trace):|^wine: cannot find L"C:.*wineboot|^(Starting \.\.\.|Using root directory|Launching )/;
const get = async (name, as, more) => { const r = await fetch(ROOT + name + V); if (!r.ok) throw Error('offline'); if (!more) return r[as](); const all = +r.headers.get('content-length') || 0, read = r.body.getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await read.read(); if (done) break; parts.push(value); more(n += value.length, all); } return new Blob(parts).arrayBuffer(); };
export function exeApp(w, os) {
  const view = el('div', { className: 'oexe' }), said = el('p', { className: 'osaid' }), log = el('pre', { className: 'oexelog', hidden: true }); said.setAttribute('role', 'status'); let turn = 0, frame = null, hear = null;
  const btn = (t, f) => el('button', { type: 'button', className: 'btn', textContent: t, onclick: f }), card = (...kids) => view.replaceChildren(el('div', { className: 'ocover' }, ...kids)), stop = () => { turn++; if (hear) removeEventListener('message', hear); hear = null; frame?.remove(); frame = null; };
  const fail = t => { stop(); card(el('h2', { textContent: 'That program can\'t run' }), el('p', { textContent: t })); said.textContent = ''; };
  w.open = async id => {
    stop(); const me = ++turn, f = id && files.get(id), live = () => me === turn; w.file = f?.id; log.textContent = ''; log.hidden = true; if (!f) return fail('The file is gone.'); w.title(`${w.admin ? 'Administrator: ' : ''}${f.name}`);
    const p = el('p', { textContent: 'Getting ready…' }); card(el('div', { className: 'ospin' }), p); said.textContent = '';
    try {
      const own = await files.blob(f), { kind, text } = await kindOfExe(own); if (!live()) return; if (kind !== '32') return fail(WHY[kind]);
      const dir = files.dir(f), name = /^(?!(con|prn|aux|nul|com\d|lpt\d)\.)[\w.-]{1,40}$/i.test(f.name) ? f.name : 'program.exe', near = fixed(dir) ? [] : within(dir).filter(([, x]) => x.id !== f.id); if (near.reduce((n, [, x]) => n + files.size(x), own.size) > MAX) return fail('Its folder is too big. Up to 250 MB works.');
      const load = Promise.all([get('frame.html', 'text'), get('browserfs.min.js', 'text'), get('boxedwine.js', 'text'), get('boxedwine.wasm', 'arrayBuffer'), get('root.zip', '', (n, all) => { if (live()) p.textContent = `Getting Windows parts… ${(n / 1e6).toFixed(0)}${all ? ` of ${(all / 1e6).toFixed(0)}` : ''} MB`; })]), list = [{ path: name, data: await own.arrayBuffer() }]; for (const [path, x] of near) list.push({ path, data: await (await files.blob(x)).arrayBuffer() });
      const [html, browserfs, boxedwine, wasm, zip] = await load; if (!live()) return; p.textContent = 'Starting…'; let drew = false; const show = () => { if (drew) return; drew = true; view.querySelector('.ocover')?.remove(); };
      frame = el('iframe', { title: f.name }); frame.setAttribute('sandbox', 'allow-scripts allow-pointer-lock'); frame.allow = 'autoplay; fullscreen'; frame.srcdoc = html; w.frame = frame;
      hear = e => {
        if (!live() || e.source !== frame?.contentWindow) return; const d = e.data || {};
        if (d.exe === 'ready') frame.contentWindow.postMessage({ browserfs, boxedwine, wasm, zip, sound: true, run: text ? ['wineconsole', 'cmd', '/k', name] : [name], files: list }, '*', [wasm, zip]);
        if (d.exe === 'start') setTimeout(() => { if (live()) { show(); frame.focus(); said.textContent = 'Running on Wine. Old and small programs work best. What it saves next to itself is kept.'; } }, 2500);
        if (d.exe === 'out' && d.text && !NOISE.test(d.text)) { log.hidden = false; log.textContent = (log.textContent + d.text + '\n').slice(-8000); log.scrollTop = 1e9; }
        if (d.exe === 'touch' && os.front() !== w) os.openApp('exe'); if (d.exe === 'end') said.textContent = 'The program closed.'; if (d.exe === 'crash') { show(); said.textContent = 'The program crashed. Press Restart to try again.'; }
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
