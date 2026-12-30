// The art for the Main tab: one entry per season. season.js handles the movement, snow piles and dragging.
// back(c, e) paints the still picture; live(c, e, t) paints whatever moves behind the balls.
// e has w, h, s (scale), gy (ground line), base(x) (ground height), pond [left, right], who (where the character stands).
// For the frozen pond: deep (its depth), low (how much water has splashed out, 0 to 1), ice (times it was hit), cracks, edges(depth).
const TAU = Math.PI * 2;
const seeded = n => () => (n = Math.imul(n ^ n >>> 15, 2246822519) + 0x9e3779b9 | 0, ((n ^ n >>> 13) >>> 0) / 4294967296);
const grad = (c, y0, y1, ...stops) => { const g = c.createLinearGradient(0, y0, 0, y1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };
const orb = (c, x, y, r, ...stops) => { const g = c.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };
const dot = (c, x, y, r, fill) => { c.fillStyle = fill; c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.fill(); };
const oval = (c, x, y, a, b, fill, turn = 0) => { c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, a, b, turn, 0, TAU); c.fill(); };
const poly = (c, fill, ...p) => { c.fillStyle = fill; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
const line = (c, color, w, ...p) => { c.strokeStyle = color; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
const at = (c, x, y, s, turn, f) => { c.save(); c.translate(x, y); c.rotate(turn); c.scale(s, s); f(c); c.restore(); };

const hills = (c, e, y, tall, color, seed, rough = 1) => {
  const r = seeded(seed), a = r() * 9, b = r() * 9; c.fillStyle = color; c.beginPath(); c.moveTo(0, e.h);
  for (let x = 0; x <= e.w + 8; x += 8) c.lineTo(x, y - tall * (.5 + .32 * Math.sin(x / (210 * e.s) + a) + .18 * rough * Math.sin(x / (83 * e.s) + b)));
  c.lineTo(e.w + 8, e.h); c.fill();
};
const cloud = (c, x, y, s, color) => { c.fillStyle = color; c.beginPath(); for (const [a, b, r] of [[-46, 4, 20], [-20, -10, 28], [16, -14, 32], [46, 2, 22], [0, 6, 26]]) { c.moveTo((x + a * s) + r * s, y + b * s); c.arc(x + a * s, y + b * s, r * s, 0, TAU); } c.fill(); };
const ground = (c, e, ...colors) => { c.fillStyle = grad(c, e.gy - 20 * e.s, e.h, ...colors); c.beginPath(); c.moveTo(0, e.h); for (let x = 0; x <= e.w + 4; x += 4) c.lineTo(x, e.base(x)); c.lineTo(e.w + 4, e.h); c.fill(); };
// The pond, seen from the side: a bowl cut into the ground.
const bowl = (c, e) => { const [a, b] = e.pond, d = e.deep, w = b - a; c.beginPath(); c.moveTo(a, e.gy); c.bezierCurveTo(a + w * .06, e.gy + d * .8, a + w * .2, e.gy + d, a + w * .5, e.gy + d); c.bezierCurveTo(a + w * .8, e.gy + d, a + w * .94, e.gy + d * .8, b, e.gy); c.closePath(); return d; };
const water = (c, e, top, bottom, rim) => { const d = bowl(c, e); c.lineWidth = 8 * e.s; c.strokeStyle = rim; c.stroke(); c.fillStyle = grad(c, e.gy, e.gy + d, top, bottom); c.fill(); return d; };
const fish = (c, x, y, s, way, color, t) => at(c, x, y, s, 0, () => { c.scale(way, 1); const w = Math.sin(t * 5 + x) * 3; poly(c, color, -9, 0, -19, -7 + w, -16, w, -19, 7 + w); oval(c, 0, 0, 12, 6.5, color); dot(c, 6, -1.5, 1.4, '#10212c'); });
const swim = (c, e, t, colors, speed) => { const [a, b] = e.pond, w = b - a, left = 1 - e.low; colors.forEach((k, i) => { const p = t * speed * (1 + i * .23) + i * 2.1; fish(c, a + w * (.5 + .27 * Math.sqrt(left) * Math.sin(p)), e.gy + e.deep * e.low + (34 + i * 13) * e.s * left + 5 * e.s * e.low, .85 * e.s, Math.cos(p) > 0 ? 1 : -1, k, t); }); };
const ripples = (c, e, t, color) => { const [a, b] = e.pond, w = b - a; c.strokeStyle = color; c.lineWidth = 2 * e.s; c.beginPath(); for (let x = a + 3; x <= b - 3; x += 5) c.lineTo(x, e.gy + 1 + Math.sin(x / (15 * e.s) + t * 1.6) * 1.8 * e.s * Math.min(1, (x - a) / 30, (b - x) / 30)); c.stroke(); c.globalAlpha = .4; for (let i = 0; i < 4; i++) { const x = a + w * (.2 + .17 * i) + Math.sin(t * .5 + i) * 8; line(c, color, 2 * e.s, x, e.gy + (10 + i % 2 * 8) * e.s, x + w * .08, e.gy + (10 + i % 2 * 8) * e.s); } c.globalAlpha = 1; };

const pine = (c, x, y, s, dark, snow) => {
  c.fillStyle = '#3b2a26'; c.fillRect(x - 5 * s, y - 16 * s, 10 * s, 14 * s);
  for (let i = 0; i < 4; i++) { const w = (50 - i * 10) * s, b = y - (12 + i * 28) * s, t = b - 46 * s; poly(c, dark, x - w, b, x, t, x + w, b, x + w * .45, b - 5 * s, x, b + 2 * s, x - w * .45, b - 5 * s); if (snow) poly(c, snow, x, t, x - w * .62, b - 17 * s, x - w * .32, b - 20 * s, x - w * .12, b - 13 * s, x + w * .14, b - 21 * s, x + w * .36, b - 15 * s, x + w * .5, b - 22 * s); }
};
const leafy = (c, x, y, s, trunk, colors, seed) => {
  line(c, trunk, 17 * s, x, y + 6 * s, x - 3 * s, y - 80 * s); line(c, trunk, 8 * s, x - 2 * s, y - 62 * s, x - 38 * s, y - 112 * s); line(c, trunk, 8 * s, x - 2 * s, y - 70 * s, x + 36 * s, y - 118 * s);
  const r = seeded(seed); for (let i = 0; i < 64; i++) { const a = r() * TAU, d = Math.sqrt(r()), k = colors[Math.min(colors.length - 1, (d * .5 + (Math.sin(a) + 1) * .28) * -colors.length + colors.length | 0)]; dot(c, x + Math.cos(a) * d * 74 * s, y - 142 * s + Math.sin(a) * d * 52 * s, (13 + r() * 13) * s, k); }
};
// The frozen pond. Every slam adds cracks and lowers the water; the third one breaks the ice into floating pieces.
const ice = (c, e, t) => {
  const s = e.s, top = e.gy + e.deep * e.low, [a, b] = e.edges(e.deep * e.low), w = b - a, thick = 16 * s, skin = (y = top) => grad(c, y - 2, y + thick, '#f2fbff', '#b5def5cc', '#8fcbee66');
  if (e.low) { c.save(); bowl(c, e); c.clip(); c.fillStyle = grad(c, e.gy, e.gy + e.deep, '#c3d6ee', '#7f9fcb', '#4a6c9d'); c.fillRect(e.pond[0], e.gy - 2, e.pond[1] - e.pond[0], top - e.gy + 2); c.restore(); }
  swim(c, e, t, ['#ff9d5c', '#ffd36e', '#e7f1ff'], .16);
  if (e.ice >= 3) {
    c.strokeStyle = '#dff4ff'; c.lineWidth = 2.4 * s; c.beginPath(); for (let x = a; x <= b; x += 5) c.lineTo(x, top + Math.sin(x / (15 * s) + t * 2) * 2 * s); c.stroke();
    for (let i = 0; i < 6; i++) { const k = w / 6, x = a + k * (i + .5) + Math.sin(t * .4 + i * 2) * 3 * s, h = k * (.3 + .1 * Math.sin(i * 5)), y = top + Math.sin(t * 1.7 + i * 1.9) * 2.4 * s; at(c, x, y, 1, Math.sin(t * 1.3 + i * 2.3) * .07 + (i % 2 ? .05 : -.05), () => { poly(c, skin(0), -h, -5 * s, h * .92, -6 * s, h, 4 * s, h * .6, thick * .8, -h * .7, thick * .7); line(c, '#fff', 2.2 * s, -h, -5 * s, h * .92, -6 * s); }); }
    return;
  }
  poly(c, skin(), a - 3, top - 2, b + 3, top - 2, b - w * .025, top + thick, a + w * .025, top + thick); line(c, '#ffffff', 2.4 * s, a, top - 1, b, top - 1);
  for (const [x, y] of [[.3, .05], [.7, -.04]]) line(c, '#ffffffaa', 1.4 * s, a + w * x, top, a + w * (x + y * .7), top + thick * .5, a + w * (x + y * .3), top + thick * .9);
  for (const k of e.cracks) for (const ray of k.rays) { const p = [a + w * k.x, top - 1]; for (const [dx, dy] of ray) { const x = p.at(-2) + dx * s; if (x < a + 4 || x > b - 4) break; p.push(x, top + dy * thick); } line(c, '#1f5f94', 3 * s, ...p); line(c, '#ffffff', 1.3 * s, ...p.map((v, i) => i % 2 ? v - 1.2 * s : v)); }
  const g = (t * .12 % 1.4) * w; if (g < w * .9 && !e.ice) { c.globalAlpha = .7; line(c, '#fff', 2 * s, a + g + 6, top + 4 * s, a + g + w * .07, top + 4 * s); c.globalAlpha = 1; }
};
export const flower = (c, x, y, r, color, mid = '#ffd84d', turn = 0) => { for (let i = 0; i < 5; i++) { const a = turn + i * TAU / 5; dot(c, x + Math.cos(a) * r * .58, y + Math.sin(a) * r * .58, r * .47, color); } dot(c, x, y, r * .34, mid); };
export const maple = (c, r, color) => { c.fillStyle = color; c.beginPath(); for (let i = 0; i < 11; i++) { const a = -Math.PI / 2 + (i - 5) * .5, d = r * (i % 2 ? 1 : .56); c.lineTo(Math.cos(a) * d, Math.sin(a) * d); } c.lineTo(0, r * .35); c.closePath(); c.fill(); line(c, color, r * .13, 0, 0, 0, r * .95); };
const PETALS = ['#ff8fb8', '#ffffff', '#ffb1d0', '#c9a2ff', '#ffd2e2'], LEAVES = ['#e4572e', '#f2a541', '#c8361f', '#f7c948', '#a63d1c'];

// ---- winter clothes, also worn by the snowmen you build ----
const beanie = (c, r) => { c.fillStyle = '#d7354a'; c.beginPath(); c.moveTo(-r * .86, 0); c.bezierCurveTo(-r * .86, -r * 1.12, r * .86, -r * 1.12, r * .86, 0); c.fill(); for (const k of [-.45, 0, .45]) line(c, '#b3233a', r * .07, k * r, -r * .1, k * r * .55, -r * .72); c.fillStyle = '#fff'; c.beginPath(); c.roundRect(-r, -r * .16, r * 2, r * .36, r * .17); c.fill(); dot(c, 0, -r * .92, r * .27, '#fff'); };
const topHat = (c, r) => { c.fillStyle = '#1b2233'; c.beginPath(); c.roundRect(-r * .62, -r * 1.1, r * 1.24, r * 1.14, r * .1); c.fill(); c.fillStyle = '#d7354a'; c.fillRect(-r * .62, -r * .32, r * 1.24, r * .24); c.fillStyle = '#1b2233'; c.beginPath(); c.roundRect(-r * 1.02, -r * .1, r * 2.04, r * .2, r * .1); c.fill(); };
const snowFace = (c, r) => { dot(c, -r * .33, -r * .2, r * .11, '#1b2233'); dot(c, r * .33, -r * .2, r * .11, '#1b2233'); poly(c, '#ff8a2b', -r * .05, -r * .06, r * .72, r * .1, -r * .05, r * .17); for (let i = -2; i <= 2; i++) dot(c, i * r * .17, r * .48 - i * i * r * .035, r * .058, '#1b2233'); };
const snowOrb = (c, r) => dot(c, 0, 0, r, orb(c, 0, 0, r, '#ffffff', '#f1f7ff', '#b9d0ec'));
export function dress(c, balls, t) { // [bottom, middle, head]
  const [, m, h] = balls, w = Math.sin(t * 2.2) * .12;
  at(c, m.x, m.y, 1, 0, () => { for (const k of [-1, 1]) { const a = k * (1 + w), x = k * m.r * .85; line(c, '#5b3a2a', Math.max(2.5, m.r * .1), x, 0, x + k * m.r * .9, -m.r * .55 - a * k * m.r * .2, x + k * m.r * 1.25, -m.r * 1.0 - a * k * m.r * .2); } for (const y of [-.25, .15, .55]) dot(c, 0, y * m.r, m.r * .08, '#1b2233'); });
  line(c, '#2e9d6b', h.r * .3, h.x - h.r * .72, h.y + h.r * .72, h.x, h.y + h.r * .94, h.x + h.r * .72, h.y + h.r * .72); line(c, '#2e9d6b', h.r * .27, h.x + h.r * .45, h.y + h.r * .85, h.x + h.r * .6, h.y + h.r * 1.7);
  at(c, h.x, h.y, 1, 0, () => snowFace(c, h.r)); at(c, h.x, h.y - h.r * .74, 1, -.08, () => topHat(c, h.r * .78));
}

export const SEASONS = {
  winter: {
    name: 'Winter', make: 'Make a snowball', tap: 'snowball',
    hint: 'Hold the snow to scoop up a snowball, then roll it bigger. Stack three for a snowman, drop one from high up to smash it, or slam the pond to crack the ice.',
    lines: ['Let it snow.', 'Stay frosty.', 'Snow day energy.', 'Chill. You have time.', "There's snow place like this.", 'Cocoa first, homework second.', 'Brrr-illiant day to play.', 'Cold outside. Cozy in here.', 'Too cool for school? Nope.', 'Bundle up and play on.'],
    back(c, e) {
      c.fillStyle = grad(c, 0, e.gy, '#0d1b3d', '#23427d', '#5f86c0', '#c4d6ef'); c.fillRect(0, 0, e.w, e.h); const r = seeded(7), s = e.s;
      for (let i = 0; i < 90; i++) { c.globalAlpha = .25 + r() * .6; dot(c, r() * e.w, r() * r() * e.gy * .75, .6 + r() * 1.1, '#fff'); } c.globalAlpha = 1;
      const mx = e.w * .94, my = e.top + 62 * s; c.fillStyle = c.createRadialGradient(mx, my, 0, mx, my, 150 * s); c.fillStyle.addColorStop(0, '#fff8'); c.fillStyle.addColorStop(1, '#fff0'); c.fillRect(0, 0, e.w, e.gy); dot(c, mx, my, 34 * s, '#f6f3e4'); dot(c, mx - 10 * s, my - 6 * s, 6 * s, '#dfdccb'); dot(c, mx + 11 * s, my + 9 * s, 8 * s, '#e4e1d0');
      for (let i = -1; i < e.w / (190 * s) + 1; i++) { const x = (i * 190 + r() * 80) * s, t = (130 + r() * 90) * s, w = (150 + r() * 60) * s, y = e.gy - t - 20 * s; poly(c, '#6f8fc4', x - w, e.gy, x, y, x + w, e.gy); poly(c, '#eef5ff', x, y, x - w * .3, y + t * .36, x - w * .13, y + t * .28, x, y + t * .42, x + w * .12, y + t * .3, x + w * .3, y + t * .38); }
      hills(c, e, e.gy + 8 * s, 74 * s, '#a9c3e6', 3); for (let x = 20 * s; x < e.w; x += (46 + r() * 74) * s) pine(c, x, e.gy - (6 + r() * 14) * s, (.42 + r() * .2) * s, '#3d6385', '#dfeafa');
      hills(c, e, e.gy + 14 * s, 26 * s, '#cfdff3', 5); ground(c, e, '#f7fbff', '#cfe0f4', '#8fb0d8');
      pine(c, e.w * .965, e.base(e.w * .965) + 4, 1.25 * s, '#1f4a4c', '#f4f9ff'); pine(c, e.w * .025, e.base(e.w * .025) + 4, 1.05 * s, '#1f4a4c', '#f4f9ff');
      water(c, e, '#5aa7d6', '#123a66', '#a9c6e6');
    },
    live(c, e, t) {
      const s = e.s; ice(c, e, t);
      const x = e.who, y = e.base(x) - 5 * s, hop = e.wave > 0 ? Math.abs(Math.sin(e.wave * 7)) * 12 * s : 0, balls = [[36, 26], [27, 74], [20, 112]].map(([r, up]) => ({ x: x + Math.sin(t * 1.1) * up * .012 * s, y: y - (up * s) - hop, r: r * s }));
      oval(c, x, y + 5 * s, 40 * s, 6 * s, '#6d8fbd55'); for (const o of balls) at(c, o.x, o.y, 1, 0, () => snowOrb(c, o.r)); dress(c, balls, e.wave > 0 ? t * 5 : t);
    },
    ball(c, r, a) { snowOrb(c, r); c.rotate(a); c.globalAlpha = .55; for (const [x, y, k] of [[-.4, .3, .16], [.42, .18, .11], [.05, -.52, .13], [-.12, .66, .08], [.5, -.42, .08], [-.6, -.25, .08]]) dot(c, x * r, y * r, k * r, '#b7cfeb'); c.globalAlpha = 1; },
    fill: ['#ffffff', '#bfe6ff', '#5fb0ea', '#3a7fce'], edge: '#0e2856', shine: '#ffffff',
    hat: (c, r) => beanie(c, r), round: (c, r) => { snowOrb(c, r); snowFace(c, r); at(c, 0, -r * .72, 1, .1, () => topHat(c, r * .72)); },
    trim(c, w, s, r) { for (let i = 0; i < 26; i++) { const p = w.under[r() * w.under.length | 0]; if (!p) return; const n = (7 + r() * 17) * s, k = (2 + r() * 2.2) * s; c.fillStyle = grad(c, p[1], p[1] + n, '#ffffff', '#9fd6f8cc'); c.beginPath(); c.moveTo(p[0] - k, p[1] - 3); c.lineTo(p[0] + k, p[1] - 3); c.lineTo(p[0], p[1] + n); c.fill(); } },
  },

  spring: {
    name: 'Spring', make: 'Plant a flower', tap: 'flower',
    hint: 'Tap the grass to plant flowers. Drag, throw or nudge the ball. Swipe through the petals to scatter them.',
    lines: ['Hello, sunshine.', 'Bloom where you play.', 'Fresh season, fresh start.', 'Spring into something fun.', 'Growing a little every day.', 'April showers, high scores.', 'Un-be-leaf-able day to play.', 'Bee yourself.', 'Everything is waking up.', "Pollen's here. Bless you."],
    back(c, e) {
      const s = e.s, r = seeded(12); c.fillStyle = grad(c, 0, e.gy, '#7fc8ef', '#bfe7f7', '#fdeef4'); c.fillRect(0, 0, e.w, e.h);
      const x = e.w * .94, y = e.top + 60 * s; dot(c, x, y, 58 * s, '#fff6c455'); dot(c, x, y, 36 * s, '#fff0a0'); [[.12, .1, .9], [.42, .03, .7], [.66, .2, 1.05]].forEach(([a, b, k]) => cloud(c, e.w * a, e.top + 20 * s + e.gy * b, k * s, '#ffffffd9'));
      c.lineWidth = 9 * s; ['#ff9aa8', '#ffc58a', '#fff0a0', '#a8e6b0', '#a5cdf8', '#cdb4f5'].forEach((k, i) => { c.globalAlpha = .4; c.strokeStyle = k; c.beginPath(); c.arc(e.w * .5, e.gy + 40 * s, Math.min(e.w * .56, e.gy * .84) - i * 9 * s, Math.PI, TAU); c.stroke(); }); c.globalAlpha = 1;
      hills(c, e, e.gy + 4 * s, 120 * s, '#a6d9a0', 4); hills(c, e, e.gy + 8 * s, 66 * s, '#7fc77e', 9); for (let x = 10; x < e.w; x += (60 + r() * 90) * s) dot(c, x, e.gy - (18 + r() * 8) * s, (12 + r() * 13) * s, r() < .5 ? '#5fb068' : '#f3a9c6');
      leafy(c, e.w * .955, e.base(e.w * .955), 1.1 * s, '#7a4a3a', ['#ffe3ee', '#ffc1d8', '#ff9cc2', '#ef7fae'], 5); leafy(c, e.w * .035, e.base(e.w * .035), .85 * s, '#7a4a3a', ['#ffe3ee', '#ffc1d8', '#ff9cc2', '#ef7fae'], 8);
      ground(c, e, '#6cc261', '#46a352', '#2b6f45'); for (let x = 0; x < e.w; x += 6) if (x < e.pond[0] - 4 || x > e.pond[1] + 4) { const y = e.base(x), k = (4 + r() * 9) * s; line(c, r() < .5 ? '#83d56f' : '#57b257', 1.8 * s, x, y + 3, x + (r() - .5) * 6 * s, y - k); }
      water(c, e, '#6fd0e4', '#1f6d91', '#8b6b48');
    },
    live(c, e, t) {
      swim(c, e, t, ['#ff8a5c', '#ffd36e', '#ffffff'], .3); ripples(c, e, t, '#e8fbff'); const [a, b] = e.pond, s = e.s, w = b - a;
      for (const k of [.16, .84]) { oval(c, a + w * k, e.gy + 1, 17 * s, 4.5 * s, '#3f9b54'); flower(c, a + w * k, e.gy - 5 * s, 7 * s, '#ffb6d6'); }
      const way = Math.cos(t * .22) > 0 ? 1 : -1, dx = a + w * (.5 + .24 * Math.sin(t * .22)); // duck family
      const duck = (x, k, body, head) => at(c, x, e.gy - 6 * k * s + Math.sin(t * 2 + x / 30) * 1.5, k * s, 0, () => { c.scale(way, 1); oval(c, 0, 0, 20, 11, body); poly(c, body, -15, -4, -28, -12, -14, 5); dot(c, 15, -15, 9, head); poly(c, '#ff9b2e', 22, -17, 33, -13, 22, -10); dot(c, 18, -17, 1.7, '#1d2b22'); oval(c, -3, -2, 11, 6, '#0001'); });
      duck(dx, 1, '#fffdf4', '#fffdf4'); duck(dx - way * 42 * s, .55, '#ffe066', '#ffe066'); duck(dx - way * 66 * s, .5, '#ffe066', '#ffe066');
      const x = e.who, hop = (e.wave > 0 ? Math.abs(Math.sin(e.wave * 7)) * 26 : Math.max(0, Math.sin(t * 1.3)) ** 8 * 10) * s; // bunny
      oval(c, x, e.base(x) + 1, 26 * s, 4 * s, '#1f5a3355'); at(c, x, e.base(x) - hop, 1.15 * s, 0, () => { const f = '#f6efe8', q = Math.sin(t * 3) * .06; dot(c, -22, -14, 7, '#fff'); oval(c, 0, -18, 23, 19, f); oval(c, -10, -3, 13, 5, f); oval(c, 13, -3, 10, 4.5, f); for (const k of [-.25 - q, .16 + q]) at(c, 14, -48, 1, k, () => { oval(c, 0, -14, 5.5, 18, f); oval(c, 0, -14, 2.6, 13, '#ffb8c9'); }); dot(c, 14, -40, 14.5, f); dot(c, 19, -43, 2.3, '#2b2320'); dot(c, 27, -38, 2.3, '#ff8fa8'); });
      const fly = (k, color) => { const x = e.w * (.5 + .4 * Math.sin(t * .13 * k + k * 3)), y = e.gy * .62 + Math.sin(t * .9 + k * 2) * 40 * s, f = Math.abs(Math.sin(t * 9 + k)) * .8 + .2; at(c, x, y, s, Math.sin(t + k) * .3, () => { for (const q of [-1, 1]) { oval(c, q * 7 * f, -4, 7 * f, 8, color, q * .4); oval(c, q * 5 * f, 6, 5 * f, 5, color, q * -.4); } line(c, '#3b2a4a', 2, 0, -7, 0, 8); }); }; fly(1, '#ff9d3c'); fly(1.7, '#a98bff'); fly(2.3, '#fff27a');
    },
    ball(c, r, a) { dot(c, 0, 0, r, orb(c, 0, 0, r, '#ffffff', '#f7f7f7', '#c4ccd2')); c.save(); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.clip(); c.rotate(a); const p = (x, y, k) => { c.fillStyle = '#26323a'; c.beginPath(); for (let i = 0; i < 5; i++) c.lineTo(x + Math.cos(i * TAU / 5 - 1.57) * k, y + Math.sin(i * TAU / 5 - 1.57) * k); c.fill(); }; p(0, 0, r * .36); for (let i = 0; i < 5; i++) { const q = i * TAU / 5 - 1.57; line(c, '#26323a', r * .05, Math.cos(q) * r * .36, Math.sin(q) * r * .36, Math.cos(q) * r * .7, Math.sin(q) * r * .7); p(Math.cos(q) * r * .97, Math.sin(q) * r * .97, r * .32); } c.restore(); },
    fill: ['#fff5b8', '#ffb3d1', '#ff7fb0', '#d9558f'], edge: '#4a1f47', shine: '#ffffff', bits: PETALS,
    bit: (c, r, k) => oval(c, 0, 0, r, r * .55, k),
    hat: (c, r) => { for (let i = -2; i <= 2; i++) flower(c, i * r * .42, Math.abs(i) * r * .13, r * .32, ['#ffffff', '#c9a2ff', '#ffe066', '#ffffff', '#8fd3ff'][i + 2], '#ffb52e', i); for (const k of [-1, 1]) oval(c, k * r * 1.1, r * .32, r * .24, r * .1, '#3f9b54', k * .6); },
    round: (c, r) => { for (let i = 0; i < 10; i++) at(c, 0, 0, 1, i * TAU / 10, () => oval(c, 0, -r * .72, r * .27, r * .42, i % 2 ? '#fff' : '#fff3f8')); dot(c, 0, 0, r * .5, orb(c, 0, 0, r * .5, '#ffe681', '#ffc62e', '#e89a12')); dot(c, -r * .15, -r * .06, r * .06, '#5b3510'); dot(c, r * .15, -r * .06, r * .06, '#5b3510'); c.strokeStyle = '#5b3510'; c.lineWidth = r * .05; c.lineCap = 'round'; c.beginPath(); c.arc(0, r * .02, r * .19, .4, 2.74); c.stroke(); },
    trim(c, w, s, r) { for (let i = 0; i < 24; i++) { const p = w.over[r() * w.over.length | 0]; if (!p) return; oval(c, p[0] + 7 * s, p[1] + 2 * s, 7 * s, 3.4 * s, '#4fae5c', .5); flower(c, p[0], p[1], (6 + r() * 5) * s, PETALS[r() * PETALS.length | 0], '#ffd84d', r() * 6); } },
  },

  summer: {
    name: 'Summer', make: 'Build a sandcastle', tap: 'castle',
    hint: 'Tap the sand to build sandcastles. Throw the beach ball around, and try floating it on the water.',
    lines: ["School's out. Games are in.", 'Sun, sand, high scores.', 'Stay cool out there.', 'Sunscreen first.', 'Life is better in flip-flops.', 'Shore thing.', 'Seas the day.', 'Ice cream counts as lunch.', 'Long days, no homework.', 'Hot streak season.'],
    back(c, e) {
      const s = e.s, r = seeded(31); c.fillStyle = grad(c, 0, e.gy, '#2fa9e0', '#7fd3f0', '#ffe9bd'); c.fillRect(0, 0, e.w, e.h);
      const x = e.w * .94, y = e.top + 64 * s; for (let i = 0; i < 14; i++) at(c, x, y, s, i * TAU / 14, () => poly(c, '#ffe58a99', -7, -50, 0, -78, 7, -50)); dot(c, x, y, 42 * s, '#ffe15c'); cloud(c, e.w * .15, e.top + 46 * s, .9 * s, '#ffffffdd'); cloud(c, e.w * .56, e.top + 18 * s, .6 * s, '#ffffffbb');
      const sea = e.gy - 74 * s; c.fillStyle = grad(c, sea, e.gy + 10, '#1c8fc0', '#35bcd0', '#9be6df'); c.fillRect(0, sea, e.w, e.gy - sea + 20); for (let i = 0; i < 60; i++) { c.globalAlpha = .2 + r() * .4; const X = r() * e.w, Y = sea + 6 + r() * r() * 58 * s; line(c, '#fff', 1.6 * s, X, Y, X + (12 + r() * 26) * s, Y); } c.globalAlpha = 1;
      const b = e.w * .34; poly(c, '#fff', b, sea - 48 * s, b, sea - 6 * s, b + 30 * s, sea - 6 * s); poly(c, '#ff6b5e', b - 4 * s, sea - 42 * s, b - 4 * s, sea - 6 * s, b - 24 * s, sea - 6 * s); poly(c, '#7a3f2a', b - 28 * s, sea - 3 * s, b + 34 * s, sea - 3 * s, b + 22 * s, sea + 8 * s, b - 18 * s, sea + 8 * s);
      const palm = (x, k, w) => at(c, x, e.base(x) + 6, k * s, 0, () => { c.strokeStyle = '#8a5a34'; c.lineWidth = 15; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(w * 8, -90, w * 34, -168); c.stroke(); for (let i = 1; i < 9; i++) line(c, '#6d4426', 2, w * i * i * .5 - 6, -i * 19, w * i * i * .5 + 6, -i * 19 - 2); for (let i = 0; i < 8; i++) { const a = -2.95 + i * .42 + (i > 3 ? .02 : 0), q = 84, X = w * 34, Y = -168; c.fillStyle = i % 2 ? '#2f9e55' : '#1f7f47'; c.beginPath(); c.moveTo(X, Y); c.quadraticCurveTo(X + Math.cos(a) * q * .6, Y + Math.sin(a) * q * .6 - 26, X + Math.cos(a) * q, Y + Math.sin(a) * q * .45 + 26); c.quadraticCurveTo(X + Math.cos(a) * q * .5, Y + Math.sin(a) * q * .3 + 6, X, Y + 7); c.fill(); } for (const k of [-7, 7]) dot(c, w * 34 + k, -160, 8, '#5b3420'); });
      ground(c, e, '#ffe3a3', '#f3c877', '#cf9750'); palm(e.w * .955, 1.1, -1); palm(e.w * .03, .9, 1); for (let i = 0; i < 90; i++) { const X = r() * e.w, Y = e.base(X) + 8 + r() * (e.h - e.gy); if (X > e.pond[0] - 20 && X < e.pond[1] + 20) continue; dot(c, X, Y, 1.4 * s, r() < .5 ? '#c78f4a' : '#fff2cc'); if (r() < .12) flower(c, X, Y, 6 * s, '#ff9c86', '#ffd2c2'); }
      water(c, e, '#5fe0e6', '#0f86a8', '#d9a55e');
    },
    live(c, e, t) {
      swim(c, e, t, ['#ff7e4f', '#ffe15c', '#c58bff'], .42); ripples(c, e, t, '#f0ffff'); const s = e.s, x = e.who, y = e.base(x) + 2;
      at(c, x - 30 * s, y, s, -.12, () => { line(c, '#f7f2e6', 5, 0, 0, 0, -126); for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#fff7ea' : '#ff5f57'; c.beginPath(); c.moveTo(0, -88); c.ellipse(0, -88, 74, 52, 0, Math.PI + i * Math.PI / 6, Math.PI + (i + 1) * Math.PI / 6); c.fill(); } dot(c, 0, -141, 5, '#ffe15c'); });
      const cx = x + (28 + Math.sin(t * .5) * 26) * s, snap = e.wave > 0 ? .5 + Math.sin(e.wave * 24) * .4 : .25 + Math.max(0, Math.sin(t * 2)) * .2; // crab
      at(c, cx, e.base(cx) - 11 * s - (e.wave > 0 ? Math.abs(Math.sin(e.wave * 9)) * 8 * s : 0), s, 0, () => { for (const k of [-1, 1]) { for (let i = 0; i < 3; i++) line(c, '#d4402f', 3, k * 12, 3, k * (20 + i * 3), 5 + i * 1.5, k * (19 + i * 5), 12 + Math.sin(t * 9 + i * 2) * 1.5); line(c, '#e8513d', 4.5, k * 14, -3, k * 24, -13); at(c, k * 27, -20, 1, k * .3, () => { c.fillStyle = '#e8513d'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 9, -1.57 + snap, 4.71 - snap); c.fill(); }); line(c, '#e8513d', 3, k * 5, -8, k * 6, -17); dot(c, k * 6, -19, 4, '#fff'); dot(c, k * 6, -19, 2, '#1c1c1c'); } oval(c, 0, 0, 18, 11.5, '#ff6a4d'); c.strokeStyle = '#8a2416'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 5, .4, 2.74); c.stroke(); });
      for (const k of [1, 1.6, 2.3]) { const X = (t * 24 * k + k * 400) % (e.w + 120) - 60, Y = e.top + (60 + k * 34) * s + Math.sin(t + k) * 9, f = Math.sin(t * 4 * k ** .3 + k) * 7 * s; c.strokeStyle = '#ffffff'; c.lineWidth = 3 * s; c.lineCap = 'round'; c.beginPath(); c.moveTo(X - 17 * s, Y - f); c.quadraticCurveTo(X - 7 * s, Y - 9 * s, X, Y); c.quadraticCurveTo(X + 7 * s, Y - 9 * s, X + 17 * s, Y - f); c.stroke(); }
    },
    ball(c, r, a) { c.save(); c.rotate(a); ['#ff5f57', '#fffaf0', '#ffd23f', '#fffaf0', '#2fa9e0', '#fffaf0'].forEach((k, i) => { c.fillStyle = k; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r, i * TAU / 6, (i + 1) * TAU / 6 + .02); c.fill(); }); dot(c, 0, 0, r * .17, '#fffaf0'); c.restore(); c.fillStyle = orb(c, 0, 0, r, '#ffffff99', '#ffffff00', '#00335533'); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); },
    fill: ['#fff3a8', '#ffc23d', '#ff8a3d', '#f2545b'], edge: '#0b4a66', shine: '#ffffff',
    hat: (c, r) => { oval(c, 0, r * .05, r * 1.3, r * .26, '#f0cd84'); c.fillStyle = '#f7dca0'; c.beginPath(); c.moveTo(-r * .7, 0); c.bezierCurveTo(-r * .7, -r, r * .7, -r, r * .7, 0); c.fill(); c.fillStyle = '#ff5f57'; c.fillRect(-r * .69, -r * .22, r * 1.38, r * .22); },
    round: (c, r) => { for (let i = 0; i < 12; i++) at(c, 0, 0, 1, i * TAU / 12, () => poly(c, '#ffd23f', -r * .17, -r * .74, 0, -r * 1.12, r * .17, -r * .74)); dot(c, 0, 0, r * .8, orb(c, 0, 0, r * .8, '#fff2a0', '#ffd23f', '#ffab2e')); c.fillStyle = '#1c2530'; for (const k of [-1, 1]) { c.beginPath(); c.roundRect(k * r * .33 - r * .25, -r * .28, r * .5, r * .34, r * .13); c.fill(); } line(c, '#1c2530', r * .08, -r * .72, -r * .2, r * .72, -r * .2); line(c, '#ffffffaa', r * .05, -r * .44, -r * .08, -r * .32, -r * .2); c.strokeStyle = '#a3501a'; c.lineWidth = r * .07; c.lineCap = 'round'; c.beginPath(); c.arc(0, r * .16, r * .3, .35, 2.79); c.stroke(); },
    inner(c, w, s) { c.fillStyle = '#23b3d6'; c.beginPath(); c.moveTo(0, w.y1); for (let x = 0; x <= w.x1; x += 4) c.lineTo(x, w.y0 + (w.y1 - w.y0) * .66 + Math.sin(x / (13 * s)) * 5 * s); c.lineTo(w.x1, w.y1); c.fill(); c.strokeStyle = '#eaffff'; c.lineWidth = 3.4 * s; c.beginPath(); for (let x = 0; x <= w.x1; x += 4) c.lineTo(x, w.y0 + (w.y1 - w.y0) * .66 + Math.sin(x / (13 * s)) * 5 * s); c.stroke(); },
  },

  autumn: {
    name: 'Autumn', make: 'Grow a pumpkin', tap: 'leaves',
    hint: 'Tap the leaves to kick them up. Drag, throw or roll the pumpkins through the piles, and stack them if you can.',
    lines: ['Fall into something fun.', 'Leaf your worries here.', 'Sweater weather.', 'Pumpkin spice and high scores.', 'Crunchy leaves, cozy games.', 'New notebook energy.', "Orange you glad it's fall?", 'Rake it in.', 'Hoodie season is open.', 'Squirrels are busy. You can rest.'],
    back(c, e) {
      const s = e.s, r = seeded(44); c.fillStyle = grad(c, 0, e.gy, '#3b2350', '#8c3b57', '#e8783f', '#ffcf7a'); c.fillRect(0, 0, e.w, e.h); const x = e.w * .87, y = e.gy - 150 * s; dot(c, x, y, 82 * s, '#ffe7a033'); dot(c, x, y, 50 * s, '#ffe3a0');
      [[.16, .14, .9], [.58, .06, .7]].forEach(([a, b, k]) => cloud(c, e.w * a, e.top + 20 * s + e.gy * b, k * s, '#ffb98a55')); hills(c, e, e.gy + 4 * s, 130 * s, '#8f4a4f', 6); hills(c, e, e.gy + 8 * s, 80 * s, '#a8522f', 2);
      for (let x = 8; x < e.w; x += (34 + r() * 46) * s) { const y = e.gy - (14 + r() * 12) * s, k = LEAVES[r() * 5 | 0]; line(c, '#5a2f22', 4 * s, x, y + 16 * s, x, y - 8 * s); c.globalAlpha = .82; dot(c, x, y - 18 * s, (15 + r() * 9) * s, k); c.globalAlpha = 1; }
      leafy(c, e.w * .955, e.base(e.w * .955), 1.2 * s, '#4d2a1e', ['#ffd166', '#f4933a', '#e0592b', '#b8371f'], 3); leafy(c, e.w * .035, e.base(e.w * .035), .95 * s, '#4d2a1e', ['#ffd166', '#f4933a', '#e0592b', '#b8371f'], 6);
      ground(c, e, '#a8662f', '#7a4425', '#43241a'); for (let x = 0; x < e.w; x += 7) if (x < e.pond[0] - 4 || x > e.pond[1] + 4) line(c, r() < .5 ? '#c98d3f' : '#8f6a2c', 1.8 * s, x, e.base(x) + 3, x + (r() - .5) * 7 * s, e.base(x) - (3 + r() * 8) * s);
      water(c, e, '#c47a55', '#3a2744', '#5a3424');
    },
    live(c, e, t) {
      swim(c, e, t, ['#ffb35c', '#ffd98a', '#e9674a'], .22); ripples(c, e, t, '#ffe2b8'); const [a, b] = e.pond, s = e.s, x = e.who, w = Math.sin(t * (e.wave > 0 ? 9 : 1.4)) * (e.wave > 0 ? .22 : .04);
      LEAVES.slice(0, 4).forEach((k, i) => at(c, a + (b - a) * (.2 + .19 * i + .03 * Math.sin(t * .3 + i * 2)), e.gy - 1, s, 1.5 + i, () => { c.scale(1, .5); maple(c, 9, k); }));
      at(c, x, e.base(x) + 4, 1.05 * s, w * .3, () => { // scarecrow
        line(c, '#6b4226', 8, 0, 0, 0, -120); line(c, '#6b4226', 6, -50, -86 - w * 40, 50, -86 + w * 40); for (const k of [-1, 1]) for (let i = -2; i <= 2; i++) line(c, '#f0c55a', 2.5, k * 48, -86 + k * w * 40, k * 64, -86 + k * w * 40 + i * 5); poly(c, '#b83a2c', -48, -96 - w * 40, 0, -98, 48, -96 + w * 40, 48, -76 + w * 40, 23, -78, 25, -32, -25, -32, -23, -78, -48, -76 - w * 40); for (const k of [-12, 8]) line(c, '#7d2119', 3, k, -94, k, -33); line(c, '#7d2119', 3, -23, -62, 23, -62); poly(c, '#3f5f8a', -25, -36, 25, -36, 22, -8, 3, -8, 0, -22, -3, -8, -22, -8); for (let i = -4; i <= 4; i++) line(c, '#f0c55a', 2.5, i * 5, -10, i * 5.8, -1);
        dot(c, 0, -118, 21, '#e9c48c'); dot(c, -7, -121, 2.7, '#3a2418'); dot(c, 7, -121, 2.7, '#3a2418'); poly(c, '#e4572e', -3, -115, 3, -115, 0, -109); c.strokeStyle = '#3a2418'; c.lineWidth = 2; c.beginPath(); c.arc(0, -117, 11, .5, 2.64); c.stroke(); oval(c, 0, -133, 34, 6, '#7a5230'); poly(c, '#8d6038', -18, -134, -9, -164, 7, -160, 18, -134); line(c, '#e4572e', 5, -16, -138, 16, -138); });
    },
    ball(c, r, a) { c.save(); c.rotate(a); c.fillStyle = '#4f7a35'; c.beginPath(); c.roundRect(-r * .1, -r * 1.2, r * .2, r * .4, r * .06); c.fill(); for (const [k, w, f] of [[-.56, .42, '#d9641c'], [.56, .42, '#d9641c'], [-.3, .44, '#ee7b22'], [.3, .44, '#ee7b22'], [0, .4, '#ff9334']]) oval(c, k * r, 0, w * r, r * (.96 - Math.abs(k) * .22), f); c.restore(); c.fillStyle = orb(c, 0, 0, r, '#fff3', '#fff0', '#5a1f0033'); c.beginPath(); c.arc(0, 0, r * .96, 0, TAU); c.fill(); },
    fill: ['#ffe08a', '#ffad42', '#e8642c', '#a92f1f'], edge: '#35151d', shine: '#fff4d0', bits: LEAVES,
    bit: (c, r, k) => maple(c, r, k),
    hat: (c, r) => { oval(c, 0, r * .05, r * 1.16, r * .2, '#5b3a6b'); poly(c, '#6d4780', -r * .62, 0, -r * .2, -r * 1.05, r * .3, -r * 1.3, r * .16, -r * .85, r * .62, 0); line(c, '#ffb03b', r * .17, -r * .54, -r * .1, r * .54, -r * .1); },
    round: (c, r) => { SEASONS.autumn.ball(c, r, 0); const k = '#4a1a0a'; for (const q of [-1, 1]) poly(c, k, q * r * .16, -r * .08, q * r * .36, -r * .4, q * r * .54, -r * .08); poly(c, k, 0, -r * .04, r * .09, r * .13, -r * .09, r * .13); poly(c, k, -r * .56, r * .24, -r * .3, r * .32, -r * .2, r * .24, -r * .05, r * .34, r * .1, r * .25, r * .3, r * .33, r * .56, r * .24, r * .32, r * .58, r * .1, r * .5, -r * .05, r * .62, -r * .32, r * .57); },
    trim(c, w, s, r) { for (let i = 0; i < 16; i++) { const p = w.over[r() * w.over.length | 0]; if (!p) return; at(c, p[0], p[1] - 2, 1, r() * 6, () => maple(c, (8 + r() * 5) * s, LEAVES[r() * 5 | 0])); } },
  },
};
export { at, dot, oval, poly, line, grad, seeded };
