// Keeps the little 64-bit PC (pc.js: Bochs) running, away from the page so nothing freezes. frame.html starts it.
const KEYS = ('ControlLeft ShiftLeft F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12 ControlRight ShiftRight CapsLock NumLock AltLeft AltRight ' + [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(c => 'Key' + c).join(' ') + ' ' + [...'0123456789'].map(c => 'Digit' + c).join(' ') + ' Escape Space Quote Comma Period Slash Semicolon Equal BracketLeft Backslash BracketRight Minus Backquote Backspace Enter Tab IntlBackslash PrintScreen ScrollLock Pause Insert Delete Home End PageUp PageDown NumpadAdd NumpadSubtract Numpad1 Numpad2 Numpad3 Numpad4 Numpad6 Numpad7 Numpad8 Numpad9 Numpad0 NumpadDecimal Numpad5 ArrowUp ArrowDown ArrowLeft ArrowRight NumpadEnter NumpadMultiply NumpadDivide').split(' ');
const MB = 1 << 20, CMD = 8192, WINS = 65536, OUT = MB, TAR = 2 * MB, IN = 32 * MB, say = (type, more, move) => postMessage({ exe: type, ...more }, move || []), text = b => new TextDecoder().decode(b);
let P, last = 0, seen = 0, wins = 0, drawn = 0, checked = 0, mx = 0, my = 0, mb = 0, dead = false; const held = new Set(), chan = new MessageChannel(); chan.port1.onmessage = step;
// A tar file: how the program and its folder go in, and what it saves comes out.
function tar(list) {
  const parts = [], enc = new TextEncoder();
  for (const { path, data } of list) { let name = enc.encode(path), pre = new Uint8Array(0); if (name.length > 100) { let i = name.length - 101; while (i < name.length && name[i] !== 47) i++; if (i > 155 || i >= name.length) continue; pre = name.slice(0, i); name = name.slice(i + 1); } const h = new Uint8Array(512), put = (at, s) => h.set(enc.encode(s), at), d = new Uint8Array(data); h.set(name); put(100, '0000755'); put(108, '0000000'); put(116, '0000000'); put(124, d.length.toString(8).padStart(11, '0')); put(136, '07045254000'); h[156] = path.endsWith('/') ? 53 : 48; put(257, 'ustar\0' + '00'); h.set(pre, 345); h.fill(32, 148, 156); put(148, h.reduce((a, b) => a + b, 0).toString(8).padStart(6, '0') + '\0'); parts.push(h, d, new Uint8Array(-d.length & 511)); }
  return new Blob([...parts, new Uint8Array(1024)]).arrayBuffer();
}
const disk = () => P.FS.lookupPath('/job.img').node.contents;
// What changed on the C: drive, and the small notes of the helpers inside (in sic/).
function back(all, size) { for (let at = TAR, end = TAR + size; at + 512 <= end && all[at];) { const str = (o, n) => text(all.subarray(at + o, at + o + n)).split('\0')[0], pre = str(345, 155), path = (pre && pre + '/') + str(0, 100), n = parseInt(str(124, 12), 8) || 0, type = all[at + 156], data = all.slice(at + 512, at + 512 + n); at += 512 + Math.ceil(n / 512) * 512; if (type === 53) say('dir', { path: path.replace(/\/$/, '') }); else if (path === '.gone') say('gone', { paths: text(data).split('\n').filter(p => p && !p.startsWith('sic/')) }); else if (path.startsWith('sic/')) say(/^sic\/([a-z]+)/.exec(path)?.[1] || 'log', { text: text(data) }); else say('file', { path, data }); } }
onmessage = async ({ data: d }) => {
  if (d.go) { try { await boot(d.go); } catch (e) { dead = true; say('crash', { text: String(e?.message || e) }); } return; } if (!P || dead) return;
  if (d.cmd !== undefined) { const b = new Uint8Array(8192); new TextEncoder().encodeInto(d.cmd, b); disk().set(b, CMD); }
  if (d.key) { const k = KEYS.indexOf(d.key); if (k >= 0) { d.up ? held.delete(k) : held.add(k); P._web_key(k, d.up ? 1 : 0); } }
  if (d.loose) { for (const k of held) P._web_key(k, 1); held.clear(); if (mb) P._web_mouse(0, 0, mb = 0); }
  if (d.mouse) { const [x, y, b, home] = d.mouse; if (home) move(-1200, -900), mx = my = 0; move(x - mx, y - my); mx = x; my = y; if (b !== mb) P._web_mouse(0, 0, mb = b); } if (d.wheel) P._web_wheel(d.wheel, mb);
};
// The PC has an old mouse that only knows "moved by", in small steps.
function move(dx, dy) { const n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 90); let ax = 0, ay = 0; for (let i = 1; i <= n; i++) { const x = Math.round(dx * i / n), y = Math.round(dy * i / n); P._web_mouse(x - ax, ay - y, mb); ax = x; ay = y; } }
async function boot({ pc, wasm, disk, memory, state, files, dirs, watch, go }) {
  importScripts(URL.createObjectURL(new Blob([pc], { type: 'text/javascript' }))); P = await PC({ wasmBinary: wasm, print() {}, printErr: t => say('log', { text: t }) });
  const F = P.FS, n = new DataView(state).getUint32(0, true), unzip = (a, b) => { const e = new TextEncoder().encode(a + '\0' + b + '\0'), at = P._malloc(e.length); P.HEAPU8.set(e, at); if (!P._web_unzip(at, at + a.length + 1)) throw Error('The Windows parts are damaged.'); P._free(at); }, put = (p, d) => F.writeFile(p, new Uint8Array(d), { canOwn: true }); F.mkdir('/snap'); for (const [p, at, len] of JSON.parse(text(new Uint8Array(state, 4, n)))) put(p, state.slice(4 + n + at, 4 + n + at + len));
  put('/disk.zst', disk); unzip('/disk.zst', '/disk.sq'); put('/snap/memory.ram.zst', memory); put('/boot.iso', new ArrayBuffer(65536));
  const enc = t => new TextEncoder().encode(t), box = await tar([...dirs.map(path => ({ path: path + '/', data: [] })), ...files, { path: 'sic/watch', data: enc(watch.join('\n') + '\n') }, { path: 'sic/start', data: enc(go) }]), job = new Uint8Array(IN + box.byteLength); new TextEncoder().encodeInto(`JOB ${box.byteLength}\n`, job); job.set(new Uint8Array(box), IN); put('/job.img', job.buffer);
  P.callMain(['-q', '-r', 'snap']); if (!P._web_width()) throw Error('The little PC didn\'t start.'); move(-1200, -900); say('start', { width: P._web_width(), height: P._web_height() }); last = performance.now(); step();
}
function step() {
  if (dead) return; const now = performance.now(), due = Math.min(250, now - last); let ran = 0;
  if (due >= 1) { last = now; try { ran = P._web_run(14, Math.ceil(due)); } catch (e) { dead = true; return say('crash', { text: String(e) }); } }
  if (now - drawn > 32 && P._web_dirty()) { drawn = now; const w = P._web_width(), h = P._web_height(), from = new Uint32Array(P.HEAPU8.buffer, P._web_fb(), w * h), to = new Uint32Array(w * h); for (let i = 0; i < to.length; i++) { const c = from[i]; to[i] = 0xff000000 | (c & 0xff) << 16 | c & 0xff00 | c >>> 16 & 0xff; } say('draw', { w, h, px: to.buffer }, [to.buffer]); }
  if (now - checked > 90) { checked = now; const all = disk(), q = /^WINS (\d+) (\d+)/.exec(text(all.subarray(WINS, WINS + 32))); if (q && +q[1] !== wins) { wins = +q[1]; say('wins', { text: text(all.subarray(WINS + 32, WINS + 32 + +q[2])) }); } const m = /^BACK (\d+) (\d+)/.exec(text(all.subarray(OUT, OUT + 60))); if (m && +m[1] !== seen) { seen = +m[1]; back(all, +m[2]); } }
  if (performance.now() - now < 10) setTimeout(step, 6); else chan.port2.postMessage(0);
}
