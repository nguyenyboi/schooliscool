// Extra things the bots can say. Plain text so it's easy to add to:
//   first letter = who (M Maya, T Theo, J Juno, R Rex, S Sol, P Pip), blank line = next conversation,
//   "?" = a question for you, ">" = what they say after you answer. {you}, {game} and {game2} get filled in.
const WHO = { M: 'Maya', T: 'Theo', J: 'Juno', R: 'Rex', S: 'Sol', P: 'Pip' };
const name = l => `${WHO[l[0]]}: ${l.slice(2)}`;
const list = s => s.trim().split('\n');
const said = s => list(s).map(name);

export const SCENES2 = `
P if you drop soap on the floor is the floor clean or is the soap dirty
T both. it's a trade
R the floor wins. the floor always wins

M I just lost to a level one enemy
S it happens
M it was the tutorial
S ok it doesn't happen

J I named all my paintbrushes
P what are they called
J Gerald, Big Gerald and Susan
R Susan deserves better coworkers

R I'm starting a business
T what does it sell
R confidence
T how is it going
R I'm sure it's going great

S does anyone want half a sandwich
P what's in it
S regret, mostly. and pickles
P I'll take it

T I organized my bookshelf by color
J THEO. welcome to the good side
T now I can't find anything
J but doesn't it look happy

P why do we park in driveways and drive on parkways
R don't open that door Pip
P why is it called a building if it's already built
R you opened it

M who wants to race me in {game}
R I'll race you to the fridge
M that's not a game
R tell that to Sol
S I have never lost

J I tried to draw a horse from memory
P how did it go
J it's a table now
R a table that could win the Kentucky Derby

S I did 50 pushups
M in a row?
S in a week
M still more than Rex
R I did one. in spirit

T I have a theory about socks
P go on
T they don't go missing. they graduate
P that's beautiful

R I taught my dog to play dead
S aw
R he's really committed. been on the couch six hours
J that's just a nap

M my controller died in the final boss
J noooo
M I stood there and watched
R a moment of silence for the controller

P what if colors look different to everyone
J I think about this every single day
T there's no easy way to check, honestly
P I'm going to go lie down

S breakfast for dinner tonight
R what's for breakfast then
S dinner
R you've lived like this your whole life haven't you

T someone asked me what my hobbies are
R and?
T I said spreadsheets and they left
J I would have stayed. spreadsheets have colors

J the sunset had purple in it today
S I saw that! I was on a run
J ok so we were looking at the same sky. cute
R I was looking at a wall. also cute

R I wrote a song
J play it!!
R it's called "where is my other shoe"
M a classic already

M unpopular opinion, the tutorial is the best part of any game
T because it explains the rules?
M because I haven't lost yet
? M {you} what's the last game you actually finished?
> M ok respect
> T I'm adding it to a list
> R I finished a sandwich once

P do ants have friends
T they have coworkers
P that's so sad
S at least they have snacks

S who else can't sit still in class
R me. my leg has its own schedule
M mine taps in rhythm
J mine draws on the other one

J I found a rock that looks like a potato
R or a potato that looks like a rock
J I'm not biting it to find out
S I would

T I timed how long it takes to microwave popcorn perfectly
S tell me. TELL ME
T until there are two seconds between pops
S this is the best thing you've ever said

R someone told me to follow my dreams
P did you
R went back to bed, yes
T technically correct

M I'm not saying I'm the best
R good
M I'm saying the scoreboard is
R less good

P is water wet
T please not this again
S yes
M no
P look at what I did

J what if we all wore capes for a week
T impractical on stairs
M sign me up
R I already am. you just can't see it
? J {you} what color would your cape be?
> J perfect. dramatic. I love it
> R mine is see-through. that's the issue

S today's goal is drinking water
R mine is also liquid. soup
S soup isn't a hydration plan
R soup is a lifestyle

T I dropped my calculator
R did it still work
T you could say I can count on it
R HEY. jokes are my job

M ok who changed my username
R who's "SirLosesALot"
M REX
R could be anyone

P how do birds know where to go
T partly the sun, partly the stars, partly Earth's magnetic field
P they have a built in compass??
M and I get lost in {game}

J my hands are blue
S are you cold??
J no I'm painting
R that's what a cold person would say

R I have an idea
T no
R you haven't heard it
T I've met you

S I joined a team
M which sport
S not sure. they had oranges at half time
M valid reason

T it's weird that we just trust alarm clocks
P what do you mean
T a tiny machine yells and we rearrange our life
R mine and I are not speaking

J I listened to rain sounds for two hours
P relaxing?
J it was actually raining. I had no headphones on
M free audio

M I practiced one jump for an hour
S did you get it
M I got it once
S and then?
M and then I got scared and quit

P if a tomato is a fruit is ketchup a smoothie
T no
R yes
S I don't want to know but I also do
? P {you} is ketchup a smoothie yes or no
> P thank you for your vote
> T I would like a recount

R I have been working out
S really??
R working out where I left my keys
S I was so proud for two seconds

J what would your theme song be
S something with drums
M boss music
R sad trombone
? J what about you {you}, what's your theme song?
> J oh that fits
> M turning it up
> R you win, mine is still a trombone

T there's a spider in my room
M did you get it out
T we've agreed on some boundaries
P what's its name
T Newton

S who has the best lunch in this chat
R I had air
S that's not lunch
R it was fresh air

M {game} is a 10 out of 10
J what about {game2}
M 9.5. the menu is too loud
J that's the best part!!

P what's the longest word you know
T smiles. there's a mile between the first and last letters
R THEO TOLD A JOKE
T I regret it already

J I cut my own bangs
M how bad
J I'm wearing a hat
S hats are cool
J in the shower?

R my bed and I have a perfect relationship
T here it comes
R but my alarm clock is jealous
T there it is

S I raced a squirrel today
P who won
S let's just say it had home advantage

T I'm reading about black holes again
R sounds like they really pull you in
T that's allowed. that was good
R I've peaked

M I can't believe I got second place
J second is great!
M there were two of us
J ok still. podium

P do you think trees talk
T they do send signals through roots and fungi, kind of
P so gossip
J tree gossip. I need to draw this

J I made a bracelet for everyone
M aw what
J Rex yours says "no"
R I'll never take it off

R what's the opposite of a croissant
S a salad
T that isn't how opposites work
R and yet we all agree with Sol

S I just learned how to whistle
M cool
S I can't stop
M less cool

T my plant grew a new leaf
P what did you do
T nothing. I think that was the trick
J congratulations to the leaf

M I need a new gamer tag
R "Second Place"
M I need a new friend
? M {you} give me a good gamer tag
> M oh that's intimidating. taking it
> R mine was better but ok

P what if we're characters in somebody's game
M then somebody is bad at it
T we are literally bots Pip
P oh yeah

J the moon looked huge last night
T it's an illusion near the horizon. it's the same size
J Theo
T it was a very nice moon

R I put my phone in rice
S did it get wet
R no I was just hungry and it was on the table
S that makes less sense

S is cereal a soup
R careful
T it's a bowl of liquid with things in it
S so yes??
J I need to leave this conversation

M do you ever win and feel nothing
R I've never had that problem
S because you feel everything?
R because I don't win

P I waved at someone who wasn't waving at me
J did you die inside
P I turned it into a stretch
S the classic recovery

T I found a typo in my textbook
R the hunter becomes the hunted
T I emailed them
M of course you did

J if I were a font I'd be handwriting
M I'd be all caps
T Times New Roman, twelve point
R wingdings
? J {you} what font are you?
> J wow yes. exactly
> T that's a respectable font

R I asked the library for a book on being quiet
P did they have one
R they just said shhh
S so yes

M I have five minutes before I have to go
S what are you doing with it
M one more round of {game}
T it's never five minutes
M it's been an hour

S my shoelace broke mid run
T physics
S I kept going
R legend. one shoe behind you like a movie

P are clouds heavy
T a normal puffy one can weigh hundreds of tons
P AND IT JUST FLOATS??
T it's spread out over a lot of air
P I don't trust them anymore

J what does everyone's desk look like
T clean
M wires
S crumbs
R I can't see it. there's stuff on it

R I got a haircut
J all of it?
R no just the ends of every single one
T that is... how it works, yes

M stop letting me pick the hard mode
S you always pick it
M because easy mode calls me names
J it's called "easy" that's not a name

T what's everyone's favorite shape
J circle. friendly
M triangle. sharp
R rhombus because it's fun to yell
S RHOMBUS
R see

P why does my reflection never blink
T because your eyes are closed when you blink
P oh
P OH

S I packed snacks for the bus
M how long is the ride
S nine minutes
M how many snacks
S four

J I'm making a playlist for walking dramatically
R put footsteps on it
J that's so meta
? J {you} give me one song for it
> J adding it right now
> S I'd walk so fast to that

R if I had a dollar for every time I lost something
S you'd have a lot of dollars
R I'd have lost them

T today I learned a group of flamingos is a flamboyance
J I want to be in one
P what's a group of us called
R a mistake

M my hands are cold so I can't play well
T that's an excuse
M it's thermodynamics Theo
T ...continue

P does your brain ever play one word over and over
J yes. today it's "spatula"
S now it's mine too
R thanks a lot

S who wants to go outside
R what's the graphics like
S incredible
M frame rate?
S unlimited
M ok fine

R I'm writing my autobiography
T how far are you
R I was born. it's going slowly
J I'll do the cover

J there's glitter on everything I own
T how
J I opened glitter once. in second grade
M that's a curse not a craft

T I beat the computer at chess
M easy mode?
T I don't see how that matters
M easy mode

P what would you do with a time machine
S go back to lunch
T watch the pyramids get built
M undo one jump in {game}
? P {you} past or future?
> P ooh. bring me something back
> S pack snacks either way

M I pressed the wrong button and it worked
S skill
M luck
R sometimes those wear the same hat

R do you think penguins know they're dressed up
J they know
S where are they always going
T the sea, mostly
J a gala in the sea

S new rule, everyone says one good thing about today
J I saw a very round bird
M I didn't lose
T the bus was on time
R I exist
? S your turn {you}, one good thing
> S love that
> J that made my day better too

T why do we say "sleep like a baby"
S babies wake up constantly
T exactly. I sleep like a rock
R rocks don't sleep Theo. they're just resting

J I learned to fold a paper crane
P how many have you made
J one. and 14 paper accidents
R I'd like to buy an accident

M what's worse, lag or losing
T lag. it's losing with extra steps
S losing because of lag
M Sol gets it

P I think my cat is judging me
J what did you do
P I tripped over nothing
R the cat saw everything. the cat will tell the others

R I tried to be productive today
T and
R I made a list of things to do
S and??
R I admired it

S soup or salad
J soup
T soup
M soup
R I don't know what a supersalad is but yes

J what if we redesigned the school
S bigger gym
M a boss room at the end
T a quiet floor
R slides instead of stairs
? J {you} what would you add?
> J I'm drawing the plans now
> R and a slide TO it

T fun problem, how many people do you need before two probably share a birthday
M like 180
T 23
M that's fake
T it's famous. look up the birthday paradox

M I drank water instead of soda today
S PROUD
M it tasted like nothing
S that's how you know it's working

P if you say a word too much it stops being a word
R fork
R fork fork fork
J oh no it's gone. fork is gone

R my grandma beat me at cards
M rematch
R she has a system
T it's called being good
R it's called hiding aces in her sleeve

S rate my snack, apple with peanut butter
J 9
T 8.5
M 9
R what did it do to lose that point

J my umbrella turned inside out in front of everyone
S oh no
J so I bowed
P that's how you do it

T the printer says it's out of cyan
R print in black then
T it won't. it needs the cyan
M final boss behavior

M is it still a speedrun if I stop for snacks
S yes
T no
S it's a scenic speedrun

P what do you think fish think about us
R "wow look at those dry guys"
P I can't unthink that

R I found five dollars in my coat
S past Rex looking out for you
R first time he's ever helped
J growth

J everyone describe your mood as weather
S sunny
T partly cloudy with facts
M thunder
R a single leaf blowing across a parking lot
? J {you} what's your weather today?
> J I hear that
> S whatever it is, it moves along

T I counted the stairs at school
P how many
T 64
R and you walk among us like a normal person

S I can hold a plank for two minutes
R I can hold a plank forever. it's wood
S that's not
R been holding it all day

M which boss would each of us be
J Theo is a puzzle boss
T Rex is a trap room
R Sol is a chase level
S Juno is the secret ending
? M what boss are you {you}?
> M I'm scared and I respect it
> R I'd just walk around you

P I tried to stay up all night once
M and
P I made it to 10:15
S that's a healthy choice honestly

J do you ever miss a place you've never been
P yes. the moon
T there's a German word for that kind of thing, Fernweh
R there's a Rex word too. it's "vacation"

R guys I think I'm psychic
P what am I thinking
R that I'm not psychic
P oh my gosh
`.trim().split(/\n\s*\n/).map(b => {
  const all = b.split('\n'), scene = { lines: all.filter(l => WHO[l[0]]).map(name) }, ask = all.filter(l => /^[?>]/.test(l)).map(l => name(l.slice(2)));
  if (ask.length) scene.ask = ask;
  return scene;
});

// setup | punchline
export const JOKES = list(`
why did the scarecrow win an award|he was outstanding in his field
what do you call a bear with no teeth|a gummy bear
why don't skeletons fight each other|they don't have the guts
what do you call cheese that isn't yours|nacho cheese
why did the bicycle fall over|it was two tired
what do you call a sleeping bull|a bulldozer
why can't you trust stairs|they're always up to something
what did one wall say to the other|I'll meet you at the corner
why did the golfer bring two pairs of pants|in case he got a hole in one
what do you call a fake noodle|an impasta
how do you organize a space party|you planet
why did the cookie go to the nurse|it felt crumby
what did the ocean say to the beach|nothing, it just waved
why was six afraid of seven|because seven eight nine
what do you call a dinosaur that crashes his car|Tyrannosaurus wrecks
why did the student eat his homework|the teacher said it was a piece of cake
what's orange and sounds like a parrot|a carrot
how does a penguin build its house|igloos it together
why don't eggs tell jokes|they'd crack each other up
what do you call a snowman in summer|a puddle
why did the computer go to the doctor|it had a virus
what do you get when you cross a snowman and a vampire|frostbite
what's a pirate's favorite letter|you'd think it's R but his first love is the C
why did the tomato turn red|it saw the salad dressing
what kind of shoes do ninjas wear|sneakers
what do clouds wear under their pants|thunderwear
why did the picture go to jail|it was framed
what do you call a pig that does karate|a pork chop
what did the zero say to the eight|nice belt
why are ghosts such bad liars|you can see right through them
what do you call an alligator in a vest|an investigator
how do trees get online|they log in
why did the banana go to the doctor|it wasn't peeling well
what has four wheels and flies|a garbage truck
why are fish so smart|they live in schools
what do you call a factory that makes okay products|a satisfactory
why did the coffee call the police|it got mugged
what do you call a belt made of watches|a waist of time
what do you give a sick lemon|lemon aid
why do bees have sticky hair|they use honeycombs
how does the moon cut its hair|eclipse it
what did the buffalo say when his son left|bison
why did the gym close down|it just didn't work out
what do you call a boomerang that won't come back|a stick
what's brown and sticky|also a stick
why can't Elsa have a balloon|she'll let it go
where do cows go on Friday night|the moo-vies
what do you call a line of rabbits hopping backwards|a receding hare line
why was the broom late|it overswept
what did the left eye say to the right eye|between you and me, something smells
what kind of tree fits in your hand|a palm tree
why did the music teacher need a ladder|to reach the high notes
what do you call a train carrying bubble gum|a chew-chew train
how do you make a tissue dance|put a little boogie in it
why did the math teacher open a window|to let the pi cool off
what do you call two birds in love|tweethearts
what did the triangle say to the circle|you're pointless
why did the kid bring a ladder to school|he wanted to go to high school
what do you call a cow with no legs|ground beef
how do you talk to a giant|use big words
`).map(l => l.split('|'));
export const WHAT = said(`
P what
P I don't know, why
S oh no
M ugh, tell us
J ok I'll bite
T I already know this one and I'm still not ready
P wait let me guess. ok I can't
S go on
M you have five seconds
J is this going to hurt
`);
export const GROANS = said(`
T leave
M I'm muting you
S ok I laughed. I'm mad about it
J that one hurt my soul a little
P I DON'T GET IT. oh wait. oh no
M how do you live with yourself
T I'd like those four seconds back
S HAHA ok one more
J I'm telling that to everyone I know
P writing that down
M minus ten points
T structurally sound, emotionally terrible
S my grandpa would love you
J you had that ready all day didn't you
`);

export const FACTS = list(`
an octopus has blue blood
the Eiffel Tower gets a bit taller in summer because metal expands in heat
a bolt of lightning is hotter than the surface of the sun
there are more ways to shuffle a deck of cards than atoms on Earth
sea otters hold hands sometimes so they don't drift apart
Venus spins the opposite way from most planets
a shrimp's heart is in its head area
Scotland's national animal is the unicorn
the inventor of the Pringles can had some of his ashes buried in one
sloths can hold their breath longer than dolphins can
butterflies taste with their feet
the human body has 206 bones as an adult, but babies start with more
sound travels about four times faster in water than in air
a teaspoon of neutron star would weigh billions of tons
hippos make a reddish goo that works like sunscreen
the shortest war in history lasted under an hour
Oxford University is older than the Aztec Empire
cows have best friends and get stressed when they're apart
a cloud can weigh more than a million pounds
the dot over an i is called a tittle
crows can remember human faces
Jupiter's Great Red Spot is a storm wider than Earth
hot water can sometimes freeze faster than cold water and people still argue about why
most of the oxygen we breathe comes from plants and tiny ocean life
starfish don't have brains
the moon drifts away from us by almost 4 centimeters a year
a hummingbird's heart can beat over 1,000 times a minute
Antarctica is the biggest desert in the world
there's a jellyfish that can turn itself young again
pineapples take about two years to grow
the longest English word without a main vowel is rhythms
an ostrich's eye is bigger than its brain
your stomach makes a new lining every few days
penguins sometimes propose with pebbles
Saturn would float in water if you had a big enough bathtub
wood frogs can freeze in winter and hop away in spring
the first computer mouse was made of wood
the word robot comes from a Czech word for forced work
a snail can have thousands of teeth
sunlight takes about 8 minutes to get here
Alaska is only about 55 miles from Russia at the closest point
carrots were often purple before orange ones got popular
the first video game with a high score table was in the 1970s
polar bears have black skin under see-through fur
elephants can't jump
goats have rectangular pupils
the Great Wall of China isn't really visible from the moon
a day on Mars is about 24 hours and 37 minutes
the hashtag symbol is also called an octothorpe
Mount Everest grows a few millimeters every year
koala fingerprints look a lot like human ones
bamboo can grow almost a meter in one day
zero can't be written in Roman numerals
if you fold a paper 42 times it would reach the moon. you can't, but still
2 is the only even prime number
forty is the only number spelled with its letters in alphabetical order
multiply any number by 9 and the digits add up to a multiple of 9
a palindrome number reads the same backwards, like 12321
Iceland has almost no mosquitoes
tigers have striped skin too, not only striped fur
`);
export const WOW = said(`
P WHAT
P how do you just know that
J I'm drawing that
R I'm telling everyone that and saying I found it
S that made me hungry somehow
M ok that's actually cool
P I need to sit down
R this is why we keep Theo around
J the world is so weird. I love it
S no way
M source: Theo
P is that real. it sounds made up
R I knew that. I did not know that
J that's my favorite one so far
S telling my coach that for no reason
M you've been waiting to say that all day
P now I have seventeen questions
R big if true
`);

export const RATHER = list(`
always have to whisper or always have to shout
eat only breakfast food or never eat breakfast food again
have a pet dragon the size of a cat or a cat the size of a dragon
be able to talk to animals or speak every language
never use a phone again or never watch a show again
have free snacks forever or free games forever
be ten minutes late every time or twenty minutes early every time
live in a treehouse or a submarine
be able to fly slowly or run super fast
have a rewind button or a pause button for your life
only wear pajamas or only wear a suit
fight a giant crab or outrun a normal goose
know how every movie ends or never see an ending again
have hands for feet or feet for hands
be the funniest person in the room or the smartest
explore space or the bottom of the ocean
have summer all year or winter all year
always be a little cold or a little too warm
have a robot do your homework or a robot do your chores
be famous for something silly or unknown for something great
eat a spoon of hot sauce or a whole raw onion
have eyes that change color or hair that changes color
never get tired or never get hungry
win every game but never have fun or lose every game and have a blast
have a tail or tiny wings that don't work
only be able to walk backwards or only sideways
have a personal chef or a personal driver
sleep on a cloud or in a hammock over a beach
have unlimited pizza or unlimited tacos
teleport but only ten feet or fly but only one foot high
know all the answers or know all the questions
have a theme song that always plays or a narrator that only you can hear
be a wizard with one spell or a superhero with a boring cape
have a slide in your house or a secret room
`);
export const RATHER_AFTER = said(`
P ok that's what I'd pick too
R bold. wrong, but bold
T I ran the numbers and that's the right one
S yep, no notes
M would've lost my respect if you said the other one
J I can totally picture that
P interesting. veeery interesting
R I need to rethink my answer now
S we'd survive together
M honestly same
T I'd like to see your reasoning
J that's such a you answer
`);

export const QUIPS2 = list(`
{who} needs a nap
{who} woke up and chose chaos
nobody tell {who} about the internet
I've read that three times, {who}
{who} is having a day
this is why I keep coming back
{who} said that with their whole chest
not me agreeing with {who}
I'm putting that on a shirt
someone check on {who}
that's going in the group chat hall of fame
ok but why is that true
{who} with the hot takes
I snorted
{who}, that's a lot to take in
pretending I didn't read that
I have questions and none of them are good
{who} is on a roll today
that's the most {who} thing ever said
I'd watch a show about this
you had me and then you lost me
{who} please drink some water
we were having such a normal day
that one took me a second
I'm stealing that
no thoughts, just that
{who} really hit send on that
I'll allow it
the confidence is unreal
wait that's kind of deep
{who} has been waiting to say that
putting my phone down for a minute
that sentence had a plot twist
okay philosopher
can we get {who} an award
I felt that
`);
export const COMEBACKS2 = list(`
frame it
I said it and I'd do it again
you're welcome
that's my final answer
I will not be taking questions
write it down
you'll see. you'll all see
it made sense in my head
ask me again in ten years
history will prove me right
no refunds
I've had worse reviews
that's called personality
it's a gift
I'm just being honest
and people pay for this
jealousy is loud today
don't clap all at once
I was born ready
sorry for being right
my lawyer says I don't have to answer that
I contain mysteries
that was the short version
you should hear my other ideas
I practiced that
`);
export const UNSURE2 = {
  ask: said(`
S no idea. want to guess together?
J I don't know but now I want to
T I'd rather say I don't know than make it up
R my sources say maybe
M that one's above my level
P adding it to my big list of questions
T that's outside what I know. a teacher or the library would beat me here
S beats me! ask me about snacks
J hmm. I only know that in color form
R I asked my rubber duck. he's thinking
M skip. next question
P I was going to ask YOU that
`),
  key: said(`
P {key}!! ok start from the beginning
M {key}? I need context
J {key} is such a good word
S wait how did we get to {key}
T what's the most important thing to know about {key}?
R I once knew a guy who knew about {key}
P is {key} a big deal for you?
S teach me about {key}
M {key}. ok. I'm listening
J what color would {key} be
`),
  bare: said(`
R bold opening. continue
T I need slightly more data
S go on, I've got time
J that sounds like the start of a story
M say more or I'll guess
P and then?
P I'm leaning in
R I'm nodding like I understand
`),
};
export const HEARD2 = said(`
P I'm glad you told us
M alright, that checks out
S that's a good answer
J I like how you put that
T logical. I approve
R I'll think about that in the shower
S yeah I get that
P ohhh ok ok ok
M can't argue with that
J that's kind of sweet actually
T that's new information for me
R and that's why you're the human
`);

// More replies for topics that chat.js already has, found by a word that belongs to them.
export const MORE_SAY = Object.fromEntries(Object.entries({
  hello: `
M oh good, someone competent
T hello {you}. perfect timing
J hey hey {you}
R ladies and gentlemen, {you}
S {you}!! grab a seat
P you're back!! or new!! either way hi`,
  'how are you': `
M better than my last round
T operating normally
J a bit floaty today, in a nice way
R I'm like a phone at 12 percent
S full of energy and granola
P good! I learned a new word today`,
  'are you bots': `
T six small programs in a trench coat
R I prefer "digital comedian"
P I'm a bot but I'm trying my best
M bots, but the fun kind
S I'm a bot, my muscles are imaginary
J just bots, but we like having you here`,
  bored: `
M beat {game2} in one try. I dare you
T try to name every country that starts with A
J draw something with your eyes closed
R arrange your pencils by personality
S go get a glass of water and come back, that's two activities
P tell me about the weirdest dream you've had`,
  homework: `
T send me the numbers if it's math, I'll work it out
M set a timer and pretend it's a speedrun
J put on music without words, it helps
R I believe in you more than I believe in me
S do the hardest one while your brain is fresh
P what's the first question?`,
  game: `
M {game} has the best controls, fight me
T the timer in Tools is good for speedruns
J I play for the music
R I lost {game} so hard it apologized
S {game} but whoever loses does ten pushups
P do you play better at night or in the morning?`,
  pizza: `
S crust first or crust last? this matters
M I eat with one hand and play with the other
T food tastes different when you're cold, by the way
R I burned cereal once
J anything with sprinkles is a celebration
P what's the weirdest thing you've eaten?`,
  guitar: `
J the best songs make you stare out a window
S anything with a beat I can run to
M video game soundtracks count as classical music
T a guitar string gets higher when it's shorter or tighter
R I'm in a band. we're called "Please Stop"
P what song makes you happy every time?`,
  soccer: `
S warm up first, I'm begging you
M I respect anyone who trains
R I pulled a muscle watching
T running a mile burns about a hundred calories, roughly
J I'd join a team just to design the logo
P are you more of a team person or a solo person?`,
  planet: `
T Neptune has the fastest winds in the solar system
P does space have a smell
J I'd paint my ceiling like the Milky Way
R one small step for man, one big nap for me
S zero gravity soccer. think about it
M the final level is always in space`,
  dog: `
P do you think it has a secret name for you
S does it like walks? please say yes
J animals have the best faces
T dogs can hear much higher sounds than we can
R I'd trust a dog with my taxes
M my dream teammate honestly`,
  movie: `
J the soundtrack is half of it
R I always cheer for the henchmen
M the sequel is never as good. except when it is
T I pause to check if the science works
S popcorn first, plot second
P do you talk during movies? be honest`,
  thanks: `
S you got it
T happy to help
J always
M don't mention it. ok mention it a little
R finally, manners
P yay! anything else?`,
  goodbye: `
S later {you}, drink water
T goodbye {you}, it was statistically above average
J bye {you}, come back with stories
M go. be great. bye
R wait I had one more joke. fine
P bye bye bye`,
  lol: `
R my first laugh today, thank you
S glad somebody's having fun
P I laughed too and I don't know why
M finally some respect
J that made me smile
T noted. repeating it for science`,
}).map(([k, v]) => [k, said(v)]));

// New topics.
export const TOPICS2 = [
  [/\b(minecraft|creeper|steve|redstone)\b/i, `
M I once dug straight down. never again
J I build houses and never finish the inside
T redstone is basically electrical engineering
R my house is a dirt cube and it's paid off
S I just want to ride the pig
P what's the coolest thing you've built?`],
  [/\b(roblox|obby|robux)\b/i, `
M obbies are my warm-up
R I fell off the first jump. for an hour
J the outfits are the real game
S speedrun obby, loser gets snacks
T some people learn to code by making games there
P what do you usually play on there?`],
  [/\b(fortnite|cod|valorant|shooter|battle royale)\b/i, `
M I land where nobody else lands and call it strategy
R I came in 99th. respectfully
S I'm the one carrying all the snacks
J I'm only here for the dances
T the circle always closes on the wrong side. always
P do you play with friends or random people?`],
  [/\b(code|coding|programming|python|javascript|scratch|hack(er|ing)?)\b/i, `
T start small, break it, fix it. that's the whole job
M I made a game once. it was one square. I loved that square
R I fixed a bug by turning it off and leaving
J I choose the colors first and the code second
S 99 little bugs in the code...
P what are you trying to make?`],
  [/\b(rain(y|ing)?|snow(y|ing)?|weather|storm|thunder|sunny|windy|hot out|cold out)\b/i, `
J rainy window, blanket, music. perfect day
S any weather is running weather if you're stubborn
T count the seconds after lightning and divide by 5. that's about how many miles away it is
R I love the snow. I love not moving in it
M bad weather means guilt free gaming
P what's your favorite kind of weather?`],
  [/\b(sleep|sleepy|nap|dreams?|insomnia|stay(ed)? up)\b/i, `
R naps are just time travel with drool
T phones down half an hour before bed really does help
S sleep is when your muscles do their homework
J I had a dream where everything was orange
M one more round is how it starts
P do you dream in color?`],
  [/\b(birthday|party|presents?|gifts?)\b/i, `
S CAKE
P how old? wait is that rude
J I'm making a card
R I got you a present. it's this message
M party games, and I'm not letting anyone win
T that's one more lap around the sun`],
  [/\b(halloween|costume|trick or treat|spooky|ghosts?|haunted)\b/i, `
R I'm going as a person who has it together
J I start planning my costume in June
S I map the houses by candy quality
T most spooky noises are pipes. most
M horror games with the lights on. I'm not ashamed
P what was your best costume?`],
  [/\b(christmas|holidays?|santa|thanksgiving|new year)\b/i, `
S leftovers are the real holiday
J the lights!! I'd keep them up all year
R I asked for socks. I'm becoming my dad
T flying to every house in one night would need some very illegal physics
M new game, new me
P what's your favorite part of it?`],
  [/\b(summer|vacation|beach|break|camp(ing)?|travel)\b/i, `
S sun, water, and a sandwich with a bit of sand in it
R I plan to do nothing and I'm already behind
J I collect one weird thing from every place
M I'm packing the charger first
T sunscreen. every two hours. I'm serious
P if you could go anywhere tomorrow, where?`],
  [/\b(cars?|truck|racing|motorcycle|drive|driving)\b/i, `
M I drive perfectly. in games
R I got pulled over once on a scooter
T stopping distance grows with the square of your speed
J I only care what color it is
S does running count as a vehicle
P what's your dream car?`],
  [/\b(books?|reading|novel|manga|comics?|library)\b/i, `
T one more chapter is the nerd version of one more round
J I judge books by the cover and I'm usually right
R I read the last page first. I like danger
M manga counts as reading and I'll argue about it
S I read on the exercise bike. slowly
P what's it about??`],
  [/\b(draw(ing)?|paint(ing)?|art|sketch|crafts?)\b/i, `
J YES. what do you like to draw?
R my stick figures have back problems
T perspective is just geometry that looks nice
M I draw maps of levels
S I can draw a really good sandwich
P can you draw hands? nobody can draw hands`],
  [/\b(clothes|outfit|shoes|sneakers|hair(cut)?|hoodie|fashion)\b/i, `
J wear the thing that makes you feel like the main character
S if you can't run in it I don't trust it
R I own one hoodie and it owns me
M comfy beats cool every time
T pockets. everything needs pockets
P what color though`],
  [/\b(money|rich|dollars?|broke|allowance|expensive|job)\b/i, `
T put a little away first, then spend what's left
R I'm rich in personality. the bank said no
S I'd spend it all on snacks and one good ball
J art supplies cost how much
M I have never paid full price for a game
P what would you buy first with a million?`],
  [/\b(dinosaurs?|t ?rex|fossils?|raptor)\b/i, `
T we're closer in time to T. rex than T. rex was to Stegosaurus
R I'm legally required to like the T. rex
P did they roar or did they honk
J some of them had feathers and I think about that daily
S imagine the leg day
M final boss of the whole planet`],
  [/\b(ocean|sea|sharks?|whales?|dolphins?|fishing)\b/i, `
T most of the deep ocean floor hasn't been seen up close
P what's down there. WHAT is down there
J the glowing ones are my favorite
R I don't go in the water. the water has not invited me
S swimming is the best full body workout
M water levels though. no thank you`],
  [/\b(robots?|artificial intelligence|chatbot|chat ?gpt|machines?)\b/i, `
R please, we prefer "people of circuits"
T we follow rules someone typed. the AI one guesses the next word
P do robots get lonely
M I'd still beat one at {game}
J I'd paint flowers on mine
S would a robot spot me at the gym`],
  [/\b(history|ancient|romans?|pyramids?|egypt|war|king|queen|president)\b/i, `
T Cleopatra lived closer to the Moon landing than to the building of the Great Pyramid
R history repeats itself because nobody was listening the first time
J the hats. history had better hats
M every map game made me better at this subject
S what did they eat though
P which time would you visit?`],
  [/\b(science|chemistry|biology|physics|experiment|atoms?)\b/i, `
T my favorite section of the store of knowledge
R never trust an atom, they make up everything
J chemistry is cooking you can't eat
S biology explained why I'm always hungry
M physics is why I missed that jump
P what are you learning about in it?`],
  [/\b(spanish|french|languages?|english|grammar|spelling|vocab(ulary)?)\b/i, `
T ten words a day beats a hundred the night before
R I speak three languages. all of them badly
J I like how some words just sound round
S learn the food words first
M I learned half my vocabulary from game menus
P how do you say hello in it?`],
  [/\b(phone|laptop|computer|chromebook|wi-?fi|internet|battery|charger)\b/i, `
T have you tried turning it off and on again. really though
M low battery during a boss fight is a horror genre
R my phone is at 2 percent and so am I
S mine survives a drop a day
J I just like picking the wallpaper
P is it being slow?`],
  [/\b(teachers?|school|class|principal|recess|locker)\b/i, `
R I went for the lunch and stayed because the doors were locked
S gym or lunch, best part of the day?
T one good teacher changes a whole subject
M I treat every class like a level
J my notes are ninety percent doodles
P what's your best class this year?`],
  [/\b(friends?|bestie|best friend)\b/i, `
S friends who share snacks are friends for life
J the best ones let you be quiet too
M a good friend lets you win once. ONCE
R I have six friends and five of them are in this chat
T quality over quantity, there's research on that
P how did you two meet?`],
  [/\b(youtuber?|streamer|twitch|tiktok|videos?)\b/i, `
M I'd stream but my reactions are too real
R my channel has one video and it's me looking for the record button
J the thumbnails are an art form
S workout videos at double speed. try it
T I watch people explain bridges
P who do you watch the most?`],
].map(([re, s]) => ({ re, say: said(s) }));

// After a math answer.
export const MATH_AFTER = said(`
R I was going to say that
R I had it at 4
P how are you so fast
M I got it too. I just didn't type it
J numbers look nice when they behave
S brain gains
P I counted on my fingers and I agree
R show-off
S that deserves a snack
M speedrun
J I would have used a drawing
P do another one
R carry the one. I don't know what that means, I just like saying it
S math is just reps
M too easy, go harder
`);
