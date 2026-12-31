// Disco mode: the owner turns it on for the whole site (Powers, Everyone). Slow colored lights over the page, and a ball to press if you'd rather not.
// Nothing flashes: everything fades and turns slowly, because fast flashing can make some people ill. Without animations the lights stand still.
import { el } from './util.js';
import { mine } from './gate.js';

let box = null, until = 0, hidden = 0, timer = 0;
function paint() {
  const now = Date.now(), on = until > now && hidden !== until; document.documentElement.toggleAttribute('data-disco', on); clearTimeout(timer); if (until > now) timer = setTimeout(paint, Math.min(until - now + 50, 2e9));
  if (!on) { box?.remove(); box = null; return; } if (box) return;
  box = el('div', { id: 'disco' }, el('div', { className: 'dtint' }), ...[0, 1, 2, 3, 4].map(i => { const b = el('i'); b.style.setProperty('--i', i); return b; }), el('div', { className: 'ddots' }), el('button', { type: 'button', title: 'Turn the disco off for me', ariaLabel: 'Turn the disco off for me', textContent: '🪩', onclick: () => { hidden = until; paint(); } })); document.body.append(box);
}
if (!window.sicApp) addEventListener('sic-look', () => { const v = mine?.disco ? mine.disco - mine.now + Date.now() : 0; if (Math.abs(v - until) < 3000) return; until = v; paint(); });
