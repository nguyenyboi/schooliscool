-- Accounts (js/account.js). Run after schema.sql.
-- Passwords are never stored: only a slow bcrypt hash of them, which can check a password but not give it back.
create table chat.accounts (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name ~ '^[A-Za-z0-9_]{3,16}$'),
  pass text not null,
  u uuid not null unique references chat.users on delete cascade, -- who they are in the chat
  data jsonb not null default '{}' check (octet_length(data::text) <= 250000), ver bigint not null default 1,
  fails int not null default 0, failed timestamptz,
  made timestamptz not null default now()
);
create unique index on chat.accounts (lower(name));
create table chat.sessions (token bytea primary key, a uuid not null references chat.accounts on delete cascade, made timestamptz not null default now(), seen timestamptz not null default now());
create index on chat.sessions (a);
alter table chat.accounts enable row level security; alter table chat.sessions enable row level security;

create function chat.lock(p text) returns text language sql volatile set search_path = '' as $$ select extensions.crypt(encode(chat.hash(p), 'hex'), extensions.gen_salt('bf', 10)) $$;
create function chat.fits(p text, h text) returns boolean language sql immutable set search_path = '' as $$ select extensions.crypt(encode(chat.hash(p), 'hex'), h) = h $$;
create function chat.good_pass(p text, p_user text) returns boolean language sql immutable set search_path = '' as $$
  select coalesce(char_length(p) between 8 and 100 and lower(p) <> lower(p_user) and p !~ '^(.)\1*$' and lower(p) not in ('password', 'password1', 'password123', '12345678', '123456789', '1234567890', 'qwertyui', 'qwerty123', 'iloveyou', 'abcd1234', '87654321', 'schooliscool'), false) $$;
create function chat.account(p_token text) returns chat.accounts language sql stable set search_path = '' as $$ select a.* from chat.accounts a join chat.sessions s on s.a = a.id where s.token = chat.hash(p_token) $$;
create function chat.session(p_a uuid) returns text language plpgsql set search_path = '' as $$
declare s text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  insert into chat.sessions (token, a) values (chat.hash(s), p_a);
  delete from chat.sessions where a = p_a and token not in (select token from chat.sessions where a = p_a order by seen desc limit 10);
  return s;
end $$;
-- How often one address did something in the last hour; true if it's too much. A whole school can share an address.
create function chat.too_many(p_what text, p_max int) returns boolean language plpgsql set search_path = '' as $$
declare addr bytea := chat.hash(p_what || (select salt::text from chat.state) || coalesce(split_part(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ',', 1), '?'));
begin
  if (select count(*) from chat.joins j where j.ip = addr and j.at > now() - interval '1 hour') >= p_max then return true; end if;
  insert into chat.joins (ip) values (addr); return false;
end $$;

-- Being signed in counts as being that person in the chat, on any device.
create or replace function chat.me(p_secret text) returns chat.users language sql stable set search_path = '' as $$
  select * from chat.users where secret = chat.hash(p_secret) union all
  select w.* from chat.users w join chat.accounts a on a.u = w.id join chat.sessions s on s.a = a.id where s.token = chat.hash(p_secret) limit 1 $$;
create or replace function chat.tidy() returns void language sql set search_path = '' as $$
  delete from chat.messages where at < now() - interval '1 day';
  delete from chat.joins where at < now() - interval '1 hour';
  delete from chat.users w where seen < now() - interval '60 days' and not admin and not banned and not exists (select 1 from chat.accounts a where a.u = w.id);
  delete from chat.sessions where seen < now() - interval '90 days';
  delete from realtime.messages where topic like 'room:%' and inserted_at < (now() - interval '1 day')::timestamp;
$$;

-- Same as in schema.sql, except that it finds you through chat.me, so a signed-in session works too.
create or replace function public.chat_send(p_secret text, p_room text, p_text text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me chat.users; t text := btrim(regexp_replace(p_text, '\s+', ' ', 'g')); bare text; mid bigint; til timestamptz;
begin
  select * into me from chat.users where id = (chat.me(p_secret)).id for update; -- one message at a time per person, so the count can't be raced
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

-- ---- what the website may call ----
create function public.account_up(p_user text, p_pass text, p_secret text, p_name text, p_data jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare w chat.users; a chat.accounts;
begin
  if p_user is null or p_user !~ '^[A-Za-z0-9_]{3,16}$' then return '{"error":"user"}'; end if;
  if not chat.good_pass(p_pass, p_user) then return '{"error":"pass"}'; end if;
  if exists (select 1 from chat.accounts where lower(name) = lower(p_user)) then return '{"error":"taken"}'; end if;
  if chat.too_many('up', 60) then return '{"error":"busy"}'; end if;
  select * into w from chat.users where secret = chat.hash(p_secret); -- keep the chat name they already had on this device
  if w.id is null then insert into chat.users (secret, name) values (extensions.gen_random_bytes(32), p_name) on conflict (name) do nothing returning * into w;
  else update chat.users set secret = extensions.gen_random_bytes(32) where id = w.id; end if; -- from now on only signing in gets you in
  if w.id is null then return '{"error":"name"}'; end if;
  insert into chat.accounts (name, pass, u, data) values (p_user, chat.lock(p_pass), w.id, coalesce(p_data, '{}')) returning * into a;
  return jsonb_build_object('token', chat.session(a.id), 'user', a.name, 'ver', a.ver);
exception when unique_violation then return '{"error":"taken"}'; when check_violation then return '{"error":"data"}';
end $$;

create function public.account_in(p_user text, p_pass text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare a chat.accounts;
begin
  if chat.too_many('in', 300) then return '{"error":"busy"}'; end if;
  select * into a from chat.accounts where lower(name) = lower(p_user) for update;
  if a.id is null then perform chat.lock('x'); return '{"error":"wrong"}'; end if;
  -- ten wrong tries: that account can't be tried again for 5 minutes
  if a.fails >= 10 and a.failed > now() - interval '5 minutes' then return '{"error":"locked"}'; end if;
  if not coalesce(chat.fits(p_pass, a.pass), false) then
    update chat.accounts set fails = case when failed > now() - interval '5 minutes' then fails + 1 else 1 end, failed = now() where id = a.id; return '{"error":"wrong"}'; end if;
  update chat.accounts set fails = 0 where id = a.id;
  return jsonb_build_object('token', chat.session(a.id), 'user', a.name, 'ver', a.ver, 'data', a.data);
end $$;

create function public.account_out(p_token text, p_all boolean) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me chat.accounts := chat.account(p_token);
begin delete from chat.sessions s where s.token = chat.hash(p_token) or p_all and s.a = me.id; return '{}'; end $$;

create function public.account_pass(p_token text, p_old text, p_new text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me chat.accounts := chat.account(p_token); r jsonb;
begin
  if me.id is null then return '{"error":"denied"}'; end if;
  if not chat.good_pass(p_new, me.name) then return '{"error":"pass"}'; end if;
  r := public.account_in(me.name, p_old); if r ? 'error' then return r; end if;
  update chat.accounts set pass = chat.lock(p_new) where id = me.id;
  delete from chat.sessions where a = me.id and token <> chat.hash(p_token); -- everyone else is signed out
  return '{}';
end $$;

create function public.account_delete(p_token text, p_pass text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare a chat.accounts := chat.account(p_token); r jsonb;
begin
  if a.id is null then return '{"error":"denied"}'; end if;
  r := public.account_in(a.name, p_pass); if r ? 'error' then return r; end if;
  delete from chat.users where id = a.u; return '{}'; -- takes the account, its save and its messages along
end $$;

-- The save: scores, level, notes, settings. "ver" goes up with each change, so a device can tell it's behind.
create function public.account_load(p_token text, p_ver bigint) returns jsonb language plpgsql security definer set search_path = '' as $$
declare a chat.accounts := chat.account(p_token);
begin
  if a.id is null then return '{"error":"denied"}'; end if;
  update chat.sessions set seen = now() where token = chat.hash(p_token);
  return jsonb_build_object('user', a.name, 'ver', a.ver, 'data', case when a.ver > coalesce(p_ver, 0) then a.data end);
end $$;
create function public.account_save(p_token text, p_ver bigint, p_data jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare a chat.accounts := chat.account(p_token); v bigint;
begin
  if a.id is null then return '{"error":"denied"}'; end if;
  update chat.accounts set data = p_data, ver = ver + 1 where id = a.id and ver = p_ver returning ver into v;
  if v is null then return jsonb_build_object('error', 'behind'); end if;
  return jsonb_build_object('ver', v);
exception when check_violation or not_null_violation then return '{"error":"data"}';
end $$;

revoke execute on all functions in schema chat from public, anon, authenticated;
revoke execute on function public.account_up(text, text, text, text, jsonb), public.account_in(text, text), public.account_out(text, boolean), public.account_pass(text, text, text), public.account_delete(text, text), public.account_load(text, bigint), public.account_save(text, bigint, jsonb) from public, authenticated;
grant execute on function public.account_up(text, text, text, text, jsonb), public.account_in(text, text), public.account_out(text, boolean), public.account_pass(text, text, text), public.account_delete(text, text), public.account_load(text, bigint), public.account_save(text, bigint, jsonb) to anon;
