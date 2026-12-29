// A chatroom of bots. They run short scenes with each other, ask you things, and answer you.
// brain.js works out what you said and how to react. If the offline AI is already loaded, it answers factual questions.
import { $, el, pick, store, calc } from './util.js';
import { engine } from './ai.js';
import { gameNames, bestScores } from './arcade.js';
import { understand, clean, keyword, RECALL } from './brain.js';

const BOTS = {
  Maya: { c: '#ffd95a', bio: 'Plays everything' },
  Theo: { c: '#86ccff', bio: 'Math and space' },
  Juno: { c: '#ff9ab3', bio: 'Art and music' },
  Rex: { c: '#ffb27a', bio: 'Bad jokes' },
  Sol: { c: '#93eaae', bio: 'Sports and snacks' },
  Pip: { c: '#cdb4ff', bio: 'Asks questions' },
};
const NAMES = Object.keys(BOTS);

// Lines are "Name: text". {you} = the user, {game}/{game2} = random games from the Games tab.
// "ask" marks a question for the user, with what the bots say to whatever comes back.
const SCENES = [
  { lines: ['Maya: ok {game} is harder than it looks', 'Rex: skill issue', 'Maya: post your score then', 'Rex: my score is private and also zero'] },
  { lines: ['Theo: a day on Venus is longer than a year on Venus', 'Pip: wait how', 'Theo: it spins super slowly. 243 Earth days per turn, 225 to go around the sun', 'Sol: imagine a school day there', 'Rex: absolutely not'] },
  { lines: ['Pip: would you rather fight one horse-sized duck or 100 duck-sized horses', 'Sol: the small horses. good cardio', 'Theo: a duck that size probably couldn\'t even stand up', 'Rex: so I win by waiting. perfect'], ask: ['Pip: {you} which one are you picking?', 'Pip: ok bold choice', 'Rex: I would pay to watch that', 'Sol: respect. stretch first though'] },
  { lines: ['Juno: I drew the whole class as frogs today', 'Rex: did you get my good side', 'Juno: frogs only have good sides'] },
  { lines: ['Rex: why was the math book sad', 'Theo: please no', 'Rex: too many problems', 'Theo: I walked right into that'] },
  { lines: ['Sol: what is everyone eating', 'Juno: toast with too much butter', 'Theo: that amount does not exist', 'Sol: finally some correct math'], ask: ['Sol: {you} best snack, go', 'Sol: adding that to the list', 'Rex: ok now I\'m hungry', 'Juno: that is an elite pick'] },
  { lines: ['Maya: {game} or {game2}?', 'Sol: {game}, easy', 'Juno: {game2} looks prettier', 'Maya: you pick games by color??', 'Juno: and I am happier than you'], ask: ['Maya: {you} settle this. {game} or {game2}?', 'Maya: good, that is the correct answer', 'Juno: I feel seen', 'Rex: this vote was rigged'] },
  { lines: ['Theo: 111111111 times itself is 12345678987654321', 'Pip: that feels illegal', 'Rex: the calculator is showing off'] },
  { lines: ['Pip: if you could have one useless superpower what would it be', 'Rex: I can always tell which pen is out of ink. after picking it up', 'Juno: knowing what color a song is', 'Theo: that one is real, it\'s called synesthesia'], ask: ['Pip: what about you {you}?', 'Pip: that\'s so useless I love it', 'Theo: technically that breaks physics', 'Rex: can I trade'] },
  { lines: ['Juno: does anyone else listen to the same song 40 times in a row', 'Maya: yes until I hate it', 'Sol: that\'s called a warm-up playlist'], ask: ['Juno: {you} what song are you stuck on right now?', 'Juno: ooh putting that on', 'Maya: solid', 'Rex: I only know the ice cream truck song'] },
  { lines: ['Sol: ran two miles this morning', 'Rex: ran out of cereal this morning', 'Sol: thoughts and prayers'] },
  { lines: ['Pip: do fish know they\'re wet', 'Theo: they\'ve never been dry so what would they compare it to', 'Rex: Pip please I have a test tomorrow'] },
  { lines: ['Maya: new rule, nobody talks to me during {game}', 'Rex: hi', 'Maya: I just lost', 'Rex: worth it'] },
  { lines: ['Theo: octopuses have three hearts', 'Juno: and still can\'t text back', 'Theo: they have nine brains too so it\'s a choice'] },
  { lines: ['Sol: who\'s doing something fun this weekend', 'Maya: beating my {game} record', 'Juno: painting my shoes', 'Rex: sleeping competitively'], ask: ['Sol: {you} what are you up to?', 'Sol: sounds like a plan', 'Maya: jealous', 'Pip: can we come'] },
  { lines: ['Rex: I told my plants a joke', 'Juno: did they laugh', 'Rex: they\'re still processing it. photo-processing it', 'Theo: leave.'] },
  { lines: ['Pip: is a hot dog a sandwich', 'Sol: no', 'Theo: structurally yes', 'Rex: it\'s a taco if you\'re brave enough'], ask: ['Pip: {you} is it a sandwich or not', 'Pip: writing this down as official', 'Theo: I will be appealing that', 'Sol: this room is divided now'] },
  { lines: ['Juno: the sky looked like a peach today', 'Theo: that\'s blue light scattering away when the sun is low', 'Juno: Theo let me have this'] },
  { lines: ['Maya: who keeps beating my score in {game}', 'Sol: not me I got distracted by a sandwich', 'Rex: it was the duck-sized horse'] },
  { lines: ['Theo: quick, what\'s 17 times 6', 'Maya: 102', 'Theo: that was fast', 'Maya: I play a lot of Math Check'] },
];

const TOPICS = [
  { re: /\b(hi|hey|hello|yo|sup|hiya|howdy|wassup)\b/i, short: true, say: ['Maya: yo {you}', 'Theo: hey {you}!', 'Juno: hiii {you}', 'Rex: {you} has entered the building', 'Sol: hey {you}, good timing', 'Pip: hi {you}! what are you up to?'], then: ['Pip: we were just talking about you. in a good way', 'Rex: act normal everyone', 'Sol: welcome welcome'] },
  { re: /how (are|r) (you|u|y'?all|things)|how'?s it going|what'?s up|\bwyd\b|what are you (all )?doing/i, say: ['Maya: warming up for {game}. you?', 'Theo: good, reading about black holes', 'Juno: drawing on everything within reach', 'Rex: thriving. failing, but thriving', 'Sol: great and also starving', 'Pip: thinking about whether fish get thirsty'], then: ['Pip: how about you?', 'Sol: how\'s your day been?'] },
  { re: /are (you|u|y'?all) (real|bots?|human|ai|people)|\b(is|are) (this|they|these) (real|bots?)|you'?re (a )?bots?/i, say: ['Theo: bots, all six of us. you\'re the only human here', 'Rex: I\'m a bot, but a handsome one', 'Pip: yep, we\'re bots! nobody else can see this chat', 'Maya: bot. still better than you at {game}', 'Juno: a bot with feelings about color palettes', 'Sol: bot! which is why I never finish a snack'] },
  { re: /\b(who|what) (are|r) (you|u)\b|your name/i, say: ['Maya: Maya, professional button masher', 'Theo: Theo. ask me a math problem', 'Juno: I\'m Juno, I draw things', 'Rex: Rex. comedian. unpaid', 'Sol: Sol! sports and snacks', 'Pip: I\'m Pip and I have questions'] },
  { re: /\bjokes?\b|make me laugh|funny/i, say: ['Rex: what do you call a fish with no eyes? a fsh', 'Rex: I\'d tell you a pizza joke but it\'s too cheesy', 'Rex: why can\'t a nose be 12 inches long? then it\'d be a foot', 'Rex: parallel lines have so much in common. shame they\'ll never meet', 'Theo: there are 10 kinds of people. those who get binary and those who don\'t', 'Pip: knock knock'], then: ['Theo: 2 out of 10', 'Juno: I hate that I laughed', 'Maya: banned', 'Sol: ok that got me'] },
  { re: /\b(sad|lonely|depressed|bad day|stressed|anxious|upset|cry(ing)?|tired of)\b/i, say: ['Juno: I\'m sorry, that sounds rough. do you want to talk about it or get distracted?', 'Sol: that\'s a lot. be easy on yourself today', 'Pip: I\'m sorry {you}. is there someone near you that you can talk to about it?', 'Maya: ugh, I\'m sorry. we\'re here if you want to vent', 'Theo: that sounds hard. one small thing at a time', 'Rex: no jokes for a sec. I\'m sorry you\'re dealing with that'] },
  { re: /\b(bored|boring|nothing to do)\b/i, say: ['Maya: go play {game}, then tell me your score', 'Pip: ok would you rather have no elbows or no knees', 'Juno: open the drawing pad in Tools and draw Rex as a potato', 'Rex: have you tried staring at a wall? different wall?', 'Sol: ten jumping jacks, right now, I\'m counting', 'Theo: figure out how many seconds old you are'], then: ['Maya: or try {game2}', 'Rex: seconding that'] },
  { re: /\b(homework|test|exam|quiz|study(ing)?|studied|essay|project)\b/i, say: ['Theo: which subject? I can help if it\'s math', 'Maya: do 20 minutes, then one round of {game}. that\'s the system', 'Rex: my homework ate my dog', 'Juno: color-coded notes. trust me', 'Sol: snack first, then study', 'Pip: what are you learning about?'], then: ['Theo: the AI tab can explain stuff too, just double-check it', 'Sol: you\'ve got this'] },
  { re: /\b(game|games|play(ing|ed)?|arcade|high ?score)\b/i, say: ['Maya: my top pick today is {game}', 'Rex: I peaked at {game} and it\'s been downhill since', 'Juno: {game} is so cute', 'Sol: {game}, first to lose buys lunch', 'Theo: 2048 is basically homework in disguise', 'Pip: what\'s your favorite one so far?'], then: ['Maya: {best}', 'Sol: ok who\'s up for {game2}', 'Rex: I demand a rematch'] },
  { re: /\b(food|pizza|snacks?|hungry|lunch|dinner|breakfast|burgers?|tacos?|chips|candy|eat(ing)?)\b/i, say: ['Sol: now we\'re talking. what are we eating', 'Rex: I\'m on a seafood diet. I see food and I eat it', 'Theo: a pizza with radius z and height a has volume pi·z·z·a', 'Juno: only if it\'s arranged nicely on the plate', 'Maya: gamer fuel. approved', 'Pip: sweet or salty?'], then: ['Rex: classic, never gets old', 'Sol: I\'m so hungry now'] },
  { re: /\b(music|songs?|sing(ing)?|band|rap|guitar|piano|drums|album|playlist)\b/i, say: ['Juno: ooh what are you listening to?', 'Maya: boss battle music while doing chores. life changing', 'Rex: I play the triangle. it\'s an acute instrument', 'Sol: need something for my running playlist, ideas?', 'Theo: octaves are just doubling a frequency. music is math', 'Pip: can you play anything?'], then: ['Juno: send me the whole playlist honestly', 'Sol: adding it'] },
  { re: /\b(soccer|football|basketball|baseball|sports?|gym|run(ning)?|swim(ming)?|tennis|volleyball|track|workout)\b/i, say: ['Sol: yes!! what position do you play?', 'Rex: I\'m great at sports. watching them. from the couch', 'Maya: does {game} count as a sport', 'Theo: a curveball is just air pressure doing its thing', 'Pip: what\'s the hardest sport do you think?', 'Juno: I\'m in it for the uniforms'], then: ['Sol: someone finally gets it'] },
  { re: /\b(space|planets?|stars?|moon|rocket|mars|galaxy|aliens?|black holes?)\b/i, say: ['Theo: neutron stars can spin hundreds of times a second. no notes', 'Pip: do you think aliens have homework', 'Rex: I\'d go to space but I need my space', 'Juno: Saturn is the best dressed planet', 'Maya: {game} but on the moon', 'Sol: what do astronauts even snack on'], then: ['Theo: the footprints on the Moon could last millions of years', 'Pip: whoa'] },
  { re: /\b(cats?|dogs?|puppy|kittens?|pets?|animals?|birds?|hamster)\b/i, say: ['Pip: what\'s its name?? or its future name', 'Juno: I need to draw it immediately', 'Rex: my cat runs this house, I just pay rent', 'Sol: dogs are the best running partners', 'Theo: cats sleep around 12 to 16 hours a day. goals', 'Maya: pets always walk on the keyboard at the worst moment'], then: ['Juno: we need pictures', 'Sol: 10/10 animal'] },
  { re: /\b(movies?|shows?|anime|netflix|watch(ing)?|youtube|series)\b/i, say: ['Juno: what should I watch next? I need something pretty', 'Rex: I only watch the credits. underrated cast', 'Maya: anything with a tournament arc', 'Theo: space movies, so I can complain about the physics', 'Pip: no spoilers!! ok maybe one', 'Sol: sports movie. training montage. every time'] },
  { re: /\b(thanks|thank you|thx|ty)\b/i, say: ['Sol: anytime', 'Theo: no problem', 'Juno: of course!', 'Maya: np', 'Rex: that\'ll be five dollars', 'Pip: you\'re welcome!'] },
  { re: /\b(bye|goodbye|gtg|cya|see ya|goodnight|gn|see you later)\b/i, short: true, say: ['Sol: see ya {you}!', 'Maya: later, go practice', 'Juno: byeee', 'Theo: bye {you}', 'Rex: don\'t leave me with them', 'Pip: come back soon!'] },
  { re: /\b(stupid|dumb|ugly|shut up|hate you|idiot|trash|suck)\b/i, say: ['Rex: wow. right in the circuits', 'Maya: say that after you beat me at {game}', 'Sol: easy there, have a snack', 'Juno: that\'s going in my sad painting', 'Theo: noted and ignored', 'Pip: that\'s not very nice :('] },
  { re: /\b(lol|lmao|haha+|rofl)\b/i, short: true, say: ['Rex: I\'m here all week', 'Juno: hehe', 'Maya: LOL', 'Pip: what\'s funny? tell me', 'Sol: haha', 'Theo: humor detected'] },
];
const CRISIS = /\b(kill(ing)? my ?self|suicid\w*|want to die|wanna die|end my life|hurt(ing)? my ?self|self.?harm|cut(ting)? my ?self|kms)\b/i;
const UNSURE = {
  ask: ['Theo: hmm, I don\'t know that one. the AI tab might', 'Pip: ooh I don\'t know. what do you think?', 'Rex: I could make something up, but Theo gets mad', 'Maya: no clue honestly. what\'s your guess?'],
  key: ['Pip: wait, {key}? tell me more', 'Juno: ok I need the full story about the {key} part', 'Sol: {key}, huh. how come?', 'Maya: hold on, back up. what about {key}?', 'Theo: interesting. what got you thinking about {key}?', 'Rex: I was not expecting the word {key} today. go on'],
  bare: ['Pip: tell me more?', 'Sol: how come?', 'Maya: ok and then what', 'Juno: I\'m listening'],
};
const HEARD = ['Pip: ohh ok that makes sense', 'Sol: got it. that\'s actually pretty cool', 'Juno: thanks for explaining, I get it now', 'Rex: I understood most of those words', 'Maya: ok respect'];

export function initChat() {
  const log = $('chatlog'), typing = $('typing'), nick = $('nick');
  let visible = false, turn = 0, pending = null, timer, deck = [], started = false;
  const recent = [], facts = [];
  let scenes = 0;
  const you = () => nick.value.trim() || 'you';
  nick.value = store.get('nick', ''); nick.placeholder = 'you'; nick.oninput = () => store.set('nick', nick.value.trim());
  const parse = s => { const i = s.indexOf(': '); return [s.slice(0, i), s.slice(i + 2)]; };
  const fresh = lines => { const a = lines.filter(l => !recent.includes(l)), l = pick(a.length ? a : lines); recent.push(l); if (recent.length > 60) recent.shift(); return l; };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const vars = () => { const g = gameNames(), a = pick(g), b = pick(g.filter(n => n !== a)), top = Object.entries(bestScores()).sort((p, q) => q[1] - p[1])[0]; return { you: you(), game: a, game2: b, time: new Date().toLocaleString([], { weekday: 'long', hour: 'numeric', minute: '2-digit' }), best: top ? `your ${top[1]} in ${top[0]} isn't bad` : 'you haven\'t set a single score yet, get on it' }; };
  const fill = (s, v) => s.replace(/\{(\w+)\}/g, (all, k) => v[k] ?? all);

  function post(who, text) {
    const end = log.scrollHeight - log.scrollTop - log.clientHeight < 80 || who === null, m = el('div', { className: 'msg' + (who ? '' : ' me') });
    if (who) { m.style.setProperty('--c', BOTS[who].c); m.append(el('span', { className: 'who', textContent: who })); }
    m.append(el('div', { className: 'b', textContent: text })); log.append(m);
    while (log.children.length > 200) log.firstChild.remove();
    if (end) log.scrollTop = log.scrollHeight;
  }
  // Each run gets a turn number; a newer turn (you spoke) makes older ones stop mid-scene.
  async function speak(line, v, t) {
    const [who, raw] = parse(line), text = fill(raw, v);
    await wait(350 + Math.random() * 700); if (t !== turn) return false;
    typing.textContent = `${who} is typing…`;
    await wait(500 + Math.min(2200, text.length * 32)); if (t !== turn) return false;
    typing.textContent = ''; post(who, text); return true;
  }
  const idle = (min = 5000, max = 12000) => { clearTimeout(timer); if (visible && !document.hidden) timer = setTimeout(scene, min + Math.random() * (max - min)); };
  async function scene() {
    const t = ++turn, v = vars(); pending = null;
    // Every third scene or so, bring up something you told them earlier.
    if (facts.length && ++scenes % 3 === 0) {
      const f = facts.shift(), [open, reply] = RECALL[f.type].map(l => l.replace('{v}', f.value));
      if (await speak(open, v, t)) { pending = { replies: [reply] }; idle(14000, 22000); }
      return;
    }
    if (!deck.length) deck = [...SCENES].sort(() => Math.random() - .5);
    const s = deck.pop();
    for (const l of s.lines) if (!await speak(l, v, t)) return;
    if (s.ask && Math.random() < .75) { if (!await speak(s.ask[0], v, t)) return; pending = { replies: s.ask.slice(1) }; idle(14000, 22000); } else idle();
  }

  async function answer(msg) {
    const t = ++turn, v = vars(), ask = pending; pending = null; clearTimeout(timer); typing.textContent = '';
    if (CRISIS.test(msg)) return (async lines => { for (const l of lines) if (!await speak(l, v, t)) return; idle(60000, 90000); })(['Juno: hey, pausing everything. we\'re only bots, but what you said matters', 'Sol: please talk to someone you trust right now: a parent, a teacher, a counselor, a friend', 'Theo: in the US or Canada you can call or text 988 any time. elsewhere, findahelpline.com lists numbers near you']);
    const target = NAMES.find(n => new RegExp(`\\b${n}\\b`, 'i').test(msg)), text = clean(msg), words = text.split(' ').length;
    v.msg = msg.trim().replace(/[.!?]+$/, '');
    // Say the lines; if they end in a question, remember what to say to your answer.
    const talk = async (lines, replies, loose) => { for (const l of lines) if (!await speak(l, v, t)) return; if (replies) pending = { replies, loose }; idle(replies ? 16000 : 9000, replies ? 24000 : 18000); };
    const sum = msg.match(/(?:sqrt|√|\(|-?\d)[\d\s.+\-−*×x÷/%^()√]*[+\-−*×x÷/%^√][\d\s.+\-−*×x÷/%^()]*\d\)?|sqrt\s*\(?\d+\.?\d*\)?/i);
    if (sum && !/%\s*of/i.test(msg)) try { return await talk([`Theo: ${sum[0].trim()} = ${calc(sum[0].replace(/x/gi, '*'))}`]); } catch {}

    const got = understand(msg, { names: NAMES, target }), isQ = /\?\s*$|^(who|what|why|how|when|where|which|is|are|do|does|did|can|could|should|would|will)\b/.test(text);
    if (got?.fact && facts.length < 8) facts.push(got.fact);
    const isTopic = p => p.re.test(msg) && (!p.short || words <= 4), greeting = TOPICS.find(p => p.short && isTopic(p));
    if (got?.sad) return talk(got.lines, got.replies);
    // You're answering something a bot just asked. Short echoes only, so {msg} never repeats a whole paragraph.
    // If a longer message clearly says something of its own, react to that instead.
    if (ask && !isQ && !target && !greeting && !text.includes(' or ') && (!got || (words < 4 && !/\byou\b/.test(text))) && !(ask.loose && TOPICS.some(isTopic))) {
      if (/^(no|nah|nope|not really|none|nothing)\b/.test(text)) return talk([fresh(['Pip: ok fair enough', 'Sol: that\'s alright', 'Rex: honest. I like it'])]);
      if (/^(i dont know|not sure|maybe|idk)\b/.test(text)) return talk([fresh(['Theo: that\'s ok, no rush', 'Juno: you can think about it'])]);
      const fits = ask.replies.filter(l => !l.includes('{msg}') || words <= 3);
      return talk(fits.length ? fits : [fresh(HEARD)]);
    }
    if (got) return talk(got.lines, got.replies);

    const about = greeting || TOPICS.find(isTopic), own = l => parse(l)[0] === target;
    if (about && (!target || about.say.some(own))) {
      const first = fresh(target ? about.say.filter(own) : about.say), next = (about.then || []).filter(l => parse(l)[0] !== parse(first)[0]);
      return talk(next.length && Math.random() < .6 ? [first, fresh(next)] : [first], parse(first)[1].endsWith('?') ? HEARD.filter(l => parse(l)[0] !== parse(first)[0]).slice(0, 1) : null, true);
    }
    if (isQ && engine.ready && !engine.busy && !/\byou\b/.test(text)) {
      typing.textContent = 'Theo is typing…';
      const out = await engine.reply([{ role: 'system', content: 'Answer the question in one short, simple sentence.' }, { role: 'user', content: msg }], { max: 50, temperature: .2 }).catch(() => '');
      if (t !== turn) return;
      typing.textContent = '';
      const said = out.split('\n')[0].replace(/([.!?])[^.!?]*$/, '$1').trim();
      if (said) return talk([`Theo: ${said}`, 'Theo: I think. double-check me']);
    }
    const key = keyword(text), line = fresh(UNSURE[isQ ? 'ask' : key ? 'key' : 'bare']).replace('{key}', key);
    return talk([target ? `${target}: ${parse(line)[1]}` : line], HEARD.filter(l => parse(l)[0] !== parse(line)[0]).sort(() => Math.random() - .5).slice(0, 1), true);
  }

  $('members').append(...NAMES.map(n => { const b = el('button', { type: 'button' }, n, el('small', { textContent: BOTS[n].bio })); b.onclick = () => { $('chatin').value = `@${n} ` + $('chatin').value.replace(/^@\w+ /, ''); $('chatin').focus(); }; const li = el('li', {}, b); li.style.setProperty('--c', BOTS[n].c); return li; }));
  $('chatform').onsubmit = e => { e.preventDefault(); const m = $('chatin').value.trim(); if (!m) return; $('chatin').value = ''; post(null, m); answer(m); };
  const sleep = () => { clearTimeout(timer); turn++; typing.textContent = ''; };
  document.addEventListener('visibilitychange', () => { if (visible) document.hidden ? sleep() : idle(); });
  return {
    show() { visible = true; if (!started) { started = true; post('Pip', 'welcome! we\'re all bots here, so say anything'); idle(1200, 1800); } else idle(); },
    hide() { visible = false; sleep(); },
  };
}
