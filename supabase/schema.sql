-- The database behind the "Real people" chat (js/global.js). Run it once in a new Supabase project's SQL editor.
-- Visitors can't touch any table. All they can do is call the chat_* functions at the bottom, which check everything,
-- so changing the website's code on your own computer doesn't get you past the rules.
create extension if not exists pg_cron;
create schema chat;
revoke all on schema chat from public, anon, authenticated;

create table chat.users (
  id uuid primary key default gen_random_uuid(),      -- public: shown with each message, used for mute, report and ban
  secret bytea not null unique,                       -- hash of the password-like token kept in that person's browser
  name text not null unique check (name ~ '^[A-Z][a-z]{2,9}_?[A-Z][a-z]{2,9}[0-9]{2,3}$'),
  admin boolean not null default false,
  banned boolean not null default false,
  made timestamptz not null default now(),
  seen timestamptz not null default now(),
  win timestamptz, cnt int not null default 0,        -- messages sent in the current 5 seconds
  strikes int not null default 0, struck timestamptz  -- timeouts so far, and when the last one began
);
create table chat.messages (
  id bigint generated always as identity primary key,
  room text not null check (room = 'global' or room ~ '^[A-HJ-NP-Z2-9]{8}$'),
  u uuid not null references chat.users on delete cascade,
  t text not null check (char_length(t) between 1 and 300),
  at timestamptz not null default now()
);
create index on chat.messages (room, id desc);
create index on chat.messages (at);
create index on chat.messages (u);
create table chat.flags (m bigint references chat.messages on delete cascade, u uuid references chat.users on delete cascade, primary key (m, u));
create index on chat.flags (u);
-- A copy of what was reported, kept until the owner has looked at it.
create table chat.reports (m bigint primary key, room text not null, u uuid not null references chat.users on delete cascade, t text not null, at timestamptz not null default now());
create index on chat.reports (u);
create table chat.joins (ip bytea not null, at timestamptz not null default now()); -- hashed, deleted after an hour; limits how fast new people can be made
create index on chat.joins (ip, at);
create table chat.state (one boolean primary key default true check (one), closed boolean not null default false, salt uuid not null default gen_random_uuid());
insert into chat.state default values;
alter table chat.users enable row level security; alter table chat.messages enable row level security; alter table chat.flags enable row level security;
alter table chat.reports enable row level security; alter table chat.joins enable row level security; alter table chat.state enable row level security;

-- ---- helpers ----
create function chat.hash(p text) returns bytea language sql immutable set search_path = '' as $$ select sha256(convert_to(p, 'UTF8')) $$;
create function chat.me(p_secret text) returns chat.users language sql stable set search_path = '' as $$ select * from chat.users where secret = chat.hash(p_secret) $$;
-- 1 minute, then 5, 10, 15, 20...
create function chat.muted_until(s int, since timestamptz) returns timestamptz language sql immutable set search_path = '' as $$
  select case when s < 1 or since is null then null else since + make_interval(mins => case when s = 1 then 1 else (s - 1) * 5 end) end $$;
create function chat.ms(p timestamptz) returns bigint language sql immutable set search_path = '' as $$ select (extract(epoch from p) * 1000)::bigint $$;
create function chat.tell(p_room text, p_event text, p jsonb) returns void language sql set search_path = '' as $$ select realtime.send(p, p_event, 'room:' || p_room, true) $$;
create function chat.tidy() returns void language sql set search_path = '' as $$
  delete from chat.messages where at < now() - interval '1 day';
  delete from chat.joins where at < now() - interval '1 hour';
  delete from chat.users where seen < now() - interval '60 days' and not admin and not banned;
  delete from realtime.messages where topic like 'room:%' and inserted_at < (now() - interval '1 day')::timestamp;
$$;

-- ---- what the website may call ----
-- Come in. With a known secret you're the same person as before; otherwise you get a new one.
create function public.chat_join(p_secret text, p_name text) returns jsonb language plpgsql security definer set search_path = '' as $$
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
  return jsonb_build_object('secret', s, 'id', me.id, 'name', me.name, 'admin', me.admin, 'banned', me.banned, 'closed', st.closed, 'now', chat.ms(now()), 'until', chat.ms(chat.muted_until(me.strikes, me.struck)));
exception when check_violation then return '{"error":"name"}';
end $$;

create function public.chat_history(p_secret text, p_room text) returns jsonb language plpgsql security definer stable set search_path = '' as $$
declare me chat.users := chat.me(p_secret);
begin
  if me.id is null or me.banned then return '{"error":"denied"}'; end if;
  return jsonb_build_object('list', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'u', x.u, 'n', x.name, 't', x.t, 'at', chat.ms(x.at), 'f', x.f) order by x.id) from (
    select m.id, m.u, m.t, m.at, w.name, (select count(*) from chat.flags f where f.m = m.id) f from chat.messages m join chat.users w on w.id = m.u
    where m.room = p_room and m.at > now() - interval '1 day' order by m.id desc limit 100) x where me.admin or x.u = me.id or x.f < 3), '[]'));
end $$;

create function public.chat_send(p_secret text, p_room text, p_text text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me chat.users; t text := btrim(regexp_replace(p_text, '\s+', ' ', 'g')); bare text; mid bigint; til timestamptz;
begin
  select * into me from chat.users where secret = chat.hash(p_secret) for update; -- one message at a time per person, so the count can't be raced
  if me.id is null or me.banned then return '{"error":"denied"}'; end if;
  if (select closed from chat.state) and not me.admin then return '{"error":"closed"}'; end if;
  til := chat.muted_until(me.strikes, me.struck);
  if til > now() then return jsonb_build_object('error', 'fast', 'until', chat.ms(til)); end if;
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
  perform chat.tell(p_room, 'msg', jsonb_build_object('id', mid, 'u', me.id, 'n', me.name, 't', t, 'at', chat.ms(now()), 'f', 0));
  return jsonb_build_object('id', mid, 'until', chat.ms(til));
end $$;

create function public.chat_delete(p_secret text, p_id bigint) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me chat.users := chat.me(p_secret); r text;
begin
  if me.id is null or me.banned then return '{"error":"denied"}'; end if;
  delete from chat.messages where id = p_id and (u = me.id or me.admin) returning room into r;
  if r is null then return '{"error":"denied"}'; end if;
  perform chat.tell(r, 'del', jsonb_build_object('id', p_id)); return '{}';
end $$;

create function public.chat_report(p_secret text, p_id bigint) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me chat.users := chat.me(p_secret); m chat.messages; n int;
begin
  select * into m from chat.messages where id = p_id;
  if me.id is null or me.banned or m.id is null or m.u = me.id then return '{"error":"denied"}'; end if;
  insert into chat.flags values (m.id, me.id) on conflict do nothing;
  if not found then return '{}'; end if;
  insert into chat.reports (m, room, u, t) values (m.id, m.room, m.u, m.t) on conflict do nothing;
  select count(*) into n from chat.flags f where f.m = p_id;
  perform chat.tell(m.room, 'flag', jsonb_build_object('id', p_id, 'f', n)); return '{}'; -- three hide it for everyone
end $$;

-- For the owner: users.admin has to be true.
create function public.chat_admin(p_secret text, p_do text, p_arg text default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me chat.users := chat.me(p_secret);
begin
  if me.id is null or not me.admin then return '{"error":"denied"}'; end if;
  if p_do = 'ban' then
    update chat.users set banned = true where id = p_arg::uuid and not admin; if not found then return '{"error":"denied"}'; end if;
    perform chat.tell('global', 'ban', jsonb_build_object('u', p_arg));
  elsif p_do = 'pause' or p_do = 'open' then
    update chat.state set closed = (p_do = 'pause') where one; perform chat.tell('global', 'closed', jsonb_build_object('closed', p_do = 'pause'));
  elsif p_do = 'dismiss' then delete from chat.reports where m = p_arg::bigint;
  elsif p_do <> 'reports' then return '{"error":"denied"}'; end if;
  return jsonb_build_object('reports', coalesce((select jsonb_agg(jsonb_build_object('id', r.m, 'room', r.room, 'u', r.u, 'n', w.name, 't', r.t) order by r.m) from chat.reports r join chat.users w on w.id = r.u), '[]'));
end $$;

-- Only the website's visitors (anon) may call them, and nothing else.
revoke execute on all functions in schema chat from public, anon, authenticated;
revoke execute on function public.chat_join(text, text), public.chat_history(text, text), public.chat_send(text, text, text), public.chat_delete(text, bigint), public.chat_report(text, bigint), public.chat_admin(text, text, text) from public, authenticated;
grant execute on function public.chat_join(text, text), public.chat_history(text, text), public.chat_send(text, text, text), public.chat_delete(text, bigint), public.chat_report(text, bigint), public.chat_admin(text, text, text) to anon;

-- Live updates: visitors may listen to a room they know the name of and be counted as online, but only the database can send messages.
create policy "listen to a chat room" on realtime.messages for select to anon using ((select realtime.topic()) like 'room:%' and extension in ('broadcast', 'presence'));
create policy "be counted as online" on realtime.messages for insert to anon with check ((select realtime.topic()) like 'room:%' and extension = 'presence');

select cron.schedule('chat-tidy', '7 * * * *', 'select chat.tidy()');
