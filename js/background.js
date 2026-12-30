// Animated backgrounds. Each scene is a function that sets itself up and returns draw(c, e, dt), where e has
// the size (w, h), time (t), pointer drift (ox, oy) and theme color (accent). They run all the time, games included.
import { calm } from './util.js';

const SHAPES = [
  'M-30 20h60l-30-52z', 'M0-30a30 30 0 1 0 .1 0M-46 8c20 20 72 4 92-20', 'M-32-8h64a16 16 0 0 1 14 34c-8 6-16-6-24-8h-44c-8 2-16 14-24 8a16 16 0 0 1 14-34M-22 6h16M-14-2v16M16 4h.1M24 12h.1',
  'M0-34l9 22 24 2-18 16 6 24-21-13-21 13 6-24-18-16 24-2z', 'M-10-32h20M-6-32v22l-20 38h52l-20-38v-22M-18 14h36', 'M-40 0c10-40 20-40 40 0s30 40 40 0', 'M-34 14l8 8 44-44-8-8zM-34 14l-4 12 12-4',
  'M-24-30h48v60h-48zM-14-20h28v12h-28zM-14 4h4M-2 4h4M10 4h4M-14 18h4M-2 18h4M10 18h4', 'M-30-10l30-14 30 14-30 14zM-16-3v18c8 8 24 8 32 0v-18M30-10v22', 'M-30 0h16l6-18 12 36 6-18h20',
  'M-22-26c24-10 44 6 22 24l0 8M0 20h.1', 'M-10 24a8 8 0 1 1-.1 0M-2 24v-50l26-6v46M16 18a8 8 0 1 1-.1 0', 'M0-34c18 14 18 34 10 48h-20c-8-14-8-34 10-48M-10 14l-10 14 12-4M10 14l10 14-12-4M0-12a5 5 0 1 0 .1 0',
  'M-28 0h56M0-28v56', 'M-26-6h52M-26 8h52', 'M-24-26h48l-26 26 26 26h-48', 'M-34 22h68M-34 22v-52M-28 14c16 0 20-34 56-38', 'M0 0a4 4 0 0 1 8 0a10 10 0 0 1-20 0a16 16 0 0 1 32 0a22 22 0 0 1-44 0',
].map(d => { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); return { path: new Path2D(d), len: p.getTotalLength() }; });
const COLORS = ['#f4f2e8', '#f4f2e8', '#ffd95a', '#ff9ab3', '#86ccff', '#93eaae'];
const R = (a, b) => a + Math.random() * (b - a);

const TAU = Math.PI * 2, some = (n, make) => Array.from({ length: Math.round(n) }, make), any = a => a[Math.random() * a.length | 0], wrap = (v, m) => (v % m + m) % m;
const area = (e, per, min, max) => Math.min(max, Math.max(min, e.w * e.h / per));
// A soft round glow, drawn once and reused, because gradients are slow to make every frame.
const glows = {};
const glow = color => glows[color] ??= (() => { const v = document.createElement('canvas'), g = v.getContext('2d'); v.width = v.height = 128; const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, color); r.addColorStop(.25, color + '88'); r.addColorStop(1, color + '00'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return v; })();
const blob = (c, color, x, y, r, a) => { c.globalAlpha = a; c.drawImage(glow(color), x - r, y - r, r * 2, r * 2); };

const SCENES = {
  // Chalk doodles that draw themselves, drift, and get wiped off the board again.
  doodles(e) {
    const spawn = age => ({ s: any(SHAPES), x: Math.random(), y: Math.random(), k: R(.7, 2), r: R(-.5, .5), vr: R(-.04, .04), vx: R(-.006, .006), vy: R(-.012, -.003), c: any(COLORS), age, life: R(14, 30), a: R(.16, .4) });
    const items = some(area(e, 42000, 12, 34), () => spawn(R(0, 14)));
    return (c, e, dt) => {
      c.lineCap = c.lineJoin = 'round';
      items.forEach((o, i) => {
        o.age += dt; if (o.age > o.life) o = items[i] = spawn(0);
        o.x += o.vx * dt; o.y += o.vy * dt; o.r += o.vr * dt;
        const drawn = Math.min(1, o.age / 3), fade = Math.min(1, (o.life - o.age) / 3);
        c.save(); c.translate(o.x * e.w + e.ox * o.k * 16, o.y * e.h + e.oy * o.k * 16); c.rotate(o.r); c.scale(o.k, o.k);
        c.strokeStyle = o.c; c.setLineDash([o.s.len * drawn, o.s.len * 2]);
        c.globalAlpha = o.a * fade; c.lineWidth = 2.2; c.stroke(o.s.path);
        c.translate(.9, .7); c.globalAlpha = o.a * fade * .4; c.lineWidth = 3.4; c.stroke(o.s.path);
        c.restore();
      });
    };
  },
  // Flying through stars.
  warp(e) {
    const stars = some(area(e, 5200, 90, 260), () => ({ x: R(-1, 1), y: R(-1, 1), z: R(.05, 1), c: any(COLORS) }));
    return (c, e, dt) => {
      const m = Math.max(e.w, e.h) * .6, X = e.w / 2 - e.ox * 60, Y = e.h / 2 - e.oy * 60; c.lineCap = 'round';
      for (const s of stars) {
        const was = s.z; s.z -= dt * .13; if (s.z < .04) { s.x = R(-1, 1); s.y = R(-1, 1); s.z = 1; continue; }
        c.globalAlpha = Math.min(1, (1 - s.z) * 1.1) * .8; c.strokeStyle = s.c; c.lineWidth = (1 - s.z) * 2.6 + .3;
        c.beginPath(); c.moveTo(X + s.x / (was + .03) * m * .5, Y + s.y / (was + .03) * m * .5); c.lineTo(X + s.x / s.z * m * .5, Y + s.y / s.z * m * .5 + .5); c.stroke();
      }
    };
  },
  // Dots that link up when they get close, and to your pointer.
  links(e) {
    const dots = some(area(e, 17000, 26, 80), () => ({ x: Math.random() * e.w, y: Math.random() * e.h, a: R(0, TAU), v: R(9, 26), c: any(COLORS) })), near = 135;
    return (c, e, dt) => {
      c.lineWidth = 1.2; c.strokeStyle = e.accent;
      dots.forEach((d, i) => {
        d.a += R(-.6, .6) * dt; d.x = wrap(d.x + Math.cos(d.a) * d.v * dt, e.w); d.y = wrap(d.y + Math.sin(d.a) * d.v * dt, e.h);
        for (let j = i + 1; j <= dots.length; j++) { const o = dots[j] || { x: e.px, y: e.py }, q = Math.hypot(d.x - o.x, d.y - o.y); if (q < near) { c.globalAlpha = (1 - q / near) * .5; c.beginPath(); c.moveTo(d.x, d.y); c.lineTo(o.x, o.y); c.stroke(); } }
        c.globalAlpha = .75; c.fillStyle = d.c; c.beginPath(); c.arc(d.x, d.y, 2.4, 0, TAU); c.fill();
      });
    };
  },
  // Curtains of light.
  aurora() {
    const bands = [['#2ee6a8', .30, 1], ['#4aa8ff', .42, -.7], ['#b26bff', .24, .55], ['#2ee6a8', .52, -.4]];
    const v = document.createElement('canvas'), g = v.getContext('2d'); // drawn tiny and stretched: it's all blur anyway, and much faster
    const stars = some(70, () => ({ x: Math.random(), y: Math.random() * .8, p: R(0, TAU) }));
    return (c, e) => {
      c.fillStyle = '#fff'; for (const s of stars) { c.globalAlpha = .25 + .25 * Math.sin(e.t * 1.6 + s.p); c.fillRect(s.x * e.w, s.y * e.h, 2, 2); }
      const W = v.width = 240, H = v.height = Math.max(60, Math.round(240 * e.h / e.w)), step = W / 34; g.globalCompositeOperation = 'lighter';
      bands.forEach(([color, y, s], b) => {
        for (let x = -step; x < W + step; x += step) {
          const u = x / W * 5, k = Math.sin(u + e.t * .35 * s + b * 2) + .5 * Math.sin(u * 2.3 - e.t * .5 * s + b), hgt = H * (.3 + .1 * Math.sin(u * 1.7 + e.t * .6 + b));
          g.globalAlpha = .1 + .06 * Math.sin(u * 3 + e.t * .9 * s); g.drawImage(glow(color), x - step * 1.4, (y + k * .08) * H - hgt, step * 2.8, hgt * 2);
        }
      });
      c.globalAlpha = 1; c.globalCompositeOperation = 'lighter'; c.drawImage(v, 0, 0, e.w, e.h);
      c.globalCompositeOperation = 'source-over';
    };
  },
  // Falling code.
  code(e) {
    const size = 18, glyphs = [...'01234567890+-=<>/*{}[]#%&?ABCDEFXYZ'], make = i => ({ x: i * size, y: R(-1.2, 1) * e.h, v: R(70, 210), n: R(8, 20) | 0, k: R(0, 99) | 0 });
    const cols = some(e.w / size + 1, (_, i) => make(i));
    return (c, e, dt) => {
      c.font = `600 ${size - 3}px ui-monospace, Consolas, monospace`;
      cols.forEach((o, i) => {
        o.y += o.v * dt; if (o.y - o.n * size > e.h) { cols[i] = { ...make(i), y: R(-300, 0) }; return; }
        const row = Math.floor(o.y / size);
        for (let j = 0; j < o.n; j++) { const y = (row - j) * size; if (y < -size || y > e.h + size) continue; c.globalAlpha = (1 - j / o.n) * (j ? .34 : .85); c.fillStyle = j ? e.accent : '#ffffff'; c.fillText(glyphs[wrap((row - j) * 7 + o.k + (j < 2 ? e.t * 8 | 0 : 0), glyphs.length)], o.x, y); }
      });
    };
  },
  // Retro grid rolling toward a striped sun.
  retro() {
    const stars = some(80, () => ({ x: Math.random(), y: Math.random() * .5, p: R(0, TAU) }));
    return (c, e) => {
      const hz = e.h * .56, cx = e.w / 2 - e.ox * 40, r = Math.min(e.w, e.h) * .24;
      c.fillStyle = '#fff'; for (const s of stars) { c.globalAlpha = .3 + .25 * Math.sin(e.t * 2 + s.p); c.fillRect(s.x * e.w, s.y * e.h, 2, 2); }
      c.save(); c.beginPath(); for (let y = -r, i = 0; y < 0; i++) { const band = r * .13, cut = Math.max(0, (y + r * .75) / r) * r * .09; c.rect(cx - r, hz + y, r * 2, band - cut); y += band; } c.clip();
      const g = c.createLinearGradient(0, hz - r, 0, hz); g.addColorStop(0, '#ffd95a'); g.addColorStop(1, '#ff4f9a'); c.fillStyle = g; c.globalAlpha = .6; c.beginPath(); c.arc(cx, hz, r, Math.PI, TAU); c.fill(); c.restore();
      c.strokeStyle = '#ff5fc4'; c.lineWidth = 1.4; const deep = e.h - hz;
      for (let i = 0; i < 16; i++) { const z = (i + 1 - e.t * .6 % 1) / 16, y = hz + deep * .06 / (z + .06) * 1.06 - deep * .06; if (y > e.h + 4) continue; c.globalAlpha = .6 * (1 - z); c.beginPath(); c.moveTo(0, y); c.lineTo(e.w, y); c.stroke(); }
      c.globalAlpha = .32; for (let i = -22; i <= 22; i++) { c.beginPath(); c.moveTo(cx + i * e.w * .022, hz); c.lineTo(cx + i * e.w * .2, e.h); c.stroke(); }
      c.globalAlpha = .7; c.beginPath(); c.moveTo(0, hz); c.lineTo(e.w, hz); c.stroke();
    };
  },
  // Bubbles rising and wobbling.
  bubbles(e) {
    const b = some(area(e, 24000, 18, 56), () => ({ x: Math.random(), y: Math.random(), r: R(6, 34), p: R(0, TAU), v: R(18, 46), c: any(['#86ccff', '#9ff0e0', '#cdb4ff', '#f4f2e8']) }));
    return (c, e, dt) => { for (const o of b) {
      o.y -= o.v * dt / e.h; if (o.y * e.h < -o.r * 2) { o.y = 1 + o.r * 2 / e.h; o.x = Math.random(); }
      const x = o.x * e.w + Math.sin(e.t * .9 + o.p) * 16 + e.ox * o.r, y = o.y * e.h, r = o.r * (1 + .04 * Math.sin(e.t * 3 + o.p));
      c.strokeStyle = c.fillStyle = o.c; c.lineWidth = 1.6; c.globalAlpha = .07; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.globalAlpha = .5; c.stroke();
      c.globalAlpha = .7; c.lineWidth = 2; c.beginPath(); c.arc(x, y, r * .68, 3.5, 4.4); c.stroke();
    } };
  },
  // Snow with depth.
  snow(e) {
    const f = some(area(e, 8500, 60, 180), () => ({ x: Math.random() * e.w, y: Math.random() * e.h, z: R(.25, 1), p: R(0, TAU) }));
    return (c, e, dt) => { c.fillStyle = '#fff'; const wind = Math.sin(e.t * .13) * 26; for (const s of f) {
      s.y += (22 + 60 * s.z) * dt; s.x = wrap(s.x + (wind + Math.sin(e.t + s.p) * 16) * s.z * dt, e.w + 20); if (s.y > e.h + 6) { s.y = -6; s.x = Math.random() * e.w; }
      c.globalAlpha = .2 + .55 * s.z; c.beginPath(); c.arc(s.x - 10 + e.ox * 30 * s.z, s.y, .8 + 2.7 * s.z, 0, TAU); c.fill();
    } };
  },
  // Rain, with ripples where it lands.
  rain(e) {
    const drops = some(area(e, 9000, 60, 170), () => ({ x: Math.random() * e.w, y: Math.random() * e.h, z: R(.3, 1), end: R(.72, 1) })), rings = [];
    return (c, e, dt) => {
      c.strokeStyle = '#a9d8f5'; c.lineCap = 'round';
      for (const d of drops) {
        d.y += (420 + 520 * d.z) * dt; d.x -= 50 * d.z * dt;
        if (d.y > d.end * e.h) { if (d.z > .55 && rings.length < 70) rings.push({ x: d.x, y: d.end * e.h, a: 0, z: d.z }); d.y = R(-120, 0); d.x = Math.random() * (e.w + 60); d.end = R(.72, 1); }
        c.globalAlpha = .14 + .3 * d.z; c.lineWidth = .7 + d.z; c.beginPath(); c.moveTo(d.x, d.y); c.lineTo(d.x + 2.4 * d.z, d.y - 13 - 17 * d.z); c.stroke();
      }
      for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i]; r.a += dt * 1.5; if (r.a >= 1) { rings.splice(i, 1); continue; } c.globalAlpha = (1 - r.a) * .5; c.lineWidth = 1.2; c.beginPath(); c.ellipse(r.x, r.y, 3 + r.a * 17 * r.z, 1 + r.a * 5 * r.z, 0, 0, TAU); c.stroke(); }
    };
  },
  // Fireflies that wander and blink.
  fireflies(e) {
    const f = some(area(e, 26000, 20, 54), () => ({ x: Math.random() * e.w, y: Math.random() * e.h, a: R(0, TAU), p: R(0, TAU), v: R(12, 34), s: R(.5, 1.3) }));
    return (c, e, dt) => { for (const o of f) {
      o.a += R(-3, 3) * dt; o.x = wrap(o.x + Math.cos(o.a) * o.v * dt + 40, e.w + 80) - 40; o.y = wrap(o.y + Math.sin(o.a) * o.v * .7 * dt + 40, e.h + 80) - 40;
      const on = Math.max(0, Math.sin(e.t * o.s + o.p)) ** 1.5; blob(c, '#ffe27a', o.x, o.y, 26, .1 + .55 * on); c.globalAlpha = .3 + .7 * on; c.fillStyle = '#fff3b8'; c.beginPath(); c.arc(o.x, o.y, 1.8, 0, TAU); c.fill();
    } };
  },
  // A little solar system.
  planets() {
    const P = [['#d8c3a5', 4, .085, 1.6], ['#ffb27a', 7, .13, 1.15], ['#86ccff', 8, .185, .9], ['#ff7a6b', 6, .24, .72], ['#ffd95a', 17, .335, .42], ['#e9d8a6', 14, .43, .3], ['#9ff0e0', 10, .52, .21], ['#7f9bff', 10, .6, .16]].map(p => [...p, R(0, TAU)]);
    const stars = some(130, () => ({ x: Math.random(), y: Math.random(), p: R(0, TAU) }));
    return (c, e) => {
      const X = e.w / 2 + e.ox * 40, Y = e.h / 2 + e.oy * 40, m = Math.max(e.w, e.h) * .85, tilt = .42;
      c.fillStyle = '#fff'; for (const s of stars) { c.globalAlpha = .28 + .25 * Math.sin(e.t * 1.5 + s.p); c.fillRect(s.x * e.w, s.y * e.h, 1.8, 1.8); }
      blob(c, '#ffd95a', X, Y, 90 + 5 * Math.sin(e.t * 2), .75);
      P.forEach(([color, r, d, v, p], i) => {
        const a = p + e.t * v * .45, x = X + Math.cos(a) * d * m, y = Y + Math.sin(a) * d * m * tilt, k = 1 + .25 * Math.sin(a);
        c.globalAlpha = .16; c.strokeStyle = '#fff'; c.lineWidth = 1; c.beginPath(); c.ellipse(X, Y, d * m, d * m * tilt, 0, 0, TAU); c.stroke();
        c.globalAlpha = .85; c.fillStyle = color; c.beginPath(); c.arc(x, y, r * k, 0, TAU); c.fill();
        if (i === 5) { c.strokeStyle = color; c.lineWidth = 2.5; c.beginPath(); c.ellipse(x, y, r * k * 1.9, r * k * .6, -.3, 0, TAU); c.stroke(); }
      });
    };
  },
  // Rolling waves.
  waves() {
    return (c, e) => { for (let i = 0; i < 6; i++) {
      const y0 = e.h * (.42 + i * .1), v = (i % 2 ? -1 : 1) * (.25 + i * .06);
      const at = x => y0 + Math.sin(x * .0052 + e.t * v * 2 + i) * 26 + Math.sin(x * .011 - e.t * v * 3 + i * 2) * 11 + e.oy * 12 * i, top = new Path2D(); let first = true; for (let x = -16; x <= e.w + 16; x += 16) { const y = at(x); first ? top.moveTo(x, y) : top.lineTo(x, y); first = false; }
      const body = new Path2D(top); body.lineTo(e.w + 16, e.h); body.lineTo(-16, e.h);
      c.fillStyle = c.strokeStyle = i % 3 === 1 ? '#86ccff' : e.accent; c.globalAlpha = .07; c.fill(body); c.globalAlpha = .35; c.lineWidth = 1.6; c.stroke(top);
    } };
  },
  // Fireworks going off by themselves.
  fireworks() {
    const bits = [], ups = []; let next = 0;
    return (c, e, dt) => {
      if (e.t > next) { next = e.t + R(.2, .75); ups.push({ x: R(.12, .88) * e.w, y: e.h, to: R(.14, .5) * e.h, c: any(['#ffd95a', '#ff9ab3', '#86ccff', '#93eaae', '#cdb4ff', '#ffb27a']) }); }
      for (let i = ups.length - 1; i >= 0; i--) { const u = ups[i]; u.y -= e.h * .65 * dt; c.globalAlpha = .8; c.strokeStyle = u.c; c.lineWidth = 2; c.beginPath(); c.moveTo(u.x, u.y); c.lineTo(u.x, u.y + 16); c.stroke(); if (u.y <= u.to) { ups.splice(i, 1); const n = R(34, 60) | 0, s = R(90, 190); for (let k = 0; k < n; k++) { const a = k / n * TAU, v = s * R(.55, 1); bits.push({ x: u.x, y: u.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a: 0, l: R(1.2, 2.1), c: u.c }); } } }
      c.lineWidth = 2; c.lineCap = 'round'; const drag = Math.exp(-1.3 * dt);
      for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.a += dt; if (b.a > b.l) { bits[i] = bits.at(-1); bits.pop(); continue; } b.vx *= drag; b.vy = b.vy * drag + 55 * dt; const x = b.x, y = b.y; b.x += b.vx * dt; b.y += b.vy * dt; c.globalAlpha = (1 - b.a / b.l) * .8; c.strokeStyle = b.c; c.beginPath(); c.moveTo(x, y); c.lineTo(b.x + b.vx * .035, b.y + b.vy * .035); c.stroke(); }
    };
  },
};

export function startBackground(cv) {
  const c = cv.getContext('2d'), e = { w: 0, h: 0, t: 0, ox: 0, oy: 0, px: -999, py: -999, accent: '#ffd95a' };
  let last = 0, mx = 0, my = 0, name = '', draw = null, still = false, sharp = 1.5, cost = 0, gap = 33, swap = 0;
  const all = Object.keys(SCENES);
  const wanted = () => prefs.bg === 'none' ? '' : prefs.bg === 'mix' ? (all.includes(name) && e.t < swap ? name : (swap = e.t + 45, any(all.filter(n => n !== name)))) : all.includes(prefs.bg) ? prefs.bg : 'doodles';
  const paint = dt => {
    c.globalAlpha = 1; c.clearRect(0, 0, e.w, e.h); if (!draw) return;
    e.t += dt; e.ox += (mx - e.ox) * .06; e.oy += (my - e.oy) * .06; c.save(); draw(c, e, dt); c.restore();
  };
  const build = () => { draw = name ? SCENES[name](e) : null; if (draw && name !== 'doodles') for (let i = 0; i < 40; i++) paint(.05); paint(0); }; // run it for a moment so it doesn't start empty
  const size = () => {
    const d = Math.min(devicePixelRatio || 1, sharp), grew = e.w !== innerWidth || Math.abs(e.h - innerHeight) > 120; // phone address bars change the height a little all the time
    e.w = innerWidth; e.h = innerHeight; cv.width = e.w * d; cv.height = e.h * d; c.setTransform(d, 0, 0, d, 0, 0); if (grew) build(); else paint(0);
  };
  const loop = now => {
    requestAnimationFrame(loop);
    if (now - last < 32 || document.body.dataset.tab === 'main') return; // Main has its own scene
    const took = now - last, dt = Math.min(.1, took / 1000), n = wanted(); last = now;
    if (took < 400) gap += (took - gap) * .06; // longer gaps are just a hidden tab waking up
    if (n !== name) { name = n; cv.dataset.scene = n; build(); }
    still = !prefs.bg && calm.matches; // the device asks for less motion and no background was picked
    if (still || !draw) return;
    if (Math.floor(e.t) !== Math.floor(e.t + dt)) e.accent = getComputedStyle(document.body).getPropertyValue('--accent').trim() || e.accent;
    const t0 = performance.now(); paint(dt); cost += (performance.now() - t0 - cost) * .05;
    if ((cost > 11 || gap > 55) && sharp > .4) { sharp = sharp > 1 ? 1 : sharp > .6 ? .6 : .4; cost = 0; gap = 33; size(); } // slow computer: draw fewer pixels rather than stop
  };
  addEventListener('resize', size);
  addEventListener('pointermove', p => { e.px = p.clientX; e.py = p.clientY; mx = p.clientX / e.w - .5; my = p.clientY / e.h - .5; }, { passive: true });
  name = wanted(); cv.dataset.scene = name; size(); requestAnimationFrame(loop);
}
