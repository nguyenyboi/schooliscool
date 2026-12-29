export const $ = id => document.getElementById(id);
export const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('sic_' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('sic_' + k, JSON.stringify(v)); } catch {} },
};
export const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
// Tell the rest of the site something happened (see level.js).
export const emit = (type, data = {}) => dispatchEvent(new CustomEvent('sic', { detail: { type, ...data } }));
export const pick = a => a[Math.random() * a.length | 0];
export const calm = matchMedia('(prefers-reduced-motion: reduce)');

// Arithmetic without eval: + - * / % ^ ( ) and sqrt.
export function calc(src) {
  const t = src.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/√/g, 'sqrt').match(/\d+\.?\d*|\.\d+|sqrt|[-+*/%^()]|\S/g) || [];
  let i = 0;
  const bad = () => { throw new Error('bad expression'); };
  const sum = () => { let v = term(); while (t[i] === '+' || t[i] === '-') v = t[i++] === '+' ? v + term() : v - term(); return v; };
  const term = () => { let v = unary(); while (/^[*/%]$/.test(t[i] ?? '')) { const o = t[i++], r = unary(); v = o === '*' ? v * r : o === '/' ? v / r : v % r; } return v; };
  const unary = () => t[i] === '-' ? (i++, -unary()) : t[i] === '+' ? (i++, unary()) : power();
  const power = () => { const b = atom(); return t[i] === '^' ? (i++, b ** unary()) : b; };
  const atom = () => {
    const k = t[i++] ?? bad();
    if (k === '(') { const v = sum(); if (t[i++] !== ')') bad(); return v; }
    if (k === 'sqrt') return Math.sqrt(atom());
    return /^[\d.]/.test(k) ? +k : bad();
  };
  const v = sum();
  if (i < t.length || !Number.isFinite(v)) bad();
  return +v.toPrecision(12);
}
