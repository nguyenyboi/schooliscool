// How the chat bots understand you. understand(message, memory) returns
//   { lines: ['Name: text', ...], replies: [...] | null, sad: bool }  or null if nothing fits.
// Each rule matches the cleaned-up message (lowercase, no apostrophes, "u" -> "you") and captures the part that matters,
// which goes into the reply as {1}, {2}. "q" holds replies for whatever you answer to the question at the end.
const pick = a => a[Math.random() * a.length | 0];

export function clean(s) {
  s = ' ' + s.toLowerCase().replace(/[’'`]/g, '').replace(/@\w+/g, ' ').replace(/[^\p{L}\p{N}?!.,+%\- ]/gu, ' ') + ' ';
  const swap = { u: 'you', ur: 'your', r: 'are', wanna: 'want to', gonna: 'going to', gotta: 'have to', favourite: 'favorite', fav: 'favorite', cuz: 'because', bc: 'because', pls: 'please', whats: 'what is', whos: 'who is', hows: 'how is', wheres: 'where is', im: 'i am', ive: 'i have', youre: 'you are', idk: 'i dont know', idc: 'i dont care', n: 'and', yall: 'you all', thats: 'that is', its: 'it is', ima: 'i am going to', tmrw: 'tomorrow', bff: 'best friend', dose: 'does' };
  s = s.replace(/[a-z]+/g, w => Object.hasOwn(swap, w) ? swap[w] : w);
  s = s.replace(/\byour (?=(so|really|dumb|stupid|funny|mean|annoying|bad|trash|cool|weird|welcome|right|wrong)\b)/g, 'you are ').replace(/\s+/g, ' ').trim();
  for (let p; p !== s;) { p = s; s = s.replace(/^(so|ok|okay|well|bro|bruh|dude|guys|ngl|tbh|um|uh|like|lol|omg|wait|yo|hey|maya|theo|juno|rex|sol|pip)[,!.]* (?=\S)/, ''); }
  return s;
}
// "my new bike today lol" -> "your new bike"
function echo(s) {
  s = s.replace(/[?!.,].*$/, '').replace(/( (today|yesterday|tonight|tomorrow|now|rn|lol|tho|though|too|so much|a lot|lately|recently|again|anymore|more|better|the most|right now|this (week|morning|year)|next (week|month|year)|and|but|because|or|fr|bro))+$/, '').trim();
  const flip = { my: 'your', i: 'you', me: 'you', mine: 'yours', am: 'are', your: 'my', you: 'me', myself: 'yourself' };
  s = s.replace(/\b[a-z]+\b/g, w => Object.hasOwn(flip, w) ? flip[w] : w);
  return s && s.split(' ').length <= 6 && s.length < 45 ? s : null;
}

const KIN = 'mom|mum|dad|brother|sister|cousin|uncle|aunt|grandma|grandpa|friend|best friend|teacher|neighbor|parents|friends|boyfriend|girlfriend';
const R = [];
const rule = (re, ...options) => R.push({ re, options });
const o = (lines, q, extra) => ({ lines, q, ...extra });
const kind = { sad: true };

// ---- things to take seriously first ----
rule(/\b9 11\b|\bseptember 11(th)?\b/, o(['Theo: on September 11, 2001, hijackers crashed four planes in the US and nearly 3,000 people were killed', 'Theo: it\'s a heavy one. a teacher or an adult who remembers it can tell you more'], null, kind));
rule(/\b(getting|being|got|get) (bullied|picked on|made fun of)|\bbull(y|ies|ying) me\b|(someone|they|he|she|dad|mom) (hit|hits|hurt|hurts) me\b/,
  o(['Sol: that is not ok, and it is not your fault', 'Juno: please tell an adult you trust, like a parent or a counselor. today if you can', 'Theo: writing down what happened and when helps too'], null, kind));
rule(new RegExp(`my ((?:\\w+ )?(?:${KIN}|dog|cat|pet|hamster|fish|bird|rabbit)) (?:just )?(?:died|passed away|is dying)|i lost my (grandma|grandpa|mom|dad|dog|cat)`),
  o(['Juno: oh no. I\'m so sorry about your {1}', 'Sol: that really hurts. no rush to feel ok', 'Pip: do you want to tell us about them?'], ['Pip: thank you for telling us. they sound really special', 'Juno: they were lucky to have you'], kind));
rule(new RegExp(`my ((?:\\w+ )?(?:${KIN})) is (?:moving|leaving|switching schools)`),
  o(['Juno: aw, that\'s rough. your {1} leaving is a big deal', 'Maya: you can still play online and call though. set up a weekly thing', 'Pip: when do they leave?'], ['Sol: then make the time until then count. do something fun together', 'Juno: you two will find a way'], kind));
rule(/\b(?:broke up with me|dumped me|i got dumped|we broke up|got ghosted)/, o(['Juno: ugh I\'m sorry. that hurts', 'Sol: their loss. talk to a friend, eat something good'], null, kind));
rule(/\b(?:parents|mom|dad)\b.* (?:fight|fighting|divorce|divorced|divorcing|yell|yelling)/, o(['Juno: that sounds really stressful to be around. it isn\'t your fault', 'Theo: is there someone you can talk to about it, like a relative or a school counselor?'], ['Juno: ok. we\'re around if you want to vent, but a real person can help more than bots can'], kind));
rule(/i (?:have )?(?:just )?(?:failed|bombed|flunked) (?:my |the |a |an )?(.+)/, o(['Sol: ah that stinks. one bad day doesn\'t mean you\'re bad at it', 'Theo: ask if you can do corrections or a retake. a lot of teachers say yes', 'Maya: everyone loses round one. what part got you?'], ['Theo: ok that\'s fixable. do a few practice ones of just that part', 'Sol: you\'ll get it next time'], kind));
rule(/\bi (?:have )?(?:just )?(?:lost|lose) (?:my |the |a )?(.+)/, o(['Pip: oh no, your {1}!', 'Theo: where did you last have it?'], ['Rex: check there again. then check the fridge. trust me', 'Sol: hope it turns up']), o(['Maya: ugh, that\'s the worst', 'Sol: shake it off, you\'ll be back']));
rule(new RegExp(`(?:my )?(?:little |big |older |younger )?(${KIN}|dog|cat|he|she|someone|they|i) (?:just )?(broke|stole|took|ruined|deleted|spilled \\w+ on) (?:my |the )(.+)`),
  o(['Maya: NO. not your {3}', 'Rex: ok who do we need to have a serious talk with', 'Sol: can it be fixed or replaced?'], ['Maya: ok good luck. guard the next one with your life', 'Rex: justice for the {3}']));
rule(/\bi am (?:so |really |very |kinda |just |a bit |super )*(sad|depressed|lonely|upset|crying|stressed|anxious|nervous|scared|worried|overwhelmed|not ok|not okay)\b(?: (?:about|because|for|of) (.+))?/, o(['Juno: I\'m sorry you\'re feeling {1}', 'Sol: that\'s a lot to carry. what\'s making it worst right now?'], ['Juno: that makes total sense. I\'d feel that way too', 'Sol: pick one small thing to do next, and tell someone you trust how you\'re feeling'], kind));
rule(/\bi am (?:so |really |very |kinda |just |a bit |super )*(tired|sleepy|exhausted)\b/, o(['Sol: how much did you sleep?'], ['Theo: that\'s not enough for a human. you need like 8 to 10 hours as a teen', 'Rex: I slept zero hours but I\'m a bot so it\'s fine']), o(['Rex: same and I don\'t even have a body', 'Juno: early night tonight. promise?'], ['Juno: good. holding you to that']));
rule(/\bi am (?:so |really |very |kinda |just |a bit |super )*(sick|ill)\b|\bi have (?:a )?(cold|fever|headache|flu)\b/, o(['Sol: oh no, feel better! water and rest, that\'s your whole job today', 'Pip: did you at least get to stay home?'], ['Rex: silver lining: unlimited blanket time', 'Sol: hope it goes away fast']));
rule(/\bi am (?:so |really |very |kinda |just |a bit |super )*(hungry|starving)\b/, o(['Sol: FINALLY someone on my level. what do you have in the kitchen?'], ['Sol: ok that\'s a meal. go make it', 'Rex: bring me some. I can\'t eat it but it\'s the thought']));
rule(/\bi am (?:so |really |very |kinda |just |a bit |super )*(happy|excited|hyped|proud)\b(?: (?:about|because|for|of|to) (.+))?/, o(['Pip: yay!! what happened?'], ['Sol: love that for you', 'Juno: ok now I\'m in a good mood too']));
rule(/\bi am (?:so |really |very |kinda |just |a bit |super )*(mad|angry|annoyed|furious)\b/, o(['Maya: ok who did it. tell us everything'], ['Maya: yeah I\'d be mad too', 'Sol: walk it off first, reply later. works every time'], kind));
rule(/\bi am (?:so |really |very |kinda |just |a bit |super )*bored\b|\bnothing to do\b|\bthis is boring\b/, o(['Maya: go play {game}. come back with a score', 'Rex: or {game2} if you want to suffer']), o(['Pip: ok game: would you rather be able to fly but only 2 feet up, or be invisible but only when nobody\'s looking'], ['Theo: strictly speaking both are useless', 'Pip: great choice honestly']), o(['Juno: draw Rex as a potato in the drawing pad', 'Rex: make me a handsome potato']));

rule(/\bi am not (?:so |really |very |that )*(sad|mad|angry|bored|tired|scared|upset|sick|hungry)/, o(['Sol: good! so what\'s the mood then?'], ['Pip: ooh ok', 'Sol: I respect it']));
rule(/\bi am (?:just )?(?:going to|heading to|about to) (?:go to )?(?:sleep|bed|nap)\b/, o(['Juno: goodnight! sleep well', 'Rex: dream about ducks']));
rule(/\bi (?:just )?(?:ate|had|am eating) (?:a |an |some |my |the )?(?!(?:bad|good|great|terrible|fun|weird|dream|fight)\b)(.+)/, o(['Sol: {1}! how was it?'], ['Sol: ok I need some now', 'Rex: and you didn\'t save me any']));
rule(/\bi have (?:a |an )(\w+) (?:named|called) (\w+)/, o(['Pip: {2}!! that\'s such a good name for a {1}', 'Juno: tell {2} I said hi']));
rule(/\bwhat (?:\w+ )?games? should i play|\brecommend (?:me )?a game|\bany good games|\bwhat (?:is|are) (?:a |some |the )?(?:good|best|fun) games?/, o(['Maya: {game}. or {game2} if you want something harder', 'Rex: hit "Surprise me" and let fate decide']));

// ---- news ----
rule(/\bi (?:have )?(?:just )?(?:passed|aced|got (?:an? )?(?:a|100|b)(?:\+|\-)? (?:on|in)) (?:my |the |a |an )?(.+)/, o(['Sol: LETS GO', 'Theo: nice, {1} isn\'t easy', 'Rex: remember us when you\'re famous']));
rule(/\b(?:i|we|my team) (?:have )?(?:just )?(?:won|beat) (?:my |the |a |an |at )?(.*)/, o(['Maya: YOOO congrats', 'Pip: was it close?'], ['Maya: a win is a win', 'Sol: celebration snack, now']));
rule(/\bi (?:have )?(?:just )?(?:got|bought|adopted|found) (?:a |an |some |my )?(?:new )?(puppy|kitten|dog|cat|hamster|bunny|rabbit|fish|bird|turtle|snake|lizard)\b/, o(['Juno: A {1}???', 'Pip: WHAT IS ITS NAME'], ['Juno: that is the perfect name', 'Pip: tell it hi from me'], { keep: 'pet' }));
rule(/\bi (?:have )?(?:just )?(?:got|bought|have got) (?:a |an |some |my )?new (.+)/, o(['Pip: ooh a new {1}! what\'s it like?'], ['Maya: ok I\'m jealous', 'Sol: enjoy it before Rex asks to borrow it'], { keep: 'thing' }), o(['Juno: a new {1}? what color?'], ['Juno: {msg}, great taste', 'Rex: mine would be invisible, because I don\'t have one'], { keep: 'thing' }));
rule(/\bi (?:have a|have an|got a|own a) (dog|cat|puppy|kitten|hamster|bunny|rabbit|fish|bird|turtle|snake|lizard|parrot)\b/, o(['Pip: you have a {1}?? what\'s its name?'], ['Pip: {msg}!! I love it', 'Juno: I\'m drawing a portrait immediately'], { keep: 'pet' }));
rule(/\bi am (?:learning|trying to learn|practicing|teaching myself)(?: how)?(?: to)?(?: play)?(?: the)? (.+)/, o(['Juno: ooh {1}! that\'s so cool. how long have you been at it?'], ['Sol: a little every day beats one long session', 'Rex: first hundred tries are supposed to be bad. I\'m still on mine'], { keep: 'skill' }));
rule(/\bi am (?:going to|going on|visiting|travell?ing to) (?:the |a |an )?(?!(?:be|do|make|get|go|play|eat|sleep|try|have|start|quit|leave|kill|hurt|watch|study|take|ask|tell|write|read|draw|build|buy|learn|run|win|cook|clean|work|practice|see|beat|call|finish|help|cut|dye|paint|wear|bring|fight|train|talk|say|show|join|use|give|put|let|become|stop|stay|text|bake|record|stream|download|delete|need|miss|fail|cry|lose|throw|die|bed)\b)(.+)/, o(['Pip: ooh, {1}! have you been before?'], ['Sol: eat everything there and report back', 'Juno: take pictures!!'], { keep: 'trip' }));
rule(/\bi am going to (?!be |miss|fail|cry|die|lose|throw)(.+)/, o(['Sol: do it', 'Maya: we expect a full report after you {1}']), o(['Pip: ooh how do you think it\'ll go?'], ['Sol: you\'ll be fine', 'Rex: and if not, great story']));
rule(/\bi (?:have|got) (?:a |an |my |some |so much |lots of )?(?:big |huge )?(\w* ?(?:test|exam|quiz|homework|essay|project|presentation|finals))\b/, o(['Theo: how ready do you feel, 1 to 10?'], ['Theo: ok, plan: 25 minutes on, 5 off, hardest part first', 'Maya: then one round of {game} as a reward', 'Rex: just the one. nobody ever does just the one']));
rule(/\b(?<!(?:do|think|that) )i (?:have to|need to) (.+)/, o(['Theo: start with five minutes of it. that\'s usually the hard part', 'Rex: or stare at it angrily. that\'s my way']), o(['Sol: ok go {1}, we\'ll be here', 'Pip: how long will it take?'], ['Sol: that\'s nothing. you got this']));

// ---- family and friends ----
rule(new RegExp(`\\bmy ((?:\\w+ )?(?:${KIN})) (?:is|are) (?:so |really |very |being )*(annoying|mean|rude|mad at me|weird|the worst)`), o(['Maya: ugh what did they do this time'], ['Maya: ok yeah that\'s annoying', 'Juno: maybe tell them it bugs you? calmly. not Maya-style', 'Maya: hey'], kind));
rule(new RegExp(`\\bmy ((?:\\w+ )?(?:${KIN})) is ((?:an? )?.+)`), o(['Pip: your {1} is {2}? that\'s so interesting. what\'s that like?'], ['Pip: huh, I never thought about it like that', 'Rex: can your {1} adopt me']));
rule(new RegExp(`\\bmy ((?:\\w+ )?(?:${KIN})) ((?:builds|makes|plays|works|drives|sells|collects|teaches|cooks|likes|loves|has|owns|fixes|paints|runs|knows|races|flies|grows|draws|writes)\\b.+)`), o(['Sol: wait, your {1} {2}?? that\'s awesome', 'Pip: do you ever get to join in?'], ['Sol: that\'s so cool', 'Rex: my uncle is a toaster, so you win']), o(['Juno: your {1} sounds like a character from a movie. in a good way', 'Pip: how did they get into that?'], ['Pip: I love a good origin story']));

rule(new RegExp(`\\bmy ((?:\\w+ )?(?:${KIN})) said (no|yes)\\b`), o(['Rex: a {2}! the most powerful word a {1} can say', 'Pip: what did you ask for?'], ['Pip: ohh. I get it', 'Maya: try again in two days. timing is everything']));
rule(new RegExp(`\\bmy ((?:\\w+ )?(?:${KIN}|dog|cat)) (?:just |always |never )?(?:\\w+ed|wrote|said|told|got|gave|went|made|found|won|bought|ate|did|came|ran|saw|let|wont|keeps|wants|forgot|thinks)\\b`), o(['Maya: wait, your {1} did WHAT', 'Pip: what happened after that?'], ['Rex: this should be a tv show', 'Sol: wow. ok']), o(['Rex: your {1} is the main character', 'Juno: how do you feel about it?'], ['Juno: that\'s fair', 'Sol: yeah I\'d feel the same']));

// ---- opinions ----
rule(/^(?:i think |honestly |personally )*(.+?) (?:is|are) (?:way |so much |much |a lot )?better than (.+)/, o(['Maya: {1} over {2}? finally someone said it', 'Theo: I need evidence. what\'s the main reason?'], ['Theo: ok I\'ll allow it', 'Rex: {2} fans are typing right now']), o(['Rex: {2} fans in shambles', 'Sol: nah I\'m on team {2}. what makes {1} better?'], ['Sol: ok fine. good point', 'Maya: Sol folded so fast']));
rule(/\bwho (?:would|will|do you think would|do you think will) win,? (?:between |in a fight,? )?(?:a |an |the )?(.+?) (?:or|vs|versus|and|against) (?:a |an |the )?(.+)/, o(['Maya: {1}. not even close', 'Rex: no way, {2} has the heart of a champion', 'Theo: depends where they fight. who are you backing?'], ['Maya: see, they get it', 'Rex: I demand a rematch']), o(['Sol: gotta go with {2}', 'Theo: based on what', 'Sol: vibes']));
rule(/\bwould you rather (.+?) or (.+)/, o(['Rex: {1}. I didn\'t even need to think', 'Juno: {2} for me', 'Pip: what about you?'], ['Pip: ooh ok ok', 'Rex: we would be a great team']), o(['Theo: {2}, purely on logic', 'Sol: seriously? not {1}?', 'Theo: I said what I said']));
rule(/\b(?:should i) (.+?) or (.+)/, o(['Maya: {1}', 'Juno: I was going to say {2}...', 'Sol: which one did you hope we\'d say? do that one'], ['Sol: there you go, decided']));
rule(/(?<!what |when |where |how |why |who )\b(?:should i|think i should) (.+)/, o(['Juno: honestly? I think you should', 'Theo: what\'s the downside?'], ['Theo: ok, that seems survivable', 'Juno: then do it. or sleep on it, then do it']), o(['Rex: yes. wait, is it legal', 'Sol: if you\'ll still want to tomorrow, go for it. what\'s making you unsure?'], ['Sol: that\'s fair. no rush then']));
rule(/^(?:is |are )?(\w+(?: \w+)?) or (\w+(?: \w+)?)\??$/, o(['Maya: {1}', 'Juno: {2}!!', 'Rex: why not both', 'Pip: what\'s your pick?'], ['Pip: ok writing that down', 'Maya: acceptable']), o(['Sol: {1}, easy', 'Theo: {2}. I have reasons and a chart']));

// Favorites: each bot has actual ones, so asking twice gets the same answer.
const FAVS = {
  color: ['Juno: that blue right after sunset', 'Maya: neon green', 'Rex: plaid'], food: ['Sol: tacos. always tacos', 'Theo: pie, obviously', 'Juno: strawberries'], game: ['Maya: Neon Cycles, I\'m undefeated', 'Theo: Mini Sudoku', 'Rex: Burger Stack because it makes me feel something'],
  animal: ['Pip: otters!! they hold hands', 'Theo: octopus. three hearts', 'Rex: the duck. respect the duck'], song: ['Juno: anything with a sad piano in it', 'Sol: whatever has the loudest drums'], music: ['Juno: anything with a sad piano in it', 'Maya: boss fight music', 'Sol: whatever has the loudest drums'],
  movie: ['Theo: anything in space, so I can complain about it', 'Rex: the one with the talking animal. all of them', 'Maya: anything with a tournament'], subject: ['Theo: math. shocking, I know', 'Juno: art', 'Rex: lunch'], sport: ['Sol: soccer, but track is close', 'Rex: competitive sitting'], season: ['Juno: fall, for the colors', 'Sol: summer!!'], number: ['Theo: 73. it\'s a prime and so is 37', 'Rex: 11, it looks like two friends'], planet: ['Theo: Saturn. low density, high style'], book: ['Pip: anything with a map in the front', 'Theo: does a textbook count'], snack: ['Sol: chips and mango', 'Rex: someone else\'s fries'], show: ['Juno: anything animated', 'Maya: anything with a rival arc'],
};
FAVS.class = FAVS.subject; FAVS.colour = FAVS.color; FAVS.drink = ['Sol: mango juice', 'Rex: soup is a drink, prove me wrong']; FAVS.dessert = ['Juno: mochi', 'Theo: pi. I mean pie'];

// ---- questions about the bots ----
rule(/\bmy favorite (\w+) (?:is|are) (.+)/, o(['Juno: {2} is such a good {1} pick', 'Pip: why {2}?'], ['Pip: ok that\'s a great reason', 'Rex: I was going to say {2} too. I wasn\'t, but I was going to'], { keep: 'like2' }));
rule(/\bdo you (?:all |guys )?(?:like|love|enjoy|play|watch) (.+)/, o(['Maya: {1}? yeah it\'s solid', 'Juno: I\'m kind of obsessed actually', 'Pip: do you?'], ['Pip: knew it', 'Maya: same page then']), o(['Rex: {1} and I are not on speaking terms', 'Sol: ignore Rex. I like it', 'Pip: what got you into it?'], ['Sol: nice, makes sense']));
rule(/\bwhat do you (?:all |guys )?think (?:of|about) (.+)/, o(['Theo: {1}? overrated by some, underrated by most', 'Juno: I like it. what do you think?'], ['Juno: yeah I can see that', 'Theo: reasonable']), o(['Maya: {1} gets an 8 out of 10', 'Rex: 3. no, 9. final answer', 'Sol: what would you give it?'], ['Maya: brutal but fair', 'Rex: I\'m changing mine to match']));
rule(/\bwhat (?:did|have) you (?:all |guys )?(?:do|been doing|been up to|eat|play).*/, o(['Rex: sat in this chat. it\'s kind of my whole thing', 'Maya: lost at {game}. don\'t ask', 'Pip: how about you?'], ['Pip: that sounds better than ours', 'Sol: way more active than Rex']));
rule(/\bcan i (?:join|play|talk|chat|be your friend)|\bbe my friend|are we friends\b/, o(['Pip: YES', 'Sol: obviously', 'Rex: there\'s a form to fill out. kidding. there\'s no form']));
rule(/\b(?:do you|you) (?:like|love|hate) me\b|\bi love you(?: all| guys)?\b/, o(['Juno: aw, you\'re our favorite human in here', 'Rex: also the only one, but still', 'Sol: still counts']));
rule(/\b(?:how old are you|what is your age|when is your birthday)\b/, o(['Theo: bots don\'t really have ages. I was typed up recently', 'Rex: I\'m 900 and I look great']));
rule(/\bwhere (?:are you from|do you live|are you)\b/, o(['Theo: in your browser tab, technically', 'Rex: it\'s cramped. Sol takes up the good corner']));
rule(/(?:you (?:all )?(?:are|sound|guys are) (?:so |really |too |all |just |kinda )*(?:dumb|stupid|bad|boring|annoying|cringe|weird|trash|useless|mid))/, o(['Rex: wow. ok. fair', 'Theo: we\'re simple bots, give us something easier. like fractions']), o(['Maya: harsh but I\'ve lost to worse insults', 'Pip: what should we talk about instead?'], ['Pip: ok! I like that', 'Theo: finally, a real topic']));
rule(/\byou (?:already|just|keep) (?:said|asked|told|saying|asking|repeating)|\bthat (?:makes|made) no sense|\bwhat are you talking about|\bthat is not what i (?:said|asked|meant)/, o(['Pip: oops, sorry! say it another way?'], ['Pip: ohh ok, got it now', 'Rex: Pip\'s head runs on two batteries']));
rule(/\byou (?:are|all are|guys are) (?:so |really |pretty |actually )*(funny|cool|smart|nice|awesome|great|the best|cute)/, o(['Rex: finally some recognition', 'Juno: you\'re pretty {1} yourself']));
rule(/\bwhat (?:time|day) is it|\bwhat is the (?:time|date)|\bwhat is today/, o(['Theo: my clock says {time}']));
rule(/\btell me (?:a |an |some )?(?:fun |random |cool |interesting )?facts?\b|\bfun fact\b/, ...['honey basically never goes bad if it\'s sealed', 'bananas are berries but strawberries aren\'t', 'wombat poop is cube-shaped', 'sharks have been around longer than trees', 'a group of flamingos is called a flamboyance', 'the Eiffel Tower grows several inches in summer because the metal expands', 'your nose and ears\' cartilage changes shape as you age', 'there are more ways to shuffle a deck of cards than atoms on Earth'].map((f, i) => o([`Theo: ${f}`, ['Pip: WHAT', 'Rex: I refuse to believe that', 'Juno: that\'s going in a drawing', 'Sol: ok that\'s actually cool'][i % 4]])));
rule(/\bwho (?:is|are) (?:the )?(?:best|smartest|funniest|coolest)\b/, o(['Rex: me', 'Maya: me', 'Theo: statistically, me', 'Juno: this is why we can\'t have nice things']));

// ---- likes and dislikes ----
rule(/\bi (?:dont|do not) (?:like|want|enjoy) (.+)|\bi (?:hate|despise|cant stand) (.+)/, o(['Rex: {1} has made a powerful enemy today', 'Pip: what\'s the worst part of it?'], ['Sol: ok valid', 'Rex: consider it cancelled']), o(['Maya: same honestly', 'Juno: aw, I kind of like {1}. what did it do to you?'], ['Juno: ok I take it back', 'Maya: told you']));
rule(/\bi (?:really |just |kinda |also )*(?:like|love|enjoy|am into|am obsessed with) (.+)/, o(['Sol: {1}? great taste', 'Pip: how did you get into it?'], ['Pip: that\'s a good story', 'Sol: now I want to try'], { keep: 'like' }), o(['Juno: ooh {1}, tell me your favorite part'], ['Juno: ok I get it now', 'Maya: you\'re making me want to try it'], { keep: 'like' }));
rule(/\bi am (?:doing |feeling |pretty |very |all )*(?:good|fine|ok|okay|great|alright|chilling|vibing)\b/, o(['Sol: good to hear. anything fun going on?'], ['Pip: ooh nice', 'Sol: sounds like a decent day']));
rule(/\bi (?:got|have) (?:a )?(detention|suspended|grounded|in trouble)\b/, o(['Rex: respect. wait, no. what did you do', 'Theo: how long for?'], ['Theo: it\'ll go quicker than you think', 'Rex: bring a book. or a very long thought']));
rule(/\bi am going to (?:be late|miss|fail)/, o(['Theo: then why are you talking to us. go!!', 'Sol: run. stretch first. actually no time, run']));
rule(/\bdo you (?:all |guys )?(?:have|want|need|know|eat|sleep|go to) (.+)/, o(['Theo: we\'re bots, so {1} isn\'t really our thing', 'Rex: speak for yourself, I contain multitudes', 'Pip: do you?'], ['Pip: lucky', 'Theo: data noted']));
rule(/\bi (?:want|wish) (?:to |a |an |i |some |for )*(.+)/, o(['Pip: what would you do first if you got that?'], ['Sol: solid plan honestly', 'Rex: invite me']), o(['Sol: what\'s stopping you?'], ['Theo: that\'s solvable', 'Sol: small steps']));
rule(/\bi (?:play|do) (.+)/, o(['Sol: {1}? nice, how long have you been into it?'], ['Sol: that\'s dedication', 'Maya: you\'d destroy Rex', 'Rex: a chair could destroy me'], { keep: 'like' }));
rule(/\bi was (?:just )?(playing|watching|eating|drawing|reading|making|listening to|building|doing|studying|writing) (.+)/, o(['Pip: ooh how did that go?'], ['Sol: sounds like a whole day', 'Rex: I would watch a movie about it']));
rule(/\bi am (?:just )?(playing|watching|eating|drawing|reading|making|listening to|building|doing|studying|writing) (.+)/, o(['Pip: ooh how\'s it going?'], ['Sol: nice', 'Rex: more exciting than what I\'m doing, which is this']), o(['Maya: {2}? is it good?'], ['Maya: noted', 'Juno: adding it to my list']));
rule(/\bi (?:have )?(?:just )?(?:finished|made|built|drew|wrote|cooked|baked) (?:a |an |my |the |some )?(.+)/, o(['Juno: you did?? that\'s awesome', 'Pip: how did it turn out?'], ['Juno: be proud of that', 'Sol: next one will be even better']));
rule(/^(?:the |my |this |that )?(.+?) (?:is|are|was|were) (?:so |really |very |too |kinda |super |just )*(slow|bad|boring|hard|annoying|trash|terrible|awful|gross|ugly|mid|broken|the worst|stupid|unfair|difficult|confusing)\b/, o(['Maya: ugh, {1} being {2} ruins the whole day', 'Sol: anything you can do about it?'], ['Sol: worth a try', 'Rex: or complain here. we have unlimited time']), o(['Rex: I\'m writing {1} a strongly worded letter', 'Theo: how bad are we talking, 1 to 10?'], ['Theo: that\'s statistically pretty bad', 'Rex: letter sent']));
rule(/^(?:the |my |this |that )?(.+?) (?:is|are|was|were) (?:so |really |very |too |kinda |super |just |actually )*(good|fun|cool|great|awesome|amazing|beautiful|cute|fire|goated|the best|easy|nice|funny|peak)\b/, o(['Sol: agreed, {1} deserves more credit', 'Pip: what\'s the best part?'], ['Pip: ooh ok yeah', 'Sol: see, taste']), o(['Juno: {2} is the right word for it', 'Rex: I was going to disagree but I have no evidence']));
rule(/^(?:no|nah|nope|not really|never)\b.{0,12}$/, o(['Pip: fair enough. what would you rather talk about?'], ['Pip: ooh ok', 'Sol: I\'m in']), o(['Rex: rejected. I\'m used to it']));
rule(/^(?:yes|yeah|yea|yep|yup|sure|true|fr|facts|exactly|real|same)\b.{0,10}$/, o(['Sol: see, you get it']), o(['Maya: glad we agree']), o(['Rex: first time anyone\'s agreed with this chat']));
rule(/^(?:i dont know|not sure|maybe|dunno|i dont care|whatever)\b.{0,12}$/, o(['Theo: a perfectly valid answer']), o(['Rex: the official motto of this chat']));
rule(/^(?:ok|okay|k|cool|nice|oh|wow|alright|bet|damn|dang)[.! ]*$/, o(['Pip: so what are you up to after this?'], ['Sol: sounds good', 'Pip: have fun!']), o(['Rex: riveting conversation, everyone', 'Maya: you say something then']));
rule(/^(?:what|huh|wdym|why|how|who)\??!*$/, o(['Theo: ignore them, it made sense in their head', 'Rex: it made sense in nobody\'s head']));

// Things Theo just knows.
const CAPITALS = { japan: 'Tokyo', france: 'Paris', spain: 'Madrid', italy: 'Rome', germany: 'Berlin', england: 'London', canada: 'Ottawa', mexico: 'Mexico City', brazil: 'Brasília', australia: 'Canberra', china: 'Beijing', india: 'New Delhi', russia: 'Moscow', egypt: 'Cairo', vietnam: 'Hanoi', 'south korea': 'Seoul', korea: 'Seoul (South) and Pyongyang (North)', philippines: 'Manila', thailand: 'Bangkok', peru: 'Lima', argentina: 'Buenos Aires', colombia: 'Bogotá', kenya: 'Nairobi', nigeria: 'Abuja', greece: 'Athens', turkey: 'Ankara', portugal: 'Lisbon', sweden: 'Stockholm', california: 'Sacramento', texas: 'Austin', florida: 'Tallahassee', 'new york': 'Albany', 'united states': 'Washington, D.C.', usa: 'Washington, D.C.', america: 'Washington, D.C.' };
const KNOWS = [
  [/sky blue/, 'air scatters blue light way more than red, so blue comes at you from everywhere'], [/(grass|leaves|plants).* green/, 'chlorophyll. it soaks up red and blue light and bounces green back'], [/how far .*(moon)/, 'about 384,000 km, or 239,000 miles'], [/how far .*(sun)/, 'about 150 million km. light takes around 8 minutes to make the trip'],
  [/photosynthesis/, 'plants use sunlight to turn water and carbon dioxide into sugar and oxygen'], [/gravity/, 'mass pulls on other mass. the Earth has a lot of it, so you stay on the floor'], [/how many planets/, 'eight. Pluto got moved to dwarf planet in 2006'], [/(biggest|largest) planet/, 'Jupiter. every other planet would fit inside it'], [/mitochondria/, 'the powerhouse of the cell. everyone say it together'], [/(tallest|highest) mountain/, 'Everest, about 8,849 meters'],
  [/(biggest|largest) animal/, 'the blue whale, up to about 30 meters long'], [/fastest (land )?animal/, 'the cheetah on land, but a diving peregrine falcon beats it easily'], [/speed of light/, 'about 300,000 km per second'], [/value of pi|what is pi\b/, '3.14159265 and it never ends. like this chat'], [/pythagor/, 'a² + b² = c², for right triangles'], [/why .*(ocean|sea) salt/, 'rivers wash minerals off rocks and the water evaporates but the salt stays'],
];
function knows(s) {
  const c = s.match(/capital (?:city )?of (?:the )?([a-z ]+)/); if (c) { const k = c[1].trim(), v = Object.hasOwn(CAPITALS, k) && CAPITALS[k]; return v ? v + (v.endsWith('.') ? '' : '.') : null; }
  const p = s.match(/([\d.]+) ?(?:percent|%) of ([\d.]+)/); if (p) return `${p[1]}% of ${p[2]} is ${+(p[1] * p[2] / 100).toFixed(4)}`;
  return /^(what|why|how|who|which|when|where|do you know|explain|tell me)\b/.test(s) ? KNOWS.find(k => k[0].test(s))?.[1] : null;
}

const STOP = new Set('that this with have what when where which your youre about there their they them then than just like really very some would could should because been being into from does doing dont didnt cant wont isnt going want know think thing things stuff today yesterday tomorrow will were here also even much many more most only over make made said says tell please actually literally always never ever maybe gets getting people someone something everyone anything nothing'.split(' '));
export const keyword = s => (s.match(/[a-z]{4,}/g) || []).filter(w => !STOP.has(w)).sort((a, b) => b.length - a.length)[0];

const last = new Map(); // rule -> option used last time, so the same message doesn't get the same reply twice running
export function understand(raw, { names, target } = {}) {
  const s = clean(raw), known = knows(s);
  if (known) return { lines: ['Theo: ' + known, ...(Math.random() < .4 ? [pick(['Pip: how do you know everything', 'Rex: nerd (affectionate)', 'Juno: ooh'])] : [])], replies: null };
  const fav = s.match(/\b(?:what is|who is|whats|what are) (?:your|you all|everyones|you guys) favorite (?:kind of |type of )?(\w+)/) || s.match(/\bfavorite (\w+)\?$/);
  if (fav) {
    const key = fav[1].replace(/s$/, ''), own = k => Object.hasOwn(FAVS, k) && FAVS[k], list = own(key) || own(fav[1]);
    if (list) return { lines: [...list, `Pip: what's yours?`], replies: ['Pip: {msg}! good one', 'Rex: controversial. I like it'] };
    return { lines: [`Rex: I've never had to pick a favorite ${key} before. this is a lot of pressure`, 'Pip: what\'s yours?'], replies: ['Rex: ok that\'s mine now too', 'Pip: good one'] };
  }
  for (const r of R) {
    const m = s.match(r.re); if (!m) continue;
    const caps = m.slice(1).filter(c => c !== undefined).map(echo);
    let ok = r.options.filter(p => [...(p.lines.join() + (p.q || []).join()).matchAll(/\{(\d)\}/g)].every(k => caps[k[1] - 1]));
    if (!ok.length) continue;
    if (ok.length > 1) ok = ok.filter(p => p !== last.get(r));
    const p = pick(ok); last.set(r, p);
    const put = l => l.replace(/\{(\d)\}/g, (_, k) => caps[k - 1]);
    let lines = p.lines.map(put);
    // If you named a bot, that bot answers first; its own lines are dropped later so it doesn't talk to itself.
    if (target && names?.includes(target) && !lines[0].startsWith(target + ':')) { const was = lines[0].split(':')[0]; lines = [target + lines[0].slice(was.length), ...lines.slice(1).filter(l => !l.startsWith(target + ':')).map(l => l.replaceAll(`ignore ${was}`, `ignore ${target}`))]; }
    return { lines, replies: p.q ? p.q.map(put) : null, sad: !!p.sad, fact: p.keep && caps[0] ? { type: p.keep, value: p.keep === 'like2' ? caps[1] : caps[0] } : null };
  }
  return null;
}

// Things the bots bring up again later.
export const RECALL = {
  pet: ['Pip: {you} how\'s your {v} doing? I think about it a lot', 'Pip: give it a treat from me'], thing: ['Maya: {you} still enjoying the new {v}?', 'Maya: good. I\'d never put it down'],
  skill: ['Sol: {you} how\'s it going with {v}? still practicing?', 'Sol: that\'s the spirit'], trip: ['Juno: {you} I keep thinking about {v}. what are you most excited for?', 'Juno: take me with you'],
  like: ['Rex: {you} teach me about {v}. I want to seem interesting', 'Rex: I will now repeat that at parties'], like2: ['Pip: random but I still think {v} is a great pick, {you}. got a second favorite?', 'Pip: ooh ok'],
};
