import { $, el, store } from './util.js';
import { LINKS } from './links.js';

export function initProxies() {
  const sel = $('plink'), frame = $('pframe'), wrap = $('pwrap'), msg = $('pmsg');
  let url = '', count = 0;
  for (const [group, hosts] of Object.entries(LINKS)) {
    const og = el('optgroup', { label: group });
    hosts.forEach(h => { og.append(new Option(h.replace(/\/$/, ''), 'https://' + h)); count++; });
    sel.append(og);
  }
  msg.textContent = `${count} proxies in the list.`;
  // The start page: one card for each kind of proxy. "Try another link" goes through the rest of that kind.
  const kinds = Object.entries(LINKS), owner = u => kinds.find(([, h]) => h.some(x => 'https://' + x === u)), COLORS = ['#ffb27a', '#86ccff', '#ff9ab3', '#93eaae', '#ffd95a', '#cdb4ff', '#7fe5e0'];
  const label = u => { const { host, pathname } = new URL(u), p = pathname.split('/').filter(Boolean); return /^s3\.|^cdn\./.test(host) && p.length > 1 ? `${host}/…/${p.at(-2).split('@')[0]}` : host; };
  const go = u => { sel.value = u; $('plaunch').click(); }, next = () => { const o = owner(url); if (!o) return; const i = o[1].findIndex(x => 'https://' + x === url); go('https://' + o[1][(i + 1) % o[1].length]); };
  const start = () => {
    const was = owner(store.get('proxy', '')), card = ([name, hosts], i) => { const b = el('button', { type: 'button', className: 'pcard', onclick: () => go('https://' + hosts[Math.random() * hosts.length | 0]) }, el('i', { textContent: name[0] }), el('b', { textContent: name }), el('small', { textContent: `${hosts.length} ${hosts.length === 1 ? 'link' : 'links'}` })); b.style.setProperty('--c', COLORS[i % COLORS.length]); return b; };
    $('pempty').replaceChildren(el('h2', { textContent: 'Pick a proxy' }), el('p', { className: 'muted', textContent: 'If a link is blocked or broken, press "Try another link".' }), ...(was ? [el('button', { type: 'button', className: 'btn main', textContent: `Open ${was[0]} again`, onclick: () => go(store.get('proxy', '')) })] : []), el('div', { className: 'pcards' }, ...kinds.map(card)));
  };
  $('pnext').onclick = next; $('pall').onclick = () => { url = ''; frame.src = 'about:blank'; frame.className = ''; $('pempty').hidden = false; $('pall').hidden = $('pfull').disabled = $('ptab').disabled = $('pnext').disabled = true; msg.textContent = `${count} proxies in the list.`; start(); };
  start();
  const saved = store.get('proxy', ''); if ([...sel.options].some(o => o.value === saved)) sel.value = saved;
  $('plaunch').onclick = () => {
    if (!sel.value) { msg.textContent = 'Choose a proxy from the list first.'; sel.focus(); return; }
    url = sel.value; store.set('proxy', url);
    frame.src = url; frame.className = 'on'; $('pempty').hidden = true; $('pall').hidden = $('pfull').disabled = $('ptab').disabled = $('pnext').disabled = false;
    msg.textContent = 'Loading ' + label(url);
  };
  frame.onload = () => { if (url) msg.textContent = `Opened ${label(url)}. Blank or an error? Try another link, or open it in a new tab.`; };
  addEventListener('sic-keep', e => { e.detail.proxy = !!url && !$('proxies').hidden; });
  $('ptab').onclick = () => window.open(url, '_blank', 'noopener');
  // Real fullscreen where the browser allows it, otherwise cover the whole page.
  const cover = v => { wrap.classList.toggle('cover', v); $('pexit').hidden = !v; document.documentElement.style.overflow = v ? 'hidden' : ''; };
  $('pfull').onclick = async () => { try { await wrap.requestFullscreen(); } catch { cover(true); } };
  $('pexit').onclick = () => document.fullscreenElement ? document.exitFullscreen() : cover(false);
  document.addEventListener('fullscreenchange', () => { $('pexit').hidden = document.fullscreenElement !== wrap; });
  addEventListener('keydown', e => { if (e.key === 'Escape' && wrap.classList.contains('cover')) cover(false); });
}
