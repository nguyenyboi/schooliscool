// Battle Drawing: paint armies onto a field and watch them fight.
// Free for all: every kind of unit fights every other kind, as soon as it lands. Team battle: left against right, once you press Start.
import { $, el, emit, calm, pick } from './util.js';

export const NAME = 'Battle Drawing';
const rnd = Math.random, TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), CELL = 10;

// ---- Units ---- hp, speed, reach, damage, seconds between hits, r body size, scale of the drawing, how it attacks, and a tip
const U = {}, unit = (key, name, group, hp, speed, reach, dmg, wait, r, scale, how, tip, more = {}) => U[key] = { key, name, group, hp, speed, reach, dmg, wait, r, scale, how, tip, ...more };
unit('soldier', 'Soldier', 'Army', 60, 36, 135, 8, .5, 7, 1, 'shoot', 'Fires fast from a distance.');
unit('flamer', 'Flamethrower', 'Army', 90, 34, 62, 4, .1, 7, 1, 'flame', 'Short range, but sets everyone on fire.', { fireproof: 1 });
unit('sniper', 'Sniper', 'Army', 40, 24, 360, 75, 2.6, 7, 1, 'snipe', 'Slow, but hits hard from very far away.');
unit('roman', 'Roman', 'Army', 140, 38, 17, 17, .7, 8, 1.05, 'melee', 'The shield stops most bullets and arrows.', { shield: .65 });
unit('grenadier', 'Grenadier', 'Army', 65, 32, 170, 42, 2.3, 7, 1, 'grenade', 'Throws grenades into crowds.');
unit('archer', 'Archer', 'Army', 45, 36, 210, 15, 1.2, 7, 1, 'arrow', 'Shoots over the heads of friends and walls.');
unit('cavalry', 'Cavalry', 'Army', 170, 92, 21, 24, .8, 11, 1.1, 'melee', 'Charges in and knocks people over.', { push: 210 });
unit('ninja', 'Ninja', 'Army', 60, 82, 17, 20, .45, 7, 1, 'melee', 'Fast, dodges a lot, and jumps behind enemies.', { dodge: .4, blink: 1 });
unit('boar', 'Boar', 'Animals', 120, 74, 18, 16, .8, 9, 1, 'melee', 'Rams things out of the way.', { push: 260 });
unit('rat', 'Rat', 'Animals', 14, 72, 11, 4, .4, 4, .75, 'melee', 'Weak alone. Bring hundreds.', { small: 1 });
unit('ant', 'Ant', 'Animals', 9, 46, 9, 3, .4, 3, .6, 'melee', 'Digs anthills that make more ants.', { small: 1, digs: 1 });
unit('ape', 'Ape', 'Animals', 300, 54, 24, 32, .9, 13, 1.5, 'melee', 'Throws enemies across the field.', { push: 420 });
unit('gator', 'Alligator', 'Animals', 250, 34, 24, 40, 1.1, 12, 1.15, 'melee', 'Quick in water, with a nasty bite.', { swims: 2.6 });
unit('piranha', 'Piranha', 'Animals', 26, 95, 17, 12, .3, 5, .8, 'melee', 'Only lives in water, so paint some first.', { swims: 1, fish: 1, small: 1 });
unit('snake', 'Snake', 'Animals', 40, 50, 15, 6, .8, 6, .95, 'melee', 'One bite poisons.', { poison: 6, small: 1 });
unit('cheetah', 'Cheetah', 'Animals', 75, 150, 18, 15, .5, 9, 1, 'melee', 'The fastest thing here.');
unit('frog', 'Frog', 'Animals', 60, 60, 78, 12, 2.1, 7, .95, 'tongue', 'Swallows small enemies whole.', { swims: 1.3, hops: 1 });
unit('zombie', 'Zombie', 'Mythical', 75, 24, 15, 11, .8, 7, 1, 'melee', 'Whoever it beats becomes a zombie.', { infect: 1, undead: 1 });
unit('slime', 'Slime', 'Mythical', 130, 36, 15, 11, .7, 7, .85, 'melee', 'Grows each time it wins a fight.', { grows: 1, hops: 1 });
unit('mage', 'Mage', 'Mythical', 55, 30, 175, 24, 1.5, 7, 1, 'chain', 'Lightning that jumps between enemies.');
unit('giant', 'Giant', 'Mythical', 1300, 26, 38, 60, 1.5, 24, 3.1, 'stomp', 'Each stomp hits everyone nearby.', { heavy: 1 });
unit('dragon', 'Dragon', 'Mythical', 1700, 62, 110, 13, .1, 25, 1.5, 'breath', 'Flies over everything, breathing fire.', { flies: 1, heavy: 1, fireproof: 1 });
unit('necro', 'Necromancer', 'Mythical', 90, 24, 210, 0, 3.4, 7, 1.05, 'summon', 'Raises skeletons. They crumble when it falls.', { undead: 1 });
unit('yeti', 'Yeti', 'Mythical', 480, 36, 150, 20, 1.6, 16, 1.9, 'snowball', 'Its snowballs freeze people in place.', { heavy: 1, cold: 1 });
unit('skeleton', 'Skeleton', '', 22, 46, 15, 8, .7, 6, .95, 'melee', '', { undead: 1 });
unit('anthill', 'Anthill', '', 130, 0, 0, 0, 4, 11, 1, 'hill', '', { heavy: 1, undead: 1 });
const KEYS = Object.keys(U), GROUPS = ['Army', 'Animals', 'Mythical', 'Terrain'];
const LAND = { wall: [1, 'Wall', 'Blocks the way until someone breaks it.', '#8d8f99'], water: [2, 'Water', 'Slows most units down.', '#3b8fd8'], ice: [3, 'Ice', 'Slippery.', '#bfe6f8'], lava: [4, 'Lava', 'Burns whoever walks in.', '#ff7a26'], mine: [5, 'Mine', 'Explodes when someone steps on it.', '#4a4d57'], banana: [6, 'Banana peel', 'Makes people slip and fall.', '#ffd84a'] };
const RED = '#ff5b5b', BLUE = '#4da3ff';

// ---- Drawing the units ---- feet at 0,0, facing right, about 24 tall. f is the walking frame, -1 or 1
const ink = '#1d1a26';
const shape = (c, fill, f, w = 1.3) => { c.beginPath(); f(c); c.fillStyle = fill; c.fill(); if (w) { c.strokeStyle = ink; c.lineWidth = w; c.stroke(); } };
const ball = (c, x, y, a, fill, b = a, turn = 0, w) => shape(c, fill, () => c.ellipse(x, y, a, b, turn, 0, TAU), w), bit = (c, x, y, w, h, fill, r = 1.5) => shape(c, fill, () => c.roundRect(x, y, w, h, r));
const poly = (c, fill, ...p) => shape(c, fill, () => { for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); });
const line = (c, col, w, ...p) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.strokeStyle = col; c.lineWidth = w; c.stroke(); };
const rod = (c, col, w, ...p) => { line(c, ink, w + 2, ...p); line(c, col, w, ...p); };
const man = (c, f, body, legs, skin = '#f0c39a') => { rod(c, legs, 2.6, -1.8, -7, -1.8 - f * 1.8, -1); rod(c, legs, 2.6, 1.8, -7, 1.8 + f * 1.8, -1); bit(c, -4.4, -15, 8.8, 9, body, 3); ball(c, .6, -18.6, 4.3, skin); ball(c, 2.6, -18.8, .8, ink, .8, 0, 0); };
const four = (c, f, col, x0, x1, len = 6, w = 2.8) => { for (const [x, s] of [[x0, 1], [x0 + 3, -1], [x1 - 3, 1], [x1, -1]]) rod(c, col, w, x, -len, x + s * f * 1.8, -1); };
const ART = {
  soldier(c, f) { man(c, f, '#5f7d46', '#4b6338'); shape(c, '#4c6a36', () => { c.arc(.6, -19.4, 4.9, Math.PI, 0); c.closePath(); }); rod(c, '#3a3d46', 1.8, 0, -11, 11, -11.5); },
  flamer(c, f) { bit(c, -8, -16, 4.4, 9, '#c9472e', 2); man(c, f, '#8b7440', '#5d4d2c'); shape(c, '#565b66', () => { c.arc(.6, -19, 4.9, Math.PI, 0); c.closePath(); }); rod(c, '#6b707c', 2.4, 0, -10.5, 11, -10.5); ball(c, 12.5, -11, 1.8, '#ffb52e', 2.2, 0, .8); },
  sniper(c, f) { man(c, f, '#4d5a48', '#3b4638'); poly(c, '#59694f', -4.5, -19, -2, -24, 4, -23.5, 6, -18.5); rod(c, '#2c2e36', 1.5, -3, -11, 17, -13); rod(c, '#2c2e36', 1.6, 3, -14, 7, -14.4); },
  roman(c, f) { man(c, f, '#b83a35', '#c98d5f'); shape(c, '#e0b345', () => { c.arc(.6, -19, 4.9, Math.PI, 0); c.closePath(); }); shape(c, '#d8352f', () => { c.moveTo(-5, -21); c.quadraticCurveTo(0, -30, 6, -22.5); c.quadraticCurveTo(0, -25, -5, -21); }); rod(c, '#dfe4ec', 1.7, 5, -10, 14, -15); bit(c, 1, -14.5, 6.5, 11, '#c5302b', 2); ball(c, 4.2, -9, 1.6, '#f0c74e', 1.6, 0, .8); },
  grenadier(c, f) { man(c, f, '#36527e', '#d9d5c8'); bit(c, -3.6, -29, 8.4, 9, '#262a38', 2); rod(c, '#36527e', 2.6, 2, -13, 7, -16); ball(c, 8.5, -18, 2.7, '#3f434f'); line(c, '#ffb52e', 1.3, 9.5, -20.5, 11, -22.5); },
  archer(c, f) { man(c, f, '#3f8f55', '#6b4a2c'); poly(c, '#2f7543', -5, -18.5, -2.5, -24.5, 5.5, -19.5); c.beginPath(); c.arc(4, -11.5, 8, -1.25, 1.25); c.strokeStyle = ink; c.lineWidth = 3; c.stroke(); c.strokeStyle = '#a8703a'; c.lineWidth = 1.7; c.stroke(); line(c, '#eee', .7, 6.5, -19, 6.5, -4); rod(c, '#d9b98a', .8, 1, -11.5, 13, -11.5); },
  cavalry(c, f) { four(c, f * 1.6, '#6b4426', -9, 8, 9); ball(c, 0, -12, 11, '#8f5d34', 5.2); poly(c, '#8f5d34', 6, -14, 12, -23, 18, -20, 16.5, -17, 11, -11); line(c, '#3c2616', 2.4, 7, -17, 11.5, -23.5); line(c, '#3c2616', 2.6, -11, -13, -15, -7); bit(c, -4, -25, 7.6, 10, '#b9c0cc', 2.5); ball(c, .2, -28, 3.8, '#c9d0dc'); line(c, ink, 1.2, 1, -28, 4, -28); rod(c, '#c49a62', 1.5, -4, -18, 22, -21); },
  ninja(c, f) { man(c, f * 1.5, '#2b2e3b', '#22242f', '#2b2e3b'); bit(c, -.2, -20.4, 5, 3, '#f0c39a', 1); ball(c, 3, -19, .8, ink, .8, 0, 0); line(c, '#e2383f', 1.8, -3.5, -20.5, -9, -22 - f); rod(c, '#e6ebf3', 1.3, 4, -10, 14, -17); },
  boar(c, f) { four(c, f, '#5a3f2e', -6, 6, 5); ball(c, -1, -9, 10, '#7a563e', 6.4); ball(c, 8, -8.5, 5, '#6b4a35', 4.4); bit(c, 11, -9.5, 3.4, 4.4, '#d99a86', 1.5); line(c, '#fff', 1.8, 10, -5.5, 13, -10); ball(c, 8.5, -10.5, .9, ink, .9, 0, 0); line(c, '#3f2b1f', 2.4, -7, -14, 0, -16, 5, -13); },
  rat(c, f) { line(c, '#d99a9a', 1.8, -7, -4, -13, -5 + f, -16, -3); ball(c, 0, -5, 8, '#8c8894', 4.4); ball(c, 7, -5, 4, '#9b97a3', 3.2); ball(c, 5, -9, 2.3, '#d9a5ab'); ball(c, 8, -5.8, .9, ink, .9, 0, 0); },
  ant(c, f) { for (const x of [-3, 0, 3]) line(c, ink, 1.3, x, -5, x + f * 1.5 - 1.5, 0); ball(c, -6, -5.5, 4.6, '#a3412a', 3.4); ball(c, 0, -5, 2.8, '#b54c32'); ball(c, 5, -6, 3.2, '#a3412a'); line(c, ink, 1, 7, -8, 10, -11); },
  ape(c, f) { rod(c, '#3a3440', 3.6, -3, -6, -4 - f, -1); rod(c, '#3a3440', 3.6, 3, -6, 4 + f, -1); ball(c, 0, -11, 8, '#4a4352', 7); rod(c, '#4a4352', 4, 5, -14, 10 + f, -3); rod(c, '#4a4352', 4, -5, -14, -9 - f, -3); ball(c, 4, -18.5, 5, '#4a4352'); ball(c, 6, -17.5, 3.4, '#a68a7c', 2.9); ball(c, 6, -19.5, .8, ink, .8, 0, 0); },
  gator(c, f) { four(c, f, '#3f7a3c', -7, 6, 3.6, 3); poly(c, '#4f9648', -21, -2 + f, -8, -9, 6, -9, 9, -7.5, 21, -6.5, 21, -3.6, 8, -2.6, -8, -2.6); for (const x of [-10, -5, 0, 5]) poly(c, '#3b7a37', x - 2, -8.4, x, -11.5, x + 2, -8.6); line(c, '#fff', 1.1, 11, -5, 20, -5); ball(c, 9, -9, 2, '#e9e36b'); ball(c, 9.4, -9, .8, ink, .8, 0, 0); },
  piranha(c, f) { poly(c, '#d8463c', -7, -6, -12, -10 - f, -12, -2 - f); ball(c, 0, -6, 8, '#5f7f95', 5.4); shape(c, '#e2574a', () => c.ellipse(0, -5, 7, 4, 0, .2, Math.PI - .2), 0); ball(c, 4, -7.6, 1.5, '#fff'); ball(c, 4.3, -7.6, .7, ink, .7, 0, 0); poly(c, '#fff', 4, -4.2, 8, -5, 7, -2.4); },
  snake(c, f) { const p = [-13, -2, -9, -2 - 3 * f, -5, -2, -1, -2 + 2 * f - 2, 3, -3, 6, -8]; c.lineJoin = 'round'; line(c, ink, 6, ...p); line(c, '#8fbf3a', 4, ...p); ball(c, 7.5, -10, 3.7, '#9ccc45', 3); ball(c, 8.6, -10.8, .8, ink, .8, 0, 0); line(c, '#e2383f', 1.1, 11, -9.6, 15, -10); },
  cheetah(c, f) { four(c, f * 2.4, '#d99a3a', -8, 7, 8, 2.4); line(c, '#d99a3a', 2.4, -9, -11, -16, -15 + f); ball(c, 0, -11, 10, '#efb04a', 4.4); ball(c, 10, -14.5, 4.1, '#efb04a'); for (const [x, y] of [[-6, -12], [-3, -9.5], [0, -13], [3, -10], [6, -12]]) ball(c, x, y, 1, '#5a3a1c', 1, 0, 0); ball(c, 11.5, -15, .9, ink, .9, 0, 0); ball(c, 7.5, -18, 1.5, '#d99a3a'); },
  frog(c, f) { rod(c, '#3f9a42', 3, -5, -4, -9 - f, -1); rod(c, '#3f9a42', 2.4, 5, -4, 7 + f, -1); ball(c, 0, -7, 8, '#57b947', 5.6); ball(c, 5, -12.5, 2.8, '#6fce5c'); ball(c, 5.8, -12.6, 1.2, ink, 1.2, 0, 0); line(c, ink, 1, 3, -6.6, 8, -7.4); ball(c, -1, -4, 5, '#d9efb0', 2.2, 0, 0); },
  zombie(c, f) { man(c, f * .7, '#5a6b8a', '#4a4038', '#8fbf6a'); rod(c, '#8fbf6a', 2.4, 1, -13, 9, -14); rod(c, '#8fbf6a', 2.4, 1, -11, 9, -11.5); line(c, '#3d5a2c', 2, -3, -22, 3, -23); },
  slime(c, f) { shape(c, '#54d884dd', () => { c.moveTo(-10, 0); c.bezierCurveTo(-11, -14 - f * 1.4, 11, -14 - f * 1.4, 10, 0); c.closePath(); }); ball(c, -4, -8, 2, '#ffffff99', 1.4, -.5, 0); ball(c, 1, -6, 1.3, ink, 1.6, 0, 0); ball(c, 6, -6, 1.3, ink, 1.6, 0, 0); },
  mage(c, f) { poly(c, '#6a4bc0', -5, -15, 4, -15, 7 + f * .5, -1, -8, -1); ball(c, .6, -18, 4.2, '#f0c39a'); poly(c, '#e9e6f2', -1, -16.5, 5, -16.5, 3, -9); poly(c, '#5638ab', -6, -20, 7, -20, -1, -33); ball(c, 2.8, -18.6, .8, ink, .8, 0, 0); rod(c, '#8a5f38', 1.6, 9, -1, 9, -21); ball(c, 9, -23.5, 2.7, '#7fe3ff'); },
  giant(c, f) { rod(c, '#6b5138', 3.6, -2.5, -7, -2.5 - f * 1.6, -1); rod(c, '#6b5138', 3.6, 2.5, -7, 2.5 + f * 1.6, -1); bit(c, -6, -17, 12, 11, '#a5703e', 4); ball(c, .8, -20, 4.4, '#e5b48a'); poly(c, '#7a4a26', 0, -18.5, 5.4, -18.5, 3, -13.5); ball(c, 2.6, -20.4, .7, ink, .7, 0, 0); line(c, '#7a4a26', 1.8, -3, -23, 3, -24); rod(c, '#e5b48a', 2.8, 4, -14, 8, -10); poly(c, '#7d5a37', 7, -9, 9.5, -10, 14, -20, 9.4, -21.5); },
  dragon(c, f) { const y = -16; line(c, ink, 7, -10, y, -20, y + 3, -27, y - 3); line(c, '#c73c34', 5, -10, y, -20, y + 3, -27, y - 3); poly(c, '#e8894a', -26, y - 1, -33, y - 4, -27, y - 8); poly(c, '#a62e2c', -5, y - 3, -13, y - 13 - f * 6, 0, y - 17 - f * 8, 9, y - 9 - f * 5, 6, y - 2); ball(c, 0, y, 12, '#d2453a', 6.4); ball(c, 1, y + 2.6, 8, '#f3c06a', 3, 0, 0); poly(c, '#d2453a', 8, y - 3, 15, y - 12, 25, y - 10, 25, y - 6, 17, y - 5, 10, y + 3); poly(c, '#f0dcae', 14, y - 11, 11, y - 17, 17, y - 12); ball(c, 19, y - 9.5, 1.3, '#ffe14d'); rod(c, '#d2453a', 2.6, -4, y + 5, -6, y + 10); rod(c, '#d2453a', 2.6, 5, y + 5, 5, y + 10); },
  necro(c, f) { poly(c, '#2f2a3d', -5, -15, 4, -15, 7 + f * .5, -1, -8, -1); poly(c, '#3a344b', -5.5, -15, -4, -24, 3, -25.5, 6.5, -15); ball(c, 1.8, -18.5, 3.2, '#d8e6c8'); ball(c, 1.2, -19, .9, '#5dff6a', .9, 0, 0); ball(c, 3.6, -19, .9, '#5dff6a', .9, 0, 0); rod(c, '#5a5266', 1.6, 9, -1, 9, -20); ball(c, 9, -23, 3, '#efe9d8'); ball(c, 9.8, -23, .9, '#5dff6a', .9, 0, 0); },
  yeti(c, f) { rod(c, '#dfe9f5', 4, -3, -6, -3 - f * 1.4, -1); rod(c, '#dfe9f5', 4, 3, -6, 3 + f * 1.4, -1); ball(c, 0, -12, 8, '#f1f6fc', 7.6); rod(c, '#dfe9f5', 4, 5, -14, 11, -9 + f); rod(c, '#dfe9f5', 4, -5, -14, -9, -7 - f); ball(c, 2.6, -19, 4.8, '#f1f6fc'); ball(c, 4.2, -18.4, 3.2, '#8fb8dc', 2.7, 0, .8); ball(c, 4.6, -19.4, .8, ink, .8, 0, 0); line(c, '#fff', 1.2, 2.8, -17, 6.4, -17); },
  skeleton(c, f) { line(c, ink, 3.4, -1.5, -7, -2 - f * 1.8, -1); line(c, ink, 3.4, 1.5, -7, 2 + f * 1.8, -1); line(c, '#efe9d8', 1.7, -1.5, -7, -2 - f * 1.8, -1); line(c, '#efe9d8', 1.7, 1.5, -7, 2 + f * 1.8, -1); bit(c, -3, -14.5, 6, 7.6, '#efe9d8', 2); line(c, ink, .9, -2, -12, 2, -12); line(c, ink, .9, -2, -10, 2, -10); ball(c, .6, -18.4, 4, '#f6f1e2'); ball(c, 2.4, -18.6, 1.1, ink, 1.1, 0, 0); rod(c, '#b9c0cc', 1.3, 3, -10, 11, -15); },
  anthill(c) { poly(c, '#a8743f', -14, 0, -5, -13, 5, -13, 14, 0); ball(c, 0, -12.5, 4.6, '#3a2616', 1.9); for (const [x, y] of [[-6, -5], [3, -7], [7, -3]]) ball(c, x, y, 1.1, '#8a5c30', 1.1, 0, 0); },
};
const sprites = {}; // key + color + frame + side, drawn once, trimmed, and reused
let sharp = 2;
function sprite(key, color, frame, left) {
  const id = key + color + frame + left; if (sprites[id]) return sprites[id];
  const k = U[key].scale * 1.05, big = (key === 'dragon' ? 40 : 34) * k, s = Math.ceil(big * 2 * sharp), make = () => { const v = document.createElement('canvas'); v.width = v.height = s; return v; }, art = make(), c = art.getContext('2d', { willReadFrequently: true });
  c.scale(sharp, sharp); c.translate(big, big * 1.35); c.scale(left ? -k : k, k); c.lineCap = c.lineJoin = 'round'; ART[key](c, frame);
  // A colored edge all the way around shows which side it's on.
  const edge = make(), g = edge.getContext('2d'); g.drawImage(art, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, s, s);
  const full = make(), q = full.getContext('2d', { willReadFrequently: true }), o = 1.5 * sharp * Math.min(1.6, Math.sqrt(k)); for (let a = 0; a < 8; a++) q.drawImage(edge, Math.cos(a * .785) * o, Math.sin(a * .785) * o); q.drawImage(art, 0, 0);
  const px = q.getImageData(0, 0, s, s).data; let x0 = s, y0 = s, x1 = 0, y1 = 0; for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) if (px[(y * s + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const cv = document.createElement('canvas'); cv.width = x1 - x0 + 1; cv.height = y1 - y0 + 1; cv.getContext('2d').drawImage(full, -x0, -y0);
  return sprites[id] = { cv, w: cv.width / sharp, h: cv.height / sharp, ox: big - x0 / sharp, oy: big * 1.35 - y0 / sharp };
}
const HUES = KEYS.map((_, i) => `hsl(${i * 137.5 % 360} 85% 62%)`).map(h => { const c = document.createElement('canvas').getContext('2d'); c.fillStyle = h; return c.fillStyle; });

// ---- Ready-made battles ---- [unit or terrain, x, y, width, height], as parts of the field
const SCENES = {
  'Zombie outbreak': ['free', ['wall', .36, .2, .02, .22], ['wall', .36, .58, .02, .22], ['soldier', .06, .3, .16, .4], ['flamer', .25, .36, .05, .28], ['zombie', .62, .1, .32, .8]],
  'Rats against a giant': ['free', ['giant', .2, .45, .02, .1], ['rat', .5, .08, .45, .84]],
  'Romans against archers': ['team', ['roman', .08, .15, .16, .7], ['cavalry', .03, .2, .04, .6], ['archer', .74, .12, .14, .76], ['roman', .66, .3, .05, .4]],
  'Dragon raid': ['team', ['dragon', .1, .15, .14, .7], ['archer', .7, .12, .06, .76], ['mage', .85, .25, .06, .5], ['wall', .64, .15, .015, .7]],
  'Swamp fight': ['free', ['water', .34, 0, .34, 1], ['gator', .42, .2, .18, .6], ['piranha', .38, .1, .24, .8], ['frog', .1, .2, .14, .6], ['snake', .78, .2, .14, .6]],
  'Everyone at once': ['free', ...['soldier', 'boar', 'zombie', 'roman', 'slime', 'archer', 'cheetah', 'mage', 'ninja', 'yeti', 'ape', 'necro'].map((k, i) => [k, .04 + i % 4 * .24, .06 + (i / 4 | 0) * .32, .13, .2])],
};

export function initBattle({ back, ended }) {
  const root = $('battle'), cv = el('canvas', { className: 'labcv', tabIndex: 0 }), c = cv.getContext('2d'), ground = document.createElement('canvas'), gc = ground.getContext('2d');
  cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'The battlefield. Pick a unit below, then draw here.');
  let ww = 0, wh = 0, gw = 0, gh = 0, land, wallhp, units = [], shots = [], fx = [], grid = [], gcols = 0, teams = new Map(), dpr = 1, zoom = 1, tall = false, lost = 0, seen = false;
  let mode = 'free', fighting = false, plan = null, result = '', quiet = 0, checkAt = 0, on = false, raf = 0, paused = false, speed = 1, owed = 0, last = 0, tool = 'soldier', group = 'Army', brush = 3, mouse = null, drawing = 0, pourAt = 0, time = 0, shake = 0;
  const LIMIT = innerWidth < 760 ? 600 : 1100, G = 28, live = () => mode === 'free' || fighting;
  const colorOf = u => mode === 'team' ? (u.team ? BLUE : RED) : HUES[u.team];

  // ---- The field ----
  const at = (x, y) => x < 0 || y < 0 || x >= ww || y >= wh ? 1 : land[(y / CELL | 0) * gw + (x / CELL | 0)];
  function tile(i) {
    const x = i % gw * CELL, y = (i / gw | 0) * CELL, k = land[i], n = Math.abs(Math.sin(i * 12.9898 + (i / gw | 0) * 78.233) * 43758.5453) % 1; gc.fillStyle = ['#6fae55', '#8d8f99', '#3b8fd8', '#bfe6f8', '#ff7a26', '#6fae55', '#6fae55'][k]; if (k === 0 || k > 4) gc.fillStyle = n < .3 ? '#6aa851' : n < .6 ? '#72b258' : '#6fae55'; gc.fillRect(x, y, CELL, CELL);
    if (k === 1) { gc.fillStyle = '#a9abb5'; gc.fillRect(x, y, CELL, 3); gc.fillStyle = '#6d6f7a'; gc.fillRect(x + (n < .5 ? 3 : 6), y + 3, 1, 7); gc.fillRect(x, y + 6, CELL, 1); if (wallhp[i] < 60) { gc.fillStyle = '#3f4049'; gc.fillRect(x + 2, y + 2, 2, 6); gc.fillRect(x + 4, y + 5, 4, 2); } }
    if (k === 2 && n < .25) { gc.fillStyle = '#7fc0f0'; gc.fillRect(x + 1, y + 4, 7, 1.5); } if (k === 3 && n < .3) { gc.fillStyle = '#fff'; gc.fillRect(x + 2, y + 3, 5, 1); } if (k === 4 && n < .45) { gc.fillStyle = n < .2 ? '#ffd23c' : '#d9480f'; gc.fillRect(x + n * 10, y + 3, 5, 4); }
    if (k === 5) { gc.fillStyle = '#33353d'; gc.beginPath(); gc.arc(x + 5, y + 5, 4.4, 0, 7); gc.fill(); gc.fillStyle = '#ff4d4d'; gc.beginPath(); gc.arc(x + 5, y + 5, 1.5, 0, 7); gc.fill(); }
    if (k === 6) { gc.strokeStyle = '#8a6a12'; gc.lineWidth = 3.6; gc.beginPath(); gc.arc(x + 5, y + 2, 4.4, .4, 2.7); gc.stroke(); gc.strokeStyle = '#ffd84a'; gc.lineWidth = 2.2; gc.stroke(); }
    if (!k && n > .9) { gc.fillStyle = n > .97 ? '#fff3b0' : '#8bc76c'; gc.fillRect(x + 3, y + 4, 2, 3); }
  }
  const lay = (i, k) => { if (land[i] === k) return; land[i] = k; wallhp[i] = 100; tile(i); };
  const wipe = () => { units = []; shots = []; fx = []; result = ''; fighting = false; plan = null; lost = 0; for (let i = 0; i < land.length; i++) { land[i] = 0; tile(i); } };
  const sideOf = (x, y) => (tall ? y / wh : x / ww) < .5 ? 0 : 1;
  function add(key, x, y, team, more) {
    if (units.length >= LIMIT) return null; const d = U[key], base = key === 'skeleton' ? 'necro' : key === 'anthill' ? 'ant' : key;
    const u = { key, d, x, y, vx: 0, vy: 0, px: 0, py: 0, hp: d.hp, max: d.hp, cd: rnd() * d.wait, aim: null, think: rnd() * .3, left: team === 1 && mode === 'team', team: team ?? (mode === 'team' ? sideOf(x, y) : KEYS.indexOf(base)), turn: rnd() < .5 ? 1 : -1, stuck: 0, stun: 0, slow: 0, burn: 0, sick: 0, size: 1, step: rnd() * 9, dead: false, ...more };
    if (mode === 'team' && team === undefined) u.left = u.team === 1; units.push(u); return u;
  }

  // ---- Fighting ----
  // Every unit within r. Give a team to skip the parts of the field where only that team stands, which keeps huge crowds fast.
  const near = (x, y, r, f, skip) => { for (let gy = Math.max(0, (y - r) / G | 0); gy <= (y + r) / G; gy++) for (let gx = Math.max(0, (x - r) / G | 0); gx <= (x + r) / G && gx < gcols; gx++) { const l = grid[gy * gcols + gx]; if (l && (skip === undefined || l.team !== skip)) for (const u of l) if (!u.dead) f(u, Math.hypot(u.x - x, u.y - y)); } };
  const spark = (x, y, n, col, v = 60, life = .5, r = 2.4) => { for (let i = 0; i < n && fx.length < 700; i++) { const a = rnd() * TAU, s = v * (.3 + rnd()); fx.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: life * (.6 + rnd() * .6), m: life, r: r * (.6 + rnd() * .8), c: Array.isArray(col) ? pick(col) : col }); } };
  const beam = (x, y, X, Y, col, w, t) => fx.push({ beam: 1, x, y, X, Y, c: col, r: w, t, m: t });
  const FIRE = ['#ffd23c', '#ff8a1f', '#ff5a14'];
  function hurt(e, dmg, from, far) {
    if (e.dead) return; if (e.d.dodge && rnd() < e.d.dodge) return; if (far && e.d.shield) dmg *= 1 - e.d.shield; if (e.d.heavy && from?.d.small) dmg *= .8; quiet = 0; e.hp -= dmg; if (from && rnd() < .3 && !from.dead) e.aim = from; if (e.hp <= 0) die(e, from);
  }
  function die(e, from) {
    if (e.dead) return; e.dead = true; lost++; spark(e.x, e.y - 6, Math.min(14, 4 + e.d.r / 2), e.d.undead ? ['#efe9d8', '#cfc8b4'] : ['#fff', '#e8e0d0', colorOf(e)], 50, .5); fx.push({ body: sprite(e.key, colorOf(e), 1, e.left), x: e.x, y: e.y, t: 1.6, m: 1.6, size: e.size, left: e.left }); if (e.d.heavy) shake = Math.max(shake, 5);
    if (e.key === 'necro') for (const u of units) if (u.owner === e && !u.dead) die(u, null);
    if (!from || from.dead) return; const d = from.d;
    if (d.infect && !e.d.undead && !e.d.heavy) { const z = add('zombie', e.x, e.y, from.team, { left: e.left, stun: .7 }); if (z) spark(e.x, e.y - 8, 6, '#8fbf6a', 30, .7); }
    if (d.grows && from.size < 3.2) { from.size += .28; from.max += 45; from.hp = Math.min(from.max, from.hp + 60); }
  }
  function boom(x, y, r, dmg, team, from) {
    shake = Math.max(shake, r * .12); spark(x, y, 16, [...FIRE, '#6b6660'], r * 2.6, .5, 4); fx.push({ ring: 1, x, y, r, t: .3, m: .3, c: '#ffe9b0' });
    near(x, y, r + 12, (u, d) => { if (u.team === team || d > r + u.d.r) return; const k = 1 - d / (r + u.d.r) * .6; push(u, u.x - x, u.y - y, 260 * k); hurt(u, dmg * k, from, true); });
    for (let j = Math.max(0, (y - r) / CELL | 0); j <= (y + r) / CELL && j < gh; j++) for (let i = Math.max(0, (x - r) / CELL | 0); i <= (x + r) / CELL && i < gw; i++) if (Math.hypot(i * CELL + 5 - x, j * CELL + 5 - y) < r) chip(j * gw + i, dmg * 1.4);
  }
  const chip = (i, dmg) => { if (land[i] === 1) { wallhp[i] = Math.max(0, wallhp[i] - dmg); if (!wallhp[i]) { lay(i, 0); spark(i % gw * CELL + 5, (i / gw | 0) * CELL + 5, 4, '#a9abb5', 40, .4); } else tile(i); } };
  const push = (u, dx, dy, v) => { const d = Math.hypot(dx, dy) || 1, k = v / (u.d.heavy ? 6 : 1) / Math.sqrt(u.size); u.px += dx / d * k; u.py += dy / d * k; };
  const shoot = (u, e, kind, v, more) => { const lob = kind !== 'bullet', a = Math.atan2(e.y - 8 - (u.y - 10), e.x - u.x) + (rnd() - .5) * .07, d = Math.hypot(e.x - u.x, e.y - u.y), t = lob ? d / v : .1 + u.d.reach * 1.15 / v; shots.push({ kind, x: u.x + Math.cos(a) * 9, y: u.y - 10, x0: u.x, y0: u.y - 10, X: e.x + e.vx * t * .7 + (rnd() - .5) * d * .07, Y: e.y + e.vy * t * .7 + (rnd() - .5) * d * .07, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t, m: t, dmg: u.d.dmg, team: u.team, from: u, ...more }); };
  const HIT = {
    melee(u, e) { const d = u.d; hurt(e, d.dmg * (.8 + rnd() * .4) * (d.grows ? u.size : 1), u); if (d.push) push(e, e.x - u.x, e.y - u.y, d.push * (.6 + rnd() * .5)); if (d.poison) e.sick = d.poison; if (rnd() < .35) spark(e.x, e.y - 8, 2, '#fff', 40, .2, 1.8); u.lunge = .14; },
    shoot(u, e) { shoot(u, e, 'bullet', 420); }, snipe(u, e) { beam(u.x + (u.left ? -16 : 16), u.y - 13, e.x, e.y - 9, '#fff6c8', 1.6, .16); hurt(e, u.d.dmg, u, true); },
    flame(u, e) { spew(u, e, .32); }, breath(u, e) { spew(u, e, .4); },
    grenade(u, e) { shoot(u, e, 'grenade', 170); }, arrow(u, e) { shoot(u, e, 'arrow', 260); }, snowball(u, e) { if (Math.hypot(e.x - u.x, e.y - u.y) < 34) { hurt(e, 38, u); push(e, e.x - u.x, e.y - u.y, 300); } else shoot(u, e, 'snow', 210); },
    tongue(u, e) { const k = e.x < u.x ? -1 : 1; beam(u.x + k * 7, u.y - 7, e.x, e.y - 6, '#ff7a9c', 3, .22); if (e.max <= 75 && !e.d.heavy) { e.hp = 0; die(e, u); u.hp = Math.min(u.max, u.hp + 10); } else hurt(e, u.d.dmg, u); },
    chain(u, e) { let from = { x: u.x + (u.left ? -9 : 9), y: u.y - 24 }, hit = new Set(), to = e, dmg = u.d.dmg; for (let k = 0; k < 4 && to; k++) { const x = (from.x + to.x) / 2 + (rnd() - .5) * 24, y = (from.y + to.y - 9) / 2 + (rnd() - .5) * 24; beam(from.x, from.y, x, y, '#9fe8ff', 2.2, .2); beam(x, y, to.x, to.y - 9, '#9fe8ff', 2.2, .2); hit.add(to); hurt(to, dmg, u, true); dmg *= .75; from = { x: to.x, y: to.y - 9 }; let best = null, bd = 80; near(to.x, to.y, 80, (o, d) => { if (o.team !== u.team && !hit.has(o) && d < bd) { bd = d; best = o; } }, u.team); to = best; } },
    stomp(u) { shake = Math.max(shake, 4); fx.push({ ring: 1, x: u.x, y: u.y, r: 52, t: .3, m: .3, c: '#e9dcc0' }); near(u.x, u.y, 60, (e, d) => { if (e.team !== u.team && d < 52 + e.d.r) { push(e, e.x - u.x, e.y - u.y, 330); hurt(e, u.d.dmg * (e.d.heavy ? 1.5 : 1), u); } }, u.team); },
    summon(u) { let mine = 0; for (const o of units) if (o.owner === u && !o.dead) mine++; for (let k = 0; k < 3 && mine + k < 6; k++) { const a = rnd() * TAU, x = clamp(u.x + Math.cos(a) * 22, 8, ww - 8), y = clamp(u.y + Math.sin(a) * 18, 12, wh - 4); if (at(x, y) !== 1 && add('skeleton', x, y, u.team, { owner: u, stun: .5 })) spark(x, y - 6, 5, '#7dff8a', 30, .6); } },
  };
  function spew(u, e, spread) { const a = Math.atan2(e.y - u.y, e.x - u.x), R = u.d.reach; for (let k = 0; k < 2 && fx.length < 700; k++) { const b = a + (rnd() - .5) * spread * 1.6, v = R * 2.2; fx.push({ x: u.x + Math.cos(a) * u.d.r, y: u.y - (u.d.flies ? 34 : 10) + Math.sin(a) * 4, vx: Math.cos(b) * v, vy: Math.sin(b) * v + (u.d.flies ? 45 : 8), t: .4, m: .42, r: 5, c: pick(FIRE), grow: 1 }); } near(u.x, u.y, R + 10, (o, d) => { if (o.team === u.team || d > R + o.d.r) return; let q = Math.abs(Math.atan2(o.y - u.y, o.x - u.x) - a); if (q > Math.PI) q = TAU - q; if (q < spread || d < 20) { hurt(o, u.d.dmg, u, false); if (!o.d.fireproof) o.burn = 2.5; } }, u.team); }

  function seek(u) { // the closest enemy nearby, or else the closest of a few from each other army
    let best = null, bd = 1e9; const look = (e, d) => { if (e.team === u.team || e.dead) return; if (u.d.fish && at(e.x, e.y) !== 2) d += 400; if (d < bd) { bd = d; best = e; } };
    near(u.x, u.y, 90, look, u.team); if (!best) for (const [k, l] of teams) if (k !== u.team) for (let i = 0; i < Math.min(8, l.length); i++) { const e = l[l.length <= 8 ? i : rnd() * l.length | 0]; look(e, Math.hypot(e.x - u.x, e.y - u.y)); } return best;
  }
  const blocked = (u, x, y) => { if (u.d.flies) return x < 5 || y < 14 || x > ww - 5 || y > wh - 3; const k = at(x, y); return x < 5 || y < 8 || x > ww - 5 || y > wh - 3 || k === 1 || u.d.fish && k !== 2 && at(u.x, u.y) === 2; };
  function act(u, dt) {
    const d = u.d, here = d.flies ? 0 : at(u.x, u.y);
    if (u.burn > 0) { u.burn -= dt; if (here === 2) u.burn = 0; hurt(u, 9 * dt * (d.undead ? 1.4 : 1), null); if (rnd() < .12) spark(u.x, u.y - 10, 1, FIRE, 18, .4, 3); } if (u.sick > 0) { u.sick -= dt; hurt(u, 9 * dt, null); if (rnd() < .05) spark(u.x, u.y - 14, 1, '#9ccc45', 14, .5); }
    if (here === 4 && !d.fireproof) { hurt(u, 70 * dt, null); u.burn = 1.5; } if (d.fish && here !== 2) hurt(u, 14 * dt, null); if (u.dead) return;
    if (here === 5) { const i = (u.y / CELL | 0) * gw + (u.x / CELL | 0); lay(i, 0); boom(u.x, u.y, 46, 85, -1, null); if (u.dead) return; } if (here === 6) { lay((u.y / CELL | 0) * gw + (u.x / CELL | 0), 0); u.stun = 1.5; u.slip = 1.5; push(u, u.vx || 1, u.vy, 170); }
    u.cd -= dt; u.think -= dt; if (u.slow > 0) u.slow -= dt; if (u.lunge > 0) u.lunge -= dt; if (u.slip > 0) u.slip -= dt;
    let wx = 0, wy = 0;
    if (u.stun > 0) u.stun -= dt;
    else if (d.how === 'hill') { if (u.cd <= 0) { u.cd = d.wait; add('ant', u.x + (rnd() - .5) * 20, Math.min(wh - 4, u.y + 6), u.team); } }
    else {
      if (u.think <= 0 || !u.aim || u.aim.dead || u.aim.team === u.team) { u.think = .35 + rnd() * .3; const e = seek(u); if (!e || !u.aim || u.aim.dead || u.aim.team === u.team || Math.hypot(e.x - u.x, e.y - u.y) < Math.hypot(u.aim.x - u.x, u.aim.y - u.y) * .85) u.aim = e; }
      const e = u.aim;
      if (e) {
        const dx = e.x - u.x, dy = e.y - u.y, gap = Math.hypot(dx, dy) || 1, reach = d.reach + e.d.r * e.size + (d.grows ? u.size * 5 : 0); if (Math.abs(dx) > 3) u.left = dx < 0;
        if (gap <= reach) { if (u.cd <= 0) { u.cd = d.wait * (.85 + rnd() * .3) * (u.slow > 0 ? 2 : 1); HIT[d.how](u, e); } if (gap > reach * .8 && d.reach < 40 || d.flies && gap > 60) { wx = dx / gap * .5; wy = dy / gap * .5; } }
        else {
          wx = dx / gap; wy = dy / gap;
          if (d.blink && gap > 60 && gap < 170 && rnd() < .012) { const x = e.x + (dx > 0 ? 13 : -13), y = e.y; if (!blocked(u, x, y)) { spark(u.x, u.y - 8, 7, '#777b8c', 25, .5, 4); u.x = x; u.y = y; spark(x, y - 8, 7, '#777b8c', 25, .5, 4); } }
          if (d.digs && rnd() < .0006 && !here) { let close = false; near(u.x, u.y, 90, o => { if (o.key === 'anthill') close = true; }); if (!close) add('anthill', u.x, u.y, u.team); }
        }
        // Walk around walls; whoever stays stuck starts breaking them.
        if (wx || wy) { const a = Math.atan2(wy, wx), L = CELL * .9 + d.r * .5, free = q => !blocked(u, u.x + Math.cos(a + q) * L, u.y + Math.sin(a + q) * L); if (!free(0)) { u.stuck += dt; let q = null; for (const v of [.6, 1.1, 1.6, 2.2]) { if (free(v * u.turn)) { q = v * u.turn; break; } if (free(-v * u.turn) && u.stuck > .5) { q = -v * u.turn; break; } } if (q !== null) { wx = Math.cos(a + q); wy = Math.sin(a + q); } else { wx = wy = 0; }
          if (u.stuck > 1.2 && u.cd <= 0 && !d.fish) { u.cd = d.wait; const i = (clamp(u.y + Math.sin(a) * L, 0, wh - 1) / CELL | 0) * gw + (clamp(u.x + Math.cos(a) * L, 0, ww - 1) / CELL | 0); chip(i, Math.max(6, d.dmg) * (d.heavy ? 4 : 1)); quiet = 0; } if (rnd() < dt * .3) u.turn *= -1; } else u.stuck = Math.max(0, u.stuck - dt * .5); }
      }
    }
    const pace = d.speed * (u.slow > 0 ? .3 : 1) * (here === 2 ? d.swims || .42 : 1) * (d.hops ? .4 + 1.2 * Math.max(0, Math.sin(u.step * 1.2)) : 1), grip = here === 3 && !d.cold ? 1.2 * dt : Math.min(1, 9 * dt);
    u.vx += (wx * pace - u.vx) * grip; u.vy += (wy * pace - u.vy) * grip; u.step += dt * (d.hops ? 6 : 4 + Math.hypot(u.vx, u.vy) * .16);
    // Don't stand inside each other.
    const mine = d.r * u.size * .85; if ((u.odd = !u.odd)) near(u.x, u.y, mine + (d.r < 6 ? 7 : 14), (o, gap) => { if (o === u || !!o.d.flies !== !!d.flies) return; const min = mine + o.d.r * o.size * .85; if (gap < min && gap > .01) { const k = (min - gap) / gap * (o.d.r > d.r * 1.6 ? .8 : .3); u.nx += (u.x - o.x) * k; u.ny += (u.y - o.y) * k; } });
    const mx = (u.vx + u.px) * dt + clamp(u.nx, -2, 2), my = (u.vy + u.py) * dt + clamp(u.ny, -2, 2); u.nx = u.ny = 0; if (d.how !== 'hill') { if (!blocked(u, u.x + mx, u.y)) u.x += mx; else u.px *= -.3; if (!blocked(u, u.x, u.y + my)) u.y += my; else u.py *= -.3; } u.px *= 1 - 5 * dt; u.py *= 1 - 5 * dt;
    if (at(u.x, u.y) === 1 && !d.flies) { u.x += (rnd() - .5) * 6; u.y += (rnd() - .5) * 6; u.x = clamp(u.x, 6, ww - 6); u.y = clamp(u.y, 9, wh - 4); }
  }
  function index() { grid = []; teams = new Map(); gcols = Math.ceil(ww / G) + 1; for (const u of units) { u.nx ??= 0; u.ny ??= 0; const k = (u.y / G | 0) * gcols + (u.x / G | 0); const q = grid[k] ??= []; if (!q.length) q.team = u.team; else if (q.team !== u.team) q.team = -1; q.push(u); let l = teams.get(u.team); if (!l) teams.set(u.team, l = []); l.push(u); } }
  function turn(dt) {
    time += dt; index(); if (live()) { quiet += dt; for (let i = 0, n = units.length; i < n; i++) if (!units[i].dead) act(units[i], dt); }
    for (const s of shots) {
      s.t -= dt; if (s.kind === 'bullet') { s.x += s.vx * dt; s.y += s.vy * dt; if (at(s.x, s.y + 8) === 1) { s.t = 0; continue; } let hit = null; near(s.x, s.y + 8, 26, (u, d) => { if (!hit && u.team !== s.team && Math.hypot(u.x - s.x, u.y - 9 - s.y) < u.d.r * u.size + 5) hit = u; }, s.team); if (hit) { hurt(hit, s.dmg, s.from, true); s.t = 0; } continue; }
      const k = 1 - Math.max(0, s.t) / s.m; s.x = s.x0 + (s.X - s.x0) * k; s.y = s.y0 + (s.Y - s.y0) * k; s.z = Math.sin(k * Math.PI) * Math.min(70, 14 + s.m * 34); if (s.t > 0) continue;
      if (s.kind === 'grenade') boom(s.X, s.Y, 40, s.dmg, s.team, s.from); else { let best = null, bd = s.kind === 'snow' ? 20 : 13; near(s.X, s.Y, 40, (u, d) => { d -= u.d.r * u.size * .7; if (u.team !== s.team && d < bd) { bd = d; best = u; } }); if (best) { hurt(best, s.dmg, s.from, true); if (s.kind === 'snow' && !best.d.cold) { best.slow = 3; if (!best.d.heavy) best.stun = Math.max(best.stun, 1.2); } } if (s.kind === 'snow') spark(s.X, s.Y, 7, '#fff', 60, .4, 3); }
    }
    shots = shots.filter(s => s.t > 0); for (const f of fx) { f.t -= dt; if (f.vx !== undefined) { f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= 1 - 2.4 * dt; f.vy *= 1 - 2.4 * dt; } } fx = fx.filter(f => f.t > 0); if (units.some(u => u.dead)) units = units.filter(u => !u.dead);
    if (fighting && time > checkAt) { checkAt = time + .4; const n = [0, 0]; for (const u of units) n[u.team]++; if (!n[0] || !n[1] || quiet > 20) { fighting = false; seen = true; result = n[0] && n[1] || !n[0] && !n[1] ? "It's a draw!" : `${n[0] ? 'Red' : 'Blue'} wins with ${n[0] || n[1]} left!`; if (lost >= 10) ended(lost); sync(); } }
  }

  // ---- Painting ----
  function paint() {
    c.setTransform(dpr * zoom, 0, 0, dpr * zoom, 0, 0); if (shake > .3 && !calm.matches) c.translate((rnd() - .5) * shake, (rnd() - .5) * shake); c.drawImage(ground, 0, 0);
    if (mode === 'team' && !fighting) { c.fillStyle = RED + '22'; tall ? c.fillRect(0, 0, ww, wh / 2) : c.fillRect(0, 0, ww / 2, wh); c.fillStyle = BLUE + '22'; tall ? c.fillRect(0, wh / 2, ww, wh / 2) : c.fillRect(ww / 2, 0, ww / 2, wh); c.setLineDash([10, 8]); c.strokeStyle = '#fff9'; c.lineWidth = 2; c.beginPath(); tall ? (c.moveTo(0, wh / 2), c.lineTo(ww, wh / 2)) : (c.moveTo(ww / 2, 0), c.lineTo(ww / 2, wh)); c.stroke(); c.setLineDash([]); }
    for (const f of fx) if (f.body) { c.save(); c.globalAlpha = Math.min(.75, f.t); c.translate(f.x, f.y - 3); c.rotate((f.left ? -1 : 1) * -1.5); c.scale(f.size, f.size); c.drawImage(f.body.cv, -f.body.ox, -f.body.oy + 6, f.body.w, f.body.h); c.restore(); }
    units.sort((a, b) => (a.d.flies || 0) - (b.d.flies || 0) || a.y - b.y);
    for (const u of units) {
      const s = sprite(u.key, colorOf(u), u.d.flies || Math.hypot(u.vx, u.vy) > 4 ? (Math.sin(u.step * (u.d.flies ? 1.6 : 2)) > 0 ? 1 : -1) : 1, u.left), z = u.size, up = u.d.flies ? 26 : u.d.hops ? Math.max(0, Math.sin(u.step * 1.2)) * 6 * (Math.hypot(u.vx, u.vy) > 4) : 0, lean = u.lunge > 0 ? (u.left ? -4 : 4) : 0;
      if (u.d.flies) { c.fillStyle = '#0003'; c.beginPath(); c.ellipse(u.x, u.y, 24, 8, 0, 0, TAU); c.fill(); }
      if (u.slip > 0) { c.save(); c.translate(u.x, u.y - 4); c.rotate(u.slip * 9); c.drawImage(s.cv, -s.ox, -s.oy + 8, s.w, s.h); c.restore(); } else c.drawImage(s.cv, u.x - s.ox * z + lean, u.y - s.oy * z - up, s.w * z, s.h * z);
      if (u.slow > 0) { c.fillStyle = '#bfe9ff88'; c.beginPath(); c.ellipse(u.x, u.y - 9 * z, 8 * z, 12 * z, 0, 0, TAU); c.fill(); }
      if (u.d.heavy || u.max > 160) if (u.hp < u.max) { const w = u.d.r * 1.8, y = u.y - u.d.scale * 27 - up - 6; c.fillStyle = '#0009'; c.fillRect(u.x - w / 2, y, w, 4); c.fillStyle = '#7dff8a'; c.fillRect(u.x - w / 2, y, w * Math.max(0, u.hp / u.max), 4); }
    }
    for (const s of shots) { const z = s.z || 0; if (s.kind === 'bullet') { c.strokeStyle = '#fff2a8'; c.lineWidth = 2; c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.x - s.vx * .02, s.y - s.vy * .02); c.stroke(); } else if (s.kind === 'arrow') { const k = 1 - s.t / s.m, a = Math.atan2((s.Y - s.y0) / s.m - Math.cos(k * Math.PI) * 90, (s.X - s.x0) / s.m); c.strokeStyle = '#4a3018'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(s.x, s.y - z); c.lineTo(s.x - Math.cos(a) * 11, s.y - z - Math.sin(a) * 11); c.stroke(); } else { c.fillStyle = s.kind === 'snow' ? '#fff' : '#33363f'; c.beginPath(); c.arc(s.x, s.y - z, s.kind === 'snow' ? 5 : 3.4, 0, TAU); c.fill(); } }
    for (const f of fx) { if (f.body) continue; c.globalAlpha = clamp(f.t / f.m * 1.4, 0, 1); if (f.beam) { c.strokeStyle = f.c; c.lineWidth = f.r; c.beginPath(); c.moveTo(f.x, f.y); c.lineTo(f.X, f.Y); c.stroke(); } else if (f.ring) { c.strokeStyle = f.c; c.lineWidth = 3; c.beginPath(); c.ellipse(f.x, f.y, f.r * (1.1 - f.t / f.m), f.r * (1.1 - f.t / f.m) * .7, 0, 0, TAU); c.stroke(); } else { c.fillStyle = f.c; c.beginPath(); c.arc(f.x, f.y, f.grow ? f.r * (1.7 - f.t / f.m) : f.r, 0, TAU); c.fill(); } } c.globalAlpha = 1;
    if (mouse) { c.strokeStyle = '#fffc'; c.lineWidth = 1.5; c.beginPath(); c.arc(mouse.x, mouse.y, radius(), 0, TAU); c.stroke(); }
    if (result) { c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 ${Math.min(44, ww / 13)}px Figtree, sans-serif`; c.lineWidth = 7; c.lineJoin = 'round'; c.strokeStyle = ink; c.strokeText(result, ww / 2, wh * .3); c.fillStyle = result.startsWith('Red') ? '#ff9a9a' : result.startsWith('Blue') ? '#9accff' : '#fff'; c.fillText(result, ww / 2, wh * .3); }
    let t; if (mode === 'team') { let a = 0, b = 0; for (const u of units) u.team ? b++ : a++; t = !a && !b ? 'Draw one army on each side, then press Start.' : `Red ${a}, Blue ${b}`; } else { const n = {}; for (const u of units) { const k = KEYS[u.team]; n[k] = (n[k] || 0) + 1; } const l = Object.entries(n).sort((a, b) => b[1] - a[1]); t = l.length ? l.slice(0, 5).map(([k, v]) => `${U[k].name} ${v}`).join(', ') + (l.length > 5 ? `, and ${l.length - 5} more kinds` : '') : 'Draw some units, then draw a different kind to fight them.'; }
    if (units.length >= LIMIT) t += '. The field is full.'; if (info.textContent !== t) info.textContent = t;
  }

  // ---- Controls ----
  const B = (text, onclick, title = '') => el('button', { className: 'btn', textContent: text, onclick, title }), choice = (label, list, onchange) => { const s = el('select', {}, ...list.map(([value, textContent]) => el('option', { value, textContent }))); s.setAttribute('aria-label', label); s.onchange = () => onchange(s); return s; };
  const startB = B('Start', () => { if (fighting) { rewind(); } else if (seen && plan) rewind(); else begin(); sync(); }), pauseB = B('Pause', () => { paused = !paused; sync(); }), full = B('Fullscreen', () => document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen?.().catch(() => {}));
  startB.classList.add('main');
  const modeS = choice('Mode', [['free', 'Free for all'], ['team', 'Team battle']], s => { setMode(s.value); sync(); }), speedS = choice('Speed', [['.35', 'Slow'], ['1', 'Normal'], ['2.5', 'Fast']], s => speed = +s.value); speedS.value = '1';
  const sceneS = choice('Load a battle', [['', 'Battles'], ...Object.keys(SCENES).map(k => [k, k])], s => { if (s.value) load(s.value); s.value = ''; sync(); });
  const info = el('p', { className: 'labinfo muted' }), tip = el('p', { className: 'muted' }), tabs = el('div', { className: 'labtabs' }), items = el('div', { className: 'labitems' }), sizeI = el('input', { type: 'range', min: 1, max: 9, value: brush, oninput: () => size(+sizeI.value) }), sizeT = el('b', { textContent: brush }), eraseB = B('Erase', () => choose('erase'));
  root.append(el('div', { className: 'bar' }, B('All games', back), modeS, startB, pauseB, sceneS, speedS, B('Clear', () => { wipe(); seen = false; sync(); }), full), el('div', { className: 'labbox' }, cv), info, el('div', { className: 'labfoot' }, eraseB, el('label', {}, 'Brush size ', sizeI, sizeT), tip), tabs, items);
  if (!document.fullscreenEnabled) full.hidden = true;
  function sync() { modeS.value = mode; startB.hidden = mode !== 'team'; startB.textContent = fighting ? 'Stop' : seen && plan ? 'Set up again' : 'Start'; pauseB.textContent = paused ? 'Resume' : 'Pause'; pauseB.setAttribute('aria-pressed', paused); }
  function begin() { const n = [0, 0]; for (const u of units) n[u.team]++; if (!n[0] || !n[1]) { result = 'Both sides need an army!'; setTimeout(() => { if (result.startsWith('Both')) result = ''; }, 1600); return; } plan = { land: land.slice(), units: units.map(u => [u.key, u.x, u.y, u.team]) }; result = ''; fighting = true; seen = false; paused = false; quiet = lost = 0; }
  function rewind() { const p = plan; fighting = false; seen = false; plan = null; result = ''; shots = []; fx = []; units = []; if (!p) return; for (let i = 0; i < land.length; i++) { wallhp[i] = 100; land[i] = p.land[i]; tile(i); } for (const [k, x, y, t] of p.units) add(k, x, y, t); }
  function setMode(m) { if (mode === m) return; mode = m; fighting = false; plan = null; seen = false; result = ''; shots = []; for (const u of units) { u.aim = null; u.team = m === 'team' ? sideOf(u.x, u.y) : KEYS.indexOf(u.key === 'skeleton' ? 'necro' : u.key === 'anthill' ? 'ant' : u.key); } }
  function load(name) {
    const [m, ...list] = SCENES[name]; wipe(); seen = false; setMode(m); paused = false;
    for (const [k, x, y, w, h] of list) { const [X, Y, Q, H] = tall ? [y * ww, x * wh, h * ww, w * wh] : [x * ww, y * wh, w * ww, h * wh]; if (LAND[k]) { for (let j = Y / CELL | 0; j < Math.min(gh, Math.max(Y / CELL + 1, (Y + H) / CELL)); j++) for (let i = X / CELL | 0; i < Math.min(gw, Math.max(X / CELL + 1, (X + Q) / CELL)); i++) lay(j * gw + i, LAND[k][0]); } else { const gap = U[k].r * 2.5 + 2; for (let b = Y; b <= Y + H; b += gap) for (let a = X; a <= X + Q; a += gap) add(k, clamp(a + rnd() * 3, 8, ww - 8), clamp(b + rnd() * 3, 12, wh - 6)); } }
  }
  const css = k => LAND[k] ? LAND[k][3] : '';
  function menu() {
    tabs.replaceChildren(...GROUPS.map(g => { const b = B(g, () => { group = g; menu(); tabs.querySelector('[aria-pressed=true]').focus({ preventScroll: true }); }); b.setAttribute('aria-pressed', g === group); return b; }));
    items.replaceChildren(...(group === 'Terrain' ? Object.keys(LAND) : KEYS.filter(k => U[k].group === group)).map(k => { const b = B(LAND[k]?.[1] ?? U[k].name, () => choose(k)); b.dataset.k = k; if (css(k)) { const i = el('i'); i.style.background = css(k); b.prepend(i); } else { const p = el('canvas', { width: 68, height: 68 }), q = p.getContext('2d'), z = { dragon: 1.05, cavalry: 1.15, gator: 1.35, sniper: 1.3, grenadier: 1.15, mage: 1.05, necro: 1.25 }[k] || (['rat', 'ant', 'piranha', 'slime', 'snake', 'frog'].includes(k) ? 1.75 : 1.4); q.scale(z * 1.5, z * 1.5); q.translate(68 / z / 3 - (k === 'sniper' ? 4 : 1), 62 / z / 1.5); q.lineCap = q.lineJoin = 'round'; ART[k](q, 1); b.prepend(p); } return b; })); mark();
  }
  const mark = () => { for (const b of items.children) b.setAttribute('aria-pressed', b.dataset.k === tool); eraseB.setAttribute('aria-pressed', tool === 'erase'); };
  function choose(k) { tool = k; mark(); tip.textContent = k === 'erase' ? 'Rub out units and terrain. Right-click does this too.' : LAND[k] ? `${LAND[k][1]}. ${LAND[k][2]}` : `${U[k].name}. ${U[k].tip}`; }
  const radius = () => brush === 1 ? 6 : brush * 9, size = n => { brush = clamp(n, 1, 9); sizeI.value = brush; sizeT.textContent = brush; };
  function dab(x, y, use) {
    const R = radius(); if (use === 'erase') { for (const u of units) if (Math.hypot(u.x - x, u.y - 6 - y) < R + u.d.r * .6) u.dead = true; units = units.filter(u => !u.dead); }
    if (use === 'erase' || LAND[use]) { const k = LAND[use]?.[0] ?? 0, dots = k > 4; if (dots && brush === 1) { const i = clamp(y / CELL | 0, 0, gh - 1) * gw + clamp(x / CELL | 0, 0, gw - 1); lay(i, k); return; } for (let j = Math.max(0, (y - R) / CELL | 0); j <= Math.min(gh - 1, (y + R) / CELL); j++) for (let i = Math.max(0, (x - R) / CELL | 0); i <= Math.min(gw - 1, (x + R) / CELL); i++) if (Math.hypot(i * CELL + 5 - x, j * CELL + 5 - y) < R + 2 && (!dots || i % 3 === 0 && j % 3 === 0)) lay(j * gw + i, k); return; }
    const d = U[use], gap = d.r * 2.5 + 2, free = (X, Y) => X > 6 && Y > 9 && X < ww - 6 && Y < wh - 4 && (d.flies || at(X, Y) !== 1) && !units.some(u => Math.abs(u.x - X) < gap && Math.abs(u.y - Y) < gap && Math.hypot(u.x - X, u.y - Y) < Math.min(gap * .82, (u.d.r + d.r) * 1.05));
    if (brush === 1 || gap > R * 1.5) { if (free(x, y + 6)) add(use, x, y + 6); return; }
    for (let j = Math.ceil((y - R) / gap); j * gap <= y + R; j++) for (let i = Math.ceil((x - R) / gap - 1); i * gap <= x + R; i++) { const X = i * gap + (j & 1) * gap / 2 + (rnd() - .5) * 4, Y = j * gap + (rnd() - .5) * 4; if (Math.hypot(X - x, Y - y) <= R && free(X, Y)) add(use, X, Y); }
  }
  const spot = ev => { const r = cv.getBoundingClientRect(); return { x: (ev.clientX - r.left) / r.width * ww, y: (ev.clientY - r.top) / r.height * wh }; }, using = () => drawing === 2 ? 'erase' : tool;
  cv.onpointerdown = ev => { ev.preventDefault(); cv.focus({ preventScroll: true }); try { cv.setPointerCapture(ev.pointerId); } catch {} mouse = spot(ev); if (seen && plan) { rewind(); sync(); } if (result.startsWith('Both')) result = ''; drawing = ev.button === 2 ? 2 : 1; dab(mouse.x, mouse.y, using()); pourAt = time + .35; };
  cv.onpointermove = ev => { const m = spot(ev); if (drawing && mouse) { const n = Math.ceil(Math.hypot(m.x - mouse.x, m.y - mouse.y) / Math.max(6, radius() * .6)); for (let k = 1; k <= n; k++) dab(mouse.x + (m.x - mouse.x) * k / n, mouse.y + (m.y - mouse.y) * k / n, using()); } mouse = m; };
  cv.onpointerup = cv.onpointercancel = ev => { drawing = 0; if (ev.pointerType !== 'mouse') mouse = null; }; cv.onpointerleave = () => { if (!drawing) mouse = null; }; cv.oncontextmenu = ev => ev.preventDefault();
  cv.addEventListener('wheel', ev => { ev.preventDefault(); size(brush + Math.sign(-ev.deltaY)); }, { passive: false });
  addEventListener('keydown', ev => {
    if (!on || ev.ctrlKey || ev.metaKey || ev.altKey || document.querySelector('dialog[open]') || ev.target.closest?.('input,select,nav,.quick')) return; const k = ev.key.toLowerCase(); if (k === ' ' && ev.target.tagName === 'BUTTON') return;
    if (k === ' ' || k === 'p') { ev.preventDefault(); if (!ev.repeat) pauseB.onclick(); } else if (k === '[') size(brush - 1); else if (k === ']') size(brush + 1); else if (k === 'e') choose('erase'); else if (k === 'f') full.onclick(); else if (k === 'escape' && !document.fullscreenElement) back();
  });
  function fit() {
    if (!on) return; const all = document.fullscreenElement === root, room = root.clientWidth - (all ? 32 : 0), high = Math.max(240, innerHeight - (innerWidth < 760 ? 390 : 330) + (all ? 70 : 0));
    if (!ww) { const k = room < 600 ? 1.25 : Math.max(1, 1000 / room); gw = Math.round(room * k / CELL); gh = Math.round(high * k / CELL); ww = gw * CELL; wh = gh * CELL; tall = wh > ww; land = new Uint8Array(gw * gh); wallhp = new Uint8Array(gw * gh).fill(100); ground.width = ww; ground.height = wh; for (let i = 0; i < land.length; i++) tile(i); load('Zombie outbreak'); sync(); }
    const z = Math.min(room / ww, high / wh); dpr = Math.min(2, devicePixelRatio || 1); zoom = z; const best = Math.max(1, Math.min(2.5, dpr * z)); if (best !== sharp) { sharp = best; for (const k in sprites) delete sprites[k]; } cv.width = Math.round(ww * z * dpr); cv.height = Math.round(wh * z * dpr); cv.style.width = ww * z + 'px'; cv.style.height = wh * z + 'px';
  }
  addEventListener('resize', fit); document.addEventListener('fullscreenchange', () => setTimeout(fit, 60)); addEventListener('sic', e => { if (e.detail.type === 'pause' && on) { paused = true; sync(); } });
  function loop(now) {
    raf = requestAnimationFrame(loop); owed = Math.min(4, owed + Math.min(100, now - last) / 16.67 * speed); last = now; if (paused) owed = 0; const t0 = performance.now(); while (owed >= 1) { owed--; turn(1 / 60); if (performance.now() - t0 > 20) owed = 0; }
    if (drawing && mouse && !paused && time > pourAt) { pourAt = time + .3; dab(mouse.x, mouse.y, using()); } shake *= .88; paint();
  }
  menu(); choose('soldier'); sync();
  return {
    open() { on = true; root.hidden = false; fit(); last = performance.now(); owed = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); },
    close() { if (!on) return false; on = false; drawing = 0; mouse = null; cancelAnimationFrame(raf); if (document.fullscreenElement) document.exitFullscreen(); root.hidden = true; return true; },
  };
}
