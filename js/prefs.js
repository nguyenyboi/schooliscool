// Your settings. A plain script in <head> so the name, icon and colors are right before anything is drawn.
(() => {
  const KEY = 'sic_prefs', root = document.documentElement;
  // A window in Test OS (js/os.js) is this same page showing only one tab. window.sicApp is which.
  let app = ''; try { const a = new URLSearchParams(location.search).get('app'); if (a && parent !== window && parent.location.origin === location.origin && /^(main|games|tools|proxies|ai|chat|settings)$/.test(a)) app = a; } catch {}
  window.sicApp = app; if (app) root.dataset.app = app;
  // Smooth animation is off on Chromebooks until someone turns it on. They keep their own choice (motionCros), because settings follow your account to other devices.
  const cros = /CrOS/.test(navigator.userAgent) || navigator.userAgentData?.platform === 'Chrome OS', read = p => ({ ...p, motion: cros ? p.motionCros === true : p.motion !== false });
  const DEFAULTS = { logo: '', name: '', theme: 'chalk', accent: '', bg: '', motion: !cros, loading: true, start: 'main', season: '', screen: '', chatter: 'normal', safe: true };
  let saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
  if (saved.doodles === false && !saved.bg) saved.bg = 'none'; // older versions had an on/off switch
  delete saved.doodles;
  if (!('season' in saved) && saved.start === 'games') delete saved.start; // Games was the default before there was a Main tab
  let icon = document.querySelector('link[rel=icon]'), defaultIcon = icon.href, defaultTitle = document.title;
  const prefs = window.prefs = { ...DEFAULTS, ...read(saved) };
  prefs.safe = saved.safe !== false; // restrictions for the AI and chat
  const secret = v => Object.defineProperty(prefs, v[0], { value: v[1], enumerable: false });

  // The season outside, going by the date and whether the clock is set to somewhere south of the equator.
  secret(['seasonNow', () => {
    const all = ['winter', 'spring', 'summer', 'autumn']; if (all.includes(prefs.season)) return prefs.season;
    let zone = ''; try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch {}
    const south = /^(Australia|Antarctica)\/|Auckland|Chatham|Johannesburg|Maseru|Mbabane|Maputo|Harare|Gaborone|Windhoek|Sao_Paulo|Buenos_Aires|Argentina|Montevideo|Santiago|Punta_Arenas|Asuncion|La_Paz|Lima|Fiji|Noumea/.test(zone);
    return all[(Math.floor((new Date().getMonth() + 1) % 12 / 3) + (south ? 2 : 0)) % 4];
  }]);
  // Phones and tablets get their own layouts. Until someone picks one, guess from the size of the screen.
  const ua = navigator.userAgent, coarse = matchMedia('(pointer: coarse)').matches;
  const other = /CrOS|Xbox|PlayStation|Nintendo|Tizen|Web0S|Smart-?TV|AppleTV|GoogleTV|Android TV/i.test(ua), computer = /Windows(?! Phone)/.test(ua) || /Macintosh/.test(ua) && navigator.maxTouchPoints < 2 || /Linux|X11/.test(ua) && !/Android/.test(ua) && !coarse; // iPads say they're Macs, and Android in desktop mode says it's Linux
  secret(['handheld', !other && !computer]);
  secret(['guess', () => Math.min(screen.width, screen.height) < 600 ? 'phone' : 'tablet']);
  secret(['screenNow', () => prefs.screen || (prefs.handheld ? prefs.guess() : 'computer')]);
  secret(['apply', () => {
    document.title = prefs.name || defaultTitle;
    const want = prefs.logo || defaultIcon;
    if (icon.getAttribute('href') !== want && icon.href !== want) { // a new element, because some browsers ignore edits to the old one
      const fresh = document.createElement('link'); fresh.rel = 'icon'; fresh.referrerPolicy = 'no-referrer'; fresh.href = want;
      icon.replaceWith(fresh); icon = fresh;
    }
    root.dataset.theme = prefs.theme; root.dataset.season = prefs.seasonNow(); root.dataset.screen = prefs.screenNow(); root.dataset.motion = prefs.motion ? 'on' : 'off';
    root.classList.toggle('noload', !prefs.loading);
    if (prefs.accent) {
      const [r, g, b] = [1, 3, 5].map(i => parseInt(prefs.accent.slice(i, i + 2), 16));
      root.style.setProperty('--custom', prefs.accent);
      root.style.setProperty('--on', r * .299 + g * .587 + b * .114 > 130 ? '#10211c' : '#ffffff'); // readable text on any color
    } else { root.style.removeProperty('--custom'); root.style.removeProperty('--on'); }
    root.classList.toggle('custom', !!prefs.accent);
    document.querySelectorAll('.logo').forEach(e => {
      const [first, ...rest] = (prefs.name || 'School Is Cool').split(' '), span = document.createElement('span');
      span.textContent = rest.join(' '); e.replaceChildren();
      if (prefs.logo) { const im = new Image(); im.alt = ''; im.referrerPolicy = 'no-referrer'; im.onerror = () => im.remove(); im.src = prefs.logo; e.append(im); }
      e.append(first + ' ', span);
    });
  }]);
  // Returns false if the browser wouldn't save it (storage full or blocked).
  secret(['save', change => {
    Object.assign(prefs, change); if (cros) prefs.motionCros = prefs.motion; prefs.apply();
    try { localStorage.setItem(KEY, JSON.stringify(cros ? { ...prefs, motion: saved.motion } : prefs)); return true; } catch { return false; }
  }]);
  secret(['reset', () => prefs.save(DEFAULTS)]);
  prefs.apply();
  addEventListener('storage', e => { if (e.key !== KEY || !e.newValue) return; try { saved = JSON.parse(e.newValue); Object.assign(prefs, read(saved)); prefs.apply(); } catch {} }); // changed in another window or tab
})();
