import { $, el, calm, store } from './util.js';
import { initAccount } from './account.js';

export const THEMES = { chalk: 'Chalkboard green', midnight: 'Midnight blue', plum: 'Plum', black: 'Black', ocean: 'Deep ocean', ember: 'Ember', arcade: 'Arcade night', coffee: 'Coffee', slate: 'Slate' };

export const BACKGROUNDS = { doodles: 'Chalk doodles', warp: 'Star warp', links: 'Connected dots', aurora: 'Northern lights', code: 'Falling code', retro: 'Retro grid', planets: 'Solar system', fireworks: 'Fireworks', fireflies: 'Fireflies', bubbles: 'Bubbles', waves: 'Waves', snow: 'Snow', rain: 'Rain', mix: 'Mix (changes every 45 seconds)', none: 'Plain' };

export function initSettings(root) {
  const group = (title, ...rows) => root.append(el('section', { className: 'tool' }, el('h2', { textContent: title }), ...rows));
  const row = (label, input, hint) => el('label', { className: 'setting' }, el('span', { textContent: label }), input, ...(hint ? [el('small', { className: 'muted', textContent: hint })] : []));
  const syncs = [], said = el('p', { className: 'muted' }); said.setAttribute('role', 'status');
  const save = change => { said.textContent = prefs.save(change) ? 'Saved.' : "Changed for now, but your browser couldn't save it."; };
  const select = (key, options) => { const s = el('select', { onchange: () => save({ [key]: s.value }) }, ...Object.entries(options).map(([v, t]) => new Option(t, v))); syncs.push(() => s.value = prefs[key]); return s; };
  const toggle = (key, label, hint) => { const c = el('input', { type: 'checkbox', onchange: () => save({ [key]: c.checked }) }); syncs.push(() => c.checked = prefs[key]); return el('label', { className: 'switch' }, c, el('span', {}, label, ...(hint ? [el('small', { className: 'muted', textContent: hint })] : []))); };

  // ---- Logo and name ----
  const logo = el('input', { type: 'text', placeholder: 'Leave blank for the default', autocomplete: 'off', spellcheck: false }), note = el('p', { className: 'muted' });
  note.setAttribute('role', 'status');
  let attempt = 0;
  // Accept links pasted without https://, and Google Images result pages (the real picture is inside the link).
  const tidy = text => {
    let link = text.trim().replace(/^["'<]+|["'>]+$/g, '');
    if (/^\/\//.test(link)) link = 'https:' + link;
    else if (/^http:\/\//i.test(link)) link = link.replace(/^http:/i, 'https:');
    else if (/^[\w-]+(\.[\w-]+)+\//.test(link)) link = 'https://' + link;
    try { const u = new URL(link), inner = /(^|\.)google\./.test(u.hostname) && u.searchParams.get('imgurl'); if (inner) link = inner.replace(/^http:/i, 'https:'); } catch {}
    return link;
  };
  logo.oninput = () => {
    const link = tidy(logo.value), mine = ++attempt;
    if (!link) { save({ logo: '' }); note.textContent = 'Using the default logo.'; return; }
    if (/^(https:\/\/)?[\w-]+(\.[\w-]+)+\/?$/i.test(link)) { note.textContent = "That's only the website. Paste the whole link to the picture."; return; }
    if (!/^(https:\/\/|data:)/i.test(link)) { note.textContent = 'The link has to start with https:// or data:'; return; }
    if (link.length > 2e6) { note.textContent = 'That picture is too big. Try a smaller one.'; return; }
    note.textContent = 'Checking the picture…';
    const im = new Image(); im.referrerPolicy = 'no-referrer';
    im.onload = () => { if (mine !== attempt) return; save({ logo: link }); note.textContent = 'Logo changed.'; };
    im.onerror = () => { if (mine === attempt) note.textContent = "That link didn't load as a picture. Make sure it points straight to an image."; };
    im.src = link;
  };
  const name = el('input', { type: 'text', maxLength: 40, placeholder: 'School Is Cool', autocomplete: 'off', oninput: () => save({ name: name.value.trim() }) });
  syncs.push(() => { logo.value = prefs.logo; name.value = prefs.name; note.textContent = ''; });
  group('Logo and name', row('Logo link', logo, 'Paste an image link (Google Images ones work) or a data: link. It also becomes the little icon on the browser tab.'), note, row('Site name', name, 'Changes the name at the top and on the browser tab.'));

  // ---- Look ----
  const color = el('input', { type: 'color', oninput: () => { own.checked = true; save({ accent: color.value }); } });
  color.setAttribute('aria-label', 'Your color');
  const own = el('input', { type: 'checkbox', onchange: () => save({ accent: own.checked ? color.value : '' }) });
  syncs.push(() => { own.checked = !!prefs.accent; color.value = prefs.accent || '#ffd95a'; });
  const background = select('bg', calm.matches ? { '': 'Chalk doodles (still)', ...BACKGROUNDS } : BACKGROUNDS);
  if (!calm.matches) syncs.push(() => background.value = prefs.bg || 'doodles');
  group('Look', row('Theme', select('theme', THEMES)),
    el('div', { className: 'row' }, el('label', { className: 'switch' }, own, el('span', { textContent: 'Use one color for every tab' })), color),
    row('Background', background, calm.matches ? 'Your device asks for less motion, so it stays still until you pick one.' : ''), toggle('motion', 'Smooth animation', 'When it\'s off, things snap into place instead of gliding. That\'s faster, so Chromebooks start with it off.'));

  // ---- Main page ----
  group('Main page', row('Season', select('season', { '': 'Match the real season', winter: 'Winter', spring: 'Spring', summer: 'Summer', autumn: 'Autumn' }), 'Changes the scene and logo on the Main tab. Theme and background settings only affect the other tabs.'));
  group('Screen', row('Made to fit', select('screen', { '': 'Automatic', phone: 'Phone', tablet: 'Tablet', computer: 'Computer' }), 'Changes the size of buttons and text, and how the Main page is laid out.'));

  // ---- Opening ----
  group('When the site opens', toggle('loading', 'Show the loading screen', 'It takes about 20 seconds, and you can always skip it.'), row('Start on', select('start', { main: 'Main', games: 'Games', tools: 'Tools', proxies: 'Proxies', ai: 'AI', chat: 'Chat' })));

  // ---- Restrictions ----
  const box = el('dialog', { className: 'sure' }), title = el('h2', { id: 'suretitle' }), words = el('p'), buttons = el('div', { className: 'bar' }); box.append(title, words, buttons); box.setAttribute('aria-labelledby', 'suretitle'); document.body.append(box);
  // Resolves true only if "yes" is pressed. Escape and "no" both mean no.
  const sure = (head, body, yes, no, flip) => new Promise(done => {
    let ok = false; const y = el('button', { type: 'button', className: 'btn', textContent: yes, onclick: () => { ok = true; box.close(); } }), n = el('button', { type: 'button', className: 'btn main', textContent: no, onclick: () => box.close() });
    title.textContent = head; words.textContent = body; buttons.replaceChildren(...(flip ? [y, n] : [n, y])); // swapped the second time, so a double click can't rush through both
    box.onclose = () => done(ok); box.showModal(); n.focus();
  });
  const guard = el('input', { type: 'checkbox', onchange: async () => {
    if (guard.checked) { save({ safe: true }); return; }
    guard.checked = true; // stays on until both questions are answered
    if (await sure('Turn off restrictions?', 'The AI and the chat bots will be allowed to swear and to answer questions about things like crime, drugs and sex.', 'Continue', 'Keep them on')
      && await sure('Are you really sure?', "Answers may be inappropriate or wrong, and anyone who uses this browser will see them. If this isn't your own computer, keep restrictions on.", 'Yes, turn them off', 'No, keep them on', true)) save({ safe: false });
    sync();
  } });
  syncs.push(() => guard.checked = prefs.safe);
  group('Restrictions', el('label', { className: 'switch' }, guard, el('span', {}, 'Restrict the AI and chat', el('small', { className: 'muted', textContent: 'Blocks sexual, violent, illegal and hateful topics. The most dangerous and explicit ones stay blocked even when this is off.' }))));

  // ---- Chat ----
  group('Chat', row('Bots talking on their own', select('chatter', { normal: 'A lot', quiet: 'Now and then', off: 'Only when I talk' })));

  // ---- Data ----
  const twice = (label, sure, run) => { // needs a second tap
    let armed; const b = el('button', { type: 'button', className: 'btn', textContent: label });
    const calm = () => { clearTimeout(armed); armed = null; b.textContent = label; };
    b.onclick = () => { if (armed) { calm(); run(); } else { b.textContent = sure; armed = setTimeout(calm, 4000); } };
    return b;
  };
  const load = el('input', { type: 'file', accept: '.json,application/json', hidden: true }), saveNote = el('p', { className: 'muted' }); saveNote.setAttribute('role', 'status');
  load.onchange = async () => {
    try {
      const file = load.files[0]; load.value = ''; if (!file) return;
      const { schoolIsCool, data } = JSON.parse(await file.text()); if (schoolIsCool !== 1 || typeof data !== 'object' || !data) throw 0;
      const good = Object.entries(data).filter(([k, v]) => /^sic_[a-z]+$/.test(k) && !/^sic_(account|chatkey|out|human)$/.test(k) && typeof v === 'string' && (JSON.parse(v), true)); if (!good.length) throw 0;
      // A save can't switch restrictions off, since that needs both confirmations. The screen type belongs to this device.
      good.forEach(([k, v]) => localStorage.setItem(k, k === 'sic_prefs' ? JSON.stringify({ ...JSON.parse(v), safe: prefs.safe, screen: prefs.screen }) : v)); location.reload();
    } catch { saveNote.textContent = "That file isn't a School Is Cool save."; }
  };
  group('Your save', el('p', { className: 'muted', textContent: 'Move your scores, level, notes and settings to another computer.' }),
    el('button', { type: 'button', className: 'btn', textContent: 'Download my save', onclick: () => {
      const data = Object.fromEntries(Object.keys(localStorage).filter(k => k.startsWith('sic_') && !/^sic_(account|chatkey|out|human)$/.test(k)).map(k => [k, localStorage.getItem(k)])), url = URL.createObjectURL(new Blob([JSON.stringify({ schoolIsCool: 1, data })], { type: 'application/json' }));
      el('a', { href: url, download: 'school-is-cool-save.json' }).click(); setTimeout(() => URL.revokeObjectURL(url), 5000); saveNote.textContent = 'Saved to your downloads.';
    } }),
    el('button', { type: 'button', className: 'btn', textContent: 'Load a save (replaces what is here)', onclick: () => load.click() }), load, saveNote);

  // ---- Install as an app ----
  let prompt = null; const install = el('button', { type: 'button', className: 'btn main', textContent: 'Install', hidden: true }), how = el('p', { className: 'muted', textContent: matchMedia('(display-mode: standalone)').matches ? "You're using the app right now." : "Use your browser's menu and choose Install or Add to Home Screen. Some school computers block this." });
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; install.hidden = false; how.textContent = 'Opens in its own window and still works offline.'; });
  addEventListener('appinstalled', () => { install.hidden = true; how.textContent = 'Installed.'; });
  install.onclick = async () => { await prompt?.prompt(); prompt = null; install.hidden = true; };
  group('Install as an app', how, install);

  // ---- Test OS ----
  const fixed = el('p', { className: 'muted' }); fixed.setAttribute('role', 'status');
  group('Test OS', el('p', { className: 'muted', textContent: 'Puts back every system file and app you deleted, and the desktop icons and windows go back to where they started. Your own files, wallpaper and colors stay.' }),
    el('button', { type: 'button', className: 'btn main', textContent: 'Fix OS', onclick: async () => { const { gone } = await import('./osdisk.js'), n = Object.keys(gone.all()).length; store.set('osdesk', {}); gone.repair(); fixed.textContent = gone.any() ? "Your browser couldn't save the fix." : n ? `Fixed. ${n} deleted ${n === 1 ? 'thing is' : 'things are'} back.` : 'Fixed. Nothing was missing.'; } }), fixed);

  group('Reset', el('p', { className: 'muted', textContent: 'Your save is in this browser, and in your account if you\'re signed in. Deleting it here deletes it there too.' }),
    twice('Reset settings', 'Tap again to reset settings', () => { prefs.reset(); sync(); said.textContent = 'Settings are back to default.'; }),
    twice('Delete scores, levels and notes', 'Tap again to delete them', () => {
      try { Object.keys(localStorage).filter(k => k.startsWith('sic_') && k !== 'sic_prefs' && !/^sic_(account|chatkey|out|human)$/.test(k)).forEach(k => localStorage.removeItem(k)); } catch {}
      location.reload();
    }),
    twice('Delete the downloaded AI', 'Tap again to delete the AI', async () => {
      const had = await globalThis.caches?.delete('sic-model-v1').catch(() => false);
      said.textContent = had ? 'AI deleted. It downloads again next time you open the AI tab.' : "The AI isn't saved on this device.";
    }), said);

  const sync = () => syncs.forEach(f => f());
  sync(); initAccount(root);
  return { show: sync }; // search can change the theme too
}
