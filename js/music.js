// Music the owner plays for the whole site. Everyone hears the same part at the same time, and can turn it off or down for themselves.
import { el, store } from './util.js';
import config from './chat-server.js';
import { mine } from './gate.js';

const bar = el('div', { id: 'music', hidden: true }), title = el('span'), mute = el('button', { type: 'button', className: 'btn' }), vol = el('input', { type: 'range', min: 0, max: 100, value: store.get('volume', 50) }); vol.setAttribute('aria-label', 'Music volume');
bar.append(title, mute, vol); document.body.append(bar);
const audio = new Audio(); audio.preload = 'auto'; let song = null, off = store.get('musicoff', false), clock = 0, blocked = false, over = false;
const label = () => { mute.textContent = off || blocked ? 'Listen' : 'Mute'; vol.hidden = off || blocked; }, at = () => (Date.now() + clock - song.at) / 1000;
const id = s => s ? `${s.path} ${s.at} ${s.loop}` : '';
function play() {
  if (!song || off || over) return; let t = at(); if (t < 0) return setTimeout(play, -t * 1000 + 20);
  if (!audio.duration) return; if (song.loop) t %= audio.duration; else if (t >= audio.duration - .2) return done();
  if (Math.abs(audio.currentTime - t) > .7) audio.currentTime = t;
  audio.play().then(() => { blocked = false; label(); }, e => { if (e.name === 'NotAllowedError') { blocked = true; label(); } }); // browsers want a click first
}
const done = () => { over = true; audio.pause(); bar.hidden = true; };
audio.onloadedmetadata = play; audio.onended = () => { if (!song?.loop) done(); }; audio.onerror = () => { if (song && audio.src) title.textContent = '🎵 That song couldn\'t load'; };
function change() {
  const next = mine?.song || null; if (mine?.now) clock = mine.now - Date.now(); if (id(next) === id(song)) return; song = next; over = false; audio.pause(); bar.hidden = !song;
  if (!song) { audio.removeAttribute('src'); return; } title.textContent = `🎵 ${song.name}`; audio.loop = song.loop; load();
}
function load() { label(); if (off || !song) return; const src = `${config.url}/storage/v1/object/public/songs/${song.path}`; if (audio.src !== src) audio.src = src; else play(); } // muted people don't download it
audio.volume = vol.value / 100; vol.oninput = () => { audio.volume = vol.value / 100; store.set('volume', +vol.value); };
mute.onclick = () => { if (blocked) { blocked = false; label(); return play(); } off = !off; store.set('musicoff', off); if (off) audio.pause(); load(); };
addEventListener('pointerdown', e => { if (blocked && !bar.contains(e.target)) play(); }); addEventListener('keydown', () => { if (blocked) play(); });
if (config && !window.sicApp) { addEventListener('sic-look', change); change(); }
