-- More owner powers. Run after owner.sql. It changes some functions from before in place; chat.patch stops if one doesn't look as expected.
alter table chat.users add column lift timestamptz, add column tag text, add column warn text, add column last timestamptz;
alter table chat.state add column slow int not null default 0, add column words text[] not null default '{}', add column pin text, add column notice text, add column notice_id bigint not null default 0, add column notice_until timestamptz;

create function chat.patch(f text, a text, b text) returns void language plpgsql set search_path = '' as $$
declare d text := pg_get_functiondef(f::regproc);
begin if strpos(d, a) = 0 then raise exception '% has no "%"', f, a; end if; execute replace(d, a, b); end $$;

-- What everyone may know: the announcement, slow mode and the pinned message.
create function chat.site() returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('slow', slow, 'pin', pin, 'notice', case when notice is not null and (notice_until is null or notice_until > now()) then jsonb_build_object('id', notice_id, 't', notice) end) from chat.state $$;
select chat.patch('public.chat_look', $a$return '{"known":false}'$a$, $b$return '{"known":false}'::jsonb || chat.site()$b$);
select chat.patch('public.chat_look', $a$'now', chat.ms(now()))$a$, $b$'now', chat.ms(now()), 'name', me.name, 'tag', me.tag, 'warn', me.warn) || chat.site()$b$);

-- People: bans and kicks can end by themselves, plus warnings, tags and new names.
select chat.patch('public.chat_power', 'or w.id = me.id or w.owner or', $b$or (w.id = me.id or w.owner) and not (w.id = me.id and me.owner and p_do in ('tag', 'rename')) or$b$);
select chat.patch('public.chat_power', $a$'mod', 'unmod')$a$, $b$'mod', 'unmod', 'tag', 'rename')$b$);
select chat.patch('public.chat_power', '  rooms := array(', $b$  if p_min not between 1 and 43200 then return '{"error":"denied"}'; end if;
  rooms := array($b$);
select chat.patch('public.chat_power', 'banned = true, admin = false, why = r', 'banned = true, admin = false, why = r, lift = now() + make_interval(mins => p_min)');
select chat.patch('public.chat_power', 'banned = false, why = null', 'banned = false, why = null, lift = null');
select chat.patch('public.chat_power', $a$case when p_do = 'mute' then p_min end$a$, 'p_min');
select chat.patch('public.chat_power', $a$  else return '{"error":"already"}'$a$, $b$  elsif p_do = 'warn' and r is not null then update chat.users set warn = r where id = w.id;
  elsif p_do = 'tag' then
    if r !~ '^[A-Za-z0-9 ]{1,12}$' or r ~* '(owner|admin|^mod|staff)' then return '{"error":"tag"}'; end if;
    update chat.users set tag = r where id = w.id;
  elsif p_do = 'rename' then
    if r is null or r !~ '^[A-Z][a-z]{2,9}_?[A-Z][a-z]{2,9}[0-9]{2,3}$' or exists (select 1 from chat.users where name = r) then return '{"error":"name"}'; end if;
    update chat.users set name = r where id = w.id;
  else return '{"error":"already"}'$b$);
select chat.patch('public.chat_people', $a$'why', w.why,$a$, $b$'why', w.why, 'tag', w.tag, 'lift', chat.ms(w.lift),$b$);
create function public.chat_ok(p_secret text) returns jsonb language plpgsql security definer set search_path = '' as $$ -- "I read the warning"
begin update chat.users set warn = null where id = (chat.me(p_secret)).id; return '{}'; end $$;
create function chat.lift() returns void language plpgsql set search_path = '' as $$
declare w record;
begin
  for w in update chat.users set kicked = false, banned = false, why = null, lift = null where lift < now() and (banned or kicked) returning id, name loop
    insert into chat.actions (by_name, who, who_name, did) values ('the timer', w.id, w.name, 'unban'); perform chat.tell('global', 'you', jsonb_build_object('u', w.id));
  end loop;
end $$;
select cron.schedule('chat-lift', '* * * * *', 'select chat.lift()');

-- Messages: tags, slow mode and the owner's blocked words. Moderators and the owner aren't slowed down.
select chat.patch('public.chat_history', $a$'r', x.r)$a$, $b$'r', x.r, 'g', x.tag)$b$);
select chat.patch('public.chat_history', 'w.name, chat.role(w) r,', 'w.name, w.tag, chat.role(w) r,');
select chat.patch('public.chat_send', $a$'r', chat.role(me))$a$, $b$'r', chat.role(me), 'g', me.tag)$b$);
select chat.patch('public.chat_send', '  bare := ', $b$  til := me.last + make_interval(secs => (select slow from chat.state));
  if til > now() and not me.admin then return jsonb_build_object('error', 'slow', 'until', chat.ms(til)); end if;
  bare := $b$);
select chat.patch('public.chat_send', $a$bare ~* '[a-z0-9]@[a-z0-9]' then$a$, $b$bare ~* '[a-z0-9]@[a-z0-9]'
    or exists (select 1 from chat.state s, unnest(s.words) x where t ~* ('\m' || x || '\M')) then$b$);
select chat.patch('public.chat_send', 'struck = me.struck, seen = now()', 'struck = me.struck, seen = now(), last = now()');

-- Things that affect everyone. Owner only.
create function public.chat_set(p_secret text, p_do text, p_arg text default null, p_min int default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me chat.users := chat.me(p_secret); r text := nullif(btrim(regexp_replace(p_arg, '\s+', ' ', 'g')), '');
begin
  if me.id is null or me.banned or not me.owner then return '{"error":"denied"}'; end if;
  if p_do = 'notice' then update chat.state set notice = left(r, 200), notice_id = notice_id + 1, notice_until = now() + make_interval(mins => p_min) where one;
  elsif p_do = 'pin' then update chat.state set pin = left(r, 200) where one;
  elsif p_do = 'slow' and r ~ '^\d{1,3}$' then update chat.state set slow = r::int where one;
  elsif p_do = 'word' then
    r := lower(r); if r is null or r !~ '^[a-z0-9 ]{2,20}$' or (select cardinality(words) from chat.state) >= 100 then return '{"error":"word"}'; end if;
    update chat.state set words = array(select distinct x from unnest(words || r) x order by x) where one;
  elsif p_do = 'unword' then update chat.state set words = array_remove(words, r) where one;
  elsif p_do = 'wipe' then delete from chat.messages where room = 'global'; perform chat.tell('global', 'wipe', '{}');
  elsif p_do = 'fx' and r in ('confetti', 'hearts', 'stars', 'pizza') then perform chat.tell('global', 'fx', jsonb_build_object('k', r));
  elsif p_do <> 'get' then return '{"error":"denied"}'; end if;
  if p_do not in ('get', 'fx') then insert into chat.actions (by_name, did, mins, why) values (me.name, p_do, p_min, left(r, 200)); end if;
  if p_do in ('notice', 'pin', 'slow') then perform chat.tell('global', 'site', '{}'); end if;
  return (select chat.site() || jsonb_build_object('words', words, 'closed', closed) from chat.state) || jsonb_build_object(
    'people', (select count(*) from chat.users), 'today', (select count(*) from chat.users where seen > now() - interval '1 day'), 'accounts', (select count(*) from chat.accounts),
    'messages', (select count(*) from chat.messages), 'banned', (select count(*) from chat.users where banned));
end $$;

revoke execute on all functions in schema chat from public, anon, authenticated;
revoke execute on function public.chat_ok(text), public.chat_set(text, text, text, int) from public, authenticated;
grant execute on function public.chat_ok(text), public.chat_set(text, text, text, int) to anon;
