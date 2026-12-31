-- Replies and reactions in the "Real people" chat. Run after refresh.sql.
alter table chat.messages add column re bigint references chat.messages on delete set null;
create index on chat.messages (re);
create table chat.reacts (m bigint not null references chat.messages on delete cascade, u uuid not null references chat.users on delete cascade, e text not null check (e in ('👍', '❤️', '😂', '😮', '😢', '🔥')), primary key (m, u, e));
create index on chat.reacts (u);
alter table chat.reacts enable row level security;
alter table chat.users add column rwin timestamptz, add column rcnt int not null default 0; -- reactions in the current 10 seconds

-- The message being answered, shortened. Nothing if it was reported away, so a reply can't bring a hidden message back.
create function chat.quoted(p_re bigint) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', m.id, 'u', m.u, 'n', w.name, 't', left(m.t, 90)) from chat.messages m join chat.users w on w.id = m.u where m.id = p_re and (select count(*) from chat.flags f where f.m = m.id) < 3 $$;
create function chat.reacted(p_m bigint) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_object_agg(e, us) from (select e, jsonb_agg(u) us from chat.reacts where m = p_m group by e) x $$;

select chat.patch('public.chat_history', $a$'g', x.tag)$a$, $b$'g', x.tag, 'q', chat.quoted(x.re), 'e', chat.reacted(x.id))$b$);
select chat.patch('public.chat_history', 'select m.id, m.u, m.t,', 'select m.id, m.re, m.u, m.t,');

-- chat_send gets one more thing it can be given: the message it answers, which has to be in the same room. Pages that are still open from before don't send it.
do $do$
declare d text := pg_get_functiondef('public.chat_send(text, text, text)'::regprocedure); a text;
begin
  foreach a in array array['p_text text)', 'insert into chat.messages (room, u, t) values (p_room, me.id, t)', $q$'g', me.tag)$q$] loop if strpos(d, a) = 0 then raise exception 'chat_send has no "%"', a; end if; end loop;
  d := replace(d, 'p_text text)', 'p_text text, p_re bigint default null)');
  d := replace(d, 'insert into chat.messages (room, u, t) values (p_room, me.id, t)', 'insert into chat.messages (room, u, t, re) values (p_room, me.id, t, (select m.id from chat.messages m where m.id = p_re and m.room = p_room))');
  d := replace(d, $q$'g', me.tag)$q$, $q$'g', me.tag, 'q', (select chat.quoted(m.re) from chat.messages m where m.id = mid))$q$);
  drop function public.chat_send(text, text, text); execute d;
end $do$;

-- Adds a reaction, or takes it back. You need to know the room, so nobody can poke at private rooms by guessing numbers.
create function public.chat_react(p_secret text, p_room text, p_id bigint, p_e text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me chat.users; added boolean := true;
begin
  select * into me from chat.users where id = (chat.me(p_secret)).id for update;
  if me.id is null or me.banned or not exists (select 1 from chat.messages m where m.id = p_id and m.room = p_room) then return '{"error":"denied"}'; end if;
  if (select closed from chat.state) and not me.admin then return '{"error":"closed"}'; end if;
  if chat.quiet(me) > now() then return jsonb_build_object('error', 'fast', 'until', chat.ms(chat.quiet(me)), 'by', coalesce(me.muted > now(), false)); end if;
  if p_e is null or p_e not in ('👍', '❤️', '😂', '😮', '😢', '🔥') then return '{"error":"denied"}'; end if;
  if me.rwin > now() - interval '10 seconds' then me.rcnt := me.rcnt + 1; else me.rwin := now(); me.rcnt := 1; end if;
  if me.rcnt > 15 then return '{"error":"many"}'; end if; -- quietly ignored for a few seconds, no timeout
  update chat.users set rwin = me.rwin, rcnt = me.rcnt, seen = now() where id = me.id;
  delete from chat.reacts where m = p_id and u = me.id and e = p_e;
  if found then added := false; else insert into chat.reacts values (p_id, me.id, p_e); end if;
  perform chat.tell(p_room, 'react', jsonb_build_object('id', p_id, 'u', me.id, 'e', p_e, 'on', added)); return jsonb_build_object('on', added);
end $$;

revoke execute on function chat.quoted(bigint), chat.reacted(bigint) from public, anon, authenticated;
revoke execute on function public.chat_send(text, text, text, bigint), public.chat_react(text, text, bigint, text) from public, authenticated;
grant execute on function public.chat_send(text, text, text, bigint), public.chat_react(text, text, bigint, text) to anon;
