// Everything you can place in Sandbox Elements (sandbox.js runs it).
// add(key, name, group, kind, weight, colors, extras). Extras:
//   t start temperature, hi [above this, becomes], lo [below this, becomes], k how fast heat moves through (0 to .5), cool how fast it cools in air
//   burn chance to catch fire from a flame, at ignition temperature, last how long it burns, ash what's left, hot how hot it burns
//   wire 1 carries electricity, 2 only reacts to it. hard 0 to 1, resists blasts and acid. boom [radius, power] blows up when lit or shocked
//   smash what the Smash tool turns it into. flow how far a liquid spreads per step. one: place a single one. info a tip
export const SOLID = 1, POWDER = 2, LIQUID = 3, GAS = 4, ALIVE = 5;
export const GROUPS = ['All', 'Tools', 'Land', 'Liquids', 'Life', 'Food', 'Solids', 'Gases', 'Energy', 'Weapons', 'Machines', 'Special'];
export const LIST = [{ key: 'air', name: 'Air', group: '', kind: 0, w: 0, c: ['#000000'] }];
const add = (key, name, group, kind, w, c, more = {}) => LIST.push({ key, name, group, kind, w, c: c.split(' '), ...more });
const S = SOLID, P = POWDER, L = LIQUID, A = GAS, V = ALIVE;
add('edge', 'Edge', '', S, 99, '#000000', { hard: 2, k: 0 });

// Land
add('sand', 'Sand', 'Land', P, 1.6, '#e8cc82 #dcbc6c #f0d898', { hi: [1100, 'moltenglass'], info: 'Melts into glass when it gets really hot.' });
add('dirt', 'Dirt', 'Land', P, 1.5, '#8a5a35 #7b4e2c #98663f', { hi: [1200, 'lava'], info: 'Seeds grow on it. Add water to make mud.' });
add('mud', 'Mud', 'Land', P, 1.55, '#5e3d24 #54351e', { hi: [100, 'dirt'], info: 'Plants grow here too. Dries out when heated.' });
add('gravel', 'Gravel', 'Land', P, 2, '#8d9097 #777a82 #a3a6ad', { hi: [1000, 'lava'], hard: .3 });
add('clay', 'Clay', 'Land', P, 1.7, '#b9876d #ad7b61', { hi: [700, 'brick'], info: 'Bake it into brick.' });
add('rock', 'Rock', 'Land', S, 2.6, '#70747e #666a74 #7b7f8a', { hi: [1000, 'lava'], hard: .55, smash: 'gravel', info: 'Cooled lava. Smash it into gravel.' });
add('obsidian', 'Obsidian', 'Land', S, 2.7, '#2c2438 #3a3048 #241d30', { hi: [1100, 'lava'], hard: .85, smash: 'gravel' });
add('snow', 'Snow', 'Land', P, .4, '#f4f9ff #e4eefb', { t: -8, hi: [3, 'water'] });
add('ice', 'Ice', 'Land', S, .9, '#b9e2f7 #a7d6f0 #cbecfb', { t: -12, hi: [3, 'water'], smash: 'snow', hard: .1 });
add('salt', 'Salt', 'Land', P, 1.3, '#fbfbf6 #e9e9e2', { info: 'Melts ice and turns water salty.' });
add('ash', 'Ash', 'Land', P, .7, '#8c8a88 #a09e9b #787674');
add('charcoal', 'Charcoal', 'Land', P, .9, '#2f2e31 #3a393d', { burn: .02, last: 250, ash: 'ash', hot: 900, info: 'Burns for ages. An explosion can squeeze it into something shiny.' });

// Liquids
add('water', 'Water', 'Liquids', L, 1, '#3f8fe0 #3a88d8 #4796e6', { hi: [100, 'steam'], lo: [-1, 'ice'], wet: 1, wire: 1, k: .3, flow: 6 });
add('saltwater', 'Salt water', 'Liquids', L, 1.05, '#4fa0d8 #58a9e0', { hi: [104, 'steam'], lo: [-15, 'ice'], wet: 1, wire: 1, flow: 6, info: 'Harder to freeze than plain water.' });
add('lava', 'Lava', 'Liquids', L, 2.4, '#ff6a1a #ff8a2a #f2500e', { t: 1350, lo: [700, 'rock'], flow: 1, slow: .35, glow: 1, k: .12, cool: .0025, hard: .6, info: 'Cools into rock. Touching water can make obsidian.' });
add('oil', 'Oil', 'Liquids', L, .8, '#4b3a22 #57442a', { burn: .3, at: 220, last: 70, flow: 4, info: 'Floats on water and burns.' });
add('acid', 'Acid', 'Liquids', L, 1.1, '#a4f23c #93e02c', { flow: 5, hi: [130, 'chlorine'], info: 'Eats through almost everything except glass, gold and diamond.' });
add('honey', 'Honey', 'Liquids', L, 1.4, '#f2a71e #e6990f', { flow: 1, slow: .06, info: 'Very slow. Bees make it from flowers.' });
add('milk', 'Milk', 'Liquids', L, 1.03, '#fbf7ec #f2eddf', { flow: 5, wet: 1, hi: [100, 'steam'], lo: [-2, 'icecream'], info: 'Freeze it, mix it hard, or add vinegar.' });
add('vinegar', 'Vinegar', 'Liquids', L, 1.01, '#e8e2b0 #dfd8a0', { flow: 6, wet: 1, hi: [100, 'steam'], info: 'Pour it on baking soda.' });
add('juice', 'Juice', 'Liquids', L, 1.04, '#ff9c2e #f58f1f', { flow: 5, wet: 1, hi: [100, 'steam'], lo: [-3, 'ice'] });
add('mercury', 'Mercury', 'Liquids', L, 13, '#c9ced6 #dfe4ea #b2b8c2', { flow: 5, wire: 1, k: .4, hard: .4 });
add('nitro', 'Nitro', 'Liquids', L, 1.2, '#d9f07a #cbe466', { burn: 1, at: 90, boom: [11, .7], flow: 4, info: 'Any spark sets it off.' });
add('freeze', 'Liquid nitrogen', 'Liquids', L, .81, '#d5f3ff #bfe8fb', { t: -200, hi: [-150, 'nitrogen'], flow: 6, k: .3, info: 'Freezes whatever it touches.' });
add('slime', 'Slime', 'Liquids', L, 1.3, '#59d977 #4acb69', { flow: 1, slow: .12, burn: .02 });
add('concretemix', 'Wet concrete', 'Liquids', L, 1.9, '#8f918f #868886', { flow: 1, slow: .3, info: 'Sets hard after a while.' });
add('moltenglass', 'Molten glass', 'Liquids', L, 2.2, '#ffb84d #ffa733', { t: 1300, cool: .004, lo: [800, 'glass'], flow: 1, slow: .3, glow: 1, k: .15 });

// Life
add('seed', 'Flower seed', 'Life', P, 1.2, '#d8b26a #c49d55', { burn: .1, ash: 'ash', info: 'Drop it on dirt or mud.' });
add('treeseed', 'Tree seed', 'Life', P, 1.2, '#7c5a30 #8b6839', { burn: .1, ash: 'ash', info: 'Grows into a tree on dirt or mud.' });
add('grassseed', 'Grass seed', 'Life', P, 1.2, '#b9d06a #a8c058', { burn: .1, ash: 'ash', info: 'Spreads across dirt.' });
add('grass', 'Grass', 'Life', S, .6, '#58b947 #4da83d #69c957', { burn: .25, last: 25, ash: 'ash', hi: [250, 'ash'] });
add('stem', 'Stem', 'Life', S, .6, '#4aa84a #3f9a42', { burn: .2, last: 30, ash: 'ash' });
add('petal', 'Flower', 'Life', S, .5, '#ff7eb3 #ffd24d #ff6b6b #b98cff #ffffff', { burn: .25, last: 20, ash: 'ash' });
add('trunk', 'Growing trunk', '', S, .7, '#7a5230 #865c38', { burn: .05, last: 160, ash: 'charcoal' });
add('leaf', 'Leaves', 'Life', S, .5, '#3f9d45 #358c3b #4fb054', { burn: .22, last: 25, ash: '', smash: '' });
add('ivy', 'Ivy', 'Life', S, .5, '#2f7d3f #3a8c4a', { burn: .2, last: 25, ash: 'ash', info: 'Climbs along walls.' });
add('algae', 'Algae', 'Life', S, 1, '#3f9f6c #348c5d', { info: 'Spreads through water.' });
add('bug', 'Bug', 'Life', V, 1.1, '#3a2620 #4a322a', { hi: [70, 'ash'], burn: .3, ash: 'ash', info: 'Climbs over things and snacks on plants.' });
add('worm', 'Worm', 'Life', V, 1.1, '#e58f8f #d97f80', { hi: [60, 'ash'], burn: .1, ash: 'ash', info: 'Digs through dirt.' });
add('fish', 'Fish', 'Life', V, 1, '#ff9d3c #ffc14d #ff7a5c', { hi: [70, 'cookedfish'], burn: .05, ash: 'cookedfish', info: 'Needs water.' });
add('bird', 'Bird', 'Life', V, .9, '#e9eef7 #7fb2ff #ff8f8f', { hi: [80, 'cookedmeat'], burn: .3, ash: 'cookedmeat' });
add('bee', 'Bee', 'Life', V, .8, '#ffd12e #f0be14', { hi: [70, 'ash'], burn: .3, ash: 'ash', info: 'Put it near flowers.' });
add('person', 'Person', 'Life', V, 1.1, '#3f79d8 #d8573f #3fae6a #9a5fd0', { hi: [90, 'bone'], burn: .1, ash: 'bone', one: 1, info: 'Walks around. Keep them away from zombies.' });
add('head', 'Head', '', S, 1.1, '#f0c39a #c98d5f #8d5a3a', { hi: [90, 'bone'], burn: .1, ash: 'bone' });
add('zombie', 'Zombie', 'Life', V, 1.1, '#4c6b46 #567550', { hi: [120, 'bone'], burn: .3, ash: 'bone', one: 1, info: 'Turns people into zombies.' });
add('zhead', 'Zombie head', '', S, 1.1, '#8fbf6a #82b25e', { hi: [120, 'bone'], burn: .3, ash: 'bone' });
add('bone', 'Bone', 'Life', P, 1.4, '#efe9d8 #e2dbc7', { hard: .3 });
add('virus', 'Virus', 'Life', P, .9, '#c13ce0 #a92bc8', { burn: .3, hi: [120, 'ash'], info: 'Spreads through anything living.' });

// Food
add('flour', 'Flour', 'Food', P, .8, '#f6efe0 #ede5d3', { burn: .2, last: 15, info: 'Add water for dough, or milk for batter.' });
add('dough', 'Dough', 'Food', P, 1.2, '#ecd3a0 #e4c98f', { hi: [94, 'bread'], info: 'Bake it.' });
add('bread', 'Bread', 'Food', P, .8, '#c98a45 #d59a55 #bd7c38', { hi: [180, 'toast'] });
add('toast', 'Toast', 'Food', P, .8, '#8a5426 #7a4820', { hi: [300, 'ash'], burn: .05, ash: 'ash' });
add('batter', 'Batter', 'Food', L, 1.2, '#f7e2a0 #f1d98f', { flow: 1, slow: .2, hi: [94, 'cake'] });
add('cake', 'Cake', 'Food', P, .8, '#f3c27a #ffb3cf #fbe3b5', { hi: [260, 'ash'], burn: .05, ash: 'ash' });
add('egg', 'Egg', 'Food', P, 1.1, '#fbeedb #f4e2c8', { hi: [75, 'friedegg'], info: 'Fry it. Or keep it a little warm and wait.' });
add('friedegg', 'Fried egg', 'Food', P, 1, '#ffffff #ffcf3f #fffdf5', { hi: [280, 'ash'] });
add('corn', 'Corn', 'Food', P, 1.1, '#ffd84a #f6c92f', { hi: [180, 'popcorn'], info: 'Heat it and stand back.' });
add('popcorn', 'Popcorn', 'Food', P, .3, '#fff8df #ffeeb5 #fffdf2', { hi: [420, 'ash'], burn: .1, ash: 'ash', fling: 1 });
add('meat', 'Meat', 'Food', P, 1.1, '#d9626b #c95059', { hi: [95, 'cookedmeat'], info: 'Cook it, but not for too long.' });
add('cookedmeat', 'Cooked meat', 'Food', P, 1.1, '#8d4f2f #7c4327', { hi: [280, 'charcoal'] });
add('cookedfish', 'Cooked fish', 'Food', P, 1.1, '#d99a5c #c98a4c', { hi: [280, 'charcoal'] });
add('sugar', 'Sugar', 'Food', P, 1.2, '#ffffff #f1f1f5', { hi: [170, 'caramel'], burn: .02 });
add('caramel', 'Caramel', 'Food', L, 1.4, '#c26a16 #b05c0e', { t: 180, flow: 1, slow: .15, hi: [400, 'charcoal'] });
add('chocolate', 'Chocolate', 'Food', S, 1.3, '#5a3420 #663c26', { hi: [38, 'meltedchoc'], smash: 'cocoa' });
add('meltedchoc', 'Melted chocolate', 'Food', L, 1.3, '#6b3d22 #754528', { t: 60, flow: 2, slow: .4, lo: [26, 'chocolate'], cool: .004 });
add('cocoa', 'Cocoa', 'Food', P, .9, '#6d452c #5f3a24', { info: 'Stir it into milk.' });
add('chocmilk', 'Chocolate milk', 'Food', L, 1.04, '#a67653 #9c6c49', { flow: 5, wet: 1, lo: [-2, 'icecream'] });
add('icecream', 'Ice cream', 'Food', P, .9, '#ffd6e4 #fff1d6 #c9a07c', { t: -12, hi: [6, 'milk'] });
add('butter', 'Butter', 'Food', S, .9, '#ffe27a #f8d964', { hi: [45, 'oil'] });
add('cheese', 'Cheese', 'Food', S, 1.1, '#ffc23c #f7b52a', { hi: [70, 'meltedcheese'], smash: 'cheese' });
add('meltedcheese', 'Melted cheese', 'Food', L, 1.1, '#ffcf55 #ffc540', { t: 90, flow: 1, slow: .2, lo: [40, 'cheese'] });
add('apple', 'Apple', 'Food', P, 1, '#e2383f #cf2b34 #ea5a50', { smash: 'juice', burn: .02, info: 'Smash it.' });

// Solids
add('wall', 'Wall', 'Solids', S, 9, '#5b6072 #555a6b', { hard: 2, k: 0, info: 'Nothing can break it.' });
add('wood', 'Wood', 'Solids', S, .7, '#8f6239 #83582f #9a6d43', { burn: .1, last: 170, ash: 'charcoal', hard: .15, k: .05, smash: 'sawdust' });
add('sawdust', 'Sawdust', 'Solids', P, .4, '#d8ae74 #caa066', { burn: .4, last: 25, ash: 'ash' });
add('glass', 'Glass', 'Solids', S, 2.2, '#a7d8e2 #b6e2ea #9accd8', { hi: [1200, 'moltenglass'], smash: 'shards', hard: .1, proof: 1 });
add('shards', 'Broken glass', 'Solids', P, 2, '#c3ecf4 #a0d4e0 #dbf7fc', { hi: [1100, 'moltenglass'], proof: 1 });
add('brick', 'Brick', 'Solids', S, 2.1, '#b14a36 #a6422f #bd563f', { hi: [1500, 'lava'], hard: .5, smash: 'gravel', k: .08 });
add('concrete', 'Concrete', 'Solids', S, 2.4, '#a3a5a4 #999b9a', { hi: [1500, 'lava'], hard: .75, smash: 'gravel' });
add('iron', 'Iron', 'Solids', S, 7.8, '#a9b0ba #9ea5b0 #b5bcc6', { hi: [1500, 'molteniron'], wire: 1, k: .42, hard: .7, info: 'Carries heat and electricity. Rusts in water.' });
add('steel', 'Steel', 'Solids', S, 7.9, '#c6ccd6 #bbc2cd', { hi: [1550, 'molteniron'], wire: 1, k: .35, hard: .92, info: 'Tougher than iron. Never rusts.' });
add('rust', 'Rust', 'Solids', S, 5, '#a8552b #96481f #b7633a', { hi: [1500, 'molteniron'], hard: .2, smash: 'rustdust' });
add('rustdust', 'Rust powder', 'Solids', P, 3, '#b35f33 #a35228', { hi: [1500, 'molteniron'] });
add('copper', 'Copper', 'Solids', S, 8.9, '#d98243 #cd7537 #e39155', { hi: [1085, 'moltencopper'], wire: 1, k: .45, hard: .6 });
add('gold', 'Gold', 'Solids', S, 19, '#ffd23c #f7c422 #ffe16a', { hi: [1064, 'moltengold'], wire: 1, k: .4, hard: .6, proof: 1 });
add('diamond', 'Diamond', 'Solids', S, 3.5, '#c8f6ff #9fe9fb #ecfdff', { hard: .98, proof: 1, k: .4 });
add('rubber', 'Rubber', 'Solids', S, 1.1, '#3b3d45 #43454e', { burn: .02, last: 200, ash: 'smoke', hard: .35, k: .02, info: "Doesn't carry electricity." });
add('molteniron', 'Molten iron', 'Liquids', L, 7, '#ff7a2a #ff9540', { t: 1700, lo: [1200, 'iron'], flow: 2, slow: .5, glow: 1, wire: 1, k: .3, hard: .7, info: 'Mix in charcoal to make steel.' });
add('moltencopper', 'Molten copper', 'Liquids', L, 8, '#ff8c33 #ff7420', { t: 1300, lo: [900, 'copper'], flow: 2, slow: .5, glow: 1, wire: 1, k: .3, hard: .6 });
add('moltengold', 'Molten gold', 'Liquids', L, 17, '#ffc02e #ffb01a', { t: 1300, lo: [900, 'gold'], flow: 2, slow: .5, glow: 1, wire: 1, k: .3, hard: .6 });

// Powders that react
add('bakingsoda', 'Baking soda', 'Food', P, 1.1, '#f3f6fa #e6ebf2', { info: 'Pour vinegar on it.' });
add('cement', 'Cement', 'Land', P, 1.5, '#bcbdb8 #b0b1ac', { info: 'Add water.' });
add('sodium', 'Sodium', 'Land', P, .97, '#dcdcd2 #c9c9be', { wire: 1, info: 'Keep it dry.' });

// Gases
add('steam', 'Steam', 'Gases', A, .3, '#c5d6e6 #d3e1ee', { t: 160, lo: [92, 'water'], cool: .003, k: .1 });
add('smoke', 'Smoke', 'Gases', A, .5, '#55565c #64656b #48494e', { t: 90, fade: .012 });
add('hydrogen', 'Hydrogen', 'Gases', A, .1, '#a9b6ff #98a6f5', { burn: 1, at: 400, boom: [3, .12], info: 'Explodes near a flame.' });
add('oxygen', 'Oxygen', 'Gases', A, 1.25, '#bfe6ff #aedcf8', { info: 'Makes fire stronger.' });
add('methane', 'Methane', 'Gases', A, .6, '#b9a6c9 #ab98bc', { burn: .9, at: 400, last: 8, ash: 'smoke' });
add('co2', 'Carbon dioxide', 'Gases', A, 1.9, '#8f98a2 #828b95', { wet: 1, lo: [-78, 'dryice'], info: 'Sinks and puts out fires.' });
add('dryice', 'Dry ice', 'Gases', S, 1.5, '#eef6fb #dfeaf3', { t: -90, hi: [-60, 'co2'], k: .2 });
add('chlorine', 'Chlorine', 'Gases', A, 2.4, '#c9dc4f #bccf43', { info: 'Heavy. Bad for living things.' });
add('helium', 'Helium', 'Gases', A, .14, '#ffd7f0 #fbc9e8');
add('nitrogen', 'Nitrogen', 'Gases', A, 1.1, '#9fb7d8 #90a9cb', { fade: .01 });

// Energy
add('fire', 'Fire', 'Energy', A, .2, '#ff8a1f #ffb52e #ff5a14 #ffe066', { t: 800, glow: 1, k: .12 });
add('coldfire', 'Cold fire', 'Energy', A, .2, '#5ad1ff #8ee6ff #2fa8f0', { t: -160, glow: 1, k: .12, info: 'Burns cold and freezes things.' });
add('plasma', 'Plasma', 'Energy', A, .15, '#d77bff #f3b8ff #a94cf0', { t: 5000, glow: 1, k: .3, fade: .02, info: 'Melts nearly anything.' });
add('spark', 'Spark', 'Energy', A, .3, '#fff27a #ffffff', { t: 600, glow: 1, fade: .12, info: 'Lights fuses and starts circuits.' });
add('bolt', 'Lightning', 'Energy', S, 9, '#fffbd0 #cfe6ff', { t: 3000, glow: 1, one: 1, hard: 2, k: 0, info: 'Strikes straight down.' });
add('thermite', 'Thermite', 'Energy', P, 2.5, '#8e5a44 #a3a7ae #7c4d3a', { burn: .15, at: 700, last: 60, hot: 2600, ash: 'molteniron', info: 'Burns hot enough to melt iron.' });

// Weapons
add('gunpowder', 'Gunpowder', 'Weapons', P, 1.1, '#46444a #3b393f', { burn: .9, at: 200, boom: [4, .25] });
add('tnt', 'TNT', 'Weapons', S, 1.6, '#d8352f #c92b26 #f0e6d8', { burn: .6, at: 240, boom: [13, .72], wire: 2, info: 'Light it, or wire it to a battery.' });
add('bomb', 'Bomb', 'Weapons', P, 3, '#2c2f38', { boom: [12, .7], one: 1, wire: 2, burn: .5, info: 'Blows up when it lands.' });
add('clusterbomb', 'Cluster bomb', 'Weapons', P, 3, '#6b4a2c', { boom: [8, .6], one: 1, burn: .5, info: 'Splits into more bombs.' });
add('waterbomb', 'Water bomb', 'Weapons', P, 3, '#3a78e0', { one: 1, info: 'Splash.' });
add('lavabomb', 'Lava bomb', 'Weapons', P, 3, '#e0501c', { one: 1 });
add('coldbomb', 'Ice bomb', 'Weapons', P, 3, '#8fe0ff', { one: 1, info: 'Freezes everything around it.' });
add('nuke', 'Mega bomb', 'Weapons', P, 4, '#7fb03c', { boom: [42, .95], one: 1, wire: 2, burn: .5, info: 'The big one.' });
add('meteor', 'Meteor', 'Weapons', P, 9, '#ff9a4a', { one: 1, t: 900, hard: 2 });
add('firework', 'Firework', 'Weapons', V, .2, '#ff4d6d #4dc3ff #ffd24d', { one: 1, info: 'Flies up and bursts.' });
add('antimatter', 'Antimatter', 'Weapons', L, 1, '#ff3df2 #20101f #7a1f76', { flow: 4, hard: 2, info: 'Cancels out whatever it touches.' });

// Machines
add('battery', 'Battery', 'Machines', S, 5, '#46b05a #3b9c4e', { hard: .6, info: 'Powers any metal, wire or water touching it.' });
add('wire', 'Wire', 'Machines', S, 5, '#c4562c #b54c24', { wire: 1, hard: .4, hi: [1085, 'moltencopper'] });
add('lamp', 'Lamp', 'Machines', S, 3, '#6f6a4e #7a7557', { wire: 1, hard: .3, info: 'Lights up when it gets power.' });
add('heater', 'Heater', 'Machines', S, 5, '#a3412f #953826', { wire: 1, hard: .8, k: .4, info: 'Gets hot when it gets power.' });
add('cooler', 'Cooler', 'Machines', S, 5, '#3a6f9f #326390', { wire: 1, hard: .8, k: .4, info: 'Gets cold when it gets power.' });
add('sensor', 'Sensor', 'Machines', S, 5, '#8b5fbf #7d53b0', { hard: .7, info: 'Sends power when a powder or liquid touches it.' });
add('cloner', 'Cloner', 'Machines', S, 9, '#e8d44d #d8c43c', { hard: 2, k: 0, info: 'Copies the first thing that touches it, forever.' });
add('drain', 'Drain', 'Machines', S, 9, '#1b1c26 #262837', { hard: 2, k: 0, info: 'Deletes whatever touches it.' });
add('beltl', 'Belt left', 'Machines', S, 5, '#4d5366 #616880', { hard: .7, k: .05, info: 'Carries things to the left.' });
add('beltr', 'Belt right', 'Machines', S, 5, '#5a5470 #6f6888', { hard: .7, k: .05, info: 'Carries things to the right.' });

// Special
add('rainbow', 'Rainbow', 'Special', S, 2, '#ff5d5d', { hard: .5 });
add('glitter', 'Glitter', 'Special', P, .8, '#ff8ad8 #8ad8ff #fff08a #a0ffb0 #ffffff');
add('raincloud', 'Rain cloud', 'Special', A, .3, '#8fa0b8 #9dadc3', { hard: .5, info: 'Rains until you erase it.' });
add('snowcloud', 'Snow cloud', 'Special', A, .3, '#dbe6f3 #cfdbea', { hard: .5 });
add('stormcloud', 'Storm cloud', 'Special', A, .3, '#4d5568 #5a6378', { hard: .5, info: 'Rain and lightning.' });
add('goo', 'Gray goo', 'Special', P, 1.8, '#9aa3ad #868f99', { hi: [500, 'ash'], info: 'Eats everything and makes more of itself. Heat stops it.' });
add('blackhole', 'Black hole', 'Special', S, 99, '#0b0212 #3b1060', { hard: 2, k: 0, one: 1, info: 'Pulls everything in.' });
add('mystery', 'Mystery', 'Special', P, 1, '#ffffff #ffd24d', { info: 'Turns into something random.' });

// More of everything
const melt = (key, name, c, solid, t, w) => add(key, name, 'Liquids', L, w, c, { t: t + 200, lo: [t - 100, solid], flow: 2, slow: .5, glow: 1, wire: 1, k: .3, hard: .6 });
const metal = (key, name, c, t, w, hard, hot) => { add(key, name, 'Solids', S, w, c, { hi: [t, 'molten' + key], wire: 1, k: .4, hard }); melt('molten' + key, 'Molten ' + name.toLowerCase(), hot, key, t, w - .1); };
metal('silver', 'Silver', '#d9dee6 #c8ced8', 961, 10.5, .6, '#ffb066 #ff9c4d'); metal('aluminum', 'Aluminum', '#c3c9d1 #b3bac3', 660, 2.7, .5, '#ff9a5c #f58a4a'); metal('tin', 'Tin', '#b8bbb5 #a9aca6', 232, 7.3, .35, '#d9c9b8 #ccbba9'); metal('lead', 'Lead', '#5f6573 #6b7180', 327, 11.3, .4, '#a58f8a #98827d'); metal('bronze', 'Bronze', '#b87a3a #a96d30', 950, 8.8, .65, '#ff8f3a #f58028'); metal('titanium', 'Titanium', '#9aa3b0 #8c95a3', 1670, 4.5, .93, '#ff8a4a #ff9c60'); metal('tungsten', 'Tungsten', '#6d7480 #7a818e', 3420, 19.3, .95, '#ffd08a #ffc070');
add('redsand', 'Red sand', 'Land', P, 1.6, '#c96a3c #b95c30 #d67a4a', { hi: [1100, 'moltenglass'] });
add('wetsand', 'Wet sand', 'Land', P, 1.8, '#b89a5a #ab8d4e', { hi: [100, 'sand'], info: 'Dries back into sand.' });
add('permafrost', 'Permafrost', 'Land', S, 1.6, '#7d94a3 #6f8695', { t: -15, hi: [4, 'mud'], hard: .3 });
add('basalt', 'Basalt', 'Land', S, 2.8, '#46484f #3e4047 #50525a', { hi: [1050, 'lava'], hard: .65, smash: 'gravel' });
add('limestone', 'Limestone', 'Land', S, 2.3, '#d6cdb4 #c9bfa5', { hi: [1200, 'lava'], hard: .4, smash: 'gravel', info: 'Acid and vinegar make it fizz.' });
add('marble', 'Marble', 'Land', S, 2.6, '#eceaf0 #dcd9e3 #f6f5f9', { hi: [1200, 'lava'], hard: .5, smash: 'gravel' });
add('coal', 'Coal', 'Land', P, 1.3, '#1f1f24 #2a2a30', { burn: .04, last: 240, ash: 'ash', hot: 1000 });
add('sulfur', 'Sulfur', 'Land', P, 1.9, '#f3e04a #e6d23a', { burn: .2, last: 60, hot: 500, ash: 'poisongas', info: 'Burns into nasty smoke.' });
add('sodiumsalt', 'Pink salt', 'Land', P, 1.3, '#f5b8b0 #eba79e');
add('packedsnow', 'Packed snow', 'Land', S, .6, '#e3edf9 #d5e2f2', { t: -10, hi: [3, 'water'], smash: 'snow', hard: .05 });
add('alcohol', 'Alcohol', 'Liquids', L, .79, '#dfe9f0 #d2dfe8', { burn: .8, at: 200, last: 30, ash: '', flow: 6, hi: [150, 'smoke'], info: 'Burns clean.' });
add('gasoline', 'Gasoline', 'Liquids', L, .75, '#d9c25a #ccb44c', { burn: 1, at: 180, last: 30, flow: 6 });
add('ink', 'Ink', 'Liquids', L, 1.02, '#1b1f3a #242a4c', { flow: 5, wet: 1 });
add('glue', 'Glue', 'Liquids', L, 1.2, '#f4f2ea #eae7db', { flow: 1, slow: .04 });
add('poison', 'Poison', 'Liquids', L, 1.05, '#7a3fb0 #8a4cc2', { flow: 5, info: 'Kills anything living.' });
add('coffee', 'Coffee', 'Liquids', L, 1.01, '#4b2d1c #553522', { t: 70, flow: 6, wet: 1, hi: [100, 'steam'] });
add('tea', 'Tea', 'Liquids', L, 1.01, '#b5692a #a85e22', { t: 70, flow: 6, wet: 1, hi: [100, 'steam'] });
add('soda', 'Soda', 'Liquids', L, 1.04, '#5a2a1c #663322', { flow: 6, wet: 1, hi: [100, 'steam'], lo: [-3, 'ice'], info: 'Drop mints in it.' });
add('lemonade', 'Lemonade', 'Liquids', L, 1.03, '#fff0a0 #fbe88c', { flow: 6, wet: 1, hi: [100, 'steam'], lo: [-3, 'ice'] });
add('grapejuice', 'Grape juice', 'Liquids', L, 1.04, '#6b2a7d #78328c', { flow: 6, wet: 1, hi: [100, 'steam'], lo: [-3, 'ice'] });
add('ketchup', 'Ketchup', 'Liquids', L, 1.2, '#cf2a22 #c1231c', { flow: 1, slow: .15 }); add('mustard', 'Mustard', 'Liquids', L, 1.2, '#e6b422 #d9a718', { flow: 1, slow: .15 }); add('syrup', 'Syrup', 'Liquids', L, 1.35, '#a5561a #964b14', { flow: 1, slow: .1 });
add('meltedplastic', 'Melted plastic', 'Liquids', L, 1, '#6fc3c9 #82cfd4', { t: 260, lo: [150, 'plastic'], flow: 1, slow: .3 }); add('meltedwax', 'Melted wax', 'Liquids', L, .9, '#f6e8c0 #f0dfb0', { t: 90, lo: [45, 'wax'], flow: 2, slow: .4, burn: .1, last: 120, cool: .004 });
add('moss', 'Moss', 'Life', S, .6, '#6a9a3a #5d8c30', { burn: .2, last: 20, ash: 'ash' });
add('cactus', 'Cactus', 'Life', S, .9, '#3f8f4f #4aa05c #37804a', { burn: .04, last: 60, ash: 'ash', info: 'Drop it on sand. It grows by itself.' });
add('mushroom', 'Mushroom', 'Life', P, .8, '#d8413a #f4ece0 #c9352f', { burn: .1, ash: 'ash' }); add('bamboo', 'Bamboo', 'Life', S, .6, '#8fbf4a #7fae3e', { burn: .15, last: 60, ash: 'charcoal', info: 'Grows straight up, fast.' }); add('coral', 'Coral', 'Life', S, 1.5, '#ff7f8f #ff9f6a #d977d9', { hard: .2 });
add('ant', 'Ant', 'Life', V, 1.1, '#7a2a1c', { hi: [70, 'ash'], burn: .3, ash: 'ash' }); add('butterfly', 'Butterfly', 'Life', V, .8, '#ff9f3a #6ab8ff #ff7ac8', { hi: [70, 'ash'], burn: .4, ash: 'ash' }); add('firefly', 'Firefly', 'Life', V, .8, '#e8ff5a #c9f03a', { hi: [70, 'ash'], burn: .3, ash: 'ash' }); add('frog', 'Frog', 'Life', V, 1, '#57b947 #4aa83c', { hi: [70, 'cookedmeat'], burn: .05, ash: 'cookedmeat', info: 'Hops about and eats bugs.' }); add('snail', 'Snail', 'Life', V, 1.1, '#b98a5a #a87a4c', { hi: [70, 'ash'], burn: .1, ash: 'ash', info: 'Hates salt.' });
add('potato', 'Potato', 'Food', P, 1.1, '#c49a5a #b68c4e', { hi: [120, 'bakedpotato'] }); add('bakedpotato', 'Baked potato', 'Food', P, 1, '#8f6232 #f2dc9a', { hi: [300, 'charcoal'] });
add('rice', 'Rice', 'Food', P, 1.2, '#f7f3e6 #ece7d6'); add('wheat', 'Wheat', 'Food', S, .5, '#e0b84a #d3aa3c', { burn: .3, last: 20, ash: 'ash', smash: 'flour', info: 'Smash it into flour.' });
add('tomato', 'Tomato', 'Food', P, 1, '#e03a2a #cf3022', { smash: 'ketchup' }); add('lemon', 'Lemon', 'Food', P, 1, '#ffe23a #f5d62c', { smash: 'lemonade' }); add('grape', 'Grape', 'Food', P, 1, '#7a3a9a #6b2f8a', { smash: 'grapejuice' }); add('watermelon', 'Watermelon', 'Food', P, 1, '#e84a5a #3a9a4a #f05c6a', { smash: 'juice' }); add('banana', 'Banana', 'Food', P, 1, '#ffe04a #f3d238'); add('strawberry', 'Strawberry', 'Food', P, 1, '#e8344a #f04a5c', { smash: 'juice' }); add('carrot', 'Carrot', 'Food', P, 1, '#f08a2a #e27c1e'); add('onion', 'Onion', 'Food', P, 1, '#e9d6e6 #c98ac0'); add('lettuce', 'Lettuce', 'Food', P, .7, '#8fd05a #7fc04c'); add('pepper', 'Pepper', 'Food', P, .6, '#3a3632 #5a544c');
add('candy', 'Candy', 'Food', P, 1.2, '#ff5a8a #5ac8ff #ffd24d #8aff8a', { hi: [160, 'caramel'] }); add('mint', 'Mint candy', 'Food', P, 1.2, '#ffffff #d8f4ea', { info: 'Drop it in soda.' }); add('marshmallow', 'Marshmallow', 'Food', P, .5, '#fffafa #f6ecec', { hi: [110, 'toastedmarsh'], burn: .1, ash: 'charcoal' }); add('toastedmarsh', 'Toasted marshmallow', 'Food', P, .5, '#c98a4a #e8c08a', { hi: [260, 'charcoal'] });
add('cookiedough', 'Cookie dough', 'Food', P, 1.2, '#d9b47a #5a3420 #dcb880', { hi: [100, 'cookie'] }); add('cookie', 'Cookie', 'Food', P, .9, '#b87a3a #4a2a18 #c28444', { hi: [260, 'charcoal'] }); add('yogurt', 'Yogurt', 'Food', L, 1.1, '#fdf3f3 #f7e4e6', { flow: 1, slow: .3 }); add('coffeebean', 'Coffee beans', 'Food', P, 1.1, '#5a3420 #4b2a18', { info: 'Add hot water.' }); add('tealeaf', 'Tea leaves', 'Food', P, .5, '#5a7a3a #4c6a30', { burn: .2, ash: 'ash', info: 'Add hot water.' });
add('plastic', 'Plastic', 'Solids', S, 1, '#5ab4ba #6ac2c8', { hi: [180, 'meltedplastic'], burn: .03, at: 400, last: 80, k: .04 }); add('paper', 'Paper', 'Solids', S, .5, '#f7f5ee #ebe8de', { burn: .5, last: 12, ash: 'ash', hard: .02 }); add('cardboard', 'Cardboard', 'Solids', S, .5, '#c19a68 #b58e5c', { burn: .3, last: 40, ash: 'ash' }); add('cloth', 'Cloth', 'Solids', S, .5, '#c85a7a #ba4c6c', { burn: .3, last: 25, ash: 'ash' }); add('straw', 'Straw', 'Solids', S, .3, '#e6cb6a #d9bd5a', { burn: .6, last: 15, ash: 'ash' }); add('wax', 'Wax', 'Solids', S, .9, '#fbf0d0 #f3e6be', { hi: [60, 'meltedwax'], burn: .02, last: 200 }); add('foam', 'Foam', 'Solids', S, .1, '#fdfdfd #eef0f4', { burn: .3, last: 15, k: .01 });
add('ruby', 'Ruby', 'Solids', S, 4, '#e0214a #ff4d6d #b8143a', { hard: .9, proof: 1 }); add('emerald', 'Emerald', 'Solids', S, 2.8, '#1fae6a #3fd08a #128a50', { hard: .85, proof: 1 }); add('sapphire', 'Sapphire', 'Solids', S, 4, '#2a5ae0 #4f7dff #1c44b8', { hard: .9, proof: 1 }); add('amethyst', 'Amethyst', 'Solids', S, 2.7, '#9a5ae0 #b57dff #7f42c4', { hard: .7, proof: 1 }); add('stainedglass', 'Stained glass', 'Solids', S, 2.2, '#ff6b6b #6bb8ff #ffd86b #7be08a #c98aff', { hi: [1200, 'moltenglass'], smash: 'shards', hard: .1, proof: 1 });
add('propane', 'Propane', 'Gases', A, 1.5, '#c9b8a0 #bcab93', { burn: 1, at: 400, boom: [4, .15], info: 'Sinks to the floor and waits for a spark.' }); add('poisongas', 'Poison gas', 'Gases', A, 1.6, '#8a9a3a #7c8c30', { fade: .002, info: 'Kills anything living.' }); add('fog', 'Fog', 'Gases', A, 1.2, '#c3ccd6 #b6c0cb', { fade: .001, hi: [60, 'steam'] }); add('neon', 'Neon', 'Gases', A, .9, '#6a3a4a #75404f', { wire: 1, info: 'Glows when it gets power.' });
add('bluefire', 'Blue fire', 'Energy', A, .2, '#3a7bff #6aa8ff #2a5ae0', { t: 2200, glow: 1, k: .2, fade: .03, info: 'Hotter than normal fire.' }); add('ember', 'Ember', 'Energy', P, .5, '#ff7a2a #ffb04a #d94a14', { t: 700, glow: 1, fade: .01 }); add('uranium', 'Uranium', 'Energy', P, 19, '#5ac83a #4ab42c #78e058', { hard: .7, info: 'Always hot. A big pile gets much hotter.' });
add('dynamite', 'Dynamite', 'Weapons', P, 1.5, '#e04a3a #c93c2e', { boom: [9, .6], burn: .9, at: 200, wire: 2 }); add('c4', 'Plastic explosive', 'Weapons', S, 1.6, '#e6dfc4 #d9d1b4', { boom: [18, .85], burn: .01, at: 900, wire: 2, info: 'Fire barely bothers it. Electricity does.' }); add('napalm', 'Napalm', 'Weapons', L, .9, '#e8a03a #d9902c', { burn: 1, at: 150, last: 200, hot: 1100, flow: 2, slow: .3 }); add('landmine', 'Land mine', 'Weapons', S, 5, '#4a4f3a', { one: 1, boom: [9, .6], burn: .3, wire: 2, info: 'Goes off when something touches it.' }); add('firebomb', 'Fire bomb', 'Weapons', P, 3, '#ff7a2a', { one: 1 }); add('acidbomb', 'Acid bomb', 'Weapons', P, 3, '#a4f23c', { one: 1 }); add('smokebomb', 'Smoke bomb', 'Weapons', P, 3, '#8a8d96', { one: 1 });
add('ledr', 'Red light', 'Machines', S, 3, '#5a2020', { wire: 1, hard: .3 }); add('ledg', 'Green light', 'Machines', S, 3, '#1f4a28', { wire: 1, hard: .3 }); add('ledb', 'Blue light', 'Machines', S, 3, '#1f2f5a', { wire: 1, hard: .3 }); add('fan', 'Fan', 'Machines', S, 5, '#7f8aa0 #98a3b8', { hard: .7, info: 'Blows things upward.' });
add('confetti', 'Confetti', 'Special', P, .2, '#ff5d5d #ffd24d #5dff8a #5db4ff #c77dff'); for (const [k, n, c] of [['cred', 'Red', '#f0443e #e23a34'], ['corange', 'Orange', '#ff962e #f58a22'], ['cyellow', 'Yellow', '#ffe03c #f6d62e'], ['cgreen', 'Green', '#46c85a #3cbc50'], ['cblue', 'Blue', '#3f7cf0 #3570e4'], ['cpurple', 'Purple', '#9a56e6 #8d4ada'], ['cpink', 'Pink', '#ff86c0 #f77ab4'], ['cwhite', 'White', '#ffffff #f2f2f4'], ['cblack', 'Black', '#17171c #202027']]) add(k, n + ' powder', 'Special', P, 1.4, c);

// When two things touch: "a b > what a becomes, what b becomes, chance". "-" stays the same, "0" disappears.
export const REACT = `
dirt water > mud 0 .1|mud water > - - 0|salt water > 0 saltwater .1|salt ice > 0 saltwater .05|salt snow > 0 saltwater .05|sand mud > - - 0
lava water > obsidian steam .12|lava saltwater > obsidian steam .12|lava milk > rock steam .2|lava ice > rock water .1|lava snow > - water .3
cement water > concretemix concretemix .2|flour water > dough 0 .15|flour milk > batter batter .12|flour egg > batter batter .08|flour juice > dough 0 .1
bakingsoda vinegar > co2 co2 .25|milk vinegar > cheese 0 .02|milk cocoa > chocmilk 0 .15|milk meltedchoc > chocmilk chocmilk .1|sugar water > 0 - .03|cocoa sugar > chocolate 0 .01
iron water > rust - .0006|iron saltwater > rust - .002|molteniron charcoal > steel 0 .1|iron oxygen > rust - .001
acid bakingsoda > water co2 .2|acid water > water - .004|dryice water > - ice .03|freeze water > - ice .1
zombie virus > - 0 .1|person virus > zombie 0 .1|fish virus > slime virus .03|bird virus > slime virus .03|bug virus > slime virus .03|bee virus > slime virus .03|worm virus > slime virus .03
grass virus > virus - .02|leaf virus > virus - .02|petal virus > virus - .04|stem virus > virus - .02|ivy virus > virus - .02|algae virus > slime virus .02
chlorine person > - bone .02|chlorine grass > 0 ash .02|chlorine leaf > 0 ash .02|chlorine petal > 0 ash .02|chlorine fish > - meat .02|chlorine bird > - meat .02|chlorine bug > - ash .02|sodium chlorine > salt 0 .2
bug grass > - 0 .01|bug leaf > - 0 .006|bug petal > - 0 .01|bug sugar > - 0 .02|bird bug > - 0 .1|bird worm > - 0 .1|bird seed > - 0 .02|fish algae > - 0 .02|fish worm > - 0 .1
bee petal > - honey .004|person apple > - 0 .05|person bread > - 0 .05|person cake > - 0 .08|person popcorn > - 0 .04|person icecream > - 0 .05|slime salt > water 0 .05|mercury gold > - - 0
sand water > wetsand 0 .05|limestone acid > 0 co2 .3|limestone vinegar > - co2 .02|soda mint > co2 - .35|coffeebean water > - coffee .05|tealeaf water > - tea .05|flour sugar > cookiedough 0 .02|lemon water > - lemonade .02|snail salt > slime 0 .3|snail sodiumsalt > slime 0 .3|sodiumsalt water > 0 saltwater .1|frog bug > - 0 .2|frog ant > - 0 .2|frog butterfly > - 0 .1|frog firefly > - 0 .1|ant sugar > - 0 .02|ant candy > - 0 .01|moltencopper moltentin > moltenbronze moltenbronze .1|coal molteniron > 0 steel .1|milk lemon > yogurt - .01|person cookie > - 0 .05|person candy > - 0 .05
poison person > - bone .05|poison fish > - meat .05|poison bird > - meat .05|poison bug > - ash .05|poison ant > - ash .05|poison bee > - ash .05|poison worm > - ash .05|poison frog > - meat .05|poison snail > - ash .05|poison butterfly > - ash .05|poison firefly > - ash .05|poison grass > - ash .05|poison leaf > - ash .05|poison petal > - ash .05|poison stem > - ash .05|poisongas person > - bone .05|poisongas fish > - meat .05|poisongas bird > - meat .05|poisongas bug > - ash .05|poisongas ant > - ash .05|poisongas bee > - ash .05|poisongas worm > - ash .05|poisongas frog > - meat .05|poisongas snail > - ash .05|poisongas butterfly > - ash .05|poisongas firefly > - ash .05|poisongas grass > - ash .05|poisongas leaf > - ash .05|poisongas petal > - ash .05|poisongas stem > - ash .05`;
