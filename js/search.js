// Search everything: tabs, games, tools, proxies, themes and quick math. Opens with Ctrl+K, / or the Search button.
import { $, el, emit, store } from './util.js';
import { gameNames } from './arcade.js';
import { dailyGame } from './level.js';
import { solve } from './math.js';
import { THEMES, BACKGROUNDS } from './settings.js';

export function initSearch({ show, play, surprise }) {
  const box = $('find'), inp = $('findin'), list = $('findlist'); let shown = [], at = 0;
  const TABS = { main: 'Main', games: 'Games', tools: 'Tools', proxies: 'Proxies', ai: 'AI', chat: 'Chat', settings: 'Settings' };
  const tool = s => () => { show('tools'); const f = document.querySelector('.toolhead input'); if (f.value) { f.value = ''; f.oninput(); } requestAnimationFrame(() => { s.scrollIntoView({ block: 'center' }); s.querySelector('input,textarea,select,button')?.focus({ preventScroll: true }); s.classList.add('found'); setTimeout(() => s.classList.remove('found'), 1500); }); };
  const items = [
    ...Object.entries(TABS).map(([k, t]) => ({ t, kind: 'Tab', go: () => show(k) })),
    { t: 'Surprise me', kind: 'Random game', go: surprise }, { t: 'My progress', kind: 'Levels and challenges', go: () => $('lvl').click() },
    ...gameNames().map(t => ({ t, kind: 'Game', go: () => play(t) })),
    ...[...document.querySelectorAll('#tools .tool')].map(s => ({ t: s.dataset.name, kind: 'Tool', go: tool(s) })),
    ...Object.entries(THEMES).map(([k, t]) => ({ t: `${t} theme`, kind: 'Theme', go: () => prefs.save({ theme: k }) })),
    ...Object.entries(BACKGROUNDS).map(([k, t]) => ({ t: `${t.replace(/ \(.*/, '')} background`, kind: 'Background', go: () => prefs.save({ bg: k }) })),
    ...[...document.querySelectorAll('#plink option')].filter(o => o.value).map(o => ({ t: o.textContent, kind: `Proxy, ${o.parentNode.label}`, go: () => { show('proxies'); $('plink').value = o.value; $('plaunch').click(); } })),
  ];
  const score = (t, q) => { t = t.toLowerCase(); const i = t.indexOf(q); if (i === 0) return 3; if (i > 0) return /[\s.\-]/.test(t[i - 1]) ? 2 : 1; let k = 0; for (const c of t) if (c === q[k]) k++; return q.length > 2 && k === q.length && t.length < 24 ? .5 : 0; };
  const mark = () => { [...list.children].forEach((o, i) => o.setAttribute('aria-selected', i === at)); const o = list.children[at]; inp.setAttribute('aria-activedescendant', o ? o.id : ''); o?.scrollIntoView({ block: 'nearest' }); };
  function draw() {
    const q = inp.value.trim().toLowerCase(), named = n => items.find(i => i.kind === 'Game' && i.t === n);
    if (!q) shown = [{ ...named(dailyGame()), kind: "Today's game" }, ...store.get('recent', []).slice(0, 4).map(named).filter(Boolean).map(i => ({ ...i, kind: 'Played recently' })), ...items.slice(0, 9)];
    else {
      let math = null; try { math = solve(inp.value); } catch {}
      shown = items.map(i => [score(i.t, q) + (i.kind.startsWith('Proxy') ? 0 : .2), i]).filter(([s]) => s > .2).sort((a, b) => b[0] - a[0]).slice(0, 40).map(x => x[1]);
      if (math) shown.unshift({ t: math.text, kind: 'Math, Enter to copy', go: () => navigator.clipboard?.writeText(math.value === null ? math.text : String(math.value)).catch(() => {}) });
    }
    at = 0;
    list.replaceChildren(...shown.map((i, k) => { const o = el('li', { id: 'fo' + k, onclick: () => pick(k), onpointermove: () => { if (at !== k) { at = k; mark(); } } }, el('span', { textContent: i.t }), el('small', { textContent: i.kind })); o.setAttribute('role', 'option'); return o; }));
    $('findnone').hidden = !!shown.length; mark();
  }
  const pick = k => { const i = shown[k]; if (!i) return; box.close(); i.go(); emit('search'); };
  const open = () => { const l = $('loader'); if (box.open || document.querySelector('dialog[open]') || l && !l.classList.contains('done')) return; emit('pause'); if (document.fullscreenElement) document.exitFullscreen(); inp.value = ''; box.showModal(); draw(); inp.focus(); };
  inp.oninput = draw;
  inp.onkeydown = e => {
    const d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (d && shown.length) { e.preventDefault(); at = (at + d + shown.length) % shown.length; mark(); }
    if (e.key === 'Enter') { e.preventDefault(); pick(at); }
  };
  $('findbtn').onclick = open;
  addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); box.open ? box.close() : open(); }
    else if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.target.closest?.('input,textarea,select,dialog')) { e.preventDefault(); open(); }
  });
  for (const d of document.querySelectorAll('dialog:not(#which)')) d.addEventListener('click', e => { if (e.target === d) d.close(); }); // tap outside to close
}
