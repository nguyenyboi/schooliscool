-- Names people pick for themselves. Run after world.sql. Letters, symbols, emoji and text faces are fine.
-- No slurs, sexual words, cussing, or pretending to run the site.
-- Everything is checked here, on the server, so the website can trust every name it gets.

-- Turns fancy letters back into plain ones: accents, fullwidth, bold, bubbles, small capitals, upside down, and letters from other alphabets that look the same.
create function chat.plain(p text) returns text language sql immutable set search_path = '' as $$
  select translate(lower(regexp_replace(normalize(p, NFKD), '[\u0300-\u036f\u0483-\u0489\u20d0-\u20ff\ufe0f]', '', 'g')), 'авеёзиіїкмнорстухцьѕјһԁԛԝпгαβεηικνορσςτυχωγμϲƒđðøłħıɑɡɢʙʜɪʟɴʀʏꜰꜱᴀᴄᴅᴇᴊᴋᴍᴏᴘᴛᴜᴠᴡᴢʞɔɟǝɐɥɹʇʌʍʎᴉɯƃß₵₦₲ŧƙɓɗɖʂƈɨʉɛӄҡқცყասոհօ🅐🅑🅒🅓🅔🅕🅖🅗🅘🅙🅚🅛🅜🅝🅞🅟🅠🅡🅢🅣🅤🅥🅦🅧🅨🅩🅰🅱🅲🅳🅴🅵🅶🅷🅸🅹🅺🅻🅼🅽🅾🅿🆀🆁🆂🆃🆄🆅🆆🆇🆈🆉🇦🇧🇨🇩🇪🇫🇬🇭🇮🇯🇰🇱🇲🇳🇴🇵🇶🇷🇸🇹🇺🇻🇼🇽🇾🇿ғҝң', 'abeeeniikmhopctyxubsjhdqwnrabenikvopoctuxwyucfddolhiaggbhilnryfsacdejkmoptuvwzkcfeahrtvwyimgbcngtkbddsciuekkkcywunhoabcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwxyzfkn') $$;
-- Whether it can be a name at all: 2 to 20 characters, nothing invisible, no piles of accents, no giant characters.
create function chat.name_shape(p text) returns boolean language sql immutable set search_path = '' as $$
  select coalesce(char_length(p) between 2 and 20 and p = btrim(p) and p !~ '  ' and p !~ '^[0-9 ]+$'
    and p !~ '[\u0001-\u001f\u007f-\u00a0\u00ad\u034f\u061c\u115f\u1160\u1680\u17b4\u17b5\u180b-\u180f\u2000-\u200f\u2028-\u202f\u205f-\u206f\u2800\u3000\u3164\ufdfd\ufe00-\ufe0e\ufeff\uffa0\ufff0-\uffff\ue000-\uf8ff\ua9c5\U00012000-\U000123ff\U00012400-\U0001254f\U0001d173-\U0001d17a\U000e0000-\U0010ffff]'
    and p !~ '[\u0300-\u036f\u0483-\u0489\u0610-\u061a\u064b-\u065f\u0e31\u0e34-\u0e3a\u0e47-\u0e4e\u1ab0-\u1aff\u1dc0-\u1dff\u20d0-\u20ff\ufe20-\ufe2f]{3}', false) $$;
create function chat.name_fine(p text) returns boolean language plpgsql immutable set search_path = '' as $$
declare
  -- Bad anywhere in a name. The + catches stretched ones.
  bad constant text := 'f+u+c+k|f+u+k+|f+u+q|fu+c+c|fvck|fck|phu+c?k|s+h+i+t|sh[iy]t|b+i+t+c+h|biatch|c+u+n+t|n+i+g+g|n+i+g+(e+r|a+h?|u+h)(?!i|t)|f+a+g|d+i+c+k|d+i+k+h|c+o+c+k|c+u+m|p+u+s+s+y|p+e+n+i+s|p+e+n+u+s|vagina|s+e+x|secks|segg|p+o+r+n|pr0n|hentai|dildo|vibrator|b+o+o+b|titt(y|ie)|tits|blowjo|handjo|rimjo|w+h+o+r+e|s+l+u+t|nude|naked|horny|h+o+r+n+i|orgasm|masturb|fapp|jizz|clit|ballsac|nutsac|testicl|scrotum|nipple|erotic|bdsm|fetish|milf|dilf|gilf|onlyfan|strippe|hooker|prostitu|escort|threesome|gangbang|bukkake|rape|rapist|molest|pedo|paedo|loli(ta|con)|incest|nazi|hitler|heilh|siegheil|kkk|1488|whitepower|retard|r+e+t+a+r+d|trann|kike|noodz|n00dz|sh17|kickass|spic|chink|gook|coon|wetback|beaner|towelhead|raghead|sandnig|jigab|porchmonk|dyke|paki|gypp|goddam|damn|bastard|asshol|assho|ashole|dumbass|dumass|jackass|badass|fatass|asshat|bigass|myass|yourass|urass|hardass|lameass|smartass|suckass|asslick|asswip|p+i+s+s|wank|twat|bollock|douche|bullsh|motherf|stfu|^kys|killyours|killurs|killmys|suicid|puta(s|madre|in)|mierda|pendej|cabron|chinga|culero|merde|salope|arschl|fotze|hurens|blyat|cyka';
  -- Harmless words that have one of those inside, or that people really use.
  fine constant text := 'essex|sussex|middlesex|unisex|sextant|sextet|sextupl|peacock|hancock|hitchcock|woodcock|babcock|shuttlecock|cockpit|cocktail|cockato|cockatiel|cockroach|cockerel|dickens|dickinson|dickson|cucumber|document|cumulus|cumulat|cumin|circum|vacuum|incumb|cumber|cumbia|cummings|cummins|ecumenic|magicum|cosmicum|musicum|succumb|scum|grape|drape|scrape|trapeze|crape|crepe|rapeseed|therapist|therapeu|swank|torpedo|raccoon|racoon|cocoon|tycoon|spicy|spice|spici|suspic|auspic|conspic|despic|hospic|pakistan|leafage|vandyke|nigeria|shenanigan|scunthorpe|shitake|shiitake|fukuoka|fukushima|fukui|phuket|jurassic|grass|glass|brass|class|compass|saltwater|smartwatch|stafford|badminton|downer|ecosystem|systematic';
  -- Bad only as a word of their own: "BigAss", "ass_man" or "ass99", but not "Class".
  words constant text := '^(semen|kys|ass|asses|azz|arse|anal|anus|tit|cum|cock|cuck|thot|hoe|hoes|hell|prick|boner|orgy|puta|puto|verga|joder|wtf|mf|mofo|negro|negr[oa]s|spics?|kikes?|heil|isis|69|homo|fap|bj|dong|schlong|pee|poop|crap|turd|mod|mods|sexy|virgin|kink|kinky|lewd|thicc|simp|gypsy|savage?rape)$';
  boss constant text := 'owner|admin|moderator|staff|official|system|someone|everyone';
  -- Bad pictures, stars instead of letters, links, and the worst words in some other languages.
  other constant text := '[卐卍࿕࿖࿗࿘🖕凸🍆💦]|╭ ?∩ ?╮|8 ?[=-]{2,} ?[d>)]|\( ?[.o•·] ?y ?[.o•·] ?\)|\( ?[.•·] ?\) ?\( ?[.•·] ?\)|f[*#%•●]+c?k|sh[*#%•●]+t|b[*#%•●]+tch|c[*#%•●]+nt|d[*#%•●]+ck|n[*#%•●]+g+[ea*#%•●]|p[*#%•●]+(ssy|rn|nis)|s[*#%•●]+x|f[*#%•●]+g|r[*#%•●]+pe|://|[a-z0-9]\.(com|net|org|gg|io|me|tv|ly|xyz)|'
    || 'хуй|хуе|пизд|бля|ебат|ебан|сука|пидор|мудак|傻逼|操你|肏|屄|尼哥|妈的|ちんこ|まんこ|チンコ|マンコ|セックス|死ね|씨발|시발|병신|새끼|شرموط|địt|đụ|lồn|cặc|đéo';
  sym constant text := '$@!|€¢£+×'; -- used as letters: s a i i e c l t x
  flat text := chat.plain(p); cased text := regexp_replace(normalize(p, NFKC), '([a-z])([A-Z])', '\1 \2', 'g');
  low text; parts text[]; one text; v text;
begin
  if not chat.name_shape(p) or lower(normalize(p, NFC)) ~ other or flat ~ other or regexp_replace(flat, '[^0-9]', '', 'g') ~ '^\d{7}' or flat ~ '\d{6}' then return false; end if;
  -- the words in it: split where a capital, a number or a symbol starts one
  cased := chat.plain(cased);
  parts := regexp_split_to_array(regexp_replace(cased, '([a-z])([0-9])|([0-9])([a-z])', '\1\3 \2\4', 'g'), '[^a-z0-9]+')
    || regexp_split_to_array(translate(cased, '013457' || sym, 'oieast' || 'saiieclt' || 'x'), '[^a-z]+');
  foreach one in array parts loop if one ~ words or regexp_replace(one, '(.)\1{2,}', '\1', 'g') ~ words then return false; end if; end loop;
  low := regexp_replace(regexp_replace(flat, '[^a-z0-9]', '', 'g'), fine, '.', 'g');
  if low ~ '[a-z][^0-9]*[a-z][0-9]{2,}$' and length(regexp_replace(low, '[^a-z]', '', 'g')) > 5 then low := regexp_replace(low, '[0-9]+$', ''); end if; -- the number after a name is only a number
  foreach v in array array[low, regexp_replace(regexp_replace(translate(regexp_replace(flat, '([a-z]{4})[0-9]+$', '\1'), '013457' || sym, 'oieast' || 'saiieclt' || 'x'), '[^a-z]', '', 'g'), fine, '.', 'g'), case when p ~ '[ʞɔɟǝɐɥɹʇʍʎᴉɯƃ]' then translate(reverse(low), 'n', 'u') else '' end, translate(low, '013456789', 'oieasgtbg'), translate(low, '013456789', 'oleasgtbg'), regexp_replace(low, '[0-9]', '', 'g'), translate(low, '013457l|', 'oieasti')] loop
    foreach one in array array[v, regexp_replace(v, '([a-z])\1{2,}', '\1', 'g'), regexp_replace(v, '([a-z])\1{2,}', '\1\1', 'g')] loop
      if one ~ bad or one ~ boss then return false; end if;
    end loop;
  end loop;
  return true;
end $$;

-- Two names that look the same can't both exist: SaltyTurnip295 and ★Salty_Turnip295★, or Bill and Bi1l.
create function chat.looks(p text) returns text language sql immutable set search_path = '' as $$
  select translate(case when length(a) >= 4 then a else replace(chat.plain(p), ' ', '') end, '01i5', 'olls') from (select regexp_replace(chat.plain(p), '[^a-z0-9]', '', 'g') a) x $$;
alter table chat.users drop constraint users_name_check, add constraint users_name_check check (char_length(name) between 2 and 20), add column renamed timestamptz;
create unique index users_name_looks on chat.users (chat.looks(name));

select chat.patch('public.chat_join', '    s := encode(', $b$    if not chat.name_fine(p_name) then return '{"error":"bad"}'; end if;
    s := encode($b$);
select chat.patch('public.chat_join', 'on conflict (name) do nothing', 'on conflict do nothing');
select chat.patch('public.account_up', 'on conflict (name) do nothing', 'on conflict do nothing');
select chat.patch('public.account_up', $a$  if not chat.good_pass($a$, $b$  if not chat.name_fine(p_user) or not chat.name_fine(p_name) then return '{"error":"bad"}'; end if;
  if not chat.good_pass($b$);
select chat.patch('public.chat_power', $a$if r is null or r !~ '^[A-Z][a-z]{2,9}_?[A-Z][a-z]{2,9}[0-9]{2,3}$' or exists (select 1 from chat.users where name = r) then$a$,
  $b$if not chat.name_fine(r) or exists (select 1 from chat.users where chat.looks(name) = chat.looks(r) and id <> w.id) then$b$);

create function public.chat_name(p_secret text, p_name text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me chat.users := chat.me(p_secret); n text := btrim(p_name);
begin
  if me.id is null or me.banned then return '{"error":"denied"}'; end if;
  if not chat.name_shape(n) then return '{"error":"shape"}'; end if;
  if n = me.name then return jsonb_build_object('name', n); end if;
  if not chat.name_fine(n) or exists (select 1 from chat.state s, unnest(s.words) x where strpos(chat.looks(n), chat.looks(replace(x, ' ', ''))) > 0) then return '{"error":"bad"}'; end if;
  if me.renamed > now() - interval '10 minutes' and not me.owner then return jsonb_build_object('error', 'wait', 'until', chat.ms(me.renamed + interval '10 minutes')); end if;
  update chat.users set name = n, renamed = now() where id = me.id;
  insert into chat.actions (by_name, who, who_name, did, why) values (me.name, me.id, me.name, 'name', n);
  perform chat.tell(x, 'name', jsonb_build_object('u', me.id, 'n', n)) from unnest(array(select 'global' union select room from chat.messages where u = me.id)) x;
  return jsonb_build_object('name', n);
exception when unique_violation then return '{"error":"taken"}';
end $$;
revoke execute on all functions in schema chat from public, anon, authenticated;
revoke execute on function public.chat_name(text, text) from public, authenticated;
grant execute on function public.chat_name(text, text) to anon;
