-- =====================================================================
--  Essence Club · 0008: citas por aceptar, código QR de un solo uso y cobro ligado a la cita
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Nuevo estado: 'requested' (la clienta la pidió y falta que la admin la acepte).
--    Ocupa el horario desde que se pide, para que nadie más pueda elegirlo.
-- ---------------------------------------------------------------------
alter table public.appointments drop constraint appointments_status_check;
alter table public.appointments add constraint appointments_status_check
  check (status in ('requested','pending_deposit','confirmed','completed','cancelled','no_show'));

alter table public.appointments drop constraint appointments_no_overlap;
alter table public.appointments add constraint appointments_no_overlap exclude using gist
  (staff_id with =, tstzrange(starts_at, blocked_until) with &&)
  where (status in ('requested','pending_deposit','confirmed'));

create or replace function public.client_summary(p_client uuid default auth.uid())
returns json language plpgsql stable security definer set search_path = public as $$
declare
  s        public.settings;
  v_count  int;
  v_level  public.levels;
  v_next   public.levels;
  v_prof   public.profiles;
  v_today  date := public.mx_today();
  v_bday_month boolean;
begin
  if p_client is null or auth.uid() is null or (p_client <> auth.uid() and not public.is_admin()) then
    raise exception 'No autorizado';
  end if;
  select * into s from public.settings;
  select * into v_prof from public.profiles where id = p_client;
  if not found then raise exception 'Clienta no encontrada'; end if;

  select count(*) into v_count from public.visits
   where client_id = p_client and created_at >= now() - make_interval(months => s.level_window_months);
  v_level := public.level_of(p_client);
  select * into v_next from public.levels where min_visits > v_count order by min_visits asc limit 1;
  v_bday_month := extract(month from v_prof.birthday) = extract(month from v_today);

  return json_build_object(
    'client_id',         v_prof.id,
    'full_name',         v_prof.full_name,
    'phone',             v_prof.phone,
    'avatar',            v_prof.avatar,
    'birthday',          v_prof.birthday,
    'is_birthday_month', v_bday_month,
    'is_birthday_today', public.next_birthday(v_prof.birthday, v_today) = v_today,
    'birthday_bonus_granted', exists (select 1 from public.wallet_ledger where client_id = p_client and kind = 'birthday'
                                       and extract(year from created_at at time zone 'America/Mexico_City') = extract(year from v_today)),
    'gift_pending',      v_bday_month and v_level.birthday_gift is not null
                           and not exists (select 1 from public.birthday_gifts where client_id = p_client
                                           and year = extract(year from v_today)::int),
    'balance',           (select coalesce(sum(amount), 0) from public.wallet_ledger where client_id = p_client),
    'visits_in_window',  v_count,
    'window_months',     s.level_window_months,
    'level',             row_to_json(v_level),
    'next_level',        case when v_next.id is null then null else row_to_json(v_next) end,
    'visits_to_next',    case when v_next.id is null then 0 else v_next.min_visits - v_count end,
    'total_visits',      (select count(*) from public.visits where client_id = p_client),
    'last_visit_at',     (select max(created_at) from public.visits where client_id = p_client),
    'nail_art_status',   public.nail_art_status(p_client),
    'needs_deposit',     public.needs_deposit(p_client),
    'next_appointment',  (select json_build_object('id', a.id, 'starts_at', a.starts_at, 'status', a.status,
                                                   'services_label', a.services_label, 'staff', st.name)
                            from public.appointments a join public.staff st on st.id = a.staff_id
                           where a.client_id = p_client and a.status in ('requested','pending_deposit','confirmed') and a.starts_at > now()
                           order by a.starts_at limit 1)
  );
end $$;

create or replace function public.available_slots(p_date date, p_service_ids smallint[], p_staff uuid default null)
returns table (slot_start timestamptz, slot_staff_id uuid, slot_staff_name text)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare
  s        public.settings;
  q        record;
  v_admin  boolean := public.is_admin();
  v_tz     text := 'America/Mexico_City';
  v_window int;
begin
  if auth.uid() is null then raise exception 'No autorizado'; end if;
  select * into s from public.settings;
  select * into q from public.quote_services(p_service_ids, null);
  if q.q_main = 0 then raise exception 'Elige al menos un servicio de manos o pies'; end if;
  if p_date < public.mx_today() then return; end if;
  if not v_admin then
    v_window := (public.level_of(auth.uid())).booking_window_days;
    if p_date > public.mx_today() + v_window then return; end if;
  end if;

  return query
  with st as (
    select id, name, sort from public.staff where active and (p_staff is null or id = p_staff)
  ), hrs as (
    select h.staff_id, ((p_date + h.start_time) at time zone v_tz) as open_at, ((p_date + h.end_time) at time zone v_tz) as close_at
      from public.staff_hours h join st on st.id = h.staff_id
     where h.weekday = extract(dow from p_date)
  ), cand as (
    select h.staff_id, g as start_at
      from hrs h, generate_series(h.open_at, h.close_at - make_interval(mins => q.q_duration), make_interval(mins => s.slot_step_min)) g
  ), ok as (
    select c.staff_id, c.start_at, st.name, st.sort,
           (select count(*) from public.appointments a2 where a2.staff_id = c.staff_id
             and a2.status in ('requested','pending_deposit','confirmed') and (a2.starts_at at time zone v_tz)::date = p_date) as load
      from cand c join st on st.id = c.staff_id
     where c.start_at >= now() + case when v_admin then interval '0 min' else make_interval(hours => s.min_lead_hours) end
       and not exists (select 1 from public.appointments a
                        where a.staff_id = c.staff_id and a.status in ('requested','pending_deposit','confirmed')
                          and tstzrange(a.starts_at, a.blocked_until) && tstzrange(c.start_at, c.start_at + make_interval(mins => q.q_duration + s.buffer_min)))
       and not exists (select 1 from public.time_off t
                        where (t.staff_id is null or t.staff_id = c.staff_id)
                          and tstzrange(t.starts_at, t.ends_at) && tstzrange(c.start_at, c.start_at + make_interval(mins => q.q_duration)))
  )
  -- Un horario por hora de inicio; si hay varias manicuristas libres, asigna a la menos cargada
  select distinct on (ok.start_at) ok.start_at, ok.staff_id, ok.name
    from ok order by ok.start_at, ok.load, ok.sort;
end $$;

create or replace function public.book_appointment(p_start timestamptz, p_staff uuid, p_service_ids smallint[], p_notes text default null)
returns json language plpgsql security definer set search_path = public as $$
declare
  me      uuid := auth.uid();
  s       public.settings;
  q       record;
  v_id    uuid;
  v_status text;
begin
  if me is null then raise exception 'No autorizado'; end if;
  select * into s from public.settings;
  perform 1 from public.profiles where id = me for update;   -- serializa reservas de la misma clienta

  if (select count(*) from public.appointments where client_id = me
        and status in ('requested','pending_deposit','confirmed') and starts_at > now()) >= s.max_active_appointments then
    raise exception 'Ya tienes % citas próximas. Cancela una o escríbenos por WhatsApp.', s.max_active_appointments;
  end if;

  if not exists (select 1 from public.available_slots((p_start at time zone 'America/Mexico_City')::date, p_service_ids, p_staff) x
                  where x.slot_start = p_start and x.slot_staff_id = p_staff) then
    raise exception 'Ese horario ya no está disponible. Elige otro.';
  end if;

  select * into q from public.quote_services(p_service_ids, me);
  v_status := 'requested';   -- la acepta la admin; mientras tanto el horario ya queda ocupado

  begin
    insert into public.appointments (client_id, staff_id, starts_at, ends_at, blocked_until, status, est_price, services_label, notes)
    values (me, p_staff, p_start, p_start + make_interval(mins => q.q_duration),
            p_start + make_interval(mins => q.q_duration + s.buffer_min), v_status, q.q_price, q.q_label, nullif(trim(p_notes), ''))
    returning id into v_id;
  exception when exclusion_violation then
    raise exception 'Alguien acaba de apartar ese horario. Elige otro.';
  end;

  insert into public.appointment_services (appointment_id, service_id, price, duration_min)
  select v_id, sv.id,
         case when sv.perk = 'nail_art' and public.nail_art_status(me) in ('available','included') then 0 else sv.price end,
         sv.duration_min
    from public.services sv where sv.id = any(p_service_ids) and sv.active;

  return json_build_object('id', v_id, 'status', v_status, 'est_price', q.q_price, 'label', q.q_label,
                           'deposit_amount', s.deposit_amount, 'deposit_info', s.deposit_info, 'hold_hours', s.deposit_hold_hours);
end $$;

create or replace function public.cancel_appointment(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare a public.appointments; s public.settings;
begin
  select * into s from public.settings;
  select * into a from public.appointments where id = p_id for update;
  if not found then raise exception 'Cita no encontrada'; end if;
  if a.status not in ('requested','pending_deposit','confirmed') then raise exception 'Esta cita ya no está activa'; end if;
  if not public.is_admin() then
    if a.client_id is distinct from auth.uid() then raise exception 'No autorizado'; end if;
    if a.status = 'confirmed' and a.starts_at - now() < make_interval(hours => s.cancel_hours) then
      raise exception 'Faltan menos de % horas para tu cita. Escríbenos por WhatsApp para cancelar.', s.cancel_hours;
    end if;
  end if;
  update public.appointments set status = 'cancelled', status_at = now() where id = p_id;
end $$;

-- Admin: aceptar (con o sin anticipo), confirmar anticipo, marcar inasistencia, atendida o cancelada
create or replace function public.set_appointment_status(p_id uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
declare a public.appointments;
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  if p_status not in ('pending_deposit','confirmed','completed','cancelled','no_show') then raise exception 'Estado inválido'; end if;
  select * into a from public.appointments where id = p_id for update;
  if not found then raise exception 'Cita no encontrada'; end if;
  if p_status = 'confirmed' and a.status not in ('requested','pending_deposit') then raise exception 'Esta cita ya no está por confirmar'; end if;
  if p_status = 'pending_deposit' and a.status <> 'requested' then raise exception 'Esta cita ya no está por aceptar'; end if;
  if p_status = 'no_show' and a.starts_at > now() then raise exception 'Aún no es la hora de la cita'; end if;
  begin
    update public.appointments set status = p_status, status_at = now() where id = p_id;
  exception when exclusion_violation then
    raise exception 'No se puede reactivar: ese horario ya está ocupado';
  end;
end $$;

-- Libera horarios. Lo corre el cron cada 30 minutos.
--  · Anticipo que no llegó: el plazo cuenta desde que la admin aceptó la cita.
--  · Solicitudes que nadie aceptó antes de su hora.
create or replace function public.expire_pending_deposits()
returns int language sql security definer set search_path = public as $$
  with x as (
    update public.appointments a set status = 'cancelled', status_at = now(),
           notes = left(coalesce(a.notes || ' · ', '') || case a.status when 'requested' then 'Liberada: no se aceptó a tiempo'
                                                                        else 'Liberada: anticipo no recibido' end, 280)
     where (a.status = 'pending_deposit'
            and a.status_at < now() - make_interval(hours => (select deposit_hold_hours from public.settings))
            and a.created_by = a.client_id)     -- solo las que pidió la clienta; las del admin no caducan
        or (a.status = 'requested' and a.starts_at <= now())
    returning 1)
  select count(*)::int from x;
$$;

create or replace function public.morning_digest()
returns json language sql stable security definer set search_path = public as $$
  with t as (select public.mx_today() as today)
  select json_build_object(
    'birthdays_today', coalesce((select json_agg(json_build_object('id', p.id, 'name', p.full_name,
                                   'bonus', (public.level_of(p.id)).birthday_bonus, 'gift', (public.level_of(p.id)).birthday_gift))
                                 from public.profiles p, t where p.role = 'client' and public.next_birthday(p.birthday, t.today) = t.today), '[]'::json),
    'birthdays_in_3',  coalesce((select json_agg(json_build_object('name', p.full_name, 'gift', (public.level_of(p.id)).birthday_gift))
                                 from public.profiles p, t where p.role = 'client' and public.next_birthday(p.birthday, t.today) = t.today + 3), '[]'::json),
    'appointments_today', (select count(*) from public.appointments a, t
                            where a.status in ('confirmed','pending_deposit') and (a.starts_at at time zone 'America/Mexico_City')::date = t.today),
    'pending_requests',   (select count(*) from public.appointments where status = 'requested' and starts_at > now()),
    'pending_deposits',   (select count(*) from public.appointments where status = 'pending_deposit' and starts_at > now()),
    'admin_ids', coalesce((select json_agg(id) from public.profiles where role = 'admin'), '[]'::json)
  );
$$;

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
                                          and a.status in ('requested','confirmed','pending_deposit') and a.starts_at > now())), '[]'::json)
  );
$$;

-- ---------------------------------------------------------------------
-- 2. Código QR de un solo uso: al leerlo se cambia, así que una foto o captura ya no sirve.
-- ---------------------------------------------------------------------
create or replace function public.scan_client_qr(p_qr uuid)
returns json language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  update public.profiles set qr_token = gen_random_uuid() where qr_token = p_qr returning id into v_id;
  if v_id is null then
    raise exception 'Este código ya se usó o no es válido. Pídele que abra Mi código otra vez, o búscala por nombre.';
  end if;
  return public.client_summary(v_id);
end $$;

-- ---------------------------------------------------------------------
-- 3. Cobro ligado a la cita
-- ---------------------------------------------------------------------
-- La visita ya no cierra la cita por su cuenta: lo hace checkout() con la cita correcta.
create or replace function public.register_visit(p_qr uuid, p_amount numeric, p_note text default null)
returns json language plpgsql security definer set search_path = public as $$
declare
  s          public.settings;
  v_client   public.profiles;
  v_level    public.levels;
  v_cash     numeric;
  v_visit    uuid;
  v_first    boolean;
  v_welcome  numeric := 0;
  v_after    json;
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  select * into s from public.settings;
  if p_amount is null or p_amount <= 0 or p_amount > s.max_ticket then
    raise exception 'Monto inválido (máximo %)', s.max_ticket;
  end if;

  select * into v_client from public.profiles where qr_token = p_qr for update;
  if not found then raise exception 'QR no válido'; end if;

  if exists (select 1 from public.visits where client_id = v_client.id
             and amount = p_amount and created_at > now() - interval '2 minutes') then
    raise exception 'Esta visita ya se registró hace un momento';
  end if;

  v_level := public.level_of(v_client.id);
  v_cash  := round(p_amount * v_level.cashback_pct / 100, 2);
  v_first := not exists (select 1 from public.visits where client_id = v_client.id);

  insert into public.visits (client_id, amount, cashback, level_id, note, created_by)
  values (v_client.id, p_amount, v_cash, v_level.id, p_note, auth.uid())
  returning id into v_visit;

  if v_cash > 0 then
    insert into public.wallet_ledger (client_id, kind, amount, visit_id, created_by)
    values (v_client.id, 'cashback', v_cash, v_visit, auth.uid());
  end if;

  if v_first and s.welcome_bonus > 0 then
    v_welcome := s.welcome_bonus;
    insert into public.wallet_ledger (client_id, kind, amount, visit_id, note, created_by)
    values (v_client.id, 'welcome', v_welcome, v_visit, 'Bono de bienvenida', auth.uid());
  end if;

  v_after := public.client_summary(v_client.id);
  return json_build_object(
    'cashback',      v_cash,
    'welcome_bonus', v_welcome,
    'leveled_up',    (v_after->'level'->>'id')::int <> v_level.id,
    'summary',       v_after
  );
end $$;

drop function public.checkout(numeric, text, text, text, text, uuid, text, uuid, text, date);
create function public.checkout(
  p_amount numeric, p_method text, p_service text,
  p_source text default null, p_extras text default null,
  p_qr uuid default null, p_client_name text default null,
  p_appointment uuid default null, p_note text default null, p_date date default null,
  p_client uuid default null)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_client   public.profiles;
  v_visit    json;
  v_visit_id uuid;
  v_appt     public.appointments;
  v_source   text;
  v_sale     uuid;
  v_dur      int;
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  if p_method not in ('Efectivo','Transferencia','Tarjeta') then raise exception 'Elige el método de pago'; end if;
  if coalesce(trim(p_service), '') = '' then raise exception 'Elige el servicio'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Monto inválido'; end if;
  if p_date is not null and (p_date > public.mx_today() or p_date < public.mx_today() - 400) then
    raise exception 'Fecha inválida';
  end if;

  if p_client is not null or p_qr is not null then
    if p_date is not null and p_date <> public.mx_today() then
      raise exception 'Los cobros con cashback solo se registran el mismo día';
    end if;
    select * into v_client from public.profiles
     where case when p_client is not null then id = p_client else qr_token = p_qr end for update;
    if not found then raise exception 'Clienta no encontrada'; end if;
  end if;

  -- La cita que se cobra: la indicada o, si no, la de hoy más cercana a esta hora
  if p_appointment is not null then
    select * into v_appt from public.appointments where id = p_appointment for update;
    if not found then raise exception 'Cita no encontrada'; end if;
    if v_client.id is not null and v_appt.client_id is distinct from v_client.id then
      raise exception 'Esa cita es de otra clienta';
    end if;
    if v_appt.status not in ('requested','pending_deposit','confirmed') then
      raise exception 'Esa cita ya se cobró o se canceló';
    end if;
  elsif v_client.id is not null then
    select * into v_appt from public.appointments
     where client_id = v_client.id and status in ('requested','pending_deposit','confirmed')
       and (starts_at at time zone 'America/Mexico_City')::date = public.mx_today()
     order by abs(extract(epoch from starts_at - now())) limit 1 for update;
  end if;
  if v_client.id is null and v_appt.id is null and coalesce(trim(p_client_name), '') = '' then
    raise exception 'Escribe el nombre de la clienta';
  end if;
  if v_appt.id is not null then
    update public.appointments set status = 'completed', status_at = now() where id = v_appt.id;
  end if;

  if v_client.id is not null then
    v_visit := public.register_visit(v_client.qr_token, p_amount, p_note);
    select id into v_visit_id from public.visits where client_id = v_client.id order by created_at desc limit 1;
    if p_qr is not null then
      update public.profiles set qr_token = gen_random_uuid() where id = v_client.id;
    end if;
  end if;

  v_dur := case when v_appt.id is not null then (extract(epoch from v_appt.ends_at - v_appt.starts_at) / 60)::int end;
  v_source := coalesce(nullif(p_source, ''),
    (select s.source from public.sales s where v_client.id is not null and s.client_id = v_client.id order by s.created_at desc limit 1),
    case when v_client.id is not null then 'App' else 'Otro' end);

  insert into public.sales (sold_on, client_id, client_name, source, service, extras, amount, payment_method,
                            duration_min, visit_id, appointment_id)
  values (coalesce(p_date, public.mx_today()), v_client.id,
          coalesce(v_client.full_name, nullif(trim(p_client_name), ''), v_appt.guest_name),
          v_source, trim(p_service), nullif(trim(p_extras), ''), p_amount, p_method, v_dur, v_visit_id, v_appt.id)
  returning id into v_sale;

  return json_build_object('sale_id', v_sale, 'visit', v_visit);
end $$;

-- ---------------------------------------------------------------------
-- 4. Permisos (las demás funciones conservan los suyos)
-- ---------------------------------------------------------------------
revoke execute on function public.scan_client_qr(uuid) from public, anon;
grant  execute on function public.scan_client_qr(uuid) to authenticated;
revoke execute on function public.checkout(numeric, text, text, text, text, uuid, text, uuid, text, date, uuid) from public, anon;
grant  execute on function public.checkout(numeric, text, text, text, text, uuid, text, uuid, text, date, uuid) to authenticated;
-- La visita solo se registra desde checkout()
revoke execute on function public.register_visit(uuid, numeric, text) from public, anon, authenticated;
