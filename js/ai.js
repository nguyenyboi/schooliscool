// Offline AI: SmolLM2-360M-Instruct running in the browser through wllama (llama.cpp in WebAssembly).
// The weights ship with the site in 45 MB parts (GitHub's limit is 100 MB per file) and are cached after the first download.
import { avatar } from './bubble.js';
import { $, el } from './util.js';
import { check, REFUSALS, HELP } from './safety.js';

const PARTS = [47185920, 47185920, 47185920, 47185920, 47185920, 34661024], TOTAL = PARTS.reduce((a, b) => a + b);
const file = p => new URL('../' + p, import.meta.url).href;
const SYSTEM = 'You are a friendly, helpful assistant for students. Answer clearly and briefly.', SCHOOL = ' Keep everything suitable for school.';
let wllama, loading, queue = Promise.resolve();

async function download(onProgress) {
  const cache = await globalThis.caches?.open('sic-model-v1').catch(() => null), blobs = []; let got = 0;
  for (const [i, size] of PARTS.entries()) {
    const url = file(`model/smollm2-360m.part${i}`), hit = await cache?.match(url);
    let blob = hit && await hit.blob();
    if (blob?.size === size) got += size;
    else {
      const res = await fetch(url); if (!res.ok) throw new Error(`model part ${i + 1} returned ${res.status}`);
      const chunks = [], rd = res.body.getReader(); let n = 0;
      for (let r; !(r = await rd.read()).done;) { chunks.push(r.value); n += r.value.length; onProgress((got + n) / TOTAL); }
      if (n !== size) throw new Error(`model part ${i + 1} is incomplete`);
      blob = new Blob(chunks); got += n;
      await cache?.put(url, new Response(blob)).catch(() => {}); // no room: still works, just downloads again next time
    }
    blobs.push(blob); onProgress(got / TOTAL);
  }
  return new Blob(blobs);
}

export const SLOTS = 7; // one per chat bot
export const engine = {
  ready: false, busy: 0, onReady: [],
  // Already downloaded on an earlier visit?
  async cached() {
    try { const c = await caches.open('sic-model-v1'); return (await Promise.all(PARTS.map((_, i) => c.match(file(`model/smollm2-360m.part${i}`))))).every(Boolean); } catch { return false; }
  },
  load(onProgress, onState) {
    return loading ??= (async () => {
      const model = await download(onProgress);
      onState('Starting up');
      const { Wllama } = await import('../vendor/wllama.js');
      const w = new Wllama({ default: file('vendor/wllama.wasm') }, { suppressNativeLog: true });
      w.setCompat({ wasm: file('vendor/wllama-compat.wasm') }); // Safari and older browsers
      await w.loadModel([model], { n_ctx: 3072, n_parallel: SLOTS + 1, n_batch: 32, n_ubatch: 32, n_gpu_layers: 0 });
      wllama = w; this.ready = true; this.onReady.forEach(f => f());
    })().catch(e => { loading = null; throw e; });
  },
  // Continue a piece of text up to the end of the line. Shares the queue with reply().
  // The model's weights are loaded once, but it has separate working memories (slots): 0 is the AI tab, and each chat bot thinks in its own.
  line(prompt, { signal, temperature = .6, top = .9, slot = 1, max = 36 } = {}) {
    this.busy++;
    const job = queue.then(async () => {
      if (signal?.aborted) return '';
      try { return (await wllama.createCompletion({ prompt, id_slot: slot, max_tokens: max, temperature, top_p: top, min_p: .08, repeat_penalty: 1.1, stop: ['\n'], cache_prompt: true, abortSignal: signal })).choices[0].text.trim(); }
      catch (e) { if (!signal?.aborted) throw e; return ''; }
    }).finally(() => this.busy--);
    queue = job.catch(() => {});
    return job;
  },
  // One reply at a time; callers queue up. Resolves with the text so far if aborted.
  reply(messages, { max = 400, temperature = .5, signal, onText } = {}) {
    this.busy++;
    const job = queue.then(async () => {
      let out = ''; if (signal?.aborted) return out;
      try {
        await wllama.createChatCompletion({ messages, id_slot: 0, max_tokens: max, temperature, top_p: .9, stream: true, abortSignal: signal, onData: c => { out += c.choices?.[0]?.delta?.content ?? ''; onText?.(out); } });
      } catch (e) { if (!signal?.aborted) throw e; }
      return out;
    }).finally(() => this.busy--);
    queue = job.catch(() => {});
    return job;
  },
};

const esc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const format = s => esc(s).split(/```\w*\n?/).map((p, i) => i % 2 ? `<pre><code>${p}</code></pre>` : p.replace(/`([^`\n]+)`/g, '<code>$1</code>').replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').replace(/^#{1,4} (.+)$/gm, '<b>$1</b>')).join('');

export function initAI() {
  const log = $('ailog'), input = $('aiin'), send = $('aisend'), state = $('aistate'), track = $('aitrack');
  let history = [], ctl = null, last = '', safe = prefs.safe;
  const refusal = bad => bad.kind === 'help' ? HELP : REFUSALS[bad.kind];
  const bubble = (text, me) => { const b = el('div', { className: 'b', textContent: text }); log.append(el('div', { className: 'msg' + (me ? ' me' : ' has') }, ...(me ? [] : [avatar('AI')]), b)); log.scrollTop = log.scrollHeight; return b; };
  const welcome = () => {
    log.replaceChildren(); history = []; last = '';
    bubble("Hi! I'm a small AI that runs entirely on your device, so nothing you type leaves it. I'm good for quick explanations, ideas and rewording. I get facts and math wrong sometimes, so double-check anything important.");
    log.append(el('div', { className: 'sugs' }, ...['Explain photosynthesis simply', 'Give me 3 story ideas', 'Quiz me on World War 2'].map(t => el('button', { type: 'button', className: 'btn', textContent: t, onclick: () => ask(t) }))));
  };
  const load = async () => {
    if (engine.ready) return;
    track.hidden = false; state.textContent = 'Starting up';
    const say = t => state.textContent = t;
    try {
      await engine.load(p => { track.style.setProperty('--p', p); say(p < 1 ? `Downloading the AI: ${Math.round(p * TOTAL / 1e6)} of ${Math.round(TOTAL / 1e6)} MB` : 'Starting up'); }, say);
      say('Ready. Works without internet now.');
    } catch (e) {
      console.error(e); say(`Couldn't load the AI (${e.message}). `);
      state.append(el('button', { className: 'btn', textContent: 'Try again', onclick: load }));
    }
    track.hidden = true;
  };
  async function ask(text) {
    if (ctl || !(text = text.trim())) return;
    log.querySelector('.sugs')?.remove(); input.value = ''; input.style.height = '';
    bubble(text, true);
    // Checked with the message before it too, so a question can't be split in two. Blocked ones never reach the AI.
    const bad = check(text) || check(`${last} ${text}`); last = bad ? '' : text;
    if (bad) { bubble(refusal(bad)); return; }
    history.push({ role: 'user', content: text });
    const mine = history, out = bubble('Thinking…'), c = ctl = new AbortController(); send.textContent = 'Stop';
    try {
      let wrong = null; await load(); if (!engine.ready) throw new Error('not loaded');
      // Keep the prompt inside the model's 2048-token window: newest messages first, about 4 characters a token.
      const keep = []; let room = 4800;
      for (const m of [...mine].reverse()) { const s = m.content.slice(-4800); room -= s.length; if (room < 0 && keep.length) break; keep.unshift({ ...m, content: s }); }
      if (keep[0].role === 'assistant') keep.shift();
      const reply = await engine.reply([{ role: 'system', content: SYSTEM + (prefs.safe ? SCHOOL : '') }, ...keep], { signal: c.signal, onText: t => { if (wrong ||= check(t, { out: true })) { out.textContent = refusal(wrong); c.abort(); return; } const end = log.scrollHeight - log.scrollTop - log.clientHeight < 60; out.innerHTML = format(t); if (end) log.scrollTop = log.scrollHeight; } });
      if (wrong) { out.textContent = refusal(wrong); mine.pop(); last = ''; }
      else if (reply) mine.push({ role: 'assistant', content: reply }); else { out.textContent = 'Stopped.'; mine.pop(); }
    } catch (e) { console.error(e); out.textContent = "That didn't work. Send it again, or start a new chat."; mine.pop(); }
    if (ctl === c) { ctl = null; send.textContent = 'Send'; }
  }
  $('aiform').onsubmit = e => { e.preventDefault(); ctl ? ctl.abort() : ask(input.value); };
  input.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!ctl) ask(input.value); } };
  input.oninput = () => { input.style.height = 'auto'; input.style.height = input.scrollHeight + 3 + 'px'; };
  $('ainew').onclick = () => { ctl?.abort(); ctl = null; send.textContent = 'Send'; welcome(); };
  welcome();
  // Switching restrictions on or off starts a new chat, so nothing from before carries over.
  return { show() { if (safe !== prefs.safe) { safe = prefs.safe; $('ainew').click(); } return load(); } };
}
