-- The 2D world everyone can be teleported to, music for everyone, and more effects. Run after powers.sql.
alter table chat.state add column world_id bigint not null default 0, add column world_until timestamptz, add column mode text not null default 'normal',
  add column song bigint, add column song_at timestamptz, add column song_loop boolean not null default false;
create table chat.songs (id bigint generated always as identity primary key, path text not null unique, name text not null, made timestamptz not null default now(), ready boolean not null default false, gone boolean not null default false);
alter table chat.songs enable row level security;

create or replace function chat.site() returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('now', chat.ms(now()), 'slow', s.slow, 'pin', s.pin,
    'notice', case when s.notice is not null and (s.notice_until is null or s.notice_until > now()) then jsonb_build_object('id', s.notice_id, 't', s.notice) end,
    'world', case when s.world_until > now() then jsonb_build_object('id', s.world_id, 'until', chat.ms(s.world_until), 'mode', s.mode) end,
    'song', (select jsonb_build_object('path', g.path, 'name', g.name, 'at', chat.ms(s.song_at), 'loop', s.song_loop) from chat.songs g where g.id = s.song and g.ready and not g.gone)) from chat.state s $$;

-- Effects: rain of any emoji, or one of the named ones. Shout is big text on the screen. And the world's controls.
select chat.patch('public.chat_set', $a$r in ('confetti', 'hearts', 'stars', 'pizza') then$a$, $b$(r in ('shake', 'flip', 'rainbow') or char_length(r) <= 40 and r !~ '[[:alnum:]<>&]') then$b$);
select chat.patch('public.chat_set', $a$  elsif p_do <> 'get' then$a$, $b$  elsif p_do = 'shout' and r is not null then perform chat.tell('global', 'fx', jsonb_build_object('k', 'shout', 't', left(r, 80)));
  elsif p_do = 'tp' and p_min between 1 and 180 then update chat.state set world_id = world_id + 1, world_until = now() + make_interval(mins => p_min), mode = 'normal' where one;
  elsif p_do = 'untp' then update chat.state set world_until = null where one;
  elsif p_do = 'mode' and r in ('normal', 'moon', 'speed', 'tiny', 'giant', 'freeze') then update chat.state set mode = r where one;
  elsif p_do = 'bring' and r ~ '^\d{1,4},\d{1,4}$' or p_do = 'launch' then perform chat.tell('global', 'world', jsonb_build_object('k', p_do, 'at', r, 'u', me.id));
  elsif p_do <> 'get' then$b$);
select chat.patch('public.chat_set', $a$not in ('get', 'fx')$a$, $b$not in ('get', 'fx', 'bring', 'launch')$b$);
select chat.patch('public.chat_set', $a$in ('notice', 'pin', 'slow') then$a$, $b$in ('notice', 'pin', 'slow', 'tp', 'untp', 'mode') then$b$);

-- Where everyone is goes straight between players, so only numbers from it are used. Names come from here.
create function public.chat_who(p_secret text, p_ids uuid[]) returns jsonb language plpgsql security definer stable set search_path = '' as $$
begin
  if (chat.me(p_secret)).id is null or (chat.me(p_secret)).banned then return '{"error":"denied"}'; end if;
  return jsonb_build_object('list', coalesce((select jsonb_agg(jsonb_build_object('u', w.id, 'n', w.name, 'r', chat.role(w), 'g', w.tag)) from chat.users w where w.id = any (p_ids[1:200]) and not w.banned), '[]'));
end $$;
create function public.chat_world_open() returns boolean language sql security definer stable set search_path = '' as $$ select coalesce(world_until > now(), false) from chat.state $$;
create policy "see players in the world" on realtime.messages for select to anon using ((select realtime.topic()) = 'world:main' and extension in ('broadcast', 'presence') and (select public.chat_world_open()));
create policy "move in the world" on realtime.messages for insert to anon with check ((select realtime.topic()) = 'world:main' and extension in ('broadcast', 'presence') and (select public.chat_world_open()));

-- Music. The owner gets a random file name that can be uploaded to once, within 10 minutes.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('songs', 'songs', true, 10485760, array['audio/mpeg', 'audio/mp3']);
create function public.chat_song(p_secret text, p_do text, p_id bigint default null, p_name text default null, p_loop boolean default false) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me chat.users := chat.me(p_secret); g chat.songs; n text := left(coalesce(nullif(btrim(p_name), ''), 'Song'), 60);
begin
  if me.id is null or me.banned or not me.owner then return '{"error":"denied"}'; end if;
  if p_do = 'add' then
    delete from chat.songs s where not s.ready and s.made < now() - interval '15 minutes' and not exists (select 1 from storage.objects o where o.bucket_id = 'songs' and o.name = s.path);
    if (select count(*) from chat.songs) >= 20 then return '{"error":"full"}'; end if;
    insert into chat.songs (path, name) values (encode(extensions.gen_random_bytes(20), 'hex') || '.mp3', n) returning * into g;
  elsif p_do in ('ready', 'play', 'drop', 'dropped') then
    select * into g from chat.songs where id = p_id; if g.id is null then return '{"error":"denied"}'; end if;
    if p_do = 'ready' then update chat.songs set ready = exists (select 1 from storage.objects o where o.bucket_id = 'songs' and o.name = g.path) where id = g.id;
    elsif p_do = 'play' then
      update chat.state set song = g.id, song_at = now() + interval '2 seconds', song_loop = coalesce(p_loop, false) where one; insert into chat.actions (by_name, did, why) values (me.name, 'song', g.name);
    elsif p_do = 'drop' then update chat.songs set gone = true where id = g.id; update chat.state set song = null where song = g.id;
    else delete from chat.songs where id = g.id and gone and not exists (select 1 from storage.objects o where o.bucket_id = 'songs' and o.name = g.path); end if;
  elsif p_do = 'stop' then update chat.state set song = null where one;
  elsif p_do <> 'list' then return '{"error":"denied"}'; end if;
  if p_do in ('play', 'stop', 'drop') then perform chat.tell('global', 'site', '{}'); end if;
  return jsonb_build_object('id', g.id, 'path', g.path, 'playing', (select song from chat.state), 'songs', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'path', s.path, 'gone', s.gone) order by s.id) from chat.songs s where s.ready or s.gone), '[]'));
end $$;
create function public.chat_song_ok(p_path text, p_for text) returns boolean language sql security definer stable set search_path = '' as $$
  select exists (select 1 from chat.songs where path = p_path and case p_for when 'add' then not ready and not gone and made > now() - interval '10 minutes' else gone end) $$;
create policy "upload a song the owner asked for" on storage.objects for insert to anon with check (bucket_id = 'songs' and public.chat_song_ok(name, 'add'));
create policy "see a song the owner deleted" on storage.objects for select to anon using (bucket_id = 'songs' and public.chat_song_ok(name, 'drop'));
create policy "delete a song the owner deleted" on storage.objects for delete to anon using (bucket_id = 'songs' and public.chat_song_ok(name, 'drop'));

revoke execute on all functions in schema chat from public, anon, authenticated;
revoke execute on function public.chat_who(text, uuid[]), public.chat_world_open(), public.chat_song(text, text, bigint, text, boolean), public.chat_song_ok(text, text) from public, authenticated;
grant execute on function public.chat_who(text, uuid[]), public.chat_world_open(), public.chat_song(text, text, bigint, text, boolean), public.chat_song_ok(text, text) to anon;
