// Understands math asked in normal words, no AI: solve("whats half of 80") -> { text: 'half of 80 is 40', value: 40, how: '...' } or null.
// "last" is the previous answer, so "times 3" or "double that" can carry on from it.
import { calc } from './util.js';

const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'], BIG = { hundred: 100, thousand: 1e3, million: 1e6, billion: 1e9 };
const small = w => ONES.includes(w) ? ONES.indexOf(w) : TENS.indexOf(w) > 1 ? TENS.indexOf(w) * 10 : null;
// "two hundred and five" -> 205
function digits(s) {
  const word = `(?:${[...ONES, ...TENS.filter(Boolean)].join('|')})`, big = '(?:hundred|thousand|million|billion)';
  return s.replace(new RegExp(`\\b(${TENS.filter(Boolean).join('|')})-(?=${word}\\b)`, 'g'), '$1 ')
    .replace(new RegExp(`\\ba (?=${big}\\b)`, 'g'), 'one ')
    .replace(new RegExp(`\\b(?:${word}|\\d+(?:\\.\\d+)?(?= ${big}\\b))(?: ${big}(?: and(?= ${word}\\b))?| ${word})*\\b`, 'g'), m => {
      let total = 0, part = 0, prev = null; const out = [];
      for (const w of m.split(' ')) {
        if (w === 'and') continue;
        if (BIG[w]) { if (w === 'hundred') part = (part || 1) * 100; else { total += (part || 1) * BIG[w]; part = 0; } prev = 'big'; continue; }
        const n = small(w) ?? +w;
        if (prev !== null && prev !== 'big' && !(prev >= 20 && n < 10 && n > 0)) { out.push(total + part); total = part = 0; } // "five six" is two numbers
        part += n; prev = n;
      }
      return [...out, total + part].join(' ');
    });
}

const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
const isPrime = n => { if (n < 2 || n % 1) return false; for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return true; };
function fraction(v) { // simplest fraction equal to v, if there's a small one
  for (let d = 2; d <= 1000; d++) { const n = Math.round(v * d); if (Math.abs(n / d - v) < 1e-10) return `${n}/${d}`; }
  return null;
}
export function show(v) {
  if (v === 0) return '0';
  const a = Math.abs(v); if (a >= 1e15 || a < 1e-4) return String(+v.toPrecision(6));
  return v.toLocaleString('en-US', { maximumFractionDigits: 4 });
}
const exact = v => Math.abs(v - +v.toFixed(4)) < 1e-11 * Math.max(1, Math.abs(v));
const eq = v => (exact(v) || Math.abs(v) >= 1e15 || Math.abs(v) < 1e-4 ? '= ' : '≈ ') + show(v);
const is = v => (exact(v) ? 'is ' : 'is about ') + show(v);
const val = s => { s = String(s).replace(/ /g, ''); const [a, b] = s.split('/'); return b ? a / b : +a; };
const pretty = e => e.replace(/\s+/g, '').replace(/(?<=[\d)])([+\-*/%^])/g, ' $1 ').replace(/\*/g, '×').replace(/ \/ /g, ' ÷ ').replace(/ \^ /g, '^').replace(/ % /g, ' mod ').replace(/sqrt/g, '√').trim();

// One step at a time: brackets, powers, times/divide, plus/minus.
function steps(e) {
  e = e.replace(/\s+/g, '');
  const one = e.match(/^(\d+(?:\.\d+)?)([+\-*/])(\d+(?:\.\d+)?)$/); // a single sum: say how to do it in your head
  if (one) {
    const [, x, op, y] = one, a = +x, b = +y, whole = a % 1 === 0 && b % 1 === 0, tens = n => n - n % 10;
    if (op === '*' && whole) {
      const [p, q] = a >= b ? [a, b] : [b, a];
      return p > 10 && p < 1000 && p % 10 ? `split up the ${p}: ${tens(p)} × ${q} = ${show(tens(p) * q)}, and ${p % 10} × ${q} = ${show(p % 10 * q)}. add those and you get ${show(p * q)}` : `${show(p)} × ${show(q)} is ${show(p)} added up ${show(q)} times`;
    }
    if (op === '/' && b) return a % b === 0 ? `${show(b)} × ${show(a / b)} = ${show(a)}, so ${show(a)} ÷ ${show(b)} = ${show(a / b)}` : whole ? `${show(b)} fits into ${show(a)} ${show(Math.floor(a / b))} times with ${show(a % b)} left over, and ${show(a % b)} ÷ ${show(b)} gives the rest` : `${show(a)} split into ${show(b)} equal parts`;
    if (whole && b > 10 && b < 1000 && b % 10) { const m = op === '+' ? 1 : -1; return `do the ${b} in two parts: ${show(a)} ${op} ${tens(b)} = ${show(a + m * tens(b))}, then ${op} ${b % 10} = ${show(a + m * b)}`; }
    return op === '+' ? `start at ${show(a)} and count up ${show(b)}` : `start at ${show(a)} and count down ${show(b)}`;
  }
   const out = [pretty(e)], n = '(\\d+(?:\\.\\d+)?)', neg = '(-?\\d+(?:\\.\\d+)?)';
  for (let i = 0; i < 8; i++) {
    const before = e, inner = e.match(/\(([^()]*)\)/), part = inner ? inner[1] : e;
    let next = part;
    for (const re of [`sqrt${n}`, `${n}\\^${neg}`, `${n}[*/%]${neg}`, `(?<![\\d.)])${neg}[+\\-]${n}`]) { next = part.replace(new RegExp(re), m => +calc(m).toFixed(6)); if (next !== part) break; }
    e = inner ? e.replace(inner[0], /^-?[\d.]+$/.test(next) && !/^-/.test(next) ? next : `(${next})`) : next;
    if (inner && next === part) e = before.replace(inner[0], next);
    e = e.replace(/\+-/g, '-').replace(/--/g, '+');
    if (e === before) break;
    out.push(pretty(e));
  }
  return out.length > 1 ? out.join(' → ') : null;
}

// ---- equations with one unknown ----
function poly(src, x) { // "2x + 5" -> [5, 2, 0]
  const t = src.replace(/\s+/g, '').match(/\d+\.?\d*|\.\d+|[a-z]|[-+*/^()]|./g) || []; let i = 0;
  const fail = () => { throw new Error('no'); }, add = (a, b, k = 1) => a.map((v, j) => v + k * b[j]);
  const mul = (a, b) => { const r = [0, 0, 0]; a.forEach((p, j) => b.forEach((q, k) => { if (p * q) j + k > 2 ? fail() : r[j + k] += p * q; })); return r; };
  const sum = () => { let v = term(); while (t[i] === '+' || t[i] === '-') v = t[i++] === '+' ? add(v, term()) : add(v, term(), -1); return v; };
  const term = () => { let v = sign(); for (;;) { if (t[i] === '*') { i++; v = mul(v, sign()); } else if (t[i] === '/') { i++; const d = sign(); if (d[1] || d[2] || !d[0]) fail(); v = v.map(c => c / d[0]); } else if (t[i] === '(' || t[i] === x || /^[\d.]/.test(t[i] ?? '')) v = mul(v, pow()); else return v; } };
  const sign = () => t[i] === '-' ? (i++, sign().map(c => -c)) : t[i] === '+' ? (i++, sign()) : pow();
  const pow = () => { const b = atom(); if (t[i] !== '^') return b; i++; const e = +t[i++]; if (!(e >= 0 && e <= 4 && e % 1 === 0)) fail(); let r = [1, 0, 0]; for (let k = 0; k < e; k++) r = mul(r, b); return r; };
  const atom = () => { const k = t[i++]; if (k === '(') { const v = sum(); if (t[i++] !== ')') fail(); return v; } return k === x ? [0, 1, 0] : /^[\d.]/.test(k ?? '') ? [+k, 0, 0] : fail(); };
  const v = sum(); if (i < t.length) fail(); return v;
}
function equation(s) {
  const e = s.replace(/^(?:.*\b(?:solve|find|figure out)\b(?: for)?(?: [a-z]\b(?= (?:in|if|when|:|,)))?(?: in| if| when|:|,)?|.*\b(?:if|when)\b|for [a-z]\b[:,]?)/, '').replace(/,? (?:what is|whats|find|solve for|then what is|for) [a-z]\??$/, '').replace(/²/g, '^2').replace(/ squared/g, '^2').replace(/[?!.]+$/, '');
  const [l, r, more] = e.split('='); if (r === undefined || more !== undefined || !/^[\da-z\s.+\-*/^()]+$/.test(l + r)) return null;
  const vars = new Set((l + r).match(/[a-z]+/g) || []); if (vars.size !== 1) return null;
  const x = [...vars][0]; if (x.length > 1) return null;
  let c; try { const a = poly(l, x), b = poly(r, x); c = a.map((v, i) => +(v - b[i]).toPrecision(12)); } catch { return null; }
  const [k, b, a] = c, put = v => `${show(v)}${v % 1 && fraction(v) ? ` (${fraction(v)})` : ''}`;
  if (!a && !b) return { text: k ? `that can't be true for any ${x}. no solution` : `any ${x} works, both sides are the same`, value: null };
  if (!a) { const v = -k / b; return { text: `${x} = ${put(v)}`, value: v, how: b === 1 ? `move the plain numbers to one side and you get ${x} = ${show(-k)}` : `get the ${x} part alone: ${show(b)}${x} = ${show(-k)}. then divide both sides by ${show(b)}` }; }
  const d = b * b - 4 * a * k, how = `quadratic formula: ${x} = (-b ± √(b² - 4ac)) / 2a with a = ${show(a)}, b = ${show(b)}, c = ${show(k)}. the part under the root is ${show(d)}`;
  if (d < 0) return { text: `no real answer. b² - 4ac is ${show(d)}, and you can't take the root of a negative`, value: null, how };
  const p = (-b + Math.sqrt(d)) / (2 * a), q = (-b - Math.sqrt(d)) / (2 * a);
  return { text: d === 0 ? `${x} = ${put(p + 0)}` : `${x} = ${put(Math.max(p, q))} or ${x} = ${put(Math.min(p, q))}`, value: null, how };
}

// ---- units ----
const UNITS = {
  length: { mm: .001, millimeter: .001, cm: .01, centimeter: .01, m: 1, meter: 1, km: 1000, kilometer: 1000, inch: .0254, inches: .0254, foot: .3048, feet: .3048, ft: .3048, yard: .9144, mile: 1609.344 },
  weight: { mg: .001, g: 1, gram: 1, kg: 1000, kilogram: 1000, kilo: 1000, oz: 28.349523125, ounce: 28.349523125, lb: 453.59237, pound: 453.59237, ton: 907184.74, tonne: 1e6 },
  time: { ms: .001, millisecond: .001, second: 1, sec: 1, minute: 60, min: 60, hour: 3600, hr: 3600, day: 86400, week: 604800, year: 31536000 },
  volume: { ml: 1, milliliter: 1, l: 1000, liter: 1000, cup: 236.5882365, pint: 473.176473, quart: 946.352946, gallon: 3785.411784, tablespoon: 14.78676478, teaspoon: 4.92892159 },
  data: { kb: 1, mb: 1000, gb: 1e6, tb: 1e9, kilobyte: 1, megabyte: 1000, gigabyte: 1e6, terabyte: 1e9 },
};
const unit = u => { for (const g of Object.values(UNITS)) for (const k of [u, u.replace(/s$/, ''), u.replace(/es$/, '')]) if (Object.hasOwn(g, k)) return [g, g[k]]; return null; };
function convert(s) {
  let m = s.match(/(-?[\d.]+) ?(?:degrees? )?(f|c|fahrenheit|celsius)\b.*?\b(?:to|in|into|as) (?:degrees? )?(f|c|fahrenheit|celsius)\b/);
  if (m && m[2][0] !== m[3][0]) { const f = m[2][0] === 'f', v = f ? (m[1] - 32) * 5 / 9 : m[1] * 9 / 5 + 32; return { text: `${m[1]}°${f ? 'F' : 'C'} is ${show(+v.toFixed(1))}°${f ? 'C' : 'F'}`, value: v, how: f ? 'subtract 32, then times 5/9' : 'times 9/5, then add 32' }; }
  let n, from, to;
  if ((m = s.match(/([\d.]+(?:\/\d+)?) ?([a-z]+) (?:to|in|into|as|is how many|equals how many) ([a-z]+)\b/))) [, n, from, to] = m;
  else if ((m = s.match(/how many ([a-z]+) (?:are |is |are there |do i have )?(?:in|per|make) (?:up )?([\d.]+(?:\/\d+)?|an?|one half|half an?) ?([a-z]+)/))) [, to, n, from] = m;
  if (!m) return null;
  n = /^an?$/.test(n) ? 1 : /half/.test(n) ? .5 : val(n);
  const a = unit(from), b = unit(to); if (!a || !b || a[0] !== b[0] || a[1] === b[1]) return null;
  const v = n * a[1] / b[1], r = a[1] / b[1];
  return { text: `${show(n)} ${from} ${is(v)} ${to}`, value: v, how: r >= 1 ? `1 ${from.replace(/(?<=..)s$/, '')} is ${show(r)} ${to}, so times ${show(r)}` : `1 ${to.replace(/(?<=..)s$/, '')} is ${show(1 / r)} ${from}, so divide by ${show(1 / r)}` };
}

// ---- things with a name ----
const N = '(-?\\d+(?:\\.\\d+)?(?:\\/\\d+)?)', re = (s, f = '') => new RegExp(s.replaceAll('#', N), f);
const nums = s => (s.match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
const FORMS = [
  // percent
  [re('# ?% (?:off|discount)(?: of| on)? #|# with (?:a )?# ?% (?:off|discount)'), (a, b, c, d) => { const p = a ?? d, x = b ?? c, off = x * p / 100; return [`${show(p)}% off ${show(x)} ${is(x - off)}. you save ${show(off)}`, x - off, `${show(p)}% of ${show(x)} is ${show(off)}, and ${show(x)} - ${show(off)} = ${show(x - off)}`]; }],
  [re('# ?% (?:tip|tax)(?: on| of| for)? #'), (p, x) => { const t = x * p / 100; return [`that's ${show(t)}, so ${show(x + t)} total`, x + t, `${show(x)} × ${show(p)} ÷ 100 = ${show(t)}, then add it on`]; }],
  [re('# ?% of #'), (p, x) => [`${show(p)}% of ${show(x)} ${is(p * x / 100)}`, p * x / 100, `${show(p)}% means ${show(p)} out of 100, so ${show(x)} × ${show(p)} ÷ 100`]],
  [re('^(?:what )?(?:%|percent(?:age)?) of # is #'), (x, p) => x ? [`${show(p)} ${is(p / x * 100)}% of ${show(x)}`, p / x * 100, `${show(p)} ÷ ${show(x)} × 100`] : null],
  [re('# (?:is|as) (?:what|a) (?:%|percent(?:age)?) of #|# out of # (?:as|in|is|to) (?:a |what )?(?:%|percent)'), (a, b, c, d) => { const p = a ?? c, x = b ?? d; return x ? [`${show(p)} out of ${show(x)} ${is(p / x * 100)}%`, p / x * 100, `${show(p)} ÷ ${show(x)} × 100`] : null; }],
  [re('(increase|decrease|raise|lower|reduce) # by # ?%'), (w, x, p) => { const up = /^(in|ra)/.test(w), v = x * (1 + (up ? p : -p) / 100); return [`${show(x)} ${up ? 'plus' : 'minus'} ${show(p)}% ${is(v)}`, v, `${show(p)}% of ${show(x)} is ${show(x * p / 100)}, then ${up ? 'add' : 'subtract'} it`]; }],
  [re('(?:%|percent(?:age)?) (?:change|increase|decrease|difference) from # to #'), (a, b) => a ? [`that's a ${show(Math.abs((b - a) / a * 100))}% ${b >= a ? 'increase' : 'decrease'}`, (b - a) / a * 100, `(${show(b)} - ${show(a)}) ÷ ${show(a)} × 100`] : null],
  // parts and multiples
  [re('(half|a third|a quarter|a fourth|a fifth|a tenth|two thirds|2 thirds|three quarters|3 quarters|double|twice|triple) (?:of )?(?:of )?#'), (w, x) => { const k = { half: 1 / 2, 'a third': 1 / 3, 'a quarter': 1 / 4, 'a fourth': 1 / 4, 'a fifth': 1 / 5, 'a tenth': 1 / 10, 'two thirds': 2 / 3, '2 thirds': 2 / 3, 'three quarters': 3 / 4, '3 quarters': 3 / 4, double: 2, twice: 2, triple: 3 }[w], v = x * k; return [`${w} ${k < 1 ? 'of ' : ''}${show(x)} ${is(v)}`, v, k < 1 ? `${show(x)} × ${fraction(k)}` : `${show(x)} × ${k}`]; }],
  [re('(\\d+)/(\\d+) of #'), (a, b, x) => b ? [`${a}/${b} of ${show(x)} ${is(x * a / b)}`, x * a / b, `${show(x)} ÷ ${b} = ${show(x / b)}, then × ${a}`] : null],
  // shapes
  [re('area of (?:a |the )?circle.*?(radius|diameter)(?: of| is| =)? ?#'), (w, r) => { if (w === 'diameter') r /= 2; return [`the area is about ${show(+(Math.PI * r * r).toFixed(2))}`, Math.PI * r * r, `π × radius² = π × ${show(r)}²`]; }],
  [re('circumference.*?(radius|diameter)(?: of| is| =)? ?#'), (w, r) => { if (w === 'diameter') r /= 2; return [`about ${show(+(2 * Math.PI * r).toFixed(2))}`, 2 * Math.PI * r, `2 × π × radius = 2 × π × ${show(r)}`]; }],
  [re('area of (?:a |the )?triangle\\D*#\\D+#'), (b, h) => [`the area ${is(b * h / 2)}`, b * h / 2, `base × height ÷ 2 = ${show(b)} × ${show(h)} ÷ 2`]],
  [re('area of (?:a |the )?(?:rectangle|room|box|rectangular)\\D*#\\D+#|area of (?:a |the )?# ?(?:by|x|\\*) ?#'), (a, b, c, d) => { const w = a ?? c, h = b ?? d; return [`the area ${is(w * h)}`, w * h, `length × width = ${show(w)} × ${show(h)}`]; }],
  [re('perimeter of (?:a |the )?(?:rectangle|room)?\\D*#\\D+#$'), (a, b) => [`the perimeter ${is(2 * (a + b))}`, 2 * (a + b), `2 × (${show(a)} + ${show(b)})`]],
  [re('(area|perimeter) of (?:a |the )?square\\D*#'), (w, a) => w === 'area' ? [`the area ${is(a * a)}`, a * a, `side × side = ${show(a)} × ${show(a)}`] : [`the perimeter ${is(4 * a)}`, 4 * a, `4 sides, so 4 × ${show(a)}`]],
  [re('volume of (?:a |the )?cube\\D*#'), a => [`the volume ${is(a ** 3)}`, a ** 3, `side × side × side = ${show(a)}³`]],
  [re('volume of (?:a |the )?sphere\\D*#'), r => [`about ${show(+(4 / 3 * Math.PI * r ** 3).toFixed(2))}, if ${show(r)} is the radius`, 4 / 3 * Math.PI * r ** 3, `4/3 × π × ${show(r)}³`]],
  [re('volume of (?:a |the )?cylinder.*?radius\\D*#.*?height\\D*#'), (r, h) => [`about ${show(+(Math.PI * r * r * h).toFixed(2))}`, Math.PI * r * r * h, `π × radius² × height = π × ${show(r)}² × ${show(h)}`]],
  [re('volume of (?:a |the )?\\D*#\\D+#\\D+#$'), (a, b, c) => [`the volume ${is(a * b * c)}`, a * b * c, `${show(a)} × ${show(b)} × ${show(c)}`]],
  [re('(?:hypotenuse|pythagor\\w+)\\D*#\\D+#'), (a, b) => [`the hypotenuse ${is(Math.hypot(a, b))}`, Math.hypot(a, b), `a² + b² = c², so √(${show(a * a)} + ${show(b * b)}) = √${show(a * a + b * b)}`]],
  // number facts
  [re('^is #(?: a)? prime|^# (?:is )?prime$'), (a, b) => { const n = a ?? b; if (n > 1e12) return null; if (isPrime(n)) return [`yep, ${show(n)} is prime`, n, 'nothing divides it except 1 and itself. you only have to check up to its square root']; let d = 2; while (n > 3 && n % d && d * d <= n) d++; return [n < 2 || n % 1 ? `nope, primes are whole numbers from 2 up` : `nope, ${show(n)} = ${show(d)} × ${show(n / d)}`, n, 'a prime can only be divided by 1 and itself']; }],
  [re('^is # (?:even|odd|even or odd|odd or even)$'), n => n % 1 ? null : [`${show(n)} is ${n % 2 ? 'odd' : 'even'}`, n, 'look at the last digit: 0, 2, 4, 6 or 8 means even']],
  [re('prime factor\\w*(?: of| for)? (\\d+)'), n => { if (n < 2 || n > 1e12) return null; const out = []; let k = n; for (let d = 2; d * d <= k; d++) while (k % d === 0) { out.push(d); k /= d; } if (k > 1) out.push(k); return [out.length > 1 ? `${show(n)} = ${out.join(' × ')}` : `${show(n)} is already prime`, n, 'keep dividing by the smallest prime that fits']; }],
  [re('(?:factors|divisors) of (\\d+)'), n => { if (n < 1 || n > 1e6) return null; const f = []; for (let i = 1; i <= n; i++) if (n % i === 0) f.push(i); return [`factors of ${show(n)}: ${f.join(', ')}`, n, 'those are the numbers that divide it with nothing left over']; }],
  [re('(?:simplify|reduce) (-?\\d+) ?/ ?(\\d+)'), (a, b) => { const g = gcd(a, b); return b ? [g === 1 ? `${a}/${b} is already as simple as it gets` : `${a}/${b} = ${b / g === 1 ? a / g : `${a / g}/${b / g}`}`, a / b, `divide the top and bottom by ${g}`] : null; }],
  [re('(-?\\d+) ?/ ?(\\d+) (?:as|to|in|into) (?:an? )?(decimal|percent|%)'), (a, b, w) => { const v = a / b; return b ? [w === 'decimal' ? `${a}/${b} ${is(v)}` : `${a}/${b} ${is(v * 100)}%`, w === 'decimal' ? v : v * 100, w === 'decimal' ? `divide ${a} by ${b}` : `${a} ÷ ${b} × 100`] : null; }],
  [re('(-?\\d*\\.\\d+) (?:as|to|in|into) (?:an? )?fraction'), v => { const f = fraction(v); return f && [`${v} = ${f}`, v, 'put it over 10, 100 or 1000, then simplify']; }],
  [re('# (?:as|to|in|into) (?:an? )?percent'), v => [`${show(v)} ${is(v * 100)}%`, v * 100, 'times 100']],
  [re('round # to (?:the )?(?:nearest )?(whole|integer|ten|hundred|thousand|tenth|hundredth|\\d+ decimal|\\d+)'), (x, w) => { const u = { whole: 1, integer: 1, ten: 10, hundred: 100, thousand: 1000, tenth: .1, hundredth: .01 }[w] ?? (/decimal/.test(w) ? 10 ** -parseInt(w) : +w); if (!u) return null; const v = +(Math.round(x / u + 1e-9) * u).toFixed(10); return [`${x} rounds to ${v.toLocaleString('en-US', { maximumFractionDigits: 10 })}`, v, 'look at the next digit: 5 or more goes up, less goes down']; }],
  [re('(\\d+) (?:in|to|into) binary'), n => n > 2 ** 40 ? null : [`${n} in binary is ${n.toString(2)}`, n, 'keep halving it and write down the remainders, last one first']],
  [/([01]+) (?:(?:in |from )?binary (?:to|in|as) (?:decimal|a number|normal)|from binary)/, b => [`${b} in binary is ${show(parseInt(b, 2))}`, parseInt(b, 2), 'each spot is worth double the one to its right'], true],
  [re('(?:(\\d+) times tables?|times tables? (?:of|for) (\\d+)|multiples of (\\d+))'), (a, b, c) => { const n = a ?? b ?? c; return [Array.from({ length: 10 }, (_, i) => show(n * (i + 1))).join(', '), n, `keep adding ${n}`]; }],
  [re('(?:which|what) (?:one )?is (bigger|larger|greater|more|smaller|less)\\W+# (?:or|and|vs) #|^is # (bigger|larger|greater|more|smaller|less) than #$'), (w, a, b, a2, w2, b2) => {
    const x = a ?? a2, y = b ?? b2, small = /sm|le/.test(w ?? w2); if (x === y) return [`they're the same, both ${show(x)}`, x, 'compare them as decimals'];
    const win = small === x < y ? x : y; return [`${w ? '' : win === x ? 'yep. ' : 'nope. '}${show(win)} is ${w ?? w2} (${show(x)} vs ${show(y)})`, win, 'turn both into decimals and compare']; }],
  // instructions
  [re('^(?:add|sum) # (?:and|to|with|\\+) #$'), (a, b) => line(a, '+', b)], [re('^subtract # from #$'), (a, b) => line(b, '-', a)], [re('^(?:subtract|take) # (?:and|minus) #$'), (a, b) => line(a, '-', b)], [re('^take # (?:away )?from #$'), (a, b) => line(b, '-', a)],
  [re('^multiply # (?:by|and|with|times) #$'), (a, b) => line(a, '*', b)], [re('^(?:divide|split) # (?:by|into|between|among) #(?: people| friends| ways| groups)?$'), (a, b) => line(a, '/', b)],
  [re('difference (?:between|of) # and #'), (a, b) => line(Math.max(a, b), '-', Math.min(a, b))], [re('product of # and #'), (a, b) => line(a, '*', b)], [re('(?:quotient|ratio) of # and #'), (a, b) => line(a, '/', b)],
  [re('remainder (?:of|when) # (?:divided by|/|is divided by) #'), (a, b) => b ? [`${show(a)} ÷ ${show(b)} is ${show(Math.floor(a / b))} remainder ${show(a % b)}`, a % b, `${show(b)} fits ${show(Math.floor(a / b))} times, and ${show(a % b)} is left`] : null],
  [re('how many times (?:does|do|can|will) # (?:go|fit) (?:in|into) #'), (a, b) => line(b, '/', a)],
  [re('^#(?:st|nd|rd|th) root of #$'), (k, x) => x < 0 || !k ? null : [`that ${is(x ** (1 / k))}`, x ** (1 / k), `what times itself ${show(k)} times makes ${show(x)}`]],
  [re('cube root (?:of )?#'), x => { const v = +Math.cbrt(x).toPrecision(12); return [`the cube root of ${show(x)} ${is(v)}`, v, `${show(v)} × ${show(v)} × ${show(v)} = ${show(x)}`]; }],
  [re('^(\\d+) factorial$|factorial of (\\d+)'), (a, b) => { const n = a ?? b; if (n > 170) return null; let v = 1; for (let i = 2; i <= n; i++) v *= i; return [`${n}! = ${show(v)}`, v, `multiply every whole number from 1 to ${n}`]; }],
];
function line(a, op, b) { const e = `${a < 0 ? `(${a})` : a}${op}${b < 0 ? `(${b})` : b}`; if (op === '/' && !b) return ZERO; const v = calc(e); return [`${pretty(e)} ${eq(v)}`, v, steps(e)]; }
const ZERO = ["you can't divide by zero. nothing times 0 gets you back to where you started", null, 'dividing asks "what times this makes that", and anything times 0 is just 0'];

// Several numbers: average, median, sum and so on.
function listOf(s) {
  const m = s.match(/\b(average|mean|median|mode|range|sum|total|gcf|gcd|hcf|greatest common (?:factor|divisor)|lcm|lcd|least common (?:multiple|denominator))\b(?: of| for| between)?:? ([\d\s.,\-]+(?:(?:and|,) ?-?[\d.]+)*[\d\s.,\-]*(?:and -?[\d.]+)?)$/) ; if (!m) return null;
  const a = nums(m[2]), w = m[1]; if (a.length < 2) return null;
  const by = [...a].sort((x, y) => x - y), total = +a.reduce((x, y) => x + y, 0).toPrecision(12), out = (what, v, how) => ({ text: `the ${what} ${is(v)}`, value: v, how });
  if (/average|mean/.test(w)) return out('average', total / a.length, `add them up (${show(total)}) and divide by how many there are (${a.length})`);
  if (w === 'median') { const h = a.length >> 1; return out('median', a.length % 2 ? by[h] : (by[h - 1] + by[h]) / 2, `in order: ${by.join(', ')}. the median is the middle`); }
  if (w === 'range') return out('range', by.at(-1) - by[0], `biggest minus smallest: ${show(by.at(-1))} - ${show(by[0])}`);
  if (/sum|total/.test(w)) return out('total', total, a.map(show).join(' + '));
  if (w === 'mode') { const c = new Map(); a.forEach(x => c.set(x, (c.get(x) || 0) + 1)); const top = Math.max(...c.values()), best = [...c].filter(e => e[1] === top).map(e => e[0]); return { text: top === 1 ? 'no mode, every number shows up once' : `the mode is ${best.map(show).join(' and ')}`, value: best[0], how: 'the one that shows up the most' }; }
  if (a.some(x => x < 1 || x % 1 || x > 1e9)) return null;
  const g = a.reduce(gcd); return /^g|^h/.test(w) ? out('greatest common factor', g, `the biggest number that divides all of them`) : out('least common multiple', a.reduce((x, y) => x / gcd(x, y) * y), `the first number they all go into`);
}
function pattern(s) {
  if (!/\b(next|pattern|sequence|continue)\b/.test(s)) return null;
  const a = nums(s.replace(/(\d)\s*-\s*(?=\d)/g, '$1 ')); if (a.length < 3) return null;
  const d = a.slice(1).map((x, i) => x - a[i]), q = a.slice(1).map((x, i) => x / a[i]), same = l => l.every(x => Math.abs(x - l[0]) < 1e-9);
  const give = (v, how) => ({ text: `${show(+v.toFixed(6))} comes next`, value: v, how });
  if (same(d)) return give(a.at(-1) + d[0], `it goes ${d[0] < 0 ? 'down' : 'up'} by ${show(Math.abs(d[0]))} each time`);
  if (a[0] && same(q)) return give(a.at(-1) * q[0], `each one is the last one times ${show(q[0])}`);
  if (a.length > 3 && a.slice(2).every((x, i) => x === a[i] + a[i + 1])) return give(a.at(-1) + a.at(-2), 'each one is the two before it added together');
  const dd = d.slice(1).map((x, i) => x - d[i]); if (dd.length > 1 && same(dd)) return give(a.at(-1) + d.at(-1) + dd[0], `the jumps are ${d.map(show).join(', ')}, so the next jump is ${show(d.at(-1) + dd[0])}`);
  return null;
}
// Short story problems with exactly two numbers.
function story(s) {
  if (!/\bhow (many|much)\b/.test(s)) return null;
  const a = nums(s); if (a.length !== 2) return null;
  let m;
  if (/\b(each|per|every)\b/.test(s) && /\b(total|altogether|in all|all together|how (many|much) (do|does|did|will|would|is|are)\b)/.test(s) && !/\b(share|split|divide|each (get|person get)|does each|do they each)\b/.test(s) && /\d+ \w+.*\d+ .*\b(each|per|every)\b/.test(s)) m = '*';
  else if (/\b(share|shared|split|divide|divided)\b/.test(s) && /\beach\b/.test(s)) return a[0] >= a[1] ? line(a[0], '/', a[1]) : line(a[1], '/', a[0]);
  else if (/\b(left|remain|remaining|still have)\b/.test(s) && /\b(ate|eat|eats|gave|give|gives|lost|lose|loses|spent|spend|spends|sold|sell|used|use|took|take|takes|broke|threw)\b/.test(s)) m = '-';
  else if (/\b(more|total|altogether|in all|now)\b/.test(s) && /\b(got|get|gets|buy|buys|bought|found|find|finds|gave me|gives me|won|win|add|adds|earn|earned|picked|more)\b/.test(s) && !/\bmore than|\bhow many more\b/.test(s)) m = '+';
  return m ? line(a[0], m, a[1]) : null;
}

// Words to symbols: "5 times 9 squared" -> "5 * 9^2"
const symbols = s => s.replace(/^square (?=[\d(])(.+)/, '($1)^2').replace(/^cube (?=[\d(])(.+)/, '($1)^3').replace(/\b(?:the )?square root(?: of)?\b|\broot of\b|\broot\b/g, 'sqrt').replace(/\b(?:plus|added to|and then add)\b/g, '+').replace(/\b(?:minus|take away|subtract|less)\b/g, '-').replace(/\b(?:multiplied by|times|multiply by)\b/g, '*').replace(/\b(?:divided by|over|divide by)\b/g, '/').replace(/\b(?:mod|modulo)\b/g, '%').replace(/(?:to the power(?: of)?|raised to(?: the)?|to the) (\d+)(?:st|nd|rd|th)?(?: power)?/g, '^$1').replace(/ squared\b/g, '^2').replace(/ cubed\b/g, '^3')
    .replace(/(?<=[\d)]) ?x ?(?=[\d(.\-]|sqrt)/g, '*').replace(/(\d+(?:\.\d+)?) ?%(?! ?[\d(])/g, '($1/100)').replace(/(?<=[\d)]) ?(?=\(|sqrt)/g, '*').trim();
const NOT = /^(24\/7|9\/11|50\/50|10\/10|100\/100|7\/11|6\/7|50-50|0-0)$/;
const wrap = r => r && (Array.isArray(r) ? { text: r[0], value: r[1], how: r[2] } : r);

export function solve(raw, last = null) {
  let s = raw.toLowerCase().replace(/[’'`"]/g, '').replace(/@?\b(maya|theo|juno|rex|sol|pip)\b[,:]?/g, ' ').replace(/(\d),(?=\d{3}(?!\d))/g, '$1').replace(/\$|€|£/g, '')
    .replace(/×|·/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').replace(/√/g, 'sqrt ').replace(/²/g, '^2').replace(/³/g, '^3').replace(/\*\*/g, '^').replace(/½/g, '1/2').replace(/¼/g, '1/4').replace(/¾/g, '3/4').replace(/(\d) percent\b/g, '$1%').replace(/\s+/g, ' ').trim();
  if (!/\d/.test(s) && !/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|\w+teen|\w+ty|eleven|twelve|hundred|thousand|million|that|it|many|plus|minus|times)\b/.test(s)) return null;
  s = digits(s);
  s = s.replace(/[?!.\s]+$/, m => /^!/.test(m) && /\d!$/.test(s) && /what|whats|calc|solve/.test(s) ? ' factorial' : '');
  for (let p; p !== s;) { p = s; s = s.replace(/^(?:so|ok|okay|well|bro|bruh|dude|guys|hey|hi|yo|um|uh|wait|and|now|then|please|pls|quick|can you|could you|can u|can anyone|does anyone|do you|do u|know|tell me|help me(?: with)?|help with|i need help with|i need|whats|what is|what does|whats the answer to|what are|whatre|what|the answer to|the value of|how much is|how much are|how much|calculate|compute|evaluate|work out|figure out|find|do|solve|the|my homework says|answer)(?:[,:]| )\s*(?=\S)/, '').replace(/\s*(?:please|pls|bro|bruh|lol|equal to|equals|equal|make|is|rn|=|thanks|\?)$/, '').trim(); }
  const intent = s !== raw.toLowerCase().replace(/[?!.\s]+$/, '').trim() || /\?$/.test(raw);
  // carry on from the last answer
  if (last !== null) {
    const v = `(${last})`;
    s = s.replace(/^(?=(?:plus|minus|times|divided by|multiplied by|over|to the power of|squared|cubed|mod)\b|[+*/^] ?\d)/, last + ' ').replace(/^(add|multiply|divide|split|subtract) (?=\d|by )/, (_, w) => w === 'subtract' ? `take ${last} minus ` : `${w} ${last} ${w === 'add' ? 'and ' : ''}`).replace(/^(add|multiply|divide|split) (\S+) (?:and )?(?=\d)/, (_, w, n) => `${w} ${n} ${w === 'add' ? 'and' : 'by'} `)
      .replace(/\b(of|double|triple|twice|square|cube|add|plus|minus|times|multiply|divide|split|by|from|root|round|half) (?:of )?(?:that|it)\b/g, `$1 ${last}`).replace(/^(?:that|it) (?=plus|minus|times|divided|squared|cubed|[+\-*/^])/, last + ' ');
    s = s.replace(/^add (\S+) to (\S+)$/, 'add $1 to $2'); if (last < 0) s = s.replace(new RegExp(`(?<![\\d(])${String(last).replace('.', '\\.')}(?= [a-z+*/^])`), v);
  }
  const told = convert(s) || story(s); if (told) return wrap(told);
  if (!/\d/.test(s)) return null;

  // "is 7 x 8 54?" and "7x8=56 right?"
  const unknown = s.includes('=') || /\bfor [a-z]\b/.test(s); // 2x is "2 times x", but 2x3 is "2 times 3"
  if (unknown && /[a-z]/.test(s.replace(/(?<=\d) ?x ?(?=\d)/g, ''))) { const r = equation(s); if (r) return r; }
  const chk = symbols(s).match(/^(?:is |does )?([\d\s.+\-*/^()x]*\d[\d\s.()]*[+\-*/^x][\d\s.+\-*/^()x]*\d\)?)(?: ?=+ ?| is | equals? | )(-?[\d.]+)(?: (?:right|correct|true|yes))?$/);
  if (chk && (/=| is | equal|^is |^does /.test(s))) try {
    const e = chk[1].replace(/x/g, '*'), v = calc(e), said = +chk[2];
    if (/=|equal/.test(s) || /^is /.test(s)) return { text: Math.abs(v - said) < 1e-4 ? `yep, ${pretty(e)} ${eq(v)}` : `not quite, ${pretty(e)} ${eq(v)}`, value: v, how: steps(e) };
  } catch {}

  const l = pattern(s) || listOf(s); if (l) return l;
  for (const [r, f, text] of FORMS) { const m = s.match(r); if (!m) continue; const got = f(...m.slice(1).map(x => x === undefined ? undefined : !text && /^-?[\d.]+(\/\d+)?$/.test(x) ? val(x) : x)); if (got) return wrap(got); }

  // plain arithmetic, in symbols or words
  let e = symbols(s);
  const CH = '(?:sqrt|[\\d\\s.+\\-*/%^()])';
  let whole = new RegExp(`^${CH}+$`).test(e);
  if (!whole) {
    if (!intent && !/\b(what|whats|calc|calculate|solve|help|answer|how much)\b/.test(raw.toLowerCase())) return null;
    const strong = /\b(help|calc|calculate|solve|answer|math|compute)\b/i.test(raw);
    // Inside a sentence, unspaced "9/11" or "2020-2021" is more likely a date or a score than a sum.
    const m = (e.match(new RegExp(`${CH}+`, 'g')) || []).map(x => x.trim()).filter(x => /\d\)?\s*[+*^%/\-]\s*(?:\(|sqrt|-)?\s*\d|sqrt ?\(?\d/.test(x) && (strong || !/^\d+[\-/]\d+([\-/]\d+)?$/.test(x))).sort((a, b) => b.length - a.length)[0];
    if (!m) return wrap(story(s));
    e = m;
  }
  e = e.replace(/\s+/g, ' ').trim();
  if (!/\d\)*\s*[+\-*/%^]\s*[(\d\-s.]|sqrt/.test(e) || NOT.test(raw.trim()) || /^\d+[-/]\d+[-/]\d+$/.test(e) || /^\d{3}-\d{4}$/.test(e)) return null; // dates, phone numbers, sayings
  try {
    if (/sqrt ?\(?-/.test(e)) return { text: "no real answer, you can't take the square root of a negative", value: null, how: 'any real number times itself is 0 or more' };
    if (/[/%] ?0+(?![.\d])/.test(e)) return wrap(ZERO);
    const v = calc(e), f = v % 1 && /\//.test(e) && !/sqrt|\./.test(e) && fraction(v);
    return { text: `${pretty(e)} ${eq(v)}${f && f !== e.replace(/\s/g, '') ? ` (that's ${f})` : ''}`, value: v, how: steps(e) };
  } catch { return whole ? null : wrap(story(s)); }
}

// A problem for you to solve: "quiz me".
export function quiz() {
  const r = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), a = r(3, 12), b = r(3, 12);
  return [[`${a} × ${b}`, a * b], [`${r(1, 9) * 10 + a} + ${b * 7}`, null], [`${a * b} ÷ ${b}`, a], [`${a * 10}% of ${b * 10}`, a * b], [`${a} squared`, a * a], [`${a * 9} - ${b * 2}`, a * 9 - b * 2]].map(([q, v]) => [q, v ?? solve(q).value])[r(0, 5)];
}
