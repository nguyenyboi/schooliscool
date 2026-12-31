-- The 2D world: the best obby runs with a recording anyone can watch, and trolls for moderators and the owner. Run after looks.sql.
create table chat.runs (
  o int not null check (o between 0 and 2), u uuid not null references chat.users on delete cascade, t real not null, t0 double precision not null, -- t0: when it started, so moving platforms can be put where they were
  path int[] not null, at timestamptz not null default now(), primary key (o, u)
);
create index runs_best on chat.runs (o, t);
alter table chat.runs enable row level security;
alter table chat.users add column ran timestamptz, add column trolled timestamptz;

-- Could someone have run this? path: x, y, x, y… 20 times a second. A big jump is only fine back to a place they had already been (that's dying).
create function chat.run_fine(p_o int, p_t real, p int[]) returns boolean language plpgsql immutable set search_path = '' as $$
declare n int := coalesce(cardinality(p), 0); gate int[] := (array[[2950, 2400], [6800, 2400], [7660, 2400]])[p_o + 1:p_o + 1][:]; fin int[] := (array[[1240, 1420, 230], [6750, 190, 190], [8780, 1150, 240]])[p_o + 1:p_o + 1][:]; i int; k int; ok boolean;
begin
  if p_t is null or p_t not between 4 and 600 or n % 2 <> 0 or n < 160 or n > 24100 or abs(n / 2 - p_t * 20) > 30 or array_position(p, null) is not null then return false; end if;
  if abs(p[1] - gate[1][1]) > 90 or abs(p[2] - gate[1][2]) > 160 then return false; end if;
  if p[n - 1] not between fin[1][1] - 40 and fin[1][1] + fin[1][3] + 40 or abs(p[n] - fin[1][2]) > 60 then return false; end if;
  for i in 2..n / 2 loop
    if p[2 * i - 1] not between 0 and 9600 or p[2 * i] not between -2000 and 3000 then return false; end if;
    if abs(p[2 * i - 1] - p[2 * i - 3]) > 130 or abs(p[2 * i] - p[2 * i - 2]) > 130 then
      ok := abs(p[2 * i - 1] - gate[1][1]) < 160 and abs(p[2 * i] - gate[1][2]) < 160; k := 1;
      while not ok and k < i loop ok := abs(p[2 * i - 1] - p[2 * k - 1]) < 170 and abs(p[2 * i] - p[2 * k]) < 170; k := k + 1; end loop;
      if not ok then return false; end if;
    end if;
  end loop;
  return true;
end $$;

create function public.chat_runs(p_secret text) returns jsonb language plpgsql security definer stable set search_path = '' as $$ -- the three best of each obby, and yours
declare me chat.users := chat.me(p_secret);
begin
  if me.id is null or me.banned then return '{"error":"denied"}'; end if;
  return jsonb_build_object('mine', coalesce((select jsonb_object_agg(r.o, r.t) from chat.runs r where r.u = me.id), '{}'), 'list', coalesce((select jsonb_agg(jsonb_build_object('o', x.o, 'u', x.u, 'n', x.name, 't', x.t) order by x.o, x.t) from (
    select r.o, r.u, r.t, w.name, row_number() over (partition by r.o order by r.t, r.at) k from chat.runs r join chat.users w on w.id = r.u where not w.banned) x where x.k <= 3), '[]'));
end $$;
create function public.chat_run(p_secret text, p_o int) returns jsonb language plpgsql security definer stable set search_path = '' as $$ -- the recording of the best one
declare me chat.users := chat.me(p_secret); r jsonb;
begin
  if me.id is null or me.banned then return '{"error":"denied"}'; end if;
  select jsonb_build_object('o', r0.o, 'u', w.id, 'n', w.name, 's', w.look, 't', r0.t, 't0', r0.t0, 'path', to_jsonb(r0.path)) into r from chat.runs r0 join chat.users w on w.id = r0.u where r0.o = p_o and not w.banned order by r0.t, r0.at limit 1;
  return coalesce(r, '{"error":"none"}');
end $$;
create function public.chat_run_save(p_secret text, p_o int, p_t real, p_t0 double precision, p_path int[]) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me chat.users;
begin
  select * into me from chat.users where id = (chat.me(p_secret)).id for update;
  if me.id is null or me.banned then return '{"error":"denied"}'; end if;
  if me.ran > now() - interval '3 seconds' then return '{"error":"wait"}'; end if;
  update chat.users set ran = now() where id = me.id;
  if p_o is null or p_o not between 0 and 2 or not coalesce(p_t0 between 0 and extract(epoch from now()) + 60, false) or not chat.run_fine(p_o, p_t, p_path) then return '{"error":"run"}'; end if;
  insert into chat.runs (o, u, t, t0, path) values (p_o, me.id, p_t, p_t0, p_path) on conflict (o, u) do update set t = excluded.t, t0 = excluded.t0, path = excluded.path, at = now() where excluded.t < chat.runs.t;
  delete from chat.runs r where r.o = p_o and r.u not in (select b.u from chat.runs b where b.o = p_o order by b.t, b.at limit 25); -- recordings are big, so only the best ones stay
  return '{}';
end $$;

-- Trolls: harmless jokes on someone in the world. Moderators can't troll each other or the owner. Only the owner can troll everyone at once.
create function public.chat_troll(p_secret text, p_do text, p_who uuid default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me chat.users; w chat.users;
begin
  select * into me from chat.users where id = (chat.me(p_secret)).id for update;
  if me.id is null or me.banned or not me.admin or p_do is null or p_do not in ('fling', 'spin', 'flip', 'swap', 'freeze', 'tiny', 'giant', 'chicken', 'fakeban') then return '{"error":"denied"}'; end if;
  if p_who is null then if not me.owner then return '{"error":"denied"}'; end if;
  else select * into w from chat.users where id = p_who; if w.id is null or (w.admin or w.owner) and not me.owner then return '{"error":"denied"}'; end if; end if;
  if me.trolled > now() - interval '1 second' then return '{"error":"wait"}'; end if;
  update chat.users set trolled = now() where id = me.id;
  perform chat.tell('global', 'world', jsonb_build_object('k', 'troll', 'd', p_do, 'who', p_who, 'u', me.id)); return '{}';
end $$;

revoke execute on all functions in schema chat from public, anon, authenticated;
revoke execute on function public.chat_runs(text), public.chat_run(text, int), public.chat_run_save(text, int, real, double precision, int[]), public.chat_troll(text, text, uuid) from public, authenticated;
grant execute on function public.chat_runs(text), public.chat_run(text, int), public.chat_run_save(text, int, real, double precision, int[]), public.chat_troll(text, text, uuid) to anon;
