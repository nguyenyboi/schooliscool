// MEMZ.exe in Test OS: a harmless make-believe of the famous joke virus from 2016. It only draws things on top of the pretend desktop.
// It reads, changes and deletes nothing, opens no websites (the Nyan Cat video at the end is YouTube's own player), and everything goes back to normal with Escape, the small stop button or a reload.
import { el, calm, pick } from './util.js';


const still = () => calm.matches || !prefs.motion;
const SEARCHES = ['how 2 remove a virus', 'is my computer haunted', 'how to get free robux no scam', 'why is my mouse moving by itself', 'how to download more ram', 'can a computer smell fear', 'what happens if you delete system32', 'my crush will not text back windows fix', 'how to tell mom the pc broke', 'free antivirus from a pop-up is it safe'];
const BOXES = [['Error', 'Still using this computer?'], ['Error', 'Task failed successfully.'], ['Warning', 'Keyboard not found. Press any key to continue.'], ['MEMZ', 'Have you tried turning it off and never on again?'], ['System32', 'I\'m leaving. It\'s not you, it\'s MEMZ.'], ['Mouse', 'Your mouse has moved. Restart to apply the change.']];
const NYAN = '2yJgwwDcgV8'; // "Nyan Cat! [Official]" on YouTube
const NOTE = 'YOUR COMPUTER HAS BEEN FUCKED BY THE MEMZ TROJAN.\n\nYour computer won\'t boot up again,\nso use it as long as you can!\n\n:D\n\nTrying to kill MEMZ will cause your system to be\ndestroyed instantly, so don\'t try it :D';

export function memz(w, os) {
  let ac = null, layer = null, began = 0, ending = false, opened = [], on = {}, running = false, mouse = [innerWidth / 2, innerHeight / 2]; const root = () => document.getElementById('os'), timers = new Set(), box = el('div', { className: 'omemz' });
  const later = (f, ms) => { const t = setTimeout(() => { timers.delete(t); f(); }, ms); timers.add(t); return t; };
  let slow = 0; // 0 is smooth, 2 is struggling: then there are fewer copies of the screen, less often
  const watch = () => { let n = 0, t = performance.now(); const go = () => { if (!layer) return; n++; const d = performance.now() - t; if (d > 1500) { const fps = n * 1000 / d; slow = fps < 18 ? 2 : fps < 35 ? Math.max(slow, 1) : slow; n = 0; t = performance.now(); } requestAnimationFrame(go); }; go(); };
  const wild = () => Math.min(1, (performance.now() - began) / 60000), pace = () => 1 - .78 * wild(); // it gets worse for a minute
  // Does f again and again until it's switched off, faster and faster.
  const often = (k, f, ms) => { const go = () => { if (!on[k]) return; f(); later(go, Math.max(k === 'colors' ? 2400 : 60, (typeof ms === 'function' ? ms() : ms) * pace())); }; go(); }; // colors stay slow, so nothing ever flashes
  const tone = (f, at = 0, len = .12, type = 'square', loud = .04) => { if (!ac || ac.state === 'closed') return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len); };
  const ding = () => pick([() => { tone(620, 0, .3, 'sine', .1); tone(465, .12, .4, 'sine', .1); }, () => tone(300, 0, .25, 'triangle', .1), () => [784, 659, 523].forEach((f, i) => tone(f, i * .09, .22, 'sine', .08))])();
  const add = n => { layer.append(n); return n; };
  function pop(title, body, x, y, width) { // a small pretend window
    const l = ending ? [] : layer.querySelectorAll('.ompop'); if (l.length > 8 + wild() * 16) l[0].remove(); const n = el('div', { className: 'ompop' }, el('header', {}, el('span', { textContent: title }), el('button', { type: 'button', textContent: '✕', ariaLabel: `Close ${title}`, onclick: () => n.remove() })), body); n.style.cssText = `left:${x}px;top:${y}px;width:${Math.min(width, innerWidth - 20)}px`; add(n); if (!still()) n.animate({ opacity: [0, 1], scale: [.9, 1] }, 140); return n;
  }
  const spot = (a, b) => [Math.random() * Math.max(10, innerWidth - a) | 0, 20 + Math.random() * Math.max(10, innerHeight - b - 80) | 0];
  let turned = []; const flipBack = () => { for (const [n, a, b] of turned) if (n.data === b) n.data = a; turned = []; };
  let tunnel = null;
  function shot() { // a still picture of the desktop, made of copies
    const r = root(), d = r.querySelector('.odesk').cloneNode(true), wall = el('div', { className: 'owall' }), c = el('div', { className: 'omcopy' }, wall, d); d.querySelectorAll('.obody>*:not(.otools)').forEach(f => f.replaceWith(el('div', { className: 'omblank' }))); [...d.querySelectorAll('.owin')].sort((a, b) => b.style.zIndex - a.style.zIndex).forEach((f, i) => { if (f.hidden || i > 3) f.remove(); }); d.querySelectorAll('iframe,canvas,script').forEach(f => f.replaceWith(el('div', { className: 'omblank' }))); d.querySelectorAll('[id]').forEach(f => f.removeAttribute('id')); wall.style.background = r.querySelector('.owall').style.background; c.inert = true; c.setAttribute('aria-hidden', 'true'); return c;
  }
  const FX = {
    note: ['Leave a note', () => pop('note.txt - Notepad', el('pre', { textContent: NOTE }), innerWidth / 2 - 210, 70, 420)],
    search: ['Weird searches', () => often('search', () => { const [x, y] = spot(400, 200), q = pick(SEARCHES); pop('Browser', el('div', { className: 'omsearch' }, el('b', { textContent: 'Goggle' }), el('div', { textContent: `🔍 ${q}` }), el('small', { textContent: `About ${(1e6 + Math.random() * 9e8 | 0).toLocaleString()} results. None of them help.` })), x, y, 380); }, () => 4500 + Math.random() * 3000)],
    cursor: ['Shaky mouse', () => { root().classList.add('omnocursor'); const c = add(el('i', { className: 'omcur' })); c.append(cursor()); const go = () => { if (!on.cursor) return; const t = performance.now(), k = still() ? 0 : 1; c.style.transform = `translate(${mouse[0] + k * ((Math.sin(t / 90) * 9 + Math.random() * 5) * (1 + wild() * 4))}px,${mouse[1] + k * ((Math.cos(t / 70) * 9 + Math.random() * 5) * (1 + wild() * 4))}px)`; requestAnimationFrame(go); }; go(); }, () => { root()?.classList.remove('omnocursor'); layer?.querySelector('.omcur')?.remove(); }],
    sound: ['Error sounds', () => often('sound', ding, () => 700 + Math.random() * 1500)],
    icons: ['Error icons', () => often('icons', () => { const l = layer.querySelectorAll('.omico'); if (l.length > [130, 80, 45][slow]) l[0].remove(); const far = Math.random() < .3, i = add(el('i', { className: 'omico', textContent: pick(['✕', '✕', '!']) })); if (i.textContent === '!') i.classList.add('warn'); i.style.left = `${far ? Math.random() * innerWidth : mouse[0] - 14}px`; i.style.top = `${far ? Math.random() * innerHeight : mouse[1] - 14}px`; }, 130), () => layer?.querySelectorAll('.omico').forEach(n => n.remove())],
    boxes: ['Message boxes', () => often('boxes', () => { const [x, y] = spot(320, 150), [t, m] = pick(BOXES), n = pop(t, el('div', { className: 'ommsg' }, el('i', { className: 'omico', textContent: '✕' }), el('p', { textContent: m }), el('button', { type: 'button', className: 'btn', textContent: 'OK', onclick: () => n.remove() })), x, y, 310); if (on.sound) ding(); }, () => 3500 + Math.random() * 2500)],
    colors: ['Upside-down colors', () => often('colors', () => root().classList.toggle('ominvert'), 4000), () => root()?.classList.remove('ominvert')], // slow and faded, so it never flashes
    text: ['Backwards text', () => often('text', () => { const known = new Map(turned.map(t => [t[0], t[2]])), it = document.createTreeWalker(root(), NodeFilter.SHOW_TEXT, { acceptNode: n => n.data.trim() && known.get(n) !== n.data && !n.parentElement.closest('.omemz,.omz,.omstop,.oterm,.otray,script,style,textarea,select') ? 1 : 2 }), l = []; while (it.nextNode()) l.push(it.currentNode); for (const n of l) { const a = n.data, b = [...a].reverse().join(''); n.data = b; turned = turned.filter(t => t[0] !== n); turned.push([n, a, b]); } }, 5000), flipBack],
    apps: ['Apps open by themselves', () => often('apps', () => { const k = pick(['files', 'terminal', 'manager', 'personalize', 'paint'].filter(k => !os.wins.has(k))); if (k && os.front()?.app !== 'terminal' && opened.length < 4 - slow) { opened.push(k); os.openApp(k); } }, 7000), () => { const l = opened; opened = []; if (root()) l.forEach(k => { if (os.front()?.app !== k) os.close(k); }); }],
    tear: ['Torn screen', () => often('tear', () => { // strips of the screen in the wrong place
      layer.querySelectorAll('.omtear').forEach(n => n.remove()); const one = shot(); for (let i = 0; i < [3 + wild() * 3, 3, 2][slow]; i++) { const c = i ? one.cloneNode(true) : one, top = Math.random() * 85, left = Math.random() * 60; c.classList.add('omtear'); c.style.clipPath = `inset(${top}% ${Math.random() * (90 - left)}% ${Math.max(0, 92 - top - Math.random() * 18)}% ${left}%)`; c.style.translate = `${(Math.random() - .5) * 260}px ${(Math.random() - .5) * 120}px`; layer.prepend(c); }
    }, () => 2600 * (1 + slow)), () => layer?.querySelectorAll('.omtear').forEach(n => n.remove())],
    fall: ['Falling icons', () => { [...root().querySelectorAll('.oicons>.oshort')].forEach((n, i) => { if (!still()) n.fall = n.animate({ transform: ['none', `translateY(${innerHeight - 130 - n.offsetTop - Math.random() * 50}px) rotate(${Math.random() * 360 - 180}deg)`] }, { duration: 900 + Math.random() * 900, delay: i * 180, easing: 'cubic-bezier(.5,0,1,.6)', fill: 'forwards' }); }); }, () => root()?.querySelectorAll('.oshort').forEach(n => { n.fall?.cancel(); n.fall = null; })],
    glitch: ['Glitches', () => often('glitch', () => { const all = [...root().querySelectorAll('.owin,.oshort')].filter(n => n !== w.box && !n.hidden); const far = 40 + wild() * 200; for (let i = 0; i < 3 + wild() * 8; i++) { const n = pick(all); if (!n) return; n.style.translate = still() ? '' : `${(Math.random() - .5) * far}px ${(Math.random() - .5) * far}px`; n.style.rotate = `${(Math.random() - .5) * (10 + wild() * 50)}deg`; } }, 700), () => root()?.querySelectorAll('.owin,.oshort').forEach(n => { n.style.translate = n.style.rotate = ''; })],
    tunnel: ['Screen tunnel', () => often('tunnel', () => { // the screen inside itself, over and over
      tunnel?.remove(); tunnel = el('div', { className: 'omtunnel' }); const one = shot(), n = [5 + wild() * 3 | 0, 5, 3][slow]; for (let i = 1; i < n; i++) { const c = i > 1 ? one.cloneNode(true) : one; c.style.scale = .86 ** i; c.style.rotate = still() ? '' : `${i * (1.5 + wild() * 7)}deg`; tunnel.append(c); } tunnel.inert = true; tunnel.setAttribute('aria-hidden', 'true'); layer.prepend(tunnel);
    }, () => 3000 * (1 + slow)), () => { tunnel?.remove(); tunnel = null; }],
  };
  const move = e => { mouse = [e.clientX, e.clientY]; }, key = e => { if (e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); quit(); } };
  function wake() { // the layer everything is drawn on, with its Stop button
    if (layer) return; try { ac = new AudioContext(); ac.resume(); } catch { ac = null; } running = true; began = performance.now(); slow = 0; layer = el('div', { className: 'omz' }); root().append(layer, el('button', { type: 'button', className: 'omstop', textContent: 'Esc', title: 'Stop MEMZ', ariaLabel: 'Stop MEMZ', onclick: quit })); addEventListener('pointermove', move, true); addEventListener('keydown', key, true); watch();
  }
  const set = k => { if (!on[k] && layer) { on[k] = true; FX[k][1](); } };
  function stop() { // everything back to normal
    for (const k in FX) { on[k] = false; FX[k][2]?.(); } timers.forEach(clearTimeout); timers.clear(); layer?.remove(); layer = null; running = false; document.querySelectorAll('.omstop').forEach(n => n.remove()); removeEventListener('pointermove', move, true); removeEventListener('keydown', key, true); ac?.close(); ac = null; ending = false;
  }
  const quit = () => { stop(); os.close('memz'); };
  // The real one's order: the note first, then one thing after another, on top of each other, until it all falls over.
  function all() { stop(); wake(); os.hide('memz'); set('note'); ['cursor', 'search', 'sound', 'icons', 'apps', 'boxes', 'text', 'glitch', 'fall', 'colors', 'tear', 'tunnel'].forEach((k, i) => later(() => set(k), 3500 + i * 3300)); later(crash, 75000); }
  // Someone tried to kill it: a pile of message boxes, then the crash.
  function revenge() { stop(); wake(); ending = true; for (let i = 0; i < 22; i++) later(() => { pop('MEMZ', el('div', { className: 'ommsg' }, el('i', { className: 'omico', textContent: '✕' }), el('p', { textContent: pick(['I WARNED YOU...', 'YOU KILLED MY TROJAN!', 'Now your computer is going to die.', 'HAHA N00B L2P G3T R3KT', 'You failed at your 1337 h4x0r skillz.', 'Get dank.', 'Say goodbye to Test OS.']) })), ...spot(310, 130), 300); ding(); }, i * 90); later(crash, 2700); }
  // The big finish: a blue screen, then the cat.
  function crash() {
    if (!root() || root().querySelector('.omend')) return; stop(); wake(); ending = true; layer.remove(); const end = el('div', { className: 'omend blue', tabIndex: 0 }), say = el('p'); layer = end; root().append(end); root().querySelector('.omstop').textContent = 'Back to Test OS (Esc)'; root().querySelector('.omstop').classList.add('big'); end.focus();
    end.append(el('b', { textContent: ':(' }), el('p', { textContent: 'Test OS ran into a problem it totally didn\'t see coming. We\'re just collecting some error info, and then we\'ll restart for you.' }), say, el('small', { textContent: 'Stop code: MEMZ_WAS_HERE' })); let n = 0;
    const load = () => { say.textContent = `${n}% complete`; if (n >= 100) return later(boot, 500); n = Math.min(100, n + 9 + Math.random() * 16 | 0); later(load, 320); }; load();
    const boot = () => { end.className = 'omend dark'; const t = el('pre'), msg = 'Your computer has been trashed by the MEMZ trojan.\nNow enjoy the Nyan Cat...'; end.replaceChildren(t); let i = 0; const type = () => { t.textContent = msg.slice(0, ++i); if (i % 2) tone(900, 0, .02, 'square', .015); if (i < msg.length) later(type, 32); else later(() => cat(end), 1500); }; type(); };
  }
  // The real cat with its real song: the official video, played by YouTube. Until it plays, or where YouTube is blocked, the drawn cat stays.
  function real(end) {
    const YT = 'https://www.youtube-nocookie.com', f = el('iframe', { title: 'Nyan Cat, the official video', allow: 'autoplay', referrerPolicy: 'strict-origin-when-cross-origin', tabIndex: -1, src: `${YT}/embed/${NYAN}?autoplay=1&controls=0&loop=1&playlist=${NYAN}&playsinline=1&rel=0&disablekb=1&fs=0&enablejsapi=1&origin=${encodeURIComponent(location.origin)}` });
    const hear = e => { if (!f.isConnected) return removeEventListener('message', hear); if (e.origin !== YT || e.source !== f.contentWindow) return; let m; try { m = JSON.parse(e.data); } catch { return; } if (m.event === 'onError') return f.remove(); if (m.event === 'onStateChange' ? m.info === 1 : m.info?.playerState === 1) f.classList.add('playing'); };
    const hello = () => { if (!f.isConnected || f.classList.contains('playing')) return; f.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), YT); f.contentWindow.postMessage(JSON.stringify({ event: 'command', func: 'addEventListener', args: ['onStateChange'], id: 1, channel: 'widget' }), YT); later(hello, 500); };
    addEventListener('message', hear); f.onload = hello; end.append(f);
  }
  function cat(end) { // a toaster-pastry cat flying through space, on a 160 by 90 screen
    const cv = el('canvas', { width: 160, height: 90 }), c = cv.getContext('2d'), stars = Array.from({ length: 26 }, () => [Math.random() * 160, Math.random() * 90, .4 + Math.random() * 1.2]), RAIN = ['#ff2b2b', '#ff9a1f', '#ffee3b', '#45e02e', '#2aa5ff', '#7a4dff']; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'A cat with a pastry body flies through space, leaving a rainbow'); end.replaceChildren(cv); const r = (k, x, y, a, b) => { c.fillStyle = k; c.fillRect(x, y, a, b); }; let f = 0;
    const draw = () => {
      if (!end.isConnected) return; const p = still() ? 0 : f++ >> 1 & 1, y = 34 + p; r('#0b2a57', 0, 0, 160, 90); for (const s of stars) { if (!still()) s[0] = (s[0] - s[2] * 3 + 160) % 160; r('#fff', s[0] | 0, s[1] | 0, 1, 1); if (s[2] > 1.2) { r('#fff', (s[0] | 0) - 1, s[1] | 0, 3, 1); r('#fff', s[0] | 0, (s[1] | 0) - 1, 1, 3); } }
      for (let x = 0; x < 66; x += 6) RAIN.forEach((k, i) => r(k, x, y + 1 + i * 3 + ((x / 6 + p) % 2), 6, 3)); r('#8d8d9c', 58, y + 9 + p, 6, 3); // tail
      for (const x of [65, 71, 85, 91]) r('#8d8d9c', x + p, y + 19, 4, 3); r('#1c1c26', 62, y - 1, 32, 21); r('#f3c892', 63, y, 30, 19); r('#ff8fd0', 65, y + 2, 26, 15); for (const [a, b] of [[68, 4], [75, 3], [82, 5], [70, 10], [78, 8], [73, 14], [67, 13], [80, 13]]) r('#e0318f', a, y + b, 1, 1);
      const h = y + 5 - p; r('#1c1c26', 83, h - 3, 4, 4); r('#1c1c26', 97, h - 3, 4, 4); r('#1c1c26', 82, h, 20, 14); r('#a5a5b5', 84, h - 2, 2, 4); r('#a5a5b5', 98, h - 2, 2, 4); r('#a5a5b5', 83, h + 1, 18, 12); r('#111', 87, h + 5, 2, 2); r('#111', 96, h + 5, 2, 2); r('#fff', 87, h + 5, 1, 1); r('#fff', 96, h + 5, 1, 1); r('#ff9d9d', 84, h + 8, 2, 2); r('#ff9d9d', 98, h + 8, 2, 2); r('#111', 89, h + 9, 7, 1); r('#111', 89, h + 8, 1, 1); r('#111', 92, h + 8, 1, 1); r('#111', 95, h + 8, 1, 1); later(draw, 90);
    }; draw(); const tune = [659, 784, 880, 784, 659, 587, 659, 523, 587, 659, 784, 659, 587, 523, 440, 523]; let i = 0; const play = () => { if (!end.isConnected || end.querySelector('.playing')) return; tone(tune[i % 16], 0, .16, 'square', .035); if (i % 2 === 0) tone([131, 165, 110, 147][(i >> 2) % 4], 0, .2, 'triangle', .07); i++; later(play, 170); }; play(); real(end);
  }
  function cursor() { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('width', 16); s.setAttribute('height', 24); p.setAttribute('d', 'M1 1v17l4-4 3 7 3-1-3-7h6z'); p.setAttribute('fill', '#fff'); p.setAttribute('stroke', '#000'); s.append(p); return s; }

  // ---- its window ----
  let step = 0; const btn = (t, f, main) => el('button', { type: 'button', className: 'btn' + (main ? ' main' : ''), textContent: t, onclick: f });
  function draw() {
    if (step < 2) return box.replaceChildren(el('div', { className: 'omwarn' }, el('i', { textContent: '⚠️' }), el('h2', { textContent: step ? 'THIS IS THE LAST WARNING!' : 'The program you are opening is "malware".' }), el('p', { textContent: step ? 'Test OS will be completely destroyed, with loud sounds, a shaking screen and changing colors. (Escape brings it back.) Still run it?' : 'It\'s a harmless copy of a famous virus from 2016. It only messes with this pretend desktop. Your real computer, notes and pictures are safe.' }), el('p', { className: 'muted', textContent: 'The real MEMZ destroys PCs. Never download it.' }), el('div', { className: 'otools' }, btn('No, get me out', () => os.close('memz')), btn('Yes, run it', () => { step++; draw(); if (step === 2) all(); }, true))));
    box.replaceChildren(el('div', { className: 'omwarn' }, el('i', { textContent: '👾' }), el('h2', { textContent: 'MEMZ is running.' }), el('p', { textContent: 'There is no going back :D' })));
  }
  w.safe = () => { if (!ending) stop(); }; // taskkill /f: gone before it can fight back
  // Ending it any other way while it runs crashes Test OS, like the real one. Leaving Test OS doesn't.
  w.stop = () => { const was = running && !ending, r = root(); stop(); step = 0; if (was) setTimeout(() => { if (r?.isConnected && r.id === 'os') revenge(); }, 60); };
  w.body.append(box); draw();
}
