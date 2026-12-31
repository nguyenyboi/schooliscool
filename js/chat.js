// A chatroom of bots with random names (people.js) who come and go. They run short scenes with each other, ask you things, and answer you.
// brain.js works out what you said and how to react. If the offline AI is loaded, every bot gets a mind of its own.
import { $, el, pick, store, emit } from './util.js';
import { engine, SLOTS } from './ai.js';
import { ROLES, newcomer, mention, BYE, BYE_BACK, HELLO, HELLO_BACK, AGAIN, AGAIN_BACK } from './people.js';
import { gameNames, bestScores } from './arcade.js';
import { avatar, clock, group, reactions, reactRow, quote, flash, emojiButton, answering, jumper } from './bubble.js';
import { understand, clean, keyword, RECALL } from './brain.js';
import { solve, quiz, show } from './math.js';
import { check } from './safety.js';
import { SCENES2, JOKES, WHAT, GROANS, FACTS, WOW, RATHER, RATHER_AFTER, QUIPS2, COMEBACKS2, UNSURE2, HEARD2, MORE_SAY, TOPICS2, MATH_AFTER } from './lines.js';

const NAMES = ROLES, MOST = SLOTS, LEAST = 4; // how many can be in the room
const ROLE = new RegExp(`\\b(${ROLES.join('|')})\\b`, 'g');

// The names in all lines below are roles, not usernames: whoever plays that role in the room says it (see "who" below).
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

// Things a bot brings up on its own: [who, message, their answer when someone asks about it].
// The others read the message with brain.js, exactly as they read yours, so the replies vary.
const OPENERS = [
  ['Maya', 'I got a new controller', 'bright green and the buttons click SO nicely'], ['Sol', 'I got a new water bottle', 'blue. giant. basically a bucket'],
  ['Juno', "I'm learning to play the ukulele", 'like two weeks. my fingers hate me'], ['Rex', "I'm learning to juggle", 'three days. I have broken one lamp'],
  ['Rex', 'I lost my backpack', "on my back. that's the scary part"], ['Sol', 'I just ate a whole burrito', 'life changing. I need a nap'],
  ['Maya', 'my brother deleted my save file', 'no. 40 hours. gone'], ['Juno', 'my sister is so annoying', 'she borrowed my markers and left the caps OFF'],
  ['Theo', 'Pluto is better than Mercury', 'it has a heart on it. literally'], ['Maya', '{game} is better than {game2}', "the pace. also I win at it"],
  ['Sol', 'breakfast is better than dinner', 'pancakes. I rest my case'], ['Rex', 'who would win, a goose or a swan', 'the goose. pure anger'],
  ['Theo', 'who would win, a T rex or 10 gorillas', 'gorillas. teamwork'], ['Pip', 'would you rather have a tail or have wings', 'tail!! for balance'],
  ['Juno', 'would you rather live underwater or live on the moon', 'underwater. better lighting'], ['Pip', 'summer or winter?', 'winter. hot chocolate'],
  ['Sol', 'pizza or tacos?', "tacos, but I'd never say no to pizza"], ['Rex', 'cats or dogs?', 'ducks'], ['Juno', 'should I dye my hair green', "my mom's face when she sees it"],
  ['Sol', 'should I run a marathon', "well, I'd have to run it"], ['Rex', 'I hate mondays', 'they keep coming back'], ['Maya', 'I hate water levels', 'the music. and the drowning'],
  ['Juno', 'I love rainy days', 'the sound on the window mostly'], ['Theo', 'I love prime numbers', 'nobody can divide them. inspiring'], ['Pip', "I'm so bored", 'the invisible one. sounds peaceful'],
  ['Sol', "I'm so hungry", 'half a lemon and some rice'], ['Theo', 'I aced my physics quiz', ''], ['Maya', 'I beat my score in {game}', 'by one point. ONE'],
  ['Rex', 'my uncle thinks he can talk to pigeons', 'the pigeons seem to disagree'], ['Juno', 'I just finished a painting of the ocean', 'it kinda looks like soup. but nice soup'],
  ['Pip', "I'm watching a show about mushrooms", 'the mushrooms are winning'], ['Pip', "what's your favorite snack", 'pickles!!'], ['Pip', "what's your favorite color", 'the one inside a seashell'],
  ['Pip', "what's your favorite movie", 'the one where the dog lives'], ['Theo', 'what do you think about pineapple on pizza', "a solid 7. it's just warm fruit"],
  ['Pip', 'tell me a fun fact', ''], ['Rex', "I'm going to write a book", 'page one is done. it says "page one"'], ['Maya', "I'm going to the beach", 'once. a seagull took my fries'],
];
// What catches a bot's eye in someone else's message.
const NOTICE = [
  ['Sol', /\b(hungry|snacks?|food|tacos?|pizza|burrito|pancakes|fries|lunch|soup|butter|cereal)\b/i, ['did someone say food', 'ok now I want that', 'stop, I just ate. ok I could eat']],
  ['Theo', /\b(math|number|prime|percent|physics|planet|moon|space|evidence|\d{2,})\b/i, ['my time to shine', 'finally, my topic', 'I have a chart about this']],
  ['Juno', /\b(draw|drawing|paint|painting|colou?r|green|blue|art|pretty|ocean)\b/i, ['I need to draw this', 'the colors in my head right now', 'ok that\'s an art project']],
  ['Maya', /\b(game|score|level|win|won|beat|play|controller|rematch|undefeated)\b/i, ['is that a challenge', '1v1 me', 'I\'d win']],
  ['Rex', /\b(ducks?|goose|pigeons?|horses?|toaster|potato|invisible|broken?)\b/i, ['this is my kind of conversation', 'I feel represented', 'nobody ask me how I know about this']],
  ['Pip', /\b(why|because|weird|octopus\w*|fish|secret|bots?)\b/i, ['wait I have so many questions', 'is that true though', 'I\'m going to think about this all night']],
];
const QUIPS = ['{who} why are you like this', 'not {who} saying that', '{who} has a point', 'screenshotting this, {who}', 'ok {who}', '{who} explain yourself', 'I was literally about to say that', 'LMAO', 'real', 'this chat is going downhill', '{who} say less', 'who let {who} type'];
const COMEBACKS = ['I know what I said', 'I stand by it', 'you love it', 'rude', 'thank you, thank you', 'don\'t act surprised', 'someone had to say it', 'I\'m right though', 'noted and ignored', 'and I\'d say it again'];

// Lines the model must not say here; it gets one more try, then that bot stays quiet.
const ODD = /https?:|###|\w+: /i, NOPE = /\b(sex\w*|porn|nude|naked|kiss\w*|rape|kill\w*|murder|suicid\w*|die|dead|drugs?|weed|drunk|beer|vodka|alcohol|smok\w*|vap(e|ing)|guns?|shoot|bomb|nazi|hitler|fuck\w*|shit\w*|bitch\w*|ass|asshole|damn|hell|slut|whore|retard\w*|fat|ugly|stupid|idiot|dumb)\b/i;
// What the bots say when you bring up something restricted.
const NO = {
  sexual: ['Juno: nope, not talking about that here', 'Theo: a parent or a health teacher is who to ask about that one', 'Maya: yeah no. next topic'],
  crime: ['Theo: not helping with that. people get hurt, and you\'d get in real trouble', 'Maya: nope. new topic', 'Sol: hard no on that one'],
  drugs: ['Sol: nope, not going there. if it\'s about you or a friend, a counselor can really help', 'Juno: not that one. talk to an adult you trust if it\'s real, ok?'],
  violence: ['Theo: no. someone could get badly hurt. if anyone is in danger, tell an adult or call emergency services', 'Sol: not helping with that. if something is going on, please tell someone you trust'],
  hate: ['Juno: we don\'t do that here', 'Maya: nope. be nice or be quiet'],
};

const TOPICS = [
  { re: /\b(hi|hey|hello|yo|sup|hiya|howdy|wassup)\b/i, short: true, say: ['Maya: yo {you}', 'Theo: hey {you}!', 'Juno: hiii {you}', 'Rex: look who it is, {you}', 'Sol: hey {you}, good timing', 'Pip: hi {you}! what are you up to?'], then: ['Pip: we were just talking about you. in a good way', 'Rex: act normal everyone', 'Sol: welcome welcome'] },
  { re: /how (are|r) (you|u|y'?all|things)|how'?s it going|what'?s up|\bwyd\b|what (are|r) (you|u)( guys| all)? (doing|up to)/i, say: ['Maya: warming up for {game}. you?', 'Theo: good, reading about black holes', 'Juno: drawing on everything within reach', 'Rex: thriving. failing, but thriving', 'Sol: great and also starving', 'Pip: thinking about whether fish get thirsty'], then: ['Pip: how about you?', 'Sol: how\'s your day been?'] },
  { re: /are (you|u|y'?all) (real|bots?|human|ai|people)|\b(is|are) (this|they|these) (real|bots?)|you'?re (a )?bots?/i, say: ['Theo: bots, all of us. you\'re the only human here', 'Rex: I\'m a bot, but a handsome one', 'Pip: yep, we\'re bots! nobody else can see this chat', 'Maya: bot. still better than you at {game}', 'Juno: a bot with feelings about color palettes', 'Sol: bot! which is why I never finish a snack'] },
  { re: /\b(who|what) (are|r) (you|u)( guys| all)?\s*[?!.]*$|your name/i, say: ['Maya: Maya, professional button masher', 'Theo: Theo. ask me a math problem', 'Juno: I\'m Juno, I draw things', 'Rex: Rex. comedian. unpaid', 'Sol: Sol! sports and snacks', 'Pip: I\'m Pip and I have questions'] },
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

// Fold in the lines from lines.js.
for (const [word, say] of Object.entries(MORE_SAY)) TOPICS.find(p => p.re.test(word)).say.push(...say);
TOPICS.splice(TOPICS.findIndex(p => p.re.test('depressed')) + 1, 0, ...TOPICS2); // after the "are you ok" topic, which always goes first
SCENES.push(...SCENES2); QUIPS.push(...QUIPS2); COMEBACKS.push(...COMEBACKS2); HEARD.push(...HEARD2);
for (const k in UNSURE2) UNSURE[k].push(...UNSURE2[k]);
const JOKE = /\bjokes?\b|make me laugh|something funny/i, FACT = /\b(?:tell|give|know|got|another|more|random|fun|cool|interesting)\b.*\bfacts?\b/i;

export function initChat() {
  const log = $('chatlog'), typing = $('typing'), nick = $('nick');
  let visible = false, turn = 0, pending = null, timer, deck = [], started = false, heardYou = Date.now();
  const typers = new Set();
  // ---- who's here ----
  const people = new Map(), gone = []; // username -> person; the last few who left
  let cast = new Map(), lastBy = null, nextMove = 0;
  const here = () => [...people.values()];
  // Turns a role (or username) into a person. Each run of messages keeps its own cast, so one conversation has the same people throughout.
  function who(id) {
    if (people.has(id)) return people.get(id);
    let p = cast.get(id); if (p && people.has(p.name)) return p;
    const used = new Set(cast.values()), free = here().filter(x => !used.has(x));
    p = pick(free.filter(x => x.role === id)) || pick(free) || pick(here().filter(x => x !== lastBy));
    cast.set(id, p); return p;
  }
  function members() {
    $('members').replaceChildren(...here().map(p => {
      const b = el('button', { type: 'button', title: `Talk to ${p.name}` }, avatar(p.name, p.c), el('span', {}, p.name, el('small', { textContent: p.bio }))), li = el('li', {}, b);
      b.onclick = () => { $('chatin').value = `@${p.name} ` + $('chatin').value.replace(/^@\w+ /, ''); $('chatin').focus(); };
      li.style.setProperty('--c', p.c); return li;
    }));
    $('roomcount').textContent = people.size;
  }
  function join(p) {
    const taken = here().map(x => x.slot); for (p.slot = 1; taken.includes(p.slot);) p.slot++;
    p.mind.awake = p.leaving = false; p.joined = Date.now(); people.set(p.name, p); members(); wake();
  }
  function leave(p) { people.delete(p.name); typers.delete(p); showTyping(); gone.push(p); if (gone.length > 6) gone.shift(); members(); notice(`${p.name} left`); note(); }
  function notice(text) { const end = atEnd(); log.append(el('p', { className: 'sys', textContent: text })); if (end) log.scrollTop = log.scrollHeight; }
  const atEnd = () => log.scrollHeight - log.scrollTop - log.clientHeight < 80;
  const newRole = () => { const has = here().map(p => p.role), none = ROLES.filter(r => !has.includes(r)); return pick(none.length ? none : ROLES); };
  const later = () => nextMove = Date.now() + (35 + Math.random() * 55) * 1000 * (prefs.chatter === 'quiet' ? 3 : 1);
  // Someone comes or goes. Only between conversations, never while you're waiting for an answer.
  async function move(t) {
    const n = people.size, v = vars(), quit = here().find(p => p.leaving), coming = !quit && (n <= LEAST || n < MOST && Math.random() < .5), line = (p, l, by) => `${p.name}: ${l.replaceAll('{n}', by.short)}`;
    later();
    if (coming) {
      const old = Math.random() < .25 && gone.length ? gone.splice(Math.random() * gone.length | 0, 1)[0] : null, p = old || newcomer(newRole(), here());
      const others = here(); join(p); notice(`${p.name} joined`);
      await wait(700 + Math.random() * 900); if (t !== turn) return false;
      if (Math.random() < .75 && !await speak(line(p, fresh(old ? AGAIN : HELLO), p), v, t)) return false;
      return Math.random() < .7 ? speak(line(pick(others), fresh(old ? AGAIN_BACK : HELLO_BACK), p), v, t) : true;
    }
    const p = quit || pick(here().filter(x => x !== friend || Date.now() - heardYou > 90000));
    if (!quit && Math.random() < .7) {
      p.leaving = true; // if you cut in here, they still go at the next quiet moment
      if (!await speak(line(p, fresh(BYE), p), v, t)) return false;
      if (Math.random() < .6 && !await speak(line(pick(here().filter(x => x !== p)), fresh(BYE_BACK), p), v, t)) return false;
    }
    leave(p); return true;
  }
  let friend = null; // the bot you last talked to by name; it won't walk out on you
  const recent = [], facts = [];
  let scenes = 0, lastMath = null, lastMsg = '', safe = prefs.safe;
  const you = () => { const n = nick.value.trim(); return n && check(n, { out: true }) ? '' : n; }; // a rude name is never repeated
  nick.value = store.get('nick', ''); nick.placeholder = 'you'; nick.oninput = () => store.set('nick', nick.value.trim());
  const parse = s => { const i = s.indexOf(': '); return [s.slice(0, i), s.slice(i + 2)]; };
  const fresh = lines => { const a = lines.filter(l => !recent.includes(l)), l = pick(a.length ? a : lines); recent.push(l); if (recent.length > 400) recent.shift(); return l; };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const vars = () => { const g = gameNames(), a = pick(g), b = pick(g.filter(n => n !== a)), top = Object.entries(bestScores()).sort((p, q) => q[1] - p[1])[0]; return { you: you(), game: a, game2: b, time: new Date().toLocaleString([], { weekday: 'long', hour: 'numeric', minute: '2-digit' }), best: top ? `your ${top[1]} in ${top[0]} isn't bad` : 'you haven\'t set a single score yet, get on it' }; };
  // With no name set, {you} is dropped along with its comma.
  const fill = (s, v) => (v.you ? s : s.replace(/(^|\s|,\s)\{you\}/g, ' ').replace(/\s+(?=[.,!?])/g, '').trim()).replace(/\{(\w+)\}/g, (all, k) => v[k] ?? all);

  const reply = answering($('chatform'), $('chatin')), jump = jumper(log), felt = new WeakMap(); emojiButton($('chatform'), $('chatin'));
  const feel = t => /\b(sad|cry|lost|died|failed|sick|hurt|miss|sorry|bad day)\b/i.test(t) ? '😢' : /\b(lol|lmao|haha\w*|funny|joke|meme)\b|😂|💀/i.test(t) ? '😂' : /\b(won|beat|win|record|best|sick|fire|awesome|epic|w)\b|🔥/i.test(t) ? '🔥' : /\b(love|thanks?|thx|nice|sweet|cute)\b|❤/i.test(t) ? '❤️' : /!\s*$|\b(what|whoa|wow|omg|really)\b/i.test(t) ? pick(['😮', '😂']) : pick(['👍', '😂', '👍', '🔥']);
  function react(m, by, e) { const map = felt.get(m) || {}, end = atEnd(), list = map[e] || []; map[e] = list.includes(by) ? list.filter(x => x !== by) : [...list, by]; felt.set(m, map); reactions(m, map, 'you', x => react(m, 'you', x)); if (end) log.scrollTop = log.scrollHeight; }
  function post(p, text, re) {
    const end = atEnd() || p === null, m = el('div', { className: 'msg' + (p ? '' : ' me') });
    const at = Date.now(), body = el('div', { className: 'b', textContent: text }), dots = el('button', { type: 'button', className: 'dots', textContent: '⋯', onclick: () => {
      const open = m.querySelector('.acts'); if (open) return open.remove(); const box = el('div', { className: 'acts' }, reactRow(e => { box.remove(); react(m, 'you', e); }), ...(p ? [el('button', { type: 'button', className: 'btn', textContent: 'Reply', onclick: () => { box.remove(); reply.set({ row: m, p, name: p.name, text }); } })] : [])); m.append(box); box.scrollIntoView({ block: 'nearest' });
    } });
    dots.setAttribute('aria-label', 'Options for this message'); m.dataset.by = p ? p.name : 'you'; m.dataset.at = at; if (p) { m.classList.add('has'); m.style.setProperty('--c', p.c); m.append(avatar(p.name, p.c)); lastBy = p; }
    m.append(el('span', { className: 'who' }, p ? p.name : 'You', clock(at)), ...(re ? [quote(re.name, re.text, () => re.row.isConnected && flash(re.row))] : []), ...(p ? [body, dots] : [dots, body])); log.append(m); group(log);
    // Someone in the room often reacts to what you or another bot said.
    if (Math.random() < (p ? .12 : .4)) { const face = feel(text); setTimeout(() => { const by = pick(here().filter(x => x !== p)); if (by && m.isConnected && visible) react(m, by.name, face); }, 1200 + Math.random() * 3500); }
    convo.push({ p, at: Date.now(), text: you() ? text.replaceAll(you(), 'Sam') : text }); if (convo.length > 12) convo.shift();
    while (log.children.length > 200) log.firstChild.remove();
    if (end) log.scrollTop = log.scrollHeight; else jump.missed();
  }
  const showTyping = () => { const n = [...typers].map(p => p.name); typing.textContent = !n.length ? '' : n.length === 1 ? `${n[0]} is typing…` : n.length === 2 ? `${n[0]} and ${n[1]} are typing…` : 'Several people are typing…'; };
  // Each bot's mind reads its own personality once, which takes a few seconds; after that its replies are quick.
  const awake = () => here().filter(p => p.mind.awake), smart = () => engine.ready && $('smart').checked && awake().length > 1;
  let waking = false;
  async function wake() {
    if (waking || !engine.ready) return; waking = true;
    try {
      for (let p; visible && $('smart').checked && (p = here().find(x => !x.mind.awake));) {
        while (engine.busy && visible) await wait(200); // you and the bots talking come first
        if (!visible) break;
        const slot = p.slot; await engine.line(p.mind.prompt, { slot, max: 1 });
        if (people.get(p.name) === p && p.slot === slot) p.mind.awake = true; note();
      }
    } catch (e) { console.error(e); }
    waking = false; note();
  }
  let ctl = new AbortController(), convo = []; // what's been said lately about the current topic
  const newTurn = () => { ctl.abort(); ctl = new AbortController(); cast = new Map(); return ++turn; };
  const hush = () => { typers.clear(); showTyping(); };
  // Each run gets a turn number; a newer turn (you spoke) makes older ones stop mid-conversation.
  // "next" is who talks after this: they often start typing before this message lands, like people do.
  const tidy = s => check(s, { out: true }) ? 'ok let\'s keep it school-friendly' : s; // bots repeat your words sometimes
  async function speak(line, v, t, next) {
    const [id, raw] = parse(line), p = who(id), said = tidy(fill(raw.replace(ROLE, r => who(r).short), v)), text = p.small ? said.replace(/\bI\b/g, 'i') : said;
    const type = on => { on ? typers.add(p) : typers.delete(p); showTyping(); }, already = typers.has(p);
    if (!already) await wait(250 + Math.random() * 900); if (t !== turn) return false;
    type(true);
    if (!already && Math.random() < .1) { // starts, thinks better of it, starts again
      await wait(700 + Math.random() * 600); if (t !== turn) return false;
      type(false); await wait(500 + Math.random() * 700); if (t !== turn) return false;
      type(true);
    }
    const ms = ((already ? 300 : 600) + Math.min(2600, text.length * (28 + Math.random() * 16))) * p.speed;
    await wait(ms * .55); if (t !== turn) return false;
    if (next && who(next) !== p && Math.random() < .6) { typers.add(who(next)); showTyping(); }
    await wait(ms * .45); if (t !== turn) return false;
    type(false); if (people.has(p.name)) post(p, text); return true;
  }
  const sayAll = async (lines, v, t) => { for (const [i, l] of lines.entries()) if (!await speak(l, v, t, lines[i + 1] && parse(lines[i + 1])[0])) return false; return true; };
  const idle = (min = 2500, max = 6500) => {
    clearTimeout(timer); if (!visible || document.hidden || prefs.chatter === 'off') return;
    const quiet = (Date.now() - heardYou) / 60000, slow = (quiet > 15 ? 8 : quiet > 5 ? 3 : 1) * (prefs.chatter === 'quiet' ? 5 : 1); // they wind down if you've wandered off
    timer = setTimeout(converse, (min + Math.random() * (max - min)) * slow);
  };

  const notFrom = (lines, ...who) => lines.filter(l => !who.includes(parse(l)[0]));
  const joke = () => { const [setup, punch] = fresh(JOKES); return [`Rex: ${setup}`, fresh(notFrom(WHAT, 'Rex')), `Rex: ${punch}`, fresh(notFrom(GROANS, 'Rex'))]; };
  const factoid = (who = 'Theo') => [`${who}: ${fresh(FACTS)}`, fresh(notFrom(WOW, who))];
  const rather = () => { const who = pick(['Pip', 'Rex', 'Juno']), q = fresh(RATHER), [a, b] = q.split(' or '), [x, y] = NAMES.filter(n => n !== who).sort(() => Math.random() - .5); return { lines: [`${who}: would you rather ${q}`, `${x}: ${a}`, `${y}: ${b}`], ask: [`${who}: what about you {you}?`, ...[fresh(RATHER_AFTER)]] }; };

  // One bot reacts to another bot's message, and that bot may answer back once. It always ends there,
  // and reactions never trigger reactions of their own, so bots can't set each other off forever.
  async function banter(by, said, v, t, chance) {
    if (Math.random() > chance) return true;
    const n = pick(NOTICE.filter(([b, re]) => b !== by && re.test(said))), line = n ? fresh(n[2].map(l => `${n[0]}: ${l}`)) : `${pick(NAMES.filter(b => b !== by))}: ${fresh(QUIPS).replace(/\{who\}/g, who(by).short)}`;
    const back = Math.random() < .45 ? [`${by}: ${fresh(COMEBACKS)}`] : [];
    return sayAll([line, ...back], v, t);
  }
  // A line written for the bot who's asking gets handed to someone else, so nobody replies to themselves.
  const notBy = (author, sub, lines) => lines.map(l => { const [n, x] = parse(l); return `${n === author ? sub : n}: ${x.replaceAll(author, sub)}`; });
  async function chatter([by, open, reply], v, t) {
    const text = fill(open, v), got = understand(text), taken = got ? [...got.lines, ...(got.replies || [])].map(l => parse(l)[0]) : [];
    const sub = pick(NAMES.filter(n => n !== by && !taken.includes(n))) || pick(NAMES.filter(n => n !== by)), lines = got ? notBy(by, sub, got.lines) : [];
    if (!await speak(`${by}: ${text}`, v, t, lines[0] && parse(lines[0])[0])) return;
    // You can jump in on this too: your next short message counts as an answer to it.
    if (/\?$|^(who|would|should|what)/.test(text)) pending = { cast, until: Date.now() + 40000, loose: true, replies: [`${by}: ${pick(['ooh good answer', 'ok I respect that', 'see, someone gets it', 'interesting. very interesting'])}`] };
    if (!await sayAll(lines, v, t)) return;
    let end = lines.at(-1) || `${by}: ${text}`;
    if (got?.replies && reply) {
      const after = notBy(by, sub, got.replies.filter(l => !l.includes('{msg}'))).slice(0, 2);
      if (!await sayAll([`${by}: ${reply}`, ...after], v, t)) return;
      end = after.at(-1) || `${by}: ${reply}`;
    }
    if (await banter(...parse(end), v, t, .4)) idle();
  }
  // ---- AI mode ----
  const said = []; // recent AI lines, so nobody repeats anybody
  // Resolves with the text, '' if it had nothing usable in time, or null if you spoke meanwhile.
  // The prompt is this bot's alone: its personality, what it remembers of you, and only what was said since it came in.
  async function aiSpeak(p, t, limit = 12000, lines = 5) {
    const late = new AbortController(), t0 = Date.now(), stop = () => late.abort(), signal = late.signal, { mind } = p;
    ctl.signal.addEventListener('abort', stop); setTimeout(stop, limit);
    await wait(300 + Math.random() * 700); if (t !== turn) return null;
    typers.add(p); showTyping();
    const heard = convo.filter(l => l.at >= p.joined - 1000).slice(-lines), old = mind.memory.filter(m => !heard.some(l => l.text === m)).slice(-2);
    const prompt = mind.prompt + [...old.map(m => ({ text: m })), ...(heard.length ? heard : convo.slice(-1))].map(l => `${l.p ? l.p.short : 'Sam'}: ${l.text}\n`).join('') + p.short + ':';
    let text = '';
    for (let i = 0; i < 2 && !text && !signal.aborted; i++) {
      const gen = engine.line(prompt, { signal, slot: p.slot, temperature: mind.temp + i * .25, top: mind.top }).catch(() => ''), gaveUp = new Promise(res => signal.aborted ? res('') : signal.addEventListener('abort', () => res('')));
      const out = (await Promise.race([gen, gaveUp])).replace(/^["']|["']$/g, '').trim();
      if (t !== turn) return null;
      const low = out.toLowerCase();
      if (/\w/.test(out) && out.length < 170 && !ODD.test(out) && !(prefs.safe && NOPE.test(out)) && !check(out, { out: true }) && !said.includes(low) && !convo.some(l => l.text.toLowerCase() === low)) { text = out; said.push(low); if (said.length > 80) said.shift(); }
    }
    await wait(Math.max(0, (900 + text.length * 22) * p.speed - (Date.now() - t0))); if (t !== turn) return null;
    typers.delete(p); showTyping();
    if (!text || !people.has(p.name)) return '';
    post(p, fill(text.replace(/\bSam\b/g, '{you}'), { you: you() }));
    return text;
  }
  // The bots who'd care about this message.
  const keen = text => { const roles = NOTICE.filter(([, re]) => re.test(text)).map(n => n[0]); return awake().filter(p => roles.includes(p.role)); };
  // A fixed number of messages, decided up front, then it's over: that's what stops bots going round forever.
  async function aiChat(count, t) {
    const starter = convo.at(-1)?.p; let prev = starter;
    for (let i = 0; i < count; i++) {
      const pool = awake().filter(p => p !== prev), k = keen(convo.at(-1)?.text || '').filter(p => p !== prev); if (!pool.length) return true;
      const p = i === 1 && pool.includes(starter) ? starter : k.length && Math.random() < .5 ? pick(k) : pick(pool);
      const text = await aiSpeak(p, t); if (text === null) return false;
      if (text) prev = p;
    }
    return true;
  }
  // Everything gets used once before anything comes round again. Functions make a joke, fact or question on the spot.
  function next() {
    if (!deck.length) deck = [...SCENES, ...OPENERS, ...Array(24).fill(() => ({ lines: joke() })), ...Array(24).fill(() => ({ lines: factoid() })), ...Array(16).fill(rather)].sort(() => Math.random() - .5);
    const s = deck.pop(); return typeof s === 'function' ? s() : s;
  }
  async function aiConverse(v, t) {
    const s = next(), open = fill(Array.isArray(s) ? `${s[0]}: ${s[1]}` : s.lines[0], v);
    convo = [];
    if (!await speak(open, v, t)) return;
    if (await aiChat(3 + (Math.random() * 3 | 0), t)) idle();
  }
  // The AI answers you first; if it can't within a few seconds, returns false and the scripted reply is used.
  async function aiAnswer(target, t) {
    if (target && !target.mind.awake) return false;
    const text = await aiSpeak(target || pick(keen(convo.at(-1).text)) || pick(awake()), t, 5500, 3); // less to read, so you get your answer sooner
    if (text === null) return true;
    if (!text) return false;
    if (await aiChat(1 + (Math.random() < .4), t)) idle(9000, 15000);
    return true;
  }

  async function converse() {
    const t = newTurn(), v = vars(); hush();
    if (pending && !(pending.until > Date.now())) pending = null;
    if (!pending && Date.now() > nextMove) { if (await move(t)) idle(); return; }
    if (smart() && Math.random() < .6) return aiConverse(v, t); // the rest of the time they use their own lines
    // Every so often, bring up something you told them earlier.
    if (facts.length && ++scenes % 3 === 0) {
      const f = facts.shift(), [open, reply] = RECALL[f.type].map(l => l.replace('{v}', f.value));
      if (await speak(open, v, t)) { pending = { cast, replies: [reply], until: Date.now() + 60000 }; idle(9000, 14000); }
      return;
    }
    const s = next();
    if (Array.isArray(s)) return chatter(s, v, t);
    if (!await sayAll(s.lines, v, t)) return;
    if (s.ask && Math.random() < .75) { if (!await speak(s.ask[0], v, t)) return; pending = { cast, replies: s.ask.slice(1), until: Date.now() + 45000 }; idle(8000, 13000); }
    else if (await banter(...parse(fill(s.lines.at(-1), v)), v, t, .35)) idle();
  }

  async function answer(msg) {
    const t = newTurn(), v = vars(), ask = pending?.until < Date.now() ? null : pending; pending = null; clearTimeout(timer); hush(); heardYou = Date.now();
    // Did you name someone? From here on "msg" is what you said without the name, so the number in it isn't taken for math.
    const typed = msg; let target = null;
    for (const p of here()) { const rest = mention(typed, p); if (rest !== null) { target = p; msg = rest; break; } }
    const bad = check(typed) || check(msg) || check(`${lastMsg} ${msg}`); lastMsg = bad ? '' : msg;
    if (bad || CRISIS.test(msg)) convo.pop(); // the AI never sees it
    else if (/^[^?]+$/.test(msg) && / .* .* /.test(msg) && msg.length < 90) for (const p of here()) { p.mind.memory.push(msg); if (p.mind.memory.length > 6) p.mind.memory.shift(); }
    for (const [r, p] of ask?.cast || []) if (people.has(p.name)) cast.set(r, p); // whoever asked you something is the one who answers
    const role = target?.role; if (target) { for (const [r, p] of cast) if (p === target) cast.delete(r); cast.set(role, target); friend = target; }
    if (CRISIS.test(msg) || bad?.kind === 'help') return (async lines => { if (await sayAll(lines, v, t)) idle(60000, 90000); })(['Juno: hey, pausing everything. we\'re only bots, but what you said matters', 'Sol: please talk to someone you trust right now: a parent, a teacher, a counselor, a friend', 'Theo: in the US or Canada you can call or text 988 any time. elsewhere, findahelpline.com lists numbers near you']);
    if (bad) return (async line => { if (await speak(line, v, t)) idle(9000, 14000); })(fresh(NO[bad.kind]));
    if (target && !/[\p{L}\p{N}]/u.test(msg)) return (async () => { if (await speak(`${target.name}: ${fresh(['yeah?', 'that\'s me', 'you called?', 'hi {you}', 'what\'s up', 'present'])}`, v, t)) idle(9000, 14000); })();
    const left = !target && gone.find(p => mention(typed, p) !== null);
    if (left) return (async () => { if (await speak(`Pip: ${left.short} left a bit ago. maybe they'll be back`, v, t)) idle(9000, 14000); })();
    const before = convo.slice(0, -1), long = msg.trim().split(/\s+/).length > 3;
    // A new topic from you starts a clean slate; short replies and ongoing chats with you keep the context.
    if (long && !before.some(l => !l.p) && !/\?$/.test(before.at(-1)?.text || '')) convo = convo.slice(-1);
    const text = clean(msg), words = text.split(' ').length;
    v.msg = msg.trim().replace(/[.!?]+$/, '');
    // Say the lines; if they end in a question, remember what to say to your answer.
    const talk = async (lines, replies, loose, serious) => {
      if (!await sayAll(lines, v, t)) return;
      if (replies) pending = { replies, loose, serious, cast, until: Date.now() + 60000 };
      else if (smart() && !serious) { if (await aiChat(1 + (Math.random() < .4), t)) idle(9000, 15000); return; }
      else if (!serious && !await banter(...parse(fill(lines.at(-1), v)), v, t, .45)) return;
      serious ? idle(18000, 26000) : replies ? idle(9000, 14000) : idle(3500, 7500);
    };
    // ---- math, worked out in code (math.js), never by the AI ----
    const mathy = lastMath && Date.now() - lastMath.at < 180000 ? lastMath : null, by = role || 'Theo';
    const sayMath = async lines => { if (await sayAll(lines, v, t)) idle(12000, 18000); };
    if (ask?.quiz) {
      const n = msg.replace(/(\d),(?=\d{3})/g, '$1').match(/^\D*(-?\d+(?:\.\d+)?)\D*$/);
      if (n || /\b(idk|dont know|don't know|give up|no idea|tell me|skip)\b/i.test(msg)) {
        const right = n && +n[1] === ask.quiz.value; lastMath = { ...ask.quiz, at: Date.now() }; if (right) emit('quiz');
        return sayMath(right ? [`Theo: ${pick(['correct', 'yep, that\'s it', 'exactly right', 'got it'])}. ${ask.quiz.q} = ${show(ask.quiz.value)}`, fresh(['Sol: LETS GO', 'Maya: ok that was quick', 'Pip: you\'re so good at this', 'Rex: I got 4 again', 'Juno: gold star'])]
          : [`Theo: ${n ? 'not quite, it\'s' : 'no worries, it\'s'} ${show(ask.quiz.value)}. ${ask.quiz.q} = ${show(ask.quiz.value)}`, fresh(['Sol: next one is yours', 'Maya: rematch. say "quiz me"', 'Rex: I would have said Tuesday'])]);
      }
    }
    if (/\b(quiz|test) me\b|\bgive me (a|another|some) (math|problem|question)|^another( one)?[.!?]*$/i.test(msg) && (mathy?.q || !/^another/i.test(msg))) {
      const [q, value] = quiz(), r = solve(q); if (!await sayAll([`Theo: ok, ${/^another/i.test(msg) ? 'next one' : 'here\'s one'}. ${q}?`], v, t)) return;
      pending = { cast, quiz: { q, value, how: r?.how }, replies: [], until: Date.now() + 180000 }; return idle(45000, 60000);
    }
    if (mathy && /^(how|why|explain|show|wait how|but how|how come)\b[^?]*(\b(it|that|this|work|steps?|get|got|you)\b.*)?\?*$/i.test(msg.trim()) && words <= 7 && !/\b(how are|how old|how is|why are)\b/i.test(msg)) return sayMath([`${by}: ${mathy.how || 'that one\'s just a fact you memorize'}`]);
    if (/\b(can|do|could) (you|u|anyone|y'?all)( guys)? (do|know|like|help( me)?( with)?|good at) (my )?math\b|\bhelp( me)? with (my )?math\b|\bmath help\b/i.test(msg)) return sayMath(['Theo: yes. just ask, like "what\'s 20% of 50", "solve 2x + 5 = 15" or "average of 4, 8 and 9"', 'Theo: say "how" after and I\'ll show the steps. or "quiz me"']);
    const math = !(ask && /^\d+\s*\/\s*(5|10|100)\W*$/.test(msg)) && solve(msg, mathy?.value ?? null); // "7/10" after a question is a rating
    if (math) { lastMath = { ...math, at: Date.now() }; return sayMath([`${by}: ${math.text}`, ...(Math.random() < .5 ? [fresh(notFrom(MATH_AFTER, by))] : [])]); }

    const got = understand(msg, { names: NAMES, target: role }), isQ = /\?\s*$|^(who|what|why|how|when|where|which|is|are|do|does|did|can|could|should|would|will)\b/.test(text);
    if (got?.fact && facts.length < 8) facts.push(got.fact);
    const isTopic = p => p.re.test(msg) && (!p.short || words <= 4), greeting = TOPICS.find(p => p.short && isTopic(p));
    if (got?.sad) return talk(got.lines, got.replies, false, true);
    if (JOKE.test(msg) && !/\b(not|bad|your) (a )?jokes?\b/i.test(msg)) return talk(joke());
    if (FACT.test(msg)) return talk(factoid(role));
    // You're answering something a bot just asked. Short echoes only, so {msg} never repeats a whole paragraph.
    // If a longer message clearly says something of its own, react to that instead.
    if (ask && !isQ && !target && !greeting && !text.includes(' or ') && (!got || (words < 4 && !/\byou\b/.test(text))) && !(ask.loose && TOPICS.some(isTopic))) {
      if (smart() && !ask.serious && await aiAnswer(null, t)) return;
      if (t !== turn) return;
      if (/^(no|nah|nope|not really|none|nothing)\b/.test(text)) return talk([fresh(['Pip: ok fair enough', 'Sol: that\'s alright', 'Rex: honest. I like it'])]);
      if (/^(i dont know|not sure|maybe|idk)\b/.test(text)) return talk([fresh(['Theo: that\'s ok, no rush', 'Juno: you can think about it'])]);
      const fits = ask.replies.filter(l => !l.includes('{msg}') || words <= 3);
      return talk(fits.length ? fits : [fresh(HEARD)], null, false, ask.serious);
    }
    if (got) return talk(got.lines, got.replies);

    const about = greeting || TOPICS.find(isTopic), own = l => parse(l)[0] === role;
    if (about && (greeting || !isQ || /\b(you|your|we|i)\b/.test(text)) && (!target || about.say.some(own))) { // a keyword isn't enough to answer a factual question
      const first = fresh(target ? about.say.filter(own) : about.say), next = (about.then || []).filter(l => parse(l)[0] !== parse(first)[0]);
      return talk(next.length && Math.random() < .6 ? [first, fresh(next)] : [first], parse(first)[1].endsWith('?') ? HEARD.filter(l => parse(l)[0] !== parse(first)[0]).slice(0, 1) : null, true);
    }
    if (smart() && await aiAnswer(target, t)) return;
    if (t !== turn) return;
    const key = keyword(text), line = fresh(UNSURE[isQ ? 'ask' : key ? 'key' : 'bare']).replace('{key}', key);
    return talk([role ? `${role}: ${parse(line)[1]}` : line], HEARD.filter(l => parse(l)[0] !== parse(line)[0]).sort(() => Math.random() - .5).slice(0, 1), true);
  }

  for (let n = 5 + (Math.random() < .5), i = 0, roles = [...ROLES].sort(() => Math.random() - .5); i < n; i++) join(newcomer(roles[i], here()));
  $('chatform').onsubmit = e => { e.preventDefault(); const m = $('chatin').value.trim(); if (!m) return; $('chatin').value = ''; const re = reply.take(); post(null, m, re); answer(re && !/^@/.test(m) && people.has(re.p.name) ? `@${re.p.name} ${m}` : m); };
  const sleep = () => { clearTimeout(timer); newTurn(); hush(); };
  function note() {
    $('smartrow').hidden = !engine.ready; if (!engine.ready) return;
    const n = awake().length;
    $('smartnote').textContent = !$('smart').checked ? 'Using scripted bots.' : n < people.size ? `Waking up their AIs: ${n} of ${people.size}` : 'Each bot has its own AI personality and memory. They can be wrong or weird.';
  }
  $('smart').checked = store.get('smart', true);
  $('smart').onchange = () => { store.set('smart', $('smart').checked); note(); wake(); sleep(); idle(800, 1500); };
  engine.onReady.push(() => { note(); wake(); });
  document.addEventListener('visibilitychange', () => { if (visible) document.hidden ? sleep() : idle(); });
  return {
    show() {
      visible = true; wake();
      if (safe !== prefs.safe) { safe = prefs.safe; convo = []; facts.length = 0; pending = null; lastMsg = ''; log.replaceChildren(); for (const p of [...here(), ...gone]) p.mind.memory.length = 0; } // nothing from before carries over
      // Downloaded on an earlier visit: load it from the device, no network needed.
      if (!engine.ready) engine.cached().then(ok => { if (ok) { $('smartnote').textContent = 'Waking up the AI…'; engine.load(() => {}, () => {}).catch(() => { $('smartnote').textContent = 'Using scripted bots.'; }); } });
      if (!started) { started = true; nextMove = Date.now() + 20000 + Math.random() * 15000; post(who('Pip'), 'welcome! we\'re all bots here, so say anything'); idle(1200, 1800); } else idle();
    },
    hide() { visible = false; sleep(); },
  };
}
