// Files in Test OS: folders, right-click menus, adding files from the computer, zip files and the recycle bin. The drive itself is in js/osdisk.js.
import { el } from './util.js';
import { clean, files, FULL, shrink } from './osapps.js';
import { addDir, builtIn, cleanName, dirs, fixed, gone, HOME, isDir, join, last, locked, long, MAXDIRS, mine, PARTS, real, same, setDirs, short, under, unzip, up, zip } from './osdisk.js';

const btn = (text, onclick, main) => el('button', { type: 'button', className: 'btn' + (main ? ' main' : ''), textContent: text, onclick }), labelled = (node, name) => { node.setAttribute('aria-label', name); return node; };
export const sizeText = n => n < 1024 ? `${n} bytes` : n < 1048576 ? `${Math.round(n / 1024)} KB` : n < 1073741824 ? `${(n / 1048576).toFixed(1)} MB` : `${(n / 1073741824).toFixed(1)} GB`;
const ext = n => (/\.(\w{1,8})$/.exec(n)?.[1] || '').toLowerCase(), TYPES = { image: 'png jpg jpeg gif webp bmp svg ico avif', sound: 'mp3 wav ogg m4a flac aac opus', video: 'mp4 webm mov m4v ogv', text: 'txt md js mjs ts css json csv log ini cfg bat cmd ps1 py c h cpp cs java lua xml yml yaml sql sh srt reg inf', page: 'html htm', pdf: 'pdf', zip: 'zip', exe: 'exe' };
const typeOf = n => { const e = ext(n); return Object.keys(TYPES).find(k => e && TYPES[k].split(' ').includes(e)) || ''; }, SIGN = { image: '🖼️', sound: '🎵', video: '🎬', text: '📄', page: '🌐', pdf: '📕', zip: '🗜️', exe: '🪟' }, KIND = { image: 'Picture', sound: 'Sound', video: 'Video', text: 'Text', page: 'Web page', pdf: 'PDF', zip: 'Zip file', exe: 'Windows program' };
const here = p => files.all().filter(f => !f.bin && same(files.dir(f), p));
// What's in a folder: d, the folders' names, and fs, the files.
export const inside = (p, os) => ({ d: [...new Set(dirs().filter(x => x.length > 3 && same(up(x), p)).map(last))].sort((a, b) => a.localeCompare(b)), fs: [...here(p).map(f => ({ name: files.label(f), path: join(p, files.label(f)), size: files.size(f), at: f.at, f })), ...builtIn(p, os).filter(x => !gone.has(x.path))].sort((a, b) => a.name.localeCompare(b.name)) });
const each = p => [p, ...dirs().filter(x => !same(x, p) && under(x, p))]; // a folder and every folder in it
export const within = p => { const all = files.all().filter(f => !f.bin); return all.map(f => [join(files.dir(f), files.label(f)), f]).filter(([x]) => under(x, p)).map(([x, f]) => [x.slice(p.replace(/\\$/, '').length + 1).replace(/\\/g, '/'), f]); };
const freeDir = p => { let d = p, i = 2; while (isDir(d)) d = `${p} (${i++})`; return d; };
function moveDir(from, to) { const l = within(from).map(([, f]) => [f, files.dir(f)]); setDirs(mine().map(x => { x = long(x); return under(x, from) ? to + x.slice(from.length) : x; })); files.saveAll(l.map(([f, d]) => ({ ...f, dir: short(to + d.slice(from.length)) }))); }
function dropDir(p) { files.saveAll(within(p).map(([, f]) => ({ ...f, bin: true, dir: short(files.dir(f)) }))); setDirs(mine().filter(x => !under(long(x), p))); }

// ---- adding files from the computer ----
const picker = more => new Promise(ok => { const i = el('input', { type: 'file', multiple: true, ...more }); i.onchange = () => ok([...i.files]); i.oncancel = () => ok([]); i.click(); });
async function dropped(data) { // files and whole folders that were dragged in
  const out = [], start = [...data.items].map(i => i.kind === 'file' && i.webkitGetAsEntry?.()).filter(Boolean); if (!start.length) return [...data.files].map(f => [f.name, f]);
  const go = async (e, pre) => { if (out.length > 5000) return; if (e.isFile) return void out.push([pre + e.name, await new Promise((ok, no) => e.file(ok, no))]); const r = e.createReader(); for (;;) { const l = await new Promise((ok, no) => r.readEntries(ok, no)); if (!l.length) break; for (const x of l) await go(x, pre + e.name + '/'); } };
  for (const e of start) await go(e, ''); return out;
}
// list: [path with /, file]. Folders in the paths are made.
async function bring(os, list, dir) {
  if (!list.length) return; if (locked(dir)) dir = join(HOME(), 'Downloads'); const t = os.toast(`Adding ${list.length === 1 ? last(list[0][0].replace(/\//g, '\\')) : `${list.length} files`}…`), ready = [], want = new Set();
  for (const [path, f] of list) { const p = path.split('/').map(cleanName).filter(Boolean), name = p.pop(), d = [dir, ...p].reduce((a, b) => join(a, b)); want.add(d); ready.push([name, d, f, f.lastModified]); }
  if (mine().length + want.size > MAXDIRS) return t.end('That has too many folders.', true); for (const d of want) addDir(d); const ok = await files.add(ready); if (ok) t.end(`Added ${list.length === 1 ? ready[0][0] : `${list.length} files`} to ${last(dir)}.`); else t.end('There\'s no room for that in this browser. Delete some files first.', true);
}
export const importFiles = async (os, dir, folder) => bring(os, (await picker(folder ? { webkitdirectory: true } : {})).map(f => [f.webkitRelativePath || f.name, f]), dir);
export const dropOn = (node, os, dir) => { node.addEventListener('dragover', e => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); e.stopPropagation(); } }); node.addEventListener('drop', e => { if (![...e.dataTransfer.types].includes('Files')) return; e.preventDefault(); e.stopPropagation(); const where = dir(); dropped(e.dataTransfer).then(l => bring(os, l, where), () => os.toast('That couldn\'t be added.').end('That couldn\'t be added.', true)); }); };

// ---- zip ----
async function extract(os, f) {
  const t = os.toast(`Opening ${f.name}…`); let to = ''; try {
    if (!self.DecompressionStream) throw Error('This browser can\'t open zip files. Update it and try again.'); const list = await unzip(await files.blob(f)); if (!list.length) throw Error('That zip file is empty.'); if (list.length > 5000) throw Error('That zip file has too many files in it.');
    const from = files.dir(f), all = new Set(); to = freeDir(join(from, cleanName(f.name.replace(/\.zip$/i, '')) || 'Extracted')); for (const x of list) { all.add([to, ...x.path.slice(0, x.dir ? undefined : -1)].reduce((a, b) => join(a, b))); } if (mine().length + all.size > MAXDIRS) throw Error('That zip file has too many folders in it.');
    const out = []; let n = 0; for (const x of list) { if (x.dir) continue; out.push([x.path.at(-1), [to, ...x.path.slice(0, -1)].reduce((a, b) => join(a, b)), await x.open()]); if (++n % 10 === 0) t.say(`Extracting… ${n} of ${list.length}`); }
    setDirs([...mine(), ...[...all].flatMap(d => { const l = []; for (let x = d; under(x, to); x = up(x)) l.push(x); return l; })]); if (!await files.add(out)) { setDirs(mine().filter(x => !under(long(x), to))); throw Error('There\'s no room for that in this browser. Delete some files first.'); }
    t.end(`Extracted ${out.length} file${out.length === 1 ? '' : 's'}.`); os.openApp('files', { show: to });
  } catch (e) { t.end(e.message || 'That zip file couldn\'t be opened.', true); }
}
async function compress(os, name, list, dir) { // list: [path with /, file]
  const t = os.toast('Making a zip file…'); try { const l = []; for (const [p, f] of list) l.push([p, await files.blob(f)]); const ok = await files.add([[`${name}.zip`, dir, await zip(l)]]); if (!ok) throw Error('There\'s no room for that in this browser.'); t.end(`Made ${ok[0].name}.`); } catch (e) { t.end(e.message, true); }
}

// ---- opening ----
export function openFile(os, f, more = {}) {
  if (f.kind !== 'raw') return os.openApp(f.kind === 'pic' ? 'paint' : 'notepad', { file: f.id, ...more }); const t = typeOf(f.name);
  if (t === 'exe') return os.openApp('exe', { file: f.id, ...more }); if (t === 'zip') return os.ask(`Extract ${f.name}?`, `Its files go in a new folder next to it.`, 'Extract').then(ok => ok && extract(os, f)); os.openApp(t === 'text' && f.size < 2e6 ? 'notepad' : 'viewer', { file: f.id });
}
// Looks at pictures, sounds, videos, PDFs and web pages.
export function viewer(w, os) {
  const box = el('div', { className: 'oviewer' }); let url = '', turn = 0; const clear = () => { if (url) URL.revokeObjectURL(url); url = ''; box.replaceChildren(); };
  w.open = async id => {
    const me = ++turn, f = id && files.get(id); clear(); w.file = f?.id; if (!f) return box.append(el('p', { textContent: 'That file is gone.' })); w.title(files.label(f)); const t = typeOf(files.label(f)); let b; try { b = await files.blob(f); } catch (e) { return box.append(el('p', { textContent: e.message })); } if (me !== turn) return;
    const make = type => url = URL.createObjectURL(new Blob([b], { type })), cant = () => box.replaceChildren(el('h2', { textContent: 'This file can\'t be shown here' }), el('p', { textContent: `${files.label(f)}, ${sizeText(files.size(f))}` }), el('div', { className: 'otools' }, btn('Download', () => files.download(f), true), ...(b.size < 2e6 ? [btn('Open as text', () => os.openApp('notepad', { file: f.id }))] : [])));
    if (t === 'image') box.append(el('img', { src: make(ext(f.name) === 'svg' ? 'image/svg+xml' : b.type || 'image/png'), alt: f.name, onerror: cant })); else if (t === 'sound' || t === 'video') { const m = el(t === 'sound' ? 'audio' : 'video', { src: make(b.type || `${t === 'sound' ? 'audio' : 'video'}/${ext(f.name)}`), controls: true, autoplay: true, onerror: cant }); box.append(...(t === 'sound' ? [el('i', { textContent: '🎵' })] : []), m); }
    else if (t === 'pdf') box.append(el('iframe', { src: make('application/pdf'), title: f.name })); else if (t === 'page') { const fr = el('iframe', { title: f.name }); fr.setAttribute('sandbox', 'allow-scripts allow-pointer-lock'); fr.srcdoc = await b.text(); box.append(fr); } // a web page from a file can't reach this site
    else cant();
  }; w.stop = clear; w.body.append(box); w.open(w.file);
}

// ---- right-click menus ----
let clip = null; // what was copied or cut: { f } or { dir }, and cut
const say = (os, t) => os.toast(t).end(t, true), about = (os, name, rows) => os.ask(name, rows.filter(Boolean).join('\n'), 'OK');
async function rename(os, was, save) { const n = await os.ask(`Rename ${was}`, '', 'Rename', was); if (n && n !== was) save(n); }
const taken = (dir, n, me) => here(dir).some(f => f.id !== me && same(files.label(f), n)) || isDir(join(dir, n));
export const bin = (os, l) => { files.saveAll(l.map(f => ({ ...f, bin: true, dir: short(files.dir(f)) }))); };
// Deleting part of Test OS itself. System files need the administrator's OK first.
export async function removeBuilt(os, x, w) {
  const part = x.sys && PARTS[Object.keys(PARTS).find(p => same(p, x.path))], name = x.game || (x.app && os.APPS[x.app][0]) || x.name; if (!w?.admin && !(x.app || x.game) && !await os.uac(`Delete ${x.name}`, 'This is a system file.')) return;
  if (!await os.ask(`Delete ${name}?`, part ? `${part[1]}. Without it, ${part[2]}. You can always fix it: right-click the desktop and pick Repair Test OS.` : x.cmd ? `The "${x.cmd}" command stops working in Terminal. You can put it back from the recycle bin.` : 'It\'s uninstalled from Test OS. You can put it back from the recycle bin.', 'Delete')) return; if (x.app && !x.game) os.close(x.app); gone.add([x.path]);
}
export function menuFor(os, x, w) {
  const admin = async k => { if (w?.admin || await os.uac(`Run ${x.game || x.name}`, 'It gets to change system files.')) k({ admin: true }); };
  if (x.dir) { const d = x.path, sys = fixed(d); return [['Open', () => os.openApp('files', { show: d })], null, ...(sys ? [] : [['Cut', () => { clip = { dir: d, cut: true }; }]]), ['Copy', () => { clip = { dir: d }; }], ...(locked(d) ? [] : [['Compress to a zip file', () => { const l = within(d); l.length ? compress(os, last(d) || 'C', l.map(([p, f]) => [`${last(d)}/${p}`, f]), sys ? join(HOME(), 'Downloads') : up(d)) : say(os, 'That folder is empty.'); }]]), ...(sys ? [] : [null, ['Rename', () => rename(os, last(d), n => { n = cleanName(n); if (!n) return; if (taken(up(d), n)) return say(os, `There's already something called ${n} here.`); moveDir(d, join(up(d), n)); })], ['Delete', async () => { const n = within(d).length; if (!n || await os.ask(`Delete ${last(d)}?`, `The ${n === 1 ? 'file' : `${n} files`} in it go to the recycle bin.`, 'Delete')) dropDir(d); }]]), null, ['Properties', () => { const l = within(d); about(os, last(d) || 'C:\\', ['Folder', d, `${l.length} files of yours, ${sizeText(l.reduce((n, [, f]) => n + files.size(f), 0))}`]); }]]; }
  if (!x.f) {
    const run = more => x.cmd ? os.openApp('terminal', more) : x.sys ? say(os, `${x.name} is already running. It's part of Test OS.`) : os.openApp(x.app, { ...(x.game ? { game: x.game } : {}), ...more }), part = x.sys && PARTS[Object.keys(PARTS).find(p => same(p, x.path))];
    return [...(x.sys && !/\.exe$/.test(x.name) ? [] : [['Run', () => run()], ['Run as administrator', () => admin(run)], null]), ...(x.more || []), ['Show in folder', () => os.openApp('files', { show: up(x.path) })], ['Delete', () => removeBuilt(os, x, w)], null, ['Properties', () => about(os, x.name, [part ? `System file: ${part[1]}` : x.cmd ? 'Terminal command' : x.game ? 'Game' : 'App', x.path, sizeText(x.size || 40960), part && `If you delete it: ${part[2]}.`])]];
  }
  const f = x.f, n = files.label(f), t = f.kind === 'pic' ? 'image' : f.kind === 'note' ? 'text' : typeOf(n), dir = files.dir(f);
  if (f.bin) return [['Put back', () => { if (f.dir) addDir(long(f.dir)); files.save({ ...files.get(f.id), bin: undefined }); }], ['Delete for good', async () => { if (await os.ask(`Delete ${n}?`, 'It can\'t be brought back.', 'Delete')) files.drop([f.id]); }]];
  return [...(t === 'exe' ? [['Run', () => openFile(os, f)], ['Run as administrator', () => admin(more => openFile(os, f, more))]] : t === 'zip' ? [['Extract', () => extract(os, f)]] : [[f.kind === 'raw' ? 'View' : 'Open', () => openFile(os, f)]]),
    ...(f.kind === 'raw' && t !== 'exe' && t !== 'zip' && !(t === 'text' && f.size < 2e6) && f.size < 2e6 && t !== 'image' && t !== 'sound' && t !== 'video' ? [['Open in Notepad', () => os.openApp('notepad', { file: f.id })]] : []),
    ...(t === 'image' ? [...(f.kind === 'raw' ? [['Edit in Paint', () => asPic(os, f, p => os.openApp('paint', { file: p.id }))]] : []), ['Use as wallpaper', () => f.kind === 'pic' ? os.setLook({ wall: `pic:${f.id}` }) : asPic(os, f, p => os.setLook({ wall: `pic:${p.id}` }))]] : []), null,
    ['Cut', () => { clip = { f: f.id, cut: true }; }], ['Copy', () => { clip = { f: f.id }; }], ...(t === 'zip' ? [] : [['Compress to a zip file', () => compress(os, n.replace(/\.\w{1,8}$/, '') || n, [[n, f]], dir)]]), ['Rename', () => rename(os, n, v => { const now = files.get(f.id); if (!now) return; if (f.kind === 'raw') v = cleanName(v); else v = clean(v.replace(f.kind === 'pic' ? /\.png$/i : /\.txt$/i, '')); if (!v) return; if (taken(dir, files.label({ ...now, name: v }), f.id)) return say(os, `There's already something called ${v} here.`); files.save({ ...now, name: v }); })],
    ['Download to your computer', () => files.download(f).catch(e => say(os, e.message))], ['Delete', () => bin(os, [files.get(f.id) || f])], null, ['Properties', () => about(os, n, [KIND[t] || 'File', dir, sizeText(files.size(f)), `Changed ${new Date(f.at).toLocaleString()}`])]];
}
export async function asPic(os, f, then) { try { const p = files.make('pic', clean(f.name.replace(/\.\w+$/, '')) || 'Picture', await shrink(await files.blob(f))); if (!files.save(p)) return say(os, FULL); then(p); } catch { say(os, 'That picture couldn\'t be opened.'); } }
async function paste(os, dir) {
  const c = clip; if (!c) return; if (locked(dir)) return say(os, 'You can\'t put files there.');
  if (c.f) { const f = files.get(c.f); if (!f || f.bin) return say(os, 'That file is gone.'); if (c.cut) { clip = null; if (same(files.dir(f), dir)) return; if (taken(dir, files.label(f))) return say(os, `There's already something called ${files.label(f)} here.`); return void files.save({ ...f, dir: short(dir) }); } if (f.kind === 'raw') { if (!await files.add([[f.name, dir, await files.blob(f)]])) say(os, 'There\'s no room for that in this browser.'); } else if (!files.save({ ...files.make(f.kind, f.name, f.data), dir: short(dir) })) say(os, FULL); return; }
  if (!isDir(c.dir)) return say(os, 'That folder is gone.'); if (under(dir, c.dir)) return say(os, 'You can\'t put a folder inside itself.'); const to = freeDir(join(dir, last(c.dir) || 'C')); if (c.cut) { clip = null; if (!same(up(c.dir), dir)) moveDir(c.dir, to); return; }
  const l = []; for (const [p, f] of within(c.dir)) l.push([last(p.replace(/\//g, '\\')), up(join(to, p.replace(/\//g, '\\'))), await files.blob(f)]); setDirs([...mine(), ...each(c.dir).map(d => to + d.slice(c.dir.replace(/\\$/, '').length))]); if (!await files.add(l)) say(os, 'There\'s no room for that in this browser.');
}
export const newFolder = async (os, dir) => { const n = cleanName(await os.ask('New folder', '', 'Make it', last(freeDir(join(dir, 'New folder')))) || ''); if (!n) return; if (taken(dir, n)) return say(os, `There's already something called ${n} here.`); addDir(join(dir, n)); };
export const newNote = async (os, dir) => { const n = clean(await os.ask('New text file', '', 'Make it', 'New note') || ''); if (!n) return; const f = { ...files.make('note', n.replace(/\.txt$/i, ''), ''), dir: short(dir) }; if (files.save(f)) os.openApp('notepad', { file: f.id }); else say(os, FULL); };
// The menu for an empty spot in a folder.
export const folderMenu = (os, dir) => locked(dir) || dir === 'C:\\' || same(dir, 'C:\\Users') ? [['Properties', () => menuFor(os, { dir: true, path: dir }).at(-1)[1]()]] : [['New folder', () => newFolder(os, dir)], ['New text file', () => newNote(os, dir)], ...(clip ? [['Paste', () => paste(os, dir)]] : []), null, ['Add files from your computer', () => importFiles(os, dir)], ['Add a folder from your computer', () => importFiles(os, dir, true)]];

export function signFor(os, x) { // the picture for a file, folder or program
  const s = (t, c = '') => el('span', { className: `osign ${c}`, textContent: t }); if (gone.part('icons')) return s('', 'noicon'); if (x.dir) return s('📁'); if (!x.f) return x.game || x.app ? os.icon(x.app) : s(x.cmd ? '⌨️' : '⚙️');
  const f = x.f; if (f.kind === 'pic') return el('img', { src: f.data, alt: '', loading: 'lazy' }); if (f.kind === 'note') return el('span', { className: 'opage', textContent: f.data.slice(0, 90) }); const t = typeOf(f.name), i = s(SIGN[t] || '📦'); if (t === 'image' && f.size < 8e6) files.blob(f).then(b => { const u = URL.createObjectURL(ext(f.name) === 'svg' ? new Blob([b], { type: 'image/svg+xml' }) : b), m = el('img', { src: u, alt: '' }); m.onload = () => { i.replaceWith(m); URL.revokeObjectURL(u); }; m.onerror = () => URL.revokeObjectURL(u); }).catch(() => {}); return i;
}
export function openItem(os, x) { if (x.dir) os.openApp('files', { show: x.path }); else if (x.f) openFile(os, x.f); else if (x.cmd) os.openApp('terminal'); else if (x.sys) menuFor(os, x).at(-1)[1](); else os.openApp(x.app, x.game ? { game: x.game } : {}); }

export function filesApp(w, os) {
  let at = HOME(), past = [], sig = ''; const grid = el('ul', { className: 'ofiles' }), side = el('div', { className: 'oside' }), said = el('p', { className: 'osaid' }), addr = labelled(el('input', { type: 'text', autocomplete: 'off', autocapitalize: 'none', spellcheck: false }), 'Folder'); said.setAttribute('role', 'status');
  const PLACES = () => [['🏠 Home', HOME()], ['🖥️ Desktop', join(HOME(), 'Desktop')], ['📄 Documents', join(HOME(), 'Documents')], ['⬇️ Downloads', join(HOME(), 'Downloads')], ['🖼️ Pictures', join(HOME(), 'Pictures')], ['💽 C: drive', 'C:\\'], ['📦 Apps', 'C:\\Program Files'], ['⚙️ System files', 'C:\\Windows\\System32'], ['🗑️ Recycle bin', 'bin']];
  const go = (p, keep) => { if (p !== 'bin') { if (/^c:$/i.test(p)) p = 'C:\\'; if (!isDir(p)) return said.textContent = `There's no folder called ${p}.`; p = real(p); } if (!keep && p !== at) past.push(at); at = p; sig = ''; draw(); grid.scrollTop = 0; };
  const bins = () => [...files.all().filter(f => f.bin).map(f => ({ name: files.label(f), f, size: files.size(f) })), ...Object.entries(gone.all()).filter(([, v]) => v).map(([p]) => { const x = builtIn(up(p), os).find(x => same(x.path, p)); return x && { ...x, trash: true }; }).filter(Boolean)];
  const empty = btn('Empty the bin', async () => { const l = bins(); if (!l.length || !await os.ask('Empty the bin?', `${l.length} file${l.length > 1 ? 's are' : ' is'} deleted for good.`, 'Empty it')) return; files.drop(l.filter(x => x.f).map(x => x.f.id)); gone.forever(l.filter(x => x.trash).map(x => x.path)); });
  const menu = x => x.trash ? [['Put back', () => gone.back([x.path])], ['Delete for good', () => gone.forever([x.path])]] : menuFor(os, x, w);
  const draw = () => {
    if (at !== 'bin' && !isDir(at)) at = HOME(); const binned = at === 'bin', { d, fs } = binned ? { d: [], fs: bins() } : inside(at, os), all = [...d.map(n => ({ dir: true, name: n, path: join(at, n) })), ...fs], now = JSON.stringify([at, gone.part('icons'), all.map(x => [x.name, x.f?.id, x.size, x.f?.at])]); if (now === sig) return; sig = now;
    addr.value = binned ? 'Recycle bin' : at; empty.hidden = !binned || !all.length; w.title(`${w.admin ? 'Administrator: ' : ''}${binned ? 'Recycle bin' : last(at) || 'C:'}`); back.disabled = !past.length; upb.disabled = binned || at.length <= 3;
    side.replaceChildren(...PLACES().map(([t, p]) => { const b = btn(gone.part('icons') ? t.replace(/^\S+ /, '') : t, () => go(p)); b.setAttribute('aria-pressed', same(p, at)); return b; }));
    grid.replaceChildren(...all.map(x => {
      const more = labelled(btn('⋯', e => { const r = e.currentTarget.getBoundingClientRect(); os.ctx(r.left, r.bottom, menu(x)); }), `Options for ${x.name}`), b = el('button', { type: 'button', className: 'ofile', title: x.name, onclick: () => { if (x.trash || x.f?.bin) { const r = b.getBoundingClientRect(); return os.ctx(r.left + 20, r.top + 40, menu(x)); } x.dir ? go(x.path) : openItem(os, x); } }, signFor(os, x), el('span', { textContent: x.name })), li = el('li', {}, b, more);
      li.oncontextmenu = e => { e.preventDefault(); e.stopPropagation(); os.ctx(e.clientX, e.clientY, menu(x)); }; return li;
    })); said.textContent = all.length ? `${all.length} item${all.length > 1 ? 's' : ''}. ${matchMedia('(pointer: coarse)').matches ? 'Press ⋯' : 'Right-click one'} for more.` : binned ? 'The bin is empty.' : 'Nothing here. Drop files in this window to add them.';
  };
  const back = labelled(btn('←', () => { const p = past.pop(); if (p) go(p, true); }), 'Back'), upb = labelled(btn('↑', () => go(up(at))), 'Folder above'), spot = () => at === 'bin' ? join(HOME(), 'Downloads') : at, add = btn('Add from computer ▾', () => { const r = add.getBoundingClientRect(); os.ctx(r.left, r.bottom + 4, [['Files', () => importFiles(os, spot())], ['A whole folder', () => importFiles(os, spot(), true)]]); }, true), fresh = btn('New ▾', () => { const r = fresh.getBoundingClientRect(), d = locked(spot()) ? HOME() : spot(); os.ctx(r.left, r.bottom + 4, [['Folder', () => newFolder(os, d)], ['Text file', () => newNote(os, d)], ['Drawing', () => os.openApp('paint', { file: '' })], ...(clip ? [null, ['Paste', () => paste(os, d)]] : [])]); });
  const split = el('div', { className: 'osplit' }, side, grid); split.oncontextmenu = e => { if (at === 'bin' || e.target.closest('.oside')) return; e.preventDefault(); os.ctx(e.clientX, e.clientY, folderMenu(os, at)); };
  w.body.append(el('div', { className: 'otools' }, back, upb, el('form', { className: 'opath', onsubmit: e => { e.preventDefault(); go(addr.value.trim().replace(/\//g, '\\').replace(/(.)\\$/, (m, c) => c === ':' ? m : c)); } }, addr), add, fresh, empty), split, said); dropOn(w.body, os, spot); w.first = grid; grid.tabIndex = -1;
  w.show = k => go({ note: join(HOME(), 'Documents'), pic: join(HOME(), 'Pictures'), all: HOME() }[k] || k); for (const e of ['os-files', 'os-gone', 'os-dirs']) addEventListener(e, draw); w.stop = () => { for (const e of ['os-files', 'os-gone', 'os-dirs']) removeEventListener(e, draw); }; draw();
}
