// The C: drive of Test OS: its folders, the files people add from their computer, zip files, and the system files that break something when they're deleted.
// Notes and drawings are kept by js/osapps.js. Everything else ("raw" files) is a line in localStorage (name, folder, size) with its contents in IndexedDB, and stays on this device.
import { store } from './util.js';
import { REF } from './oscmds.js';

// ---- what's inside the added files ----
let base = null;
const open = () => base ||= new Promise((ok, no) => { const r = indexedDB.open('sic-disk', 1); r.onupgradeneeded = () => r.result.createObjectStore('blobs'); r.onsuccess = () => ok(r.result); r.onerror = () => { base = null; no(r.error); }; });
const tx = async (mode, f) => { const db = await open(); return new Promise((ok, no) => { const t = db.transaction('blobs', mode), r = f(t.objectStore('blobs')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };
export const blobs = { get: id => tx('readonly', s => s.get(id)), put: list => tx('readwrite', s => { for (const [id, b] of list) s.put(b, id); }), drop: ids => tx('readwrite', s => { for (const id of ids) s.delete(id); }) };

// ---- paths and folders ----
export const user = () => String(store.get('account', null)?.user || 'Guest').replace(/[\\/:*?"<>|%&^]/g, '').trim() || 'Guest', HOME = () => `C:\\Users\\${user()}`;
export const same = (a, b) => a.toLowerCase() === b.toLowerCase(), up = p => p.length <= 3 ? p : p.slice(0, Math.max(p.lastIndexOf('\\'), 3)).replace(/^C:$/, 'C:\\'), last = p => p.slice(p.lastIndexOf('\\') + 1), join = (d, n) => d.replace(/\\$/, '') + '\\' + n, under = (p, d) => (p + '\\').toLowerCase().startsWith(d.replace(/\\$/, '').toLowerCase() + '\\');
export const long = p => p.replace(/^~(?=\\|$)/, () => HOME()), short = p => under(p, HOME()) ? '~' + p.slice(HOME().length) : p;
export const SYS = () => ['C:\\', 'C:\\Users', HOME(), ...['Desktop', 'Documents', 'Downloads', 'Pictures'].map(n => `${HOME()}\\${n}`), 'C:\\Program Files', 'C:\\Program Files\\Games', 'C:\\Windows', 'C:\\Windows\\Fonts', 'C:\\Windows\\Web', 'C:\\Windows\\System32', 'C:\\Windows\\System32\\drivers'];
const strings = k => { const l = store.get(k, []); return Array.isArray(l) ? l.filter(x => typeof x === 'string') : []; };
export const mine = () => [...strings('osdirs'), ...strings('osdirsmore')]; // the first 200 are part of the save, the rest (big zip files) stay on this device
export const MAXDIRS = 3000, setDirs = l => { l = [...new Set(l.map(short))].slice(0, MAXDIRS); store.set('osdirs', l.slice(0, 200)); store.set('osdirsmore', l.slice(200)); dispatchEvent(new Event('os-dirs')); };
export const dirs = () => [...SYS(), ...mine().map(long)], isDir = p => dirs().some(d => same(d, p)), real = p => dirs().find(d => same(d, p)) || p, fixed = p => SYS().some(d => same(d, p)), locked = p => /^C:\\(Windows|Program Files)(\\|$)/i.test(p);
export const addDir = d => { const l = []; for (let x = d; x.length > 3 && !isDir(x); x = up(x)) l.unshift(x); if (l.length) setDirs([...mine(), ...l]); return d; };
export const cleanName = n => String(n).replace(/[\u0000-\u001f\\/:*?"<>|]/g, '').trim().replace(/[. ]+$/, '').slice(0, 100);

// ---- system files ---- path: [what it's called, what it does, what happens without it, size]
export const PARTS = {
  'C:\\boot.mgr': ['boot', 'Starts Test OS', 'Test OS won\'t start any more', 413738], 'C:\\Windows\\explorer.exe': ['explorer', 'The taskbar, the Start menu and the icons', 'the taskbar, Start menu and icons are gone', 4980736], 'C:\\Windows\\cursor.cur': ['cursor', 'The mouse pointer', 'you can\'t see your mouse pointer', 4286],
  'C:\\Windows\\Fonts\\figtree.ttf': ['font', 'The letters', 'everything is in an ugly typewriter font', 62404], 'C:\\Windows\\Web\\wallpaper.jpg': ['wall', 'The wallpaper', 'the wallpaper is black', 1048576],
  'C:\\Windows\\System32\\kernel.sys': ['kernel', 'The core of Test OS', 'Test OS crashes right away', 11534336], 'C:\\Windows\\System32\\graphics.dll': ['gfx', 'Graphics: shadows, see-through glass and round corners', 'everything looks like an old computer', 7340032], 'C:\\Windows\\System32\\colors.dll': ['color', 'Colors', 'everything is black and white', 524288],
  'C:\\Windows\\System32\\icons.dll': ['icons', 'Every icon', 'all the icons turn into blank pages', 27262976], 'C:\\Windows\\System32\\motion.dll': ['motion', 'Animations', 'nothing moves smoothly any more', 372736], 'C:\\Windows\\System32\\startmenu.exe': ['start', 'The Start menu', 'the Start button does nothing', 2097152],
  'C:\\Windows\\System32\\clock.dll': ['clock', 'The clock', 'the clock stops', 98304], 'C:\\Windows\\System32\\drivers\\network.sys': ['net', 'The network driver', 'the Browser app can\'t connect', 786432],
};
// What's been deleted. { path: true } is in the recycle bin and { path: 0 } is gone for good. Repairing puts everything back. This stays on the device.
export const gone = { all: () => { const g = store.get('osgone', {}); return g && typeof g === 'object' && !Array.isArray(g) ? g : {}; }, has: p => p.toLowerCase() in gone.all(), part: k => { const p = Object.keys(PARTS).find(p => PARTS[p][0] === k); return gone.has(p); }, set: g => { store.set('osgone', g); dispatchEvent(new Event('os-gone')); }, add: l => gone.set({ ...gone.all(), ...Object.fromEntries(l.map(p => [p.toLowerCase(), true])) }), back: l => { const g = gone.all(); for (const p of l) delete g[p.toLowerCase()]; gone.set(g); }, forever: l => gone.set({ ...gone.all(), ...Object.fromEntries(l.map(p => [p.toLowerCase(), 0])) }), any: () => Object.keys(gone.all()).length > 0, repair: () => gone.set({}) };
export const appPath = (os, k) => `C:\\Program Files\\${os.APPS[k][0].replace('.exe', '')}.exe`, gamePath = g => `C:\\Program Files\\Games\\${g}.exe`, cmdPath = n => `C:\\Windows\\System32\\${n}.exe`;
addEventListener('storage', e => { if (e.key === 'sic_osgone') dispatchEvent(new Event('os-gone')); });
// Every built-in file in a folder, deleted ones too: { name, path, size, at, and one of app, game, cmd, sys }
export function builtIn(p, os) {
  const at = Date.UTC(2026, 11, 1), exe = (path, more) => ({ name: last(path), path, size: 40960 + path.length * 4096, at, ...more }), out = [];
  if (same(p, 'C:\\Program Files')) out.push(...Object.keys(os.APPS).filter(k => !os.APPS[k].hidden).map(k => exe(appPath(os, k), { app: k })));
  if (same(p, 'C:\\Program Files\\Games')) out.push(...os.games().map(g => exe(gamePath(g), { app: 'games', game: g })));
  for (const [path, [sys, , , size]] of Object.entries(PARTS)) if (same(up(path), p)) out.push({ name: last(path), path, size, at, sys });
  if (same(p, 'C:\\Windows\\System32')) out.push(...Object.keys(REF).filter(k => !k.includes(' ') && !out.some(o => same(o.name, `${k}.exe`))).map(k => exe(cmdPath(k), { app: null, cmd: k })));
  return out;
}

// ---- zip files ----
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let i = 0; i < 8; i++) n = n & 1 ? n >>> 1 ^ 0xedb88320 : n >>> 1; return n; }), crc = b => { let c = -1; for (let i = 0; i < b.length; i++) c = c >>> 8 ^ TABLE[(c ^ b[i]) & 255]; return (c ^ -1) >>> 0; };
const TOOBIG = 800e6;
// Everything in a zip file: [{ path: ['folder', 'file.txt'], dir, size, open() }]. Names that try to leave the folder are cut short.
export async function unzip(blob) {
  const tail = new DataView(await blob.slice(Math.max(0, blob.size - 65557)).arrayBuffer()); let e = tail.byteLength - 22; while (e >= 0 && tail.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw Error('That isn\'t a zip file, or it\'s damaged.');
  const count = tail.getUint16(e + 10, true), at = tail.getUint32(e + 16, true); if (count === 65535 || at === 0xffffffff) throw Error('That zip file is too big.');
  const dir = await blob.slice(at, at + tail.getUint32(e + 12, true)).arrayBuffer(), v = new DataView(dir), out = []; let total = 0;
  for (let i = 0, p = 0; i < count; i++) {
    if (p + 46 > v.byteLength || v.getUint32(p, true) !== 0x02014b50) throw Error('That zip file is damaged.');
    const flags = v.getUint16(p + 8, true), how = v.getUint16(p + 10, true), packed = v.getUint32(p + 20, true), size = v.getUint32(p + 24, true), n = v.getUint16(p + 28, true), name = new TextDecoder().decode(new Uint8Array(dir, p + 46, n)), head = v.getUint32(p + 42, true); p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    const path = name.split(/[\\/]/).map(cleanName).filter(s => s && !/^\.+$/.test(s)); if (!path.length || path[0] === '__MACOSX') continue; if ((total += size) > TOOBIG) throw Error('That zip file is too big to extract here.');
    out.push({ path, dir: /[\\/]$/.test(name), size, open: async () => {
      if (flags & 1) throw Error('That zip file has a password.'); if (how !== 0 && how !== 8) throw Error(`${path.at(-1)} is packed in a way that can't be opened here.`);
      const h = new DataView(await blob.slice(head, head + 30).arrayBuffer()), from = head + 30 + h.getUint16(26, true) + h.getUint16(28, true), body = blob.slice(from, from + packed); if (!how) return body;
      const r = body.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts = []; let got = 0; for (;;) { const { done, value } = await r.read(); if (done) break; if ((got += value.length) > size) { r.cancel(); throw Error('That zip file is damaged.'); } parts.push(value); } return new Blob(parts);
    } });
  } return out;
}
// files: [[path with /, blob]]
export async function zip(files) {
  const parts = [], dir = []; let at = 0; const now = new Date(), time = now.getHours() << 11 | now.getMinutes() << 5 | now.getSeconds() >> 1, date = now.getFullYear() - 1980 << 9 | now.getMonth() + 1 << 5 | now.getDate();
  for (const [path, blob] of files) {
    const name = new TextEncoder().encode(path), raw = new Uint8Array(await blob.arrayBuffer()), small = raw.length ? await new Response(blob.stream().pipeThrough(new CompressionStream('deflate-raw'))).blob() : blob, use = small.size < raw.length ? small : blob, h = new DataView(new ArrayBuffer(46));
    h.setUint32(0, 0x02014b50, true); h.setUint16(4, 20, true); h.setUint16(6, 20, true); h.setUint16(8, 2048, true); h.setUint16(10, use === small && raw.length ? 8 : 0, true); h.setUint16(12, time, true); h.setUint16(14, date, true); h.setUint32(16, crc(raw), true); h.setUint32(20, use.size, true); h.setUint32(24, raw.length, true); h.setUint16(28, name.length, true); h.setUint32(42, at, true);
    const local = new Uint8Array(30); local.set([0x50, 0x4b, 3, 4]); local.set(new Uint8Array(h.buffer, 6, 24), 4); parts.push(local, name, use); dir.push(h.buffer, name); at += 30 + name.length + use.size;
  }
  const size = dir.reduce((n, d) => n + d.byteLength, 0), end = new DataView(new ArrayBuffer(22)); end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, size, true); end.setUint32(16, at, true); return new Blob([...parts, ...dir, end.buffer], { type: 'application/zip' });
}
// What kind of program an .exe is: '32', '64', 'net' (.NET), 'dos', or '' when it isn't one. text: it has no window of its own.
export async function kindOfExe(blob) {
  const b = new DataView(await blob.slice(0, 4096).arrayBuffer()), N = b.byteLength; if (N < 64 || b.getUint16(0) !== 0x4d5a) return { kind: '' }; const pe = b.getUint32(60, true); if (pe + 250 > N || b.getUint32(pe) !== 0x50450000) return { kind: pe + 250 > N && pe < blob.size && pe > 4096 ? '' : 'dos' };
  const wide = b.getUint16(pe + 24, true) === 0x20b, text = b.getUint16(pe + 92, true) === 3; return { kind: b.getUint16(pe + 4, true) !== 0x14c || wide ? '64' : b.getUint32(pe + 232, true) ? 'net' : '32', text };
}
