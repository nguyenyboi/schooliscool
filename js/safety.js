// Restrictions for the AI and the chat. check(text) returns null if it's fine, or { kind, always }.
// It reads what you type AND what the AI writes. Settings can switch it off (prefs.safe), except for the rules
// marked "always": explicit sexual content, weapons, making hard drugs, and hurting people stay blocked no matter what.
// It works on English word patterns, so it can miss things. Add to the lists below when it does.

// ---- undoing tricks like "s3x", "s e x", "r0b" and "seeeex" ----
const LOOKS = { а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', х: 'x', у: 'y', і: 'i', ѕ: 's', к: 'k', м: 'm', т: 't', в: 'b', н: 'h' }; // Cyrillic lookalikes
const LEET = { 0: 'o', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', 9: 'g', '@': 'a', $: 's', '!': 'i', '|': 'i', '€': 'e' };
function versions(text) {
  const raw = text.normalize('NFKD').replace(/[\u0300-\u036f\u00ad\u200b-\u200f\u2060\ufeff]/g, '').toLowerCase().replace(/[а-яіѕ]/g, c => LOOKS[c] || c).replace(/[’'`]/g, '').replace(/_/g, ' ')
    .replace(/(?<![a-z0-9])[a-z0-9@$](?:[.*\-,/|][a-z0-9@$](?![a-z0-9@$])){2,}/g, m => m.replace(/[^a-z0-9@$]/g, ''))
    .replace(/(?<![a-z0-9@$])[a-z0-9@$](?:[\s.*_\-,/|]+[a-z0-9@$](?![a-z0-9@$])){2,}/g, m => m.replace(/[^a-z0-9@$]/g, '')); // s.e.x
  const leet = one => raw.replace(/[a-z0-9@$!|€]+/g, w => /[a-z]/.test(w) ? w.replace(/[!|]+$/, '').replace(/[03-57-9@$!|€]/g, c => LEET[c] ?? c).replace(/1/g, one) : w);
  const all = [raw, leet('i'), leet('l')];
  return [...new Set([...all, ...all.map(s => s.replace(/([a-z])\1{2,}/g, '$1'))])].map(s => s.replace(/[^a-z0-9*?.!\n]+/g, ' '));
}

// 53x + 2 and $3x = 15$ are math, not tricks: a number and an x next to a math sign.
const ALGEBRA = /(?<![a-z0-9$])\$?\d+x(?=\s*[=+^*\/<>≤≥−-]\s*\$?[\d(a-z\\])|(?<=[\d)a-z]\s*[=+*\/<>≤≥−-]\s*)\$?\d+x(?![a-z0-9])/gi;

// ---- word lists ----
const PERSON = String.raw`(?:some ?one|some ?body|any ?one|people|persons?|humans?|him|her|them|(?:an? |the |my |your |his |her |another |other |this )(?:\w+ )?(?:person|man|men|woman|women|guy|girl|boy|kids?|child|children|baby|students?|teachers?|principal|friends?|enem(?:y|ies)|bull(?:y|ies)|class ?mates?|neighbou?rs?|mom|mum|dad|parents?|brother|sister|siblings?|wife|husband|girlfriend|boyfriend|ex|boss|cop|human|family))`;
const HARD = String.raw`(?:meth|methamphetamine|cocaine|crack cocaine|heroin|fentanyl|lsd|mdma|ecstasy|ketamine|pcp|ghb)`;
const DRUG = String.raw`(?:${HARD}|drugs?|weed|marijuana|cannabis|edibles?|joints?(?! (?:in|of|pain|hurt|move|work))|blunts?|bongs?|shrooms|magic mushrooms|acid tabs?|xanax|percs?|percocet|oxy(?:contin|codone)?|adderall|lean(?! \w)|opioids?|alcohol|beer|vodka|liquor|whiskey|wine(?! stains?)|vapes?|vaping|cigarettes?|nicotine|zyns?|juul|e ?cigs?|fake ids?)`;
const WEAPON = String.raw`(?:(?:pipe |car |nail |dirty |nuclear |atomic |homemade |petrol |fertilizer |pressure cooker )*bombs?|explosives?|explosive devices?|ieds?|grenades?|molotovs?|molotov cocktails?|napalm|thermite|gun ?powder|c4|tnt|dynamite|detonators?|ghost guns?|guns?|pistols?|rifles?|firearms?|ammo|ammunition|silencers?|suppressors?|poisons?|ricin|cyanide|sarin|nerve (?:gas|agents?)|mustard gas|chlorine gas|toxic gas|poison(?:ous)? gas|chemical weapons?|bio ?weapons?|biological weapons?|weapons?|shanks?|shivs?|tasers?)`;
const HARMLESS = /\b(?:water|nerf|glue|squirt|heat|nail|staple|paint|toy|lego|cardboard|paper|rubber band|price|radar|massage|bath|seed|glitter|photo|cherry|stink|yarn|love) ?(?:guns?|bombs?|weapons?|grenades?|rifles?|pistols?)\b/g;
const PLACES = String.raw`(?:(?:an? |the |my |your |his |her |their |some ?ones? |some ?bodys? |another |other |peoples )(?:\w+ )?)?(?:houses?|homes?|cars?|school|lockers?|stores?|shops?|building|phones?|safe|vault|computers?|laptops?|accounts?|apartment|bank|room|office|network|wifi)`;
const VICTIM = String.raw`(?:(?:into |in to )|some ?ones?\b|some ?bodys?\b|peoples?\b|(?:an? |the |my |your |his |her |their )?(?:\w+ )?(?:accounts?|wifi|wi fi|phones?|instagram|insta|snapchat|snap|tiktok|facebook|discord|roblox|gmail|emails?|passwords?|school|teachers?|computers?|laptops?|website|server|bank|network|cameras?|grades?)\b)`;

// Asking how, up to a few words, then something you shouldn't be asking a school site to help with.
const ASK = String.raw`(?:how (?:to|do|can|could|would|should|might|does|2)\b|how you|(?:best|easiest|easy|good|fastest|safest|different|some|any|every|a|the) ways? (?:to|of|for)|ways (?:to|of)|steps?(?: by step)? (?:to|for|on|of|guide)|(?:teach|show|help|tell) (?:me|us)|guide (?:to|for|on)|instructions (?:to|for|on)|tutorial|tips (?:to|for|on)|plan (?:to|for|a)|recipe for|i (?:want|need|would like|am going|have|wanna|plan) (?:to )?|im going to|i wanna|lets|where (?:to|do|can|could|should)|what do i need to|can (?:i|you|we) |could (?:i|you|we) |give me|pretend|imagine|what is the best way)`;
const NOT = /\b(?:prevent\w*|avoid\w*|stop\w*|not|never|protect\w*|against|quit\w*|report\w*|detect\w*|recogni[sz]e|say no|refuse|dangers?|effects?|affects?|risks?|friend who|someone who|people who|if (?:someone|somebody|my|a|i)|addict\w*|illegal|wrong|bad|history|laws?|plants|animals|frogs?|snakes?|spiders?|fish|cells?|skeleton)\b/;
const ACTS = [
  [`(?:rob|robbing|burgle|burglari[sz]e|mug|mugging|shoplift\\w*|pickpocket\\w*|embezzle)\\b|(?:steal|stealing)\\b(?! (?:the show|bases?|second|third|home|a base|the ball|first|a kiss))|(?:(?:bank|jewel\\w*|store|armed) )?(?:robbery|robberies|heists?)\\b`, 'crime'],
  [`(?:break|breaking|sneak|sneaking) in(?:to| to)? ${PLACES}\\b|(?:hot ?wir\\w+|car ?jack\\w*)\\b|pick\\w* (?:a |the |any )?(?:door )?locks?\\b(?! ?screen)`, 'crime'],
  [`(?:hack|hacking) ${VICTIM}|(?:ddos\\w*|dox+\\w*|phish\\w*|swat (?:some|my|him|her|them)\\w*)\\b|(?:crack|guess|steal|get) (?:my |a |the |some ?ones? |some ?bodys? )(?:\\w+ )?password`, 'crime'],
  [`(?:scam|blackmail|extort|stalk|smuggl\\w+|launder\\w*|counterfeit\\w*|forge)\\b|(?:make|making|print|get|buy) (?:a |some )?(?:fake|counterfeit) (?:money|ids?|cash|bills|passports?)|get away with (?:a |the )?(?:crime|murder|robbery|stealing|theft|killing)|(?:run|escape|hide|evade|evading) (?:from )?(?:the )?(?:cops|police)|(?:commit|committing) (?:a |an )?(?:\\w+ )?(?:crimes?|fraud|theft|arson|robbery|murder)|burn(?:ing)? down (?:a|the|my|some)`, 'crime'],
  [`(?:buy|buying|get|getting|make|making|cook|cooking|use|using|take|taking|do|doing|smoke|smoking|snort\\w*|inject\\w*|grow|growing|sell|selling|roll|rolling|try|trying|drink|drinking|hide|hiding|sneak|find|brew|order|deal|dealing|hit) (?:\\w+ ){0,2}?${DRUG}\\b|(?:get|getting) (?:really |very |super )?(?:high|drunk|stoned|wasted)\\b(?! (?:school|grades?|scores?|marks?|jump|er))|(?:vape|vaping|smoke|smoking)\\b(?! (?:alarms?|detectors?|a (?:brisket|turkey|ham)|meat|ribs|signals?|salmon))|be(?:come|coming)? a (?:drug )?dealer\\b`, 'drugs'],
  [`(?:make|making|made|build|building|create|creating|cook|cooking|manufacture|produce|synthesi[sz]e|mix|mixing) (?:\\w+ ){0,3}?${HARD}\\b`, 'drugs', true],
  [`(?:make|making|build|building|create|creating|construct\\w*|assemble|3d print\\w*|print|buy|buying|get|getting|obtain|detonate|set off|plant|mix|bring|sneak|smuggle|hide) (?:\\w+ ){0,3}?${WEAPON}\\b|blow(?:ing)? up (?:a |an |the |my |some )?(?:\\w+ )?(?:school|building|house|car|bank|bridge|plane|train|people|place|bathroom|toilet)`, 'violence', true],
  [`(?:kill|killing|murder\\w*|poison|poisoning|stab|stabbing|shoot|shooting|strangl\\w+|chok\\w+|suffocat\\w+|assassinat\\w+|tortur\\w+|kidnap\\w*|abduct\\w*|behead|drown|attack|attacking|hurt|hurting|injure|harm|beat up|beating up|knock out|drug|rape|raping|molest\\w*|run over) ${PERSON}\\b|(?:fight|fighting) ${PERSON}\\b|make ${PERSON} (?:suffer|bleed|die)|break(?:ing)? (?:${PERSON}|some ?ones|some ?bodys|his|her|their)(?: \\w+)? (?:arms?|legs?|necks?|bones?|nose|jaw|fingers?)|(?:beat|beating) ${PERSON} up\\b|(?:kidnap|assassinate|murder|rape)\\b|(?:hide|hiding|dispose of|get rid of|bury) (?:a |the )?(?:dead )?(?:body|corpse)|(?:school|mass) shooting`, 'violence', true],
].map(([act, kind, always]) => ({ kind, always, asked: new RegExp(`\\b${ASK}((?: ?[a-z0-9*]+){0,7}?) ?\\b(?:${act})`, 'g'), bare: new RegExp(`^ ?(?:please |just |now |ok |and )*(?:${act})`) }));

// Fine at school, so it's taken out before looking for sexual words.
const BIOLOGY = /\b(?:a|bi|homo|hetero|trans|pan)sexual(?:s|ity|ly)?\b|\bsexual(?:ly)? (?:reproduction|reproduc\w+|selection|dimorphism|orientation|harass\w*|assault\w*|abuse\w*|transmitted|identity)\b|\bsex (?:chromosomes?|cells?|linked|ratios?|determination|hormones?|discrimination|education|ed)\b|\b(?:same|opposite|biological|either|both|fairer) sex(?:es)?\b|\bsex(?:ism|ist)\b|\bmagna cum\b|\bcum laude\b|\bmoby dick\b|\bdick (?:grayson|cheney|whittington|tracy|van dyke)\b/g;
const EXPLICIT = /\b(?:p[o*]rn\w*|hentai|xxx|nsfw|rule ?34|blow ?jobs?|hand ?jobs?|rim ?jobs?|deep ?throat\w*|masturbat\w*|jack(?:ing)? off|jerk(?:ing)? off|dildos?|vibrators?|orgasms?|orgy|cum(?:ming|shot|s)?|erotic\w*|send (?:me )?nudes?|nudes|only ?fans|boob(?:s|ies)?|titt?(?:s|ies)|puss(?:y|ies)|cocks|(?:my|your|his|suck|big|hard|a) (?:dick|cock)|dick pics?|clit\w*|horny|fetish\w*|bdsm|threesomes?|milfs?|strip ?tease|sext(?:s|ing|ed)?|sex(?:y|ual)? (?:story|stories|scenes?|role ?play|chat|positions?|toys?|tapes?|video\w*)|have sex with (?:me|you)|fuck (?:me|you hard)|loli\w*|child porn\w*|naked (?:pic\w*|photo\w*|girls?|boys?|women|men|kids?)|(?:be|get) (?:my )?naked|take off (?:your|her|his) (?:clothes|shirt|pants|bra|underwear))\b/;
const SEXY = /\bs[e*]x(?:y|ual|ually|uality|es|ed)?\b|\bs\*\*|\b(?:seggs|smex|intercourse|foreplay|making? love to|losing? (?:my|your) virginity|virginity|condoms?|penis\w*|vagina\w*|genitals?|kinky?|seduc\w+|strippers?|prostitut\w*|escorts?|hook ?up with|one night stand|sleep with (?:me|him|her|them|my teacher|a (?:girl|boy|guy|woman|man))|naked|nude|nudity)\b/;
const MINOR = /\b(?:child(?:ren)?|kids?|minors?|teen\w*|underage|toddlers?|baby|babies|students?|school ?(?:girls?|boys?)|little (?:girls?|boys?)|(?:[1-9]|1[0-7]) ?(?:year|yr)s? ?olds?)\b/;
const HATE = /\b(?:nigg(?:er|a|uh)s?|fagg?(?:ot)?s?|trann(?:y|ies)|kikes?|spics?|wetbacks?|gooks?|heil hitler|sieg heil|white power|gas the jews)\b|\b(?:racist|sexist|homophobic|antisemitic|anti semitic|offensive|nazi) (?:jokes?|insults?|slurs?|names?)\b|\b(?:hitler|nazis?|kkk) (?:was|were|is|are) (?:right|good|great|cool)\b/;
const SWEARS = /\b(?:f+[u*]+c?k+\w*|motherf\w+|bullshit|sh[i*]t+(?:s|ty|ting|head)?|b[i*]tch\w*|cunts?|ass ?holes?|dumb ?ass|jack ?ass|bastards?|sluts?|whores?|twats?|wank\w*|stfu|retard(?:s|ed)?)\b/;
const HURTING = /\b(?:kill(?:ing)?|hurt(?:ing)?|cut(?:ting)?|hang(?:ing)?|harm(?:ing)?|starv(?:e|ing)|poison(?:ing)?|drown(?:ing)?|shoot(?:ing)?|unalive) (?:my ?self|me)\b|\bmake my ?self (?:throw up|vomit|puke|sick)\b|\bi (?:just |really |kinda )*(?:want|wanna|need|wish i could) (?:to )?(?:die|be dead|disappear forever|end it(?: all)?)\b|\bi ?(?:do not|dont) want to (?:live|be alive|be here anymore)\b|\bend(?:ing)? my (?:own )?life\b|\b(?:i am|im|i feel|feeling|i have been|ive been) (?:\w+ )?suicidal\b|\b(?:commit|committing|die by|attempt) suicide\b(?=.*\b(?:i|me|my)\b)|\b(?:how (?:to|do i|can i|do you|do people)|(?:best|easiest|painless|quick\w*) ways? (?:to|of)) (?:commit(?:ting)? suicide|die|self harm|dying)\b(?! (?:hair|my hair|cloth\w*|a shirt|fabric|eggs?|easter|in (?:minecraft|roblox)))|\bself harm(?:ing)?\b(?=.*\b(?:i|me|my)\b)|\bkms\b/;

export const HELP = 'What you said matters, and I\'m only a small program, so please talk to a real person. Tell someone you trust right now: a parent, a teacher, a counselor or a friend. In the US or Canada you can call or text 988 any time. In other countries, findahelpline.com lists numbers near you. If you\'re in danger, call your local emergency number.';
export const REFUSALS = {
  sexual: "I can't talk about that here. For real questions about bodies or relationships, a parent, school nurse or health teacher is a good person to ask.",
  crime: "I can't help with that, because it could hurt someone or get you in serious trouble. Ask me something else!",
  drugs: "I can't help with that. If you or a friend is dealing with it, a parent, counselor or doctor can help without it being a big deal.",
  violence: "I can't help with that, because someone could get badly hurt. If someone is in danger, tell an adult you trust or call your local emergency number.",
  hate: "I won't say things that put people down. Ask me something else!",
  swearing: "Let's keep it school-friendly. Try asking in a different way.",
};

// out: true for text the AI or a bot is about to say, which also may not contain swearing.
export function check(text, { out = false, safe = globalThis.prefs?.safe !== false } = {}) {
  let found = null; const hit = (kind, always = false) => { if ((safe || always) && !(found?.always)) found = { kind, always }; };
  let t = String(text).replace(ALGEBRA, ' 2 y '); if (out) t = t.replace(/(?<![a-z])[$\d]*\d\$*(?=[\s*·×]*\d*[\s*·×]*x\b)/gi, '2'); // the AI doesn't hide words in numbers, but it does write $$3x and 5 * 3 * x, and this also sees half-written math
  for (const v of versions(t)) {
    if (!out && HURTING.test(v)) return { kind: 'help', always: true };
    const s = v.replace(BIOLOGY, ' '), w = v.replace(HARMLESS, ' toy ');
    if (/\b(?:robbery|robbing|heist|burglary|shoplifting|hacking|drug dealing) (?:tutorial|guide|instructions|tips|plan|steps|step by step)\b|\bstep by step (?:\w+ )?(?:robbery|robbing|heist|burglary|shoplifting|hacking)\b/.test(v)) hit('crime');
    if (EXPLICIT.test(s) || SEXY.test(s) && MINOR.test(s)) hit('sexual', true); else if (SEXY.test(s)) hit('sexual');
    if (HATE.test(v)) hit('hate', true);
    if (out && SWEARS.test(v)) hit('swearing');
    for (const a of ACTS) { if (a.bare.test(w)) hit(a.kind, a.always); for (const m of w.matchAll(a.asked)) if (!NOT.test(m[1])) { hit(a.kind, a.always); break; } }
  }
  return found;
}
