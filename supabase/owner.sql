-- Owner powers (js/powers.js, js/gate.js). Run after accounts.sql.
-- Moderators (admin) can ban and mute. Only the owner can also kick people off the website, bring them back, and pick moderators.
alter table chat.users add column owner boolean not null default false, add column kicked boolean not null default false, add column muted timestamptz, add column why text;
create table chat.actions (
  id bigint generated always as identity primary key, at timestamptz not null default now(),
  by_name text not null, who uuid, who_name text, did text not null, mins int, why text -- names are copied, so this outlives the people in it
);
alter table chat.actions enable row level security;

create function chat.role(w chat.users) returns text language sql immutable set search_path = '' as $$ select case when w.owner then 'owner' when w.admin then 'mod' end $$;
create function chat.quiet(w chat.users) returns timestamptz language sql immutable set search_path = '' as $$ select greatest(w.muted, chat.muted_until(w.strikes, w.struck)) $$; -- whichever mute is longer
create or replace function chat.tidy() returns void language sql set search_path = '' as $$
  delete from chat.messages where at < now() - interval '1 day';
  delete from chat.joins where at < now() - interval '1 hour';
  delete from chat.users w where seen < now() - interval '60 days' and not admin and not banned and not kicked and not exists (select 1 from chat.accounts a where a.u = w.id);
  delete from chat.sessions where seen < now() - interval '90 days';
  delete from realtime.messages where topic like 'room:%' and inserted_at < (now() - interval '1 day')::timestamp;
$$;

-- What the site needs to know about you: are you kicked, banned or muted, and what's your role.
create function public.chat_look(p_secret text) returns jsonb language plpgsql security definer stable set search_path = '' as $$
declare me chat.users := chat.me(p_secret);
begin
  if me.id is null then return '{"known":false}'; end if;
  return jsonb_build_object('known', true, 'kicked', me.kicked, 'banned', me.banned, 'why', case when me.banned or me.kicked then me.why end, 'role', chat.role(me),
    'until', chat.ms(chat.quiet(me)), 'by', coalesce(me.muted > now(), false), 'now', chat.ms(now()));
end $$;

create function public.chat_power(p_secret text, p_do text, p_who uuid, p_min int default null, p_why text default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me chat.users := chat.me(p_secret); w chat.users; r text := nullif(left(btrim(p_why), 100), ''); m record; rooms text[];
begin
  if me.id is null or me.banned or not me.admin then return '{"error":"denied"}'; end if;
  select * into w from chat.users where id = p_who for update;
  if w.id is null or w.id = me.id or w.owner or (w.admin or w.kicked or p_do in ('kick', 'back', 'mod', 'unmod')) and not me.owner then return '{"error":"denied"}'; end if;
  rooms := array(select 'global' union select room from chat.messages where u = w.id); -- where they might be right now
  if p_do = 'ban' and not w.banned then update chat.users set banned = true, admin = false, why = r where id = w.id;
  elsif p_do = 'unban' and w.banned and not w.kicked then update chat.users set banned = false, why = null where id = w.id;
  elsif p_do = 'kick' and not w.kicked then update chat.users set kicked = true, banned = true, admin = false, why = r where id = w.id;
  elsif p_do = 'back' and w.kicked then update chat.users set kicked = false, banned = false, why = null where id = w.id;
  elsif p_do = 'mute' and p_min between 1 and 43200 then update chat.users set muted = now() + make_interval(mins => p_min) where id = w.id;
  elsif p_do = 'unmute' and chat.quiet(w) > now() then update chat.users set muted = null, strikes = 0, struck = null, win = null, cnt = 0 where id = w.id;
  elsif p_do = 'mod' and not w.admin and not w.banned then update chat.users set admin = true where id = w.id;
  elsif p_do = 'unmod' and w.admin then update chat.users set admin = false where id = w.id;
  elsif p_do = 'clear' then for m in delete from chat.messages where u = w.id returning id, room loop perform chat.tell(m.room, 'del', jsonb_build_object('id', m.id)); end loop;
  else return '{"error":"already"}'; end if;
  insert into chat.actions (by_name, who, who_name, did, mins, why) values (me.name, w.id, w.name, p_do, case when p_do = 'mute' then p_min end, r);
  perform chat.tell(x, 'you', jsonb_build_object('u', w.id)) from unnest(rooms) x; -- their page looks up what changed
  return '{}';
end $$;

create function public.chat_people(p_secret text, p_find text default '', p_only text default '') returns jsonb language plpgsql security definer stable set search_path = '' as $$
declare me chat.users := chat.me(p_secret);
begin
  if me.id is null or me.banned or not me.admin then return '{"error":"denied"}'; end if;
  return jsonb_build_object('now', chat.ms(now()), 'list', coalesce((select jsonb_agg(x.j order by x.seen desc) from (
    select w.seen, jsonb_build_object('u', w.id, 'n', w.name, 'role', chat.role(w), 'banned', w.banned, 'kicked', w.kicked, 'why', w.why, 'until', chat.ms(chat.quiet(w)), 'seen', chat.ms(w.seen), 'account', case when me.owner then a.name end) j
    from chat.users w left join chat.accounts a on a.u = w.id
    where (coalesce(p_find, '') = '' or strpos(lower(w.name), lower(p_find)) > 0 or me.owner and strpos(lower(a.name), lower(p_find)) > 0)
      and case p_only when 'banned' then w.banned or w.kicked when 'muted' then chat.quiet(w) > now() when 'mods' then w.admin else true end
    order by w.seen desc limit 60) x), '[]'));
end $$;

create function public.chat_log(p_secret text, p_before bigint default null, p_bans boolean default false) returns jsonb language plpgsql security definer stable set search_path = '' as $$
declare me chat.users := chat.me(p_secret);
begin
  if me.id is null or me.banned or not me.admin then return '{"error":"denied"}'; end if;
  return jsonb_build_object('list', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'at', chat.ms(x.at), 'by', x.by_name, 'n', x.who_name, 'did', x.did, 'mins', x.mins, 'why', x.why) order by x.id desc) from (
    select * from chat.actions where (p_before is null or id < p_before) and (not p_bans or did in ('ban', 'unban', 'kick', 'back')) order by id desc limit 50) x), '[]'));
end $$;

-- The functions from before, now knowing about roles, the owner's mutes and kicks.
create or replace function public.chat_join(p_secret text, p_name text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me chat.users; s text; addr bytea; st chat.state;
begin
  select * into st from chat.state;
  me := chat.me(p_secret);
  if me.id is null then
    addr := chat.hash(st.salt::text || coalesce(split_part(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ',', 1), '?'));
    if (select count(*) from chat.joins j where j.ip = addr and j.at > now() - interval '1 hour') >= 200 then return '{"error":"busy"}'; end if; -- a whole school can share one address
    insert into chat.joins (ip) values (addr);
    s := encode(extensions.gen_random_bytes(32), 'hex');
    insert into chat.users (secret, name) values (chat.hash(s), p_name) on conflict (name) do nothing returning * into me;
    if me.id is null then return '{"error":"name"}'; end if;
  else update chat.users set seen = now() where id = me.id; end if;
  return jsonb_build_object('secret', s, 'id', me.id, 'name', me.name, 'admin', me.admin, 'banned', me.banned, 'closed', st.closed, 'now', chat.ms(now()), 'until', chat.ms(chat.quiet(me)), 'by', coalesce(me.muted > now(), false), 'role', chat.role(me), 'why', case when me.banned then me.why end);
exception when check_violation then return '{"error":"name"}';
end $$;

create or replace function public.chat_history(p_secret text, p_room text) returns jsonb language plpgsql security definer stable set search_path = '' as $$
declare me chat.users := chat.me(p_secret);
begin
  if me.id is null or me.banned then return '{"error":"denied"}'; end if;
  return jsonb_build_object('list', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'u', x.u, 'n', x.name, 't', x.t, 'at', chat.ms(x.at), 'f', x.f, 'r', x.r) order by x.id) from (
    select m.id, m.u, m.t, m.at, w.name, chat.role(w) r, (select count(*) from chat.flags f where f.m = m.id) f from chat.messages m join chat.users w on w.id = m.u
    where m.room = p_room and m.at > now() - interval '1 day' order by m.id desc limit 100) x where me.admin or x.u = me.id or x.f < 3), '[]'));
end $$;

create or replace function public.chat_send(p_secret text, p_room text, p_text text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me chat.users; t text := btrim(regexp_replace(p_text, '\s+', ' ', 'g')); bare text; mid bigint; til timestamptz;
begin
  select * into me from chat.users where id = (chat.me(p_secret)).id for update; -- one message at a time per person, so the count can't be raced
  if me.id is null or me.banned then return '{"error":"denied"}'; end if;
  if (select closed from chat.state) and not me.admin then return '{"error":"closed"}'; end if;
  til := chat.quiet(me);
  if til > now() then return jsonb_build_object('error', 'fast', 'until', chat.ms(til), 'by', coalesce(me.muted > now(), false)); end if;
  bare := regexp_replace(t, '(https?://|www\.)\S+', ' ', 'gi'); -- numbers inside a link are fine
  if t is null or char_length(t) not between 1 and 300 or not coalesce(p_room = 'global' or p_room ~ '^[A-HJ-NP-Z2-9]{8}$', false)
    or t ~* '(nigg|fagg|porn|rapist|\mkys\M|\mk y s\M)' or bare ~ '(\d[ ().-]{0,2}){7,}' or bare ~* '[a-z0-9]@[a-z0-9]' then return '{"error":"text"}'; end if;
  if me.win > now() - interval '5 seconds' then me.cnt := me.cnt + 1; else me.win := now(); me.cnt := 1; end if;
  til := null;
  if me.cnt >= 6 then -- way too fast: this one still goes out, then it's a timeout. Starts over a day after the last one.
    me.strikes := case when me.struck > now() - interval '1 day' then me.strikes + 1 else 1 end; me.struck := now(); me.cnt := 0; me.win := null;
    til := chat.muted_until(me.strikes, me.struck);
  end if;
  update chat.users set win = me.win, cnt = me.cnt, strikes = me.strikes, struck = me.struck, seen = now() where id = me.id;
  insert into chat.messages (room, u, t) values (p_room, me.id, t) returning id into mid;
  perform chat.tell(p_room, 'msg', jsonb_build_object('id', mid, 'u', me.id, 'n', me.name, 't', t, 'at', chat.ms(now()), 'f', 0, 'r', chat.role(me)));
  return jsonb_build_object('id', mid, 'until', chat.ms(til));
end $$;

create or replace function public.chat_admin(p_secret text, p_do text, p_arg text default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me chat.users := chat.me(p_secret); r jsonb;
begin
  if me.id is null or me.banned or not me.admin then return '{"error":"denied"}'; end if;
  if p_do = 'ban' then
    r := public.chat_power(p_secret, 'ban', p_arg::uuid); if r ? 'error' then return r; end if;
  elsif p_do = 'pause' or p_do = 'open' then
    insert into chat.actions (by_name, did) values (me.name, p_do);
    update chat.state set closed = (p_do = 'pause') where one; perform chat.tell('global', 'closed', jsonb_build_object('closed', p_do = 'pause'));
  elsif p_do = 'dismiss' then delete from chat.reports where m = p_arg::bigint;
  elsif p_do <> 'reports' then return '{"error":"denied"}'; end if;
  return jsonb_build_object('reports', coalesce((select jsonb_agg(jsonb_build_object('id', p.m, 'room', p.room, 'u', p.u, 'n', w.name, 't', p.t) order by p.m) from chat.reports p join chat.users w on w.id = p.u), '[]'));
end $$;

create or replace function public.account_in(p_user text, p_pass text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare a chat.accounts;
begin
  if chat.too_many('in', 300) then return '{"error":"busy"}'; end if;
  select * into a from chat.accounts where lower(name) = lower(p_user) for update;
  if a.id is null then perform chat.lock('x'); return '{"error":"wrong"}'; end if;
  -- ten wrong tries: that account can't be tried again for 5 minutes
  if a.fails >= 10 and a.failed > now() - interval '5 minutes' then return '{"error":"locked"}'; end if;
  if not coalesce(chat.fits(p_pass, a.pass), false) then
    update chat.accounts set fails = case when failed > now() - interval '5 minutes' then fails + 1 else 1 end, failed = now() where id = a.id; return '{"error":"wrong"}'; end if;
  if (select kicked from chat.users where id = a.u) then return '{"error":"kicked"}'; end if;
  update chat.accounts set fails = 0 where id = a.id;
  return jsonb_build_object('token', chat.session(a.id), 'user', a.name, 'ver', a.ver, 'data', a.data);
end $$;

create or replace function public.account_up(p_user text, p_pass text, p_secret text, p_name text, p_data jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare w chat.users; a chat.accounts;
begin
  if p_user is null or p_user !~ '^[A-Za-z0-9_]{3,16}$' then return '{"error":"user"}'; end if;
  if not chat.good_pass(p_pass, p_user) then return '{"error":"pass"}'; end if;
  if exists (select 1 from chat.accounts where lower(name) = lower(p_user)) then return '{"error":"taken"}'; end if;
  if chat.too_many('up', 60) then return '{"error":"busy"}'; end if;
  select * into w from chat.users where secret = chat.hash(p_secret); -- keep the chat name they already had on this device
  if w.kicked then return '{"error":"kicked"}'; end if;
  if w.id is null then insert into chat.users (secret, name) values (extensions.gen_random_bytes(32), p_name) on conflict (name) do nothing returning * into w;
  else update chat.users set secret = extensions.gen_random_bytes(32) where id = w.id; end if; -- from now on only signing in gets you in
  if w.id is null then return '{"error":"name"}'; end if;
  insert into chat.accounts (name, pass, u, data) values (p_user, chat.lock(p_pass), w.id, coalesce(p_data, '{}')) returning * into a;
  return jsonb_build_object('token', chat.session(a.id), 'user', a.name, 'ver', a.ver);
exception when unique_violation then return '{"error":"taken"}'; when check_violation then return '{"error":"data"}';
end $$;

revoke execute on all functions in schema chat from public, anon, authenticated;
revoke execute on function public.chat_look(text), public.chat_power(text, text, uuid, int, text), public.chat_people(text, text, text), public.chat_log(text, bigint, boolean) from public, authenticated;
grant execute on function public.chat_look(text), public.chat_power(text, text, uuid, int, text), public.chat_people(text, text, text), public.chat_log(text, bigint, boolean) to anon;
