-- The No Gears WR: the best obby runs without a coil, next to the best runs of all. Everyone can have one recording of each kind. Run after party.sql.
alter table chat.runs add column gear boolean not null default true; -- runs from before this, and from pages that don't say, count as made with a coil
alter table chat.runs drop constraint runs_pkey, add primary key (o, u, gear);
drop function public.chat_run(text, int);
drop function public.chat_run_save(text, int, real, double precision, int[]);

create or replace function public.chat_runs(p_secret text) returns jsonb language plpgsql security definer stable set search_path = '' as $$ -- list: the three best of each obby. bare: the best without a coil. mine and mine0: yours
declare me chat.users := chat.me(p_secret);
begin
  if me.id is null or me.banned then return '{"error":"denied"}'; end if;
  return jsonb_build_object('mine', coalesce((select jsonb_object_agg(q.o, q.t) from (select r.o, min(r.t) t from chat.runs r where r.u = me.id group by r.o) q), '{}'),
    'mine0', coalesce((select jsonb_object_agg(r.o, r.t) from chat.runs r where r.u = me.id and not r.gear), '{}'),
    'list', coalesce((select jsonb_agg(jsonb_build_object('o', x.o, 'u', x.u, 'n', x.name, 't', x.t) order by x.o, x.t) from (
      select b.*, row_number() over (partition by b.o order by b.t, b.at) k from (select distinct on (r.o, r.u) r.o, r.u, r.t, r.at, w.name from chat.runs r join chat.users w on w.id = r.u where not w.banned order by r.o, r.u, r.t, r.at) b) x where x.k <= 3), '[]'),
    'bare', coalesce((select jsonb_agg(jsonb_build_object('o', x.o, 'u', x.u, 'n', x.name, 't', x.t) order by x.o) from (
      select distinct on (r.o) r.o, r.u, r.t, w.name from chat.runs r join chat.users w on w.id = r.u where not w.banned and not r.gear order by r.o, r.t, r.at) x), '[]'));
end $$;
create function public.chat_run(p_secret text, p_o int, p_bare boolean default false) returns jsonb language plpgsql security definer stable set search_path = '' as $$ -- the recording of the best one
declare me chat.users := chat.me(p_secret); r jsonb;
begin
  if me.id is null or me.banned then return '{"error":"denied"}'; end if;
  select jsonb_build_object('o', r0.o, 'u', w.id, 'n', w.name, 's', w.look, 't', r0.t, 't0', r0.t0, 'path', to_jsonb(r0.path)) into r from chat.runs r0 join chat.users w on w.id = r0.u where r0.o = p_o and not w.banned and not (coalesce(p_bare, false) and r0.gear) order by r0.t, r0.at limit 1;
  return coalesce(r, '{"error":"none"}');
end $$;
create function public.chat_run_save(p_secret text, p_o int, p_t real, p_t0 double precision, p_path int[], p_gear boolean default true) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me chat.users; g boolean := coalesce(p_gear, true);
begin
  select * into me from chat.users where id = (chat.me(p_secret)).id for update;
  if me.id is null or me.banned then return '{"error":"denied"}'; end if;
  if me.ran > now() - interval '3 seconds' then return '{"error":"wait"}'; end if;
  update chat.users set ran = now() where id = me.id;
  if p_o is null or p_o not between 0 and 2 or not coalesce(p_t0 between 0 and extract(epoch from now()) + 60, false) or not chat.run_fine(p_o, p_t, p_path) then return '{"error":"run"}'; end if;
  insert into chat.runs (o, u, t, t0, path, gear) values (p_o, me.id, p_t, p_t0, p_path, g) on conflict (o, u, gear) do update set t = excluded.t, t0 = excluded.t0, path = excluded.path, at = now() where excluded.t < chat.runs.t;
  delete from chat.runs r where r.o = p_o and r.gear = g and r.u not in (select b.u from chat.runs b where b.o = p_o and b.gear = g order by b.t, b.at limit 25); -- recordings are big, so only the best ones stay
  return '{}';
end $$;
revoke execute on function public.chat_run(text, int, boolean), public.chat_run_save(text, int, real, double precision, int[], boolean) from public, authenticated;
grant execute on function public.chat_run(text, int, boolean), public.chat_run_save(text, int, real, double precision, int[], boolean) to anon;
