-- How people look in the chat: a style for their tag, a color for their name and a picture. Run after tags.sql.
-- Everything is picked from a list, so nothing needs filtering. The same lists are in js/looks.js.
alter table chat.users add column look jsonb, add column dressed timestamptz;
create function chat.look_fine(p jsonb) returns jsonb language sql immutable set search_path = '' as $$ -- keeps only what's on the lists
  select nullif(jsonb_strip_nulls(jsonb_build_object(
    'k', case when p->>'k' in ('pink', 'red', 'orange', 'green', 'teal', 'white', 'dark', 'neon', 'rainbow', 'fire', 'ice', 'galaxy') then p->'k' end,
    'c', case when p->>'c' ~ '^[0-9]$' then to_jsonb((p->>'c')::int) end,
    'p', case when p->>'p' = any (string_to_array('🐶 🐱 🐸 🐢 🦆 🐼 🦊 🐯 🦁 🐨 🐵 🐧 🦉 🦄 🐝 🦋 🐙 🦈 🐬 🦖 🐲 👻 👽 🤖 😎 🤓 🥶 🤠 🥷 🧙 🧟 💀 🎃 ⛄ ⚽ 🏀 🏈 ⚾ 🎮 🎧 🎸 🎨 🚀 🚗 🍕 🍔 🍟 🌮 🍩 🍪 🍉 🌵 🌈 ⚡ 🔥 🌙 ⭐ 💎', ' ')) then p->'p' end)), '{}') $$;
create function public.chat_dress(p_secret text, p_tag text, p_look jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me chat.users := chat.me(p_secret); l jsonb := chat.look_fine(p_look); r jsonb; new boolean := l is distinct from me.look;
begin
  if me.id is null or me.banned then return '{"error":"denied"}'; end if;
  if new and me.dressed > now() - interval '5 seconds' and not me.owner then return '{"error":"wait"}'; end if;
  r := public.chat_tag(p_secret, p_tag); if r ? 'error' then return r; end if;
  if new then
    update chat.users set look = l, dressed = now() where id = me.id;
    perform chat.tell(x, 'look', jsonb_build_object('u', me.id, 's', l)) from unnest(array(select 'global' union select room from chat.messages where u = me.id)) x;
  end if;
  return r || jsonb_build_object('look', l);
end $$;
select chat.patch('public.chat_history', $a$'g', x.tag,$a$, $b$'g', x.tag, 's', x.look,$b$);
select chat.patch('public.chat_history', 'w.name, w.tag,', 'w.name, w.tag, w.look,');
select chat.patch('public.chat_send', $a$'g', me.tag,$a$, $b$'g', me.tag, 's', me.look,$b$);
select chat.patch('public.chat_who', $a$'g', w.tag)$a$, $b$'g', w.tag, 's', w.look, 'm', chat.ms(w.made))$b$);
select chat.patch('public.chat_look', $a$'tag', me.tag,$a$, $b$'tag', me.tag, 'look', me.look,$b$);
revoke execute on all functions in schema chat from public, anon, authenticated;
revoke execute on function public.chat_dress(text, text, jsonb) from public, authenticated;
grant execute on function public.chat_dress(text, text, jsonb) to anon;
