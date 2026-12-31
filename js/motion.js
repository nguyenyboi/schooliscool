// Smooth movement for the whole page: things that spring in, cards that lean toward the mouse, and a cover that grows into its game.
// All of it stops when the visitor's device or the setting "Smooth animations" says so.
import { calm } from './util.js';

export const moving = () => prefs.motion && !calm.matches;
export const SPRING = globalThis.CSS?.supports?.('transition-timing-function', 'linear(0, 1)') ? 'linear(0, .009, .035 2.1%, .141, .281 6.7%, .723 12.9%, .938 16.7%, 1.017, 1.077, 1.121, 1.149 24.3%, 1.159, 1.163, 1.161, 1.154 29.9%, 1.129 32.8%, 1.051 39.6%, 1.017 43.1%, .991, .977 51%, .974 53.8%, .975 57.1%, .997 69.8%, 1.003 76.9%, 1)' : 'cubic-bezier(.3,1.35,.5,1)';
const OUT = 'cubic-bezier(.2,.8,.2,1)', onScreen = r => r.width && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;

// Things on screen come in one after the other.
const ITEMS = '.hero,.shelf button,#list .card,.tool,.pcard,.col>*,.setting,.room,aside';
export function arrive(root, items = ITEMS) {
  if (!moving()) return; const seen = [...root.querySelectorAll(items)].filter(e => onScreen(e.getBoundingClientRect())).filter((e, _, all) => !all.some(o => o !== e && o.contains(e))).slice(0, 36);
  seen.forEach((e, i) => e.animate([{ opacity: 0, transform: 'translateY(22px) scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 40 + Math.min(i * 22, 380), easing: OUT, fill: 'backwards' }));
}
// Cards slide to their new places after a search or another order, instead of jumping there.
export function rearrange(cards, change) {
  if (!moving()) return change(); const was = new Map(); for (const c of cards) if (!c.hidden) { const r = c.getBoundingClientRect(); if (onScreen(r)) was.set(c, r); }
  change(); let n = 0;
  for (const [c, r] of cards.filter(c => !c.hidden).map(c => [c, c.getBoundingClientRect()]).filter(([, r]) => onScreen(r)).slice(0, 48)) {
    const o = was.get(c); if (o && Math.abs(o.left - r.left) + Math.abs(o.top - r.top) < 1) continue;
    c.animate(o ? [{ transform: `translate(${o.left - r.left}px,${o.top - r.top}px)` }, { transform: 'none' }] : [{ opacity: 0, transform: 'scale(.86)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: o ? 0 : Math.min(n++ * 14, 200), easing: OUT, fill: 'backwards' });
  }
}
// Moves a picture from one place on the screen to another, then takes it away.
function fly(pic, a, b, ra, rb, ms) {
  Object.assign(pic.style, { position: 'fixed', zIndex: 40, margin: 0, objectFit: 'cover', objectPosition: 'center 70%', pointerEvents: 'none', boxShadow: '0 24px 60px #0009' }); pic.setAttribute('aria-hidden', 'true'); document.body.append(pic);
  const at = (r, radius) => ({ left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', borderRadius: radius });
  const m = pic.animate([{ ...at(a, ra), opacity: 1 }, { ...at(b, rb), opacity: 1, offset: .72, easing: 'ease-in' }, { ...at(b, rb), opacity: 0 }], { duration: ms, easing: 'cubic-bezier(.3,.9,.3,1)', fill: 'both' }); m.onfinish = m.oncancel = () => pic.remove();
}
// Returns how long to hold the game still.
export function grow(img, rect, to) {
  if (!moving() || !img?.naturalWidth || !rect || !onScreen(rect)) return 0; const r = to.getBoundingClientRect(); if (!r.width) return 0;
  const pic = img.cloneNode(); pic.removeAttribute('loading'); fly(pic, rect, r, '18px', '12px', 560); return 400;
}
export function shrink(canvas, rect, to) {
  const r = to.getBoundingClientRect(); if (!moving() || !rect.width || !onScreen(rect) || !onScreen(r)) return;
  const pic = document.createElement('canvas'); pic.width = canvas.width; pic.height = canvas.height; pic.getContext('2d').drawImage(canvas, 0, 0); pic.style.background = '#10211c'; fly(pic, rect, r, '12px', '18px', 460);
}

// Cards lean toward the mouse, with a light where it points.
export function initMotion() {
  let el = null, x = 0, y = 0, due = false; const LEAN = '.card,.shelf button,.pcard,.hero';
  const off = e => { for (const k of ['--rx', '--ry']) e.style.removeProperty(k); };
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || !moving()) return; const now = e.target.closest?.(LEAN) || null; if (el && el !== now) off(el); el = now; x = e.clientX; y = e.clientY; if (!el || due) return; due = true;
    requestAnimationFrame(() => { due = false; if (!el) return; const r = el.getBoundingClientRect(), a = Math.min(1, Math.max(0, (x - r.left) / r.width)), b = Math.min(1, Math.max(0, (y - r.top) / r.height)); const s = el.style; s.setProperty('--ry', ((a - .5) * 14).toFixed(2) + 'deg'); s.setProperty('--rx', ((.5 - b) * 12).toFixed(2) + 'deg'); s.setProperty('--mx', (a * 100).toFixed(1) + '%'); s.setProperty('--my', (b * 100).toFixed(1) + '%'); });
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { if (el) off(el); el = null; });
  document.documentElement.style.setProperty('--spring', SPRING);
}
