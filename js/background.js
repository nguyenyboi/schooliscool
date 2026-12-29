// Chalk doodles that draw themselves, drift, and get wiped off the board again.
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

export const background = { paused: false };
export function startBackground(cv) {
  const c = cv.getContext('2d');
  let w, h, items = [], last = 0, mx = 0, my = 0, ox = 0, oy = 0;
  const spawn = age => ({ s: SHAPES[Math.random() * SHAPES.length | 0], x: Math.random(), y: Math.random(), k: R(.7, 2), r: R(-.5, .5), vr: R(-.04, .04), vx: R(-.006, .006), vy: R(-.012, -.003), c: COLORS[Math.random() * COLORS.length | 0], age, life: R(14, 30), a: R(.16, .4) });
  const size = () => {
    const d = Math.min(devicePixelRatio || 1, 1.5);
    w = innerWidth; h = innerHeight; cv.width = w * d; cv.height = h * d; c.setTransform(d, 0, 0, d, 0, 0);
    const n = Math.round(Math.min(34, Math.max(12, w * h / 42000)));
    while (items.length < n) items.push(spawn(R(0, 14)));
    items.length = n; draw(0);
  };
  const draw = dt => {
    c.clearRect(0, 0, w, h); c.lineCap = c.lineJoin = 'round';
    ox += (mx - ox) * .06; oy += (my - oy) * .06;
    items.forEach((o, i) => {
      o.age += dt; if (o.age > o.life) o = items[i] = spawn(0);
      o.x += o.vx * dt; o.y += o.vy * dt; o.r += o.vr * dt;
      const drawn = Math.min(1, o.age / 3), fade = Math.min(1, (o.life - o.age) / 3);
      c.save(); c.translate(o.x * w + ox * o.k * 16, o.y * h + oy * o.k * 16); c.rotate(o.r); c.scale(o.k, o.k);
      c.strokeStyle = o.c; c.setLineDash([o.s.len * drawn, o.s.len * 2]);
      c.globalAlpha = o.a * fade; c.lineWidth = 2.2; c.stroke(o.s.path);
      c.translate(.9, .7); c.globalAlpha = o.a * fade * .4; c.lineWidth = 3.4; c.stroke(o.s.path);
      c.restore();
    });
  };
  const loop = now => {
    requestAnimationFrame(loop);
    if (background.paused || !prefs.doodles || calm.matches || now - last < 32) return;
    draw(Math.min(.1, (now - last) / 1000)); last = now;
  };
  addEventListener('resize', size);
  addEventListener('pointermove', e => { mx = e.clientX / w - .5; my = e.clientY / h - .5; }, { passive: true });
  size(); requestAnimationFrame(loop);
}
