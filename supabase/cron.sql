-- Tareas automáticas de Essence Club.
-- 1) Supabase > Database > Extensions: activa pg_cron y pg_net.
-- 2) Sustituye TU-PROYECTO y TU_CRON_SECRET (el mismo valor que pusiste en los secretos de la función).
-- Horas en UTC: CDMX = UTC-6 todo el año (México ya no usa horario de verano).

-- (El regalo de cumpleaños y la liberación de anticipos ya se programan en 0004_tareas_automaticas.sql)

-- Resumen de la mañana (admins) y felicitaciones: 8:00 CDMX
select cron.schedule('essence-avisos-manana', '0 14 * * *', $$
  select net.http_post(
    url     := 'https://TU-PROYECTO.supabase.co/functions/v1/notifications',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', 'TU_CRON_SECRET'),
    body    := '{"job":"morning"}'::jsonb,
    timeout_milliseconds := 30000);
$$);

-- Recordatorio de cita de mañana y retoques: 18:00 CDMX
select cron.schedule('essence-avisos-tarde', '0 0 * * *', $$
  select net.http_post(
    url     := 'https://TU-PROYECTO.supabase.co/functions/v1/notifications',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', 'TU_CRON_SECRET'),
    body    := '{"job":"evening"}'::jsonb,
    timeout_milliseconds := 30000);
$$);

-- Ver tareas:   select * from cron.job;
-- Quitar una:   select cron.unschedule('essence-avisos-tarde');
