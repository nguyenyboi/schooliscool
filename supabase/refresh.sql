-- "Refresh everyone" in the owner panel. Run after names.sql. Pages reload when this number goes up while they're open (js/gate.js).
alter table chat.state add column fresh int not null default 0;
select chat.patch('chat.site', $a$'slow', s.slow,$a$, $b$'slow', s.slow, 'fresh', s.fresh,$b$);
select chat.patch('public.chat_set', $a$  elsif p_do = 'untp' then$a$, $b$  elsif p_do = 'fresh' then update chat.state set fresh = fresh + 1 where one;
  elsif p_do = 'untp' then$b$);
select chat.patch('public.chat_set', $a$'untp', 'mode') then perform$a$, $b$'untp', 'mode', 'fresh') then perform$b$);
