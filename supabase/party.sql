-- Update parties: disco lights on the whole site, and gifts from the owner in the 2D world. Run after runs.sql.
alter table chat.state add column disco_until timestamptz;
select chat.patch('chat.site', $a$'slow', s.slow,$a$, $b$'slow', s.slow, 'disco', case when s.disco_until > now() then chat.ms(s.disco_until) end,$b$);
select chat.patch('public.chat_set', $a$  elsif p_do = 'untp' then$a$, $b$  elsif p_do = 'disco' and p_min between 1 and 180 then update chat.state set disco_until = now() + make_interval(mins => p_min) where one;
  elsif p_do = 'undisco' then update chat.state set disco_until = null where one;
  elsif p_do = 'untp' then$b$);
select chat.patch('public.chat_set', $a$'untp', 'mode', 'fresh') then perform$a$, $b$'untp', 'mode', 'fresh', 'disco', 'undisco') then perform$b$);

-- Without p_who it's for everyone in the world. None of these can ban, kick or mute: "admin" is only flying, noclip, a forcefield and being invisible.
create function public.chat_give(p_secret text, p_what text, p_who uuid default null, p_n int default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me chat.users := chat.me(p_secret);
begin
  if me.id is null or me.banned or not me.owner or p_what is null or p_what not in ('admin', 'lowg', 'coins', 'fly', 'inv', 'god', 'slap', 'gravity', 'speed', 'ultra', 'chicken', 'dance', 'rainbow', 'crown', 'giant', 'tiny')
    or p_what = 'coins' and not coalesce(p_n between 1 and 1000000, false) or p_who is not null and not exists (select 1 from chat.users where id = p_who) then return '{"error":"denied"}'; end if;
  perform chat.tell('global', 'world', jsonb_build_object('k', 'gift', 'd', p_what, 'who', p_who, 'n', case when p_what = 'coins' then p_n end, 'u', me.id)); return '{}';
end $$;
revoke execute on all functions in schema chat from public, anon, authenticated;
revoke execute on function public.chat_give(text, text, uuid, int) from public, authenticated;
grant execute on function public.chat_give(text, text, uuid, int) to anon;
