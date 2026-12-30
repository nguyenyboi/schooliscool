export const $ = id => document.getElementById(id);
export const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('sic_' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('sic_' + k, JSON.stringify(v)); } catch {} },
};
export const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
// Tell the rest of the site something happened (see level.js).
export const emit = (type, data = {}) => dispatchEvent(new CustomEvent('sic', { detail: { type, ...data } }));
// What the visitor is using, worked out from what the browser says about itself.
export function device(ua = navigator.userAgent, platform = navigator.userAgentData?.platform || '', touch = navigator.maxTouchPoints) {
  const all = `${ua} ${platform}`, is = re => re.test(all);
  if (is(/Xbox/i)) return 'Xbox'; if (is(/PlayStation/i)) return 'PlayStation'; if (is(/Nintendo/i)) return 'Nintendo';
  if (is(/CrOS|Chrome ?OS|Chromium OS/i)) return 'ChromeOS'; if (is(/iPhone|iPod/)) return 'iPhone';
  if (is(/iPad/) || is(/Macintosh/) && touch > 1) return 'iPad'; // iPads pretend to be Macs, but Macs have no touchscreen
  if (is(/Tizen|Web0S|SmartTV|SMART-TV|AppleTV|GoogleTV|Android TV/i)) return 'Smart TV'; if (is(/Android/)) return 'Android';
  if (is(/Windows/)) return 'Windows'; if (is(/Mac/)) return 'Mac'; if (is(/Linux|X11/)) return 'Linux';
  return 'Unknown device';
}
// Browsers call Windows 10 and 11 the same thing in their user agent. Only navigator.userAgentData knows which it is (Chrome, Edge and Opera have it).
export async function exactDevice() {
  const name = device(), nt = navigator.userAgent.match(/Windows NT (\d+\.\d+)/)?.[1]; if (name !== 'Windows') return name;
  try {
    const { platformVersion } = await navigator.userAgentData.getHighEntropyValues(['platformVersion']), [big, small] = platformVersion.split('.').map(Number);
    if (big >= 13) return 'Windows 11'; if (big > 0) return 'Windows 10'; const old = { 1: 'Windows 7', 2: 'Windows 8', 3: 'Windows 8.1' }[small]; if (old) return old;
  } catch {}
  return { '6.1': 'Windows 7', '6.2': 'Windows 8', '6.3': 'Windows 8.1', '10.0': 'Windows 10/11' }[nt] || 'Windows';
}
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
