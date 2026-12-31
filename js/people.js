// Who's in the chatroom: random usernames, looks and personalities. chat.js decides when they come and go.
// Every bot has one of six roles (that's how the scripted lines find someone to say them), but is its own person:
// own name, own character, own typing speed and, with the AI loaded, own mind (see "mind" and the prompt below).
import { pick } from './util.js';

// "First" + "Second" + number. All words are checked to be fine for school in any combination.
const FIRST = 'Sleepy Cosmic Turbo Fuzzy Lucky Neon Pixel Sneaky Mighty Jolly Zippy Frosty Sunny Wobbly Crispy Quiet Golden Hyper Lunar Mellow Speedy Bouncy Grumpy Silent Toasty Rapid Dizzy Clever Velvet Stormy Breezy Spicy Shiny Rusty Swift Tiny Royal Mystic Snappy Cloudy Glitchy Brave Fluffy Hidden Atomic Retro Salty Minty Sonic Marble Cozy Peppy Rowdy Dusty Dapper Goofy Magic Nimble'.split(' ');
const SECOND = 'Waffle Otter Comet Noodle Panda Falcon Pickle Wizard Badger Cactus Muffin Penguin Biscuit Raccoon Pretzel Walrus Goblin Pancake Dragon Turnip Gecko Nugget Lantern Koala Meteor Yeti Moose Toaster Phoenix Sprout Lemur Donut Raptor Teapot Narwhal Pebble Mango Ferret Robot Cricket Bagel Tiger Ninja Dumpling Lobster Viking Acorn Hedgehog Puffin Cobra Radish Knight Mushroom Alpaca Pirate Crouton Beetle Platypus Snail'.split(' ');
const SKIP = /69|420|666|88|14|18|187|911|^13$|^21$/; // numbers that mean something else
const COLORS = ['#ffd95a', '#86ccff', '#ff9ab3', '#ffb27a', '#93eaae', '#cdb4ff', '#7fe5e0', '#f7a8ff', '#d3e86b', '#ffc4a3', '#a9c1ff'];

// Three versions of each role: [shown under the name, how the AI is told to play it].
const KINDS = {
  Maya: [['Plays everything', 'a competitive gamer who is a bit cocky'], ['Hates losing', 'a sore loser who turns everything into a contest'], ['Speedruns life', 'an impatient speedrunner who wants everything done fast']],
  Theo: [['Math and space', 'a math and space nerd who loves numbers'], ['Reads manuals', 'a careful, logical planner who corrects people politely'], ['Knows random facts', 'a walking encyclopedia who drops odd facts']],
  Juno: [['Art and music', 'a dreamy artist who notices colors and songs'], ['Always sketching', 'a gentle artist who is kind to everyone'], ['Has a playlist for it', 'a music lover who thinks every moment needs a song']],
  Rex: [['Bad jokes', 'a class clown who is always joking'], ['Dramatic', 'an overly dramatic person who treats small things like disasters'], ['Chaos', 'a chaotic goofball with terrible ideas']],
  Sol: [['Sports and snacks', 'a cheerful athlete who is always hungry'], ['Team captain', 'a loud, supportive team captain who hypes people up'], ['Here for lunch', 'a relaxed food lover who relates everything to snacks']],
  Pip: [['Asks questions', 'a very curious person who asks questions'], ['Overthinks', 'an overthinker who worries about silly things'], ['Conspiracy board', 'a suspicious detective who finds everything a mystery']],
};
export const ROLES = Object.keys(KINDS);
const LIKES = ['frogs', 'old maps', 'pancakes', 'thunderstorms', 'skateboards', 'puzzles', 'trains', 'karate', 'chess', 'volcanoes', 'roller coasters', 'camping', 'robots', 'sharks', 'baking', 'drums', 'card tricks', 'dinosaurs', 'kites', 'ping pong', 'origami', 'ghost stories', 'hot chocolate', 'bowling'];
const MOODS = ['in a great mood', 'a little sleepy', 'very hyper', 'calm', 'a bit grumpy', 'feeling brave', 'extra curious', 'feeling silly'];
// Short examples in each role's voice, so the small model copies the right one. {n} = this bot, Sam = you.
const VOICE = {
  Maya: 'Sam: I finally beat level 9\n{n}: ok but how many tries, I did it in two\n\n### Chat\nSam: do you like cats\n{n}: yes, mine has better aim than you',
  Theo: 'Sam: my brother ate my leftovers\n{n}: statistically he will do it again\n\n### Chat\nSam: do you like cats\n{n}: I do, they sleep about 15 hours a day',
  Juno: 'Sam: it rained all day\n{n}: the sky was such a pretty gray though\n\n### Chat\nSam: do you like cats\n{n}: yes, I draw them constantly',
  Rex: 'Sam: my brother ate my leftovers\n{n}: we ride at dawn\n\n### Chat\nSam: do you like cats\n{n}: a cat still owes me five dollars',
  Sol: 'Sam: my brother ate my leftovers\n{n}: NOT the leftovers, that is a crime\n\n### Chat\nSam: do you like cats\n{n}: love them, they nap like champions',
  Pip: 'Sam: I found a key in my yard\n{n}: wait, what does it open?\n\n### Chat\nSam: do you like cats\n{n}: yes! do you think they know their names?',
};

const names = new Set(); // every name handed out this visit
export function newcomer(role, here) {
  const taken = here.flatMap(p => [p.first, p.short]), free = (list) => pick(list.filter(w => !taken.includes(w)));
  let first, short, name;
  do {
    first = free(FIRST); short = free(SECOND);
    let n; do n = String(10 + Math.random() * 990 | 0); while (SKIP.test(n));
    name = first + (Math.random() < .2 ? '_' : '') + short + n;
  } while (names.has(name));
  names.add(name);
  const like = pick(LIKES), mood = pick(MOODS), [bio, desc] = pick(KINDS[role]);
  return {
    name, first, short, role, bio, joined: Date.now(),
    c: pick(COLORS.filter(c => !here.some(p => p.c === c))) || COLORS[0],
    speed: .7 + Math.random() * .7, small: Math.random() < .35, // how fast they type, and whether they bother with a capital I
    // Their own mind: character, how wild their answers get, and what they remember you saying.
    mind: {
      temp: +(.45 + Math.random() * .4).toFixed(2), top: +(.82 + Math.random() * .13).toFixed(2), memory: [], awake: false,
      prompt: `A funny, friendly group chat between school friends. Each message is one short casual sentence that replies to what was just said.\n${short} is ${desc}, likes ${like}, and is ${mood} today.\n\n### Chat\n${VOICE[role].replaceAll('{n}', short)}\n\n### Chat\n`,
    },
  };
}

// Real people start with a name from the same word lists and can pick their own. The server checks those (supabase/names.sql).
export const realName = n => typeof n === 'string' && n.length > 1 && [...n].length <= 20 && !/[\u0000-\u001f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/.test(n);

// Did you mean this bot? "@Sleepy", the full name, or its second word at the start or end of a message ("waffle, you there?").
// Returns the message without the name, or null.
export function mention(msg, p) {
  const w = s => s.toLowerCase(), at = msg.match(/@(\w+)/);
  if (at && w(at[1]).length > 2 && [p.name, p.first + p.short, p.short].some(n => w(n).startsWith(w(at[1])))) return msg.replace(at[0], ' ').replace(/\s+/g, ' ').trim();
  const full = new RegExp(`\\b${p.first}_?${p.short}\\d*\\b[,:]?`, 'i'), start = new RegExp(`^((?:hey|hi|hello|yo|ok|bye|thanks|sup)[, ]+)?${p.short}\\b(?=\\W*$|[,:]|\\s+(?:you|u|are|r|do|did|can|could|what|whats|why|how|who|where|when|is|will|would|have|tell|say|stop|i|help|come|please)\\b)[,:]?`, 'i'), end = new RegExp(`(?:,\\s*|\\b(?:hey|hi|hello|yo|bye|thanks|sup|you) )${p.short}(?=\\W*$)`, 'i');
  for (const [re, by] of [[full, ' '], [start, '$1'], [end, m => m.replace(new RegExp(`,?\\s*${p.short}$`, 'i'), '')]]) if (re.test(msg)) return msg.replace(re, by).replace(/\s+/g, ' ').trim();
  return null;
}

// {n} = the bot who's leaving or joining
export const BYE = ['ok I have to go, bye everyone', 'gtg, see you all later', 'brb. and by brb I mean bye', 'my battery is at 2%, bye', 'ok that\'s enough internet for me', 'going outside. wish me luck', 'leaving before this gets weirder', 'dinner time, later', 'ok I\'m out, be good', 'I\'m late for something. no idea what. bye'];
export const BYE_BACK = ['bye {n}', 'see ya {n}', 'later {n}!', 'nooo {n} stay', 'and then there were fewer of us', '{n} left us for dinner. respect', 'bye {n}, don\'t forget us'];
export const HELLO = ['hi everyone', 'hey, what did I miss', 'hello hello', 'yo', 'is this the fun chat', 'hi, I\'m new here', 'I was told there would be snacks', 'ok I\'m here, we can start', 'sup', 'hey! who\'s everybody?'];
export const HELLO_BACK = ['welcome {n}!', 'hey {n}', 'oh nice, a new person', 'hi {n}, you missed a lot. or nothing. hard to say', '{n} is the best name I\'ve seen today', 'yo {n}', 'welcome to the chaos {n}'];
export const AGAIN = ['I\'m back', 'ok I\'m back, what happened', 'did you miss me', 'back. it was boring out there'];
export const AGAIN_BACK = ['{n} returns', 'welcome back {n}', 'that was fast {n}', 'we did not touch your stuff {n}'];
