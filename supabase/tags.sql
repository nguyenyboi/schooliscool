-- Tags people pick for themselves, shown beside their name. Run after replies.sql. Same rules as names: symbols and emoji are fine, bad words and pretending to run the site aren't.
alter table chat.users add column tagged timestamptz;
create function chat.tag_fine(t text) returns boolean language sql immutable set search_path = '' as $$
  -- short ones like "7" or one emoji can't be names, so those are checked with a letter in front
  select coalesce(char_length(t) between 1 and 12 and chat.name_fine(case when char_length(t) = 1 or t ~ '^[0-9 ]+$' then 'x ' || t else t end)
    and regexp_replace(chat.plain(t), '[^a-z0-9]', '', 'g') !~ '^(m[o0]d[s5z]?|[o0]wn[e3]?r?|y[o0]u|b[o0]t[s5]?)$', false) $$;
create function public.chat_tag(p_secret text, p_tag text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me chat.users := chat.me(p_secret); t text := nullif(btrim(p_tag), '');
begin
  if me.id is null or me.banned then return '{"error":"denied"}'; end if;
  if t is not distinct from me.tag then return jsonb_build_object('tag', t); end if;
  if char_length(t) > 12 then return '{"error":"long"}'; end if;
  if t is not null then
    if not chat.tag_fine(t) or exists (select 1 from chat.state s, unnest(s.words) x where strpos(chat.looks(t), chat.looks(replace(x, ' ', ''))) > 0) then return '{"error":"bad"}'; end if;
    if me.tagged > now() - interval '1 minute' and not me.owner then return jsonb_build_object('error', 'wait', 'until', chat.ms(me.tagged + interval '1 minute')); end if;
  end if; -- taking it off is always fine
  update chat.users set tag = t, tagged = case when t is null then tagged else now() end where id = me.id;
  insert into chat.actions (by_name, who, who_name, did, why) values (me.name, me.id, me.name, 'tag', t);
  perform chat.tell(x, 'tag', jsonb_build_object('u', me.id, 'g', t)) from unnest(array(select 'global' union select room from chat.messages where u = me.id)) x;
  return jsonb_build_object('tag', t);
end $$;
-- The owner's tags for others follow the same rules, and show up right away.
select chat.patch('public.chat_power', $a$if r !~ '^[A-Za-z0-9 ]{1,12}$' or r ~* '(owner|admin|^mod|staff)' then$a$, 'if r is not null and not chat.tag_fine(r) then');
select chat.patch('public.chat_power', 'update chat.users set tag = r where id = w.id;', $b$update chat.users set tag = r where id = w.id; perform chat.tell('global', 'tag', jsonb_build_object('u', w.id, 'g', r));$b$);
revoke execute on all functions in schema chat from public, anon, authenticated;
revoke execute on function public.chat_tag(text, text) from public, authenticated;
grant execute on function public.chat_tag(text, text) to anon;
