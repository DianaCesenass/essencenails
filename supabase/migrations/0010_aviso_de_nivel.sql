-- =====================================================================
--  Essence Club · 0010: aviso antes de bajar de nivel
--  El nivel cuenta las visitas de los últimos 12 meses (settings.level_window_months).
--  Baja el día en que la visita que lo sostiene cumple ese plazo: para un nivel de N visitas,
--  la N-ésima más reciente.
-- =====================================================================
create function public.level_expiry(p_client uuid)
returns table (level_name text, expires_on date, visits_needed int)
language sql stable security definer set search_path = public as $$
  with s as (select make_interval(months => level_window_months) as w from public.settings),
  l as (select (public.level_of(p_client)).*),
  v as (select v.created_at, row_number() over (order by v.created_at desc) as n
          from public.visits v, s where v.client_id = p_client and v.created_at >= now() - s.w),
  d as (select ((v.created_at + s.w) at time zone 'America/Mexico_City')::date as day
          from v, s, l where l.min_visits > 0 and v.n = l.min_visits)
  -- Si varias visitas vencen ese mismo día, hacen falta más de una para reponerlas
  select l.name, d.day,
         l.min_visits - (select count(*)::int from v, s where ((v.created_at + s.w) at time zone 'America/Mexico_City')::date > d.day)
    from l, d;
$$;
revoke execute on function public.level_expiry(uuid) from public, anon, authenticated;

-- La clienta consulta el suyo
create function public.my_level_expiry()
returns table (level_name text, expires_on date, visits_needed int)
language sql stable security definer set search_path = public as $$
  select * from public.level_expiry(auth.uid());
$$;
revoke execute on function public.my_level_expiry() from public, anon;
grant  execute on function public.my_level_expiry() to authenticated;

-- Resumen de la tarde: agrega a quienes bajarían en 30 o en 7 días.
-- No se avisa si ya tiene cita antes de esa fecha y con ella le alcanza.
create or replace function public.evening_digest()
returns json language sql stable security definer set search_path = public as $$
  with t as (select public.mx_today() as today)
  select json_build_object(
    'reminders', coalesce((select json_agg(json_build_object('user_id', a.client_id, 'starts_at', a.starts_at,
                                  'label', a.services_label, 'status', a.status))
                           from public.appointments a, t
                          where a.client_id is not null and a.status in ('confirmed','pending_deposit')
                            and (a.starts_at at time zone 'America/Mexico_City')::date = t.today + 1), '[]'::json),
    'rebook', coalesce((select json_agg(json_build_object('user_id', p.id, 'name', split_part(p.full_name, ' ', 1)))
                        from public.profiles p, t
                       where p.role = 'client'
                         and (select (max(v.created_at) at time zone 'America/Mexico_City')::date from public.visits v where v.client_id = p.id)
                             = t.today - (select rebook_days from public.settings)
                         and not exists (select 1 from public.appointments a where a.client_id = p.id
                                          and a.status in ('requested','confirmed','pending_deposit') and a.starts_at > now())), '[]'::json),
    'levels', coalesce((select json_agg(json_build_object('user_id', p.id, 'level', e.level_name,
                                   'expires_on', e.expires_on, 'visits_needed', e.visits_needed))
                        from t cross join public.profiles p cross join lateral public.level_expiry(p.id) e
                       where p.role = 'client' and e.expires_on in (t.today + 30, t.today + 7)
                         and (select count(*) from public.appointments a where a.client_id = p.id
                                and a.status in ('requested','confirmed','pending_deposit') and a.starts_at > now()
                                and (a.starts_at at time zone 'America/Mexico_City')::date < e.expires_on) < e.visits_needed), '[]'::json)
  );
$$;
