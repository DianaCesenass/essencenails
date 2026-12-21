-- =====================================================================
--  Essence Club · 0004: tareas automáticas con pg_cron
--  (los avisos push HTTP se programan con supabase/cron.sql, que lleva tu CRON_SECRET)
-- =====================================================================
alter function public.next_birthday(date, date) set search_path = public;
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('essence-regalo-cumple', '5 6 * * *', $$ select public.grant_birthday_bonuses(); $$);
select cron.schedule('essence-liberar-anticipos', '*/30 * * * *', $$ select public.expire_pending_deposits(); $$);
