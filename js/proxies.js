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
  const saved = store.get('proxy', ''); if ([...sel.options].some(o => o.value === saved)) sel.value = saved;
  $('plaunch').onclick = () => {
    if (!sel.value) { msg.textContent = 'Choose a proxy from the list first.'; sel.focus(); return; }
    url = sel.value; store.set('proxy', url);
    frame.src = url; frame.className = 'on'; $('pempty').hidden = true; $('pfull').disabled = $('ptab').disabled = false;
    msg.textContent = 'Loading ' + new URL(url).host;
  };
  frame.onload = () => { if (url) msg.textContent = `Opened ${new URL(url).host}. Blank or an error? Open it in a new tab or try another one.`; };
  addEventListener('sic-keep', e => { e.detail.proxy = !!url && !$('proxies').hidden; });
  $('ptab').onclick = () => window.open(url, '_blank', 'noopener');
  // Real fullscreen where the browser allows it, otherwise cover the whole page.
  const cover = v => { wrap.classList.toggle('cover', v); $('pexit').hidden = !v; document.documentElement.style.overflow = v ? 'hidden' : ''; };
  $('pfull').onclick = async () => { try { await wrap.requestFullscreen(); } catch { cover(true); } };
  $('pexit').onclick = () => document.fullscreenElement ? document.exitFullscreen() : cover(false);
  document.addEventListener('fullscreenchange', () => { $('pexit').hidden = document.fullscreenElement !== wrap; });
  addEventListener('keydown', e => { if (e.key === 'Escape' && wrap.classList.contains('cover')) cover(false); });
}
