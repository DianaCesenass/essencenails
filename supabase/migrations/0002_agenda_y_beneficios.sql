-- =====================================================================
--  Essence Club · 0002: regalos de cumpleaños por nivel, control de
--  beneficios (nail art) y agenda especializada en salón de uñas.
--  Ejecuta DESPUÉS de 0001_init.sql, completo, en Supabase > SQL Editor.
-- =====================================================================

create extension if not exists btree_gist;

-- ---------------------------------------------------------------------
-- 1. Niveles: regalo de cumpleaños, ventana de agenda y nail art
-- ---------------------------------------------------------------------
alter table public.levels
  add column birthday_bonus      numeric(10,2) not null default 0 check (birthday_bonus >= 0),
  add column birthday_gift       text,
  add column booking_window_days int not null default 14 check (booking_window_days between 1 and 120),
  add column nail_art            text not null default 'none' check (nail_art in ('none','monthly','every_visit'));

update public.levels set name = 'Arena', min_visits = 0, cashback_pct = 3,
  birthday_bonus = 20, birthday_gift = null, booking_window_days = 14, nail_art = 'none',
  perks = '3% de cashback · $20 de regalo en tu monedero el día de tu cumpleaños · Agenda con hasta 2 semanas de anticipación'
where id = 1;
update public.levels set name = 'Cereza', min_visits = 4, cashback_pct = 4,
  birthday_bonus = 40, birthday_gift = null, booking_window_days = 21, nail_art = 'monthly',
  perks = '4% de cashback · Nail art sencillo gratis una vez al mes · $40 de regalo en tu cumpleaños · Agenda con hasta 3 semanas de anticipación'
where id = 2;
update public.levels set name = 'Ébano', min_visits = 10, cashback_pct = 5,
  birthday_bonus = 40, birthday_gift = 'Aceite de cutícula', booking_window_days = 45, nail_art = 'every_visit',
  perks = '5% de cashback · Nail art sencillo gratis en cada visita · Prioridad: agenda con hasta 45 días · $40 + aceite de cutícula en tu cumpleaños'
where id = 3;

-- ---------------------------------------------------------------------
-- 2. Configuración: se quita el x2 de cumpleaños; se agrega la agenda
-- ---------------------------------------------------------------------
alter table public.settings drop column birthday_multiplier;
alter table public.settings
  add column buffer_min            int not null default 10  check (buffer_min between 0 and 60),       -- limpieza y esterilización entre citas
  add column slot_step_min         int not null default 15  check (slot_step_min in (10,15,20,30)),
  add column min_lead_hours        int not null default 2   check (min_lead_hours between 0 and 72),   -- anticipación mínima para agendar
  add column cancel_hours          int not null default 24  check (cancel_hours between 0 and 168),    -- cancelar sin penalización hasta X horas antes
  add column deposit_amount        numeric(10,2) not null default 100 check (deposit_amount >= 0),    -- anticipo para clientas nuevas o con inasistencias (0 = nunca)
  add column deposit_hold_hours    int not null default 12  check (deposit_hold_hours between 1 and 72), -- si no paga el anticipo en X horas se libera el horario
  add column deposit_info          text not null default 'Transferencia a [BANCO] · CLABE [000000000000000000] · a nombre de [NOMBRE]. Manda tu comprobante por WhatsApp.',
  add column max_active_appointments int not null default 2 check (max_active_appointments between 1 and 10),
  add column rebook_days           int not null default 21 check (rebook_days between 7 and 90);       -- recordatorio de retoque

-- ---------------------------------------------------------------------
-- 3. Monedero: abono automático de cumpleaños (sin usuaria que lo registre)
-- ---------------------------------------------------------------------
alter table public.wallet_ledger drop constraint wallet_ledger_kind_check;
alter table public.wallet_ledger add constraint wallet_ledger_kind_check
  check (kind in ('cashback','welcome','redeem','adjust','birthday'));
alter table public.wallet_ledger alter column created_by drop not null;   -- null = sistema

-- Uso de beneficios con límite (nail art del mes)
create table public.perk_redemptions (
  client_id   uuid not null references public.profiles(id) on delete cascade,
  perk        text not null check (perk in ('nail_art')),
  period      text not null,                       -- 'YYYY-MM'
  created_by  uuid references public.profiles(id) default auth.uid(),
  created_at  timestamptz not null default now(),
  primary key (client_id, perk, period)
);

-- Notas internas de cada clienta (forma, largo, tonos favoritos). Solo admin.
create table public.client_notes (
  client_id   uuid primary key references public.profiles(id) on delete cascade,
  notes       text not null default '' check (char_length(notes) <= 500),
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 4. Agenda
-- ---------------------------------------------------------------------
create table public.services (
  id           smallint generated by default as identity primary key,
  category     text not null check (category in ('manos','pies','retiro','extra')),
  name         text not null check (char_length(name) between 2 and 60),
  description  text check (char_length(description) <= 160),
  duration_min int  not null check (duration_min between 0 and 300),
  price        numeric(10,2) not null default 0 check (price >= 0),
  price_from   boolean not null default false,   -- muestra "desde $X"
  perk         text check (perk in ('nail_art')),
  sort         smallint not null default 0,
  active       boolean not null default true
);

-- Catálogo inicial (modelo financiero Col. Hipódromo 2027). Ajusta en Admin > Ajustes.
insert into public.services (category, name, description, duration_min, price, price_from, perk, sort) values
  ('manos',  'Rubber (1 tono)',            'Nivelación con rubber base, un tono',        100, 280, true,  null, 1),
  ('manos',  'Soft gel · set completo',    'Uñas nuevas con tips de soft gel',             90, 380, false, null, 2),
  ('manos',  'Soft gel · retoque',         'Mantenimiento de tu set',                      80, 350, false, null, 3),
  ('manos',  'Gel de construcción',        'Builder para alargar o reforzar',             105, 350, true,  null, 4),
  ('pies',   'Pedicure con gel',           'Pedicure + gel',                               80, 450, false, null, 1),
  ('pies',   'Pedicure spa',               'Exfoliación, mascarilla, callosidad y gel',   120, 500, false, null, 2),
  ('retiro', 'Retiro de producto',         'Gel, rubber o soft gel',                       30, 100, true,  null, 1),
  ('retiro', 'Retiro de acrílico o builder','Producto grueso o de otro salón',             60, 150, false, null, 2),
  ('extra',  'Nail art sencillo (2 uñas)', 'Línea, punto, sticker o piedrita',             15,  40, false, 'nail_art', 1),
  ('extra',  'Diseño elaborado',           'Pintado a mano, 3D o encapsulado',             30, 100, true,  null, 2),
  ('extra',  'Efectos (cromo, aurora, ojo de gato)', 'Todas las uñas',                     15,  60, false, null, 3),
  ('extra',  'Cristalería',                'Piedras y cristales',                          30,  80, true,  null, 4);

create table public.staff (
  id      uuid primary key default gen_random_uuid(),
  name    text not null check (char_length(name) between 2 and 40),
  active  boolean not null default true,
  sort    smallint not null default 0
);

-- weekday: 0 = domingo … 6 = sábado. Varias filas por día permiten descansos (comida).
create table public.staff_hours (
  staff_id    uuid not null references public.staff(id) on delete cascade,
  weekday     smallint not null check (weekday between 0 and 6),
  start_time  time not null,
  end_time    time not null check (end_time > start_time),
  primary key (staff_id, weekday, start_time)
);

-- Días u horas bloqueadas (vacaciones, cursos). staff_id null = todo el local cerrado.
create table public.time_off (
  id         bigint generated always as identity primary key,
  staff_id   uuid references public.staff(id) on delete cascade,
  starts_at  timestamptz not null,
  ends_at    timestamptz not null check (ends_at > starts_at),
  reason     text check (char_length(reason) <= 80)
);

-- Horario del estudio: lunes a viernes 8:00–12:00 y sábado 10:30–19:00. Ajusta en Table Editor.
with s as (insert into public.staff (name, sort) values ('Manicurista', 1) returning id)
insert into public.staff_hours (staff_id, weekday, start_time, end_time)
select s.id, d, time '08:00', time '12:00' from s, generate_series(1, 5) d
union all
select s.id, 6, time '10:30', time '19:00' from s;

create table public.appointments (
  id              uuid primary key default gen_random_uuid(),
  client_id       uuid references public.profiles(id) on delete cascade,
  guest_name      text check (char_length(guest_name) <= 80),
  guest_phone     text check (guest_phone ~ '^[0-9]{10}$'),
  staff_id        uuid not null references public.staff(id),
  starts_at       timestamptz not null,
  ends_at         timestamptz not null,
  blocked_until   timestamptz not null,           -- fin + tiempo de limpieza
  status          text not null check (status in ('pending_deposit','confirmed','completed','cancelled','no_show')),
  est_price       numeric(10,2) not null default 0,
  services_label  text not null,
  notes           text check (char_length(notes) <= 280),
  created_by      uuid references public.profiles(id) default auth.uid(),
  created_at      timestamptz not null default now(),
  status_at       timestamptz not null default now(),
  check (client_id is not null or guest_name is not null),
  check (ends_at > starts_at and blocked_until >= ends_at),
  -- Imposible empalmar dos citas activas de la misma manicurista, aun con dos personas reservando al mismo tiempo
  constraint appointments_no_overlap exclude using gist
    (staff_id with =, tstzrange(starts_at, blocked_until) with &&)
    where (status in ('pending_deposit','confirmed'))
);
create index on public.appointments (client_id, starts_at desc);
create index on public.appointments (starts_at);

create table public.appointment_services (
  appointment_id  uuid not null references public.appointments(id) on delete cascade,
  service_id      smallint not null references public.services(id),
  price           numeric(10,2) not null,
  duration_min    int not null,
  primary key (appointment_id, service_id)
);

-- ---------------------------------------------------------------------
-- 5. Permisos y RLS de lo nuevo
-- ---------------------------------------------------------------------
alter table public.perk_redemptions     enable row level security;
alter table public.client_notes         enable row level security;
alter table public.services             enable row level security;
alter table public.staff                enable row level security;
alter table public.staff_hours          enable row level security;
alter table public.time_off             enable row level security;
alter table public.appointments         enable row level security;
alter table public.appointment_services enable row level security;

revoke all on public.perk_redemptions, public.client_notes, public.services, public.staff,
              public.staff_hours, public.time_off, public.appointments, public.appointment_services
  from anon, authenticated;

-- Configuración: admin puede editar lo operativo
grant update (buffer_min, slot_step_min, min_lead_hours, cancel_hours, deposit_amount, deposit_hold_hours,
              deposit_info, max_active_appointments, rebook_days, welcome_bonus, max_ticket, max_redeem_pct)
  on public.settings to authenticated;
create policy settings_admin_update on public.settings for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Catálogo: todas lo leen; admin lo edita
grant select on public.services to authenticated;
grant insert, update on public.services to authenticated;
create policy services_read on public.services for select to authenticated using (active or public.is_admin());
create policy services_admin_insert on public.services for insert to authenticated with check (public.is_admin());
create policy services_admin_update on public.services for update to authenticated using (public.is_admin()) with check (public.is_admin());

grant select on public.staff to authenticated;
create policy staff_read on public.staff for select to authenticated using (active or public.is_admin());

grant select, insert, update, delete on public.staff_hours, public.time_off to authenticated;
create policy hours_admin on public.staff_hours for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy timeoff_admin on public.time_off for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Citas: lectura propia o admin. Escritura solo por funciones.
grant select on public.appointments, public.appointment_services to authenticated;
create policy appt_read on public.appointments for select to authenticated
  using (client_id = auth.uid() or public.is_admin());
create policy appt_services_read on public.appointment_services for select to authenticated
  using (exists (select 1 from public.appointments a where a.id = appointment_id
                 and (a.client_id = auth.uid() or public.is_admin())));

grant select on public.perk_redemptions to authenticated;
create policy perks_read on public.perk_redemptions for select to authenticated
  using (client_id = auth.uid() or public.is_admin());

grant select, insert, update on public.client_notes to authenticated;
create policy notes_admin on public.client_notes for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- 6. Funciones internas (no se exponen a la app)
-- ---------------------------------------------------------------------
create or replace function public.level_of(p_client uuid)
returns public.levels language sql stable security definer set search_path = public as $$
  select l.* from public.levels l
   where l.min_visits <= (select count(*) from public.visits v
                           where v.client_id = p_client
                             and v.created_at >= now() - make_interval(months => (select level_window_months from public.settings)))
   order by l.min_visits desc limit 1;
$$;

create or replace function public.mx_today()
returns date language sql stable as $$ select (now() at time zone 'America/Mexico_City')::date $$;

-- ¿Pide anticipo? Clientas sin visitas registradas o con una inasistencia en el último año.
create or replace function public.needs_deposit(p_client uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select (select deposit_amount from public.settings) > 0 and (
    not exists (select 1 from public.visits where client_id = p_client)
    or exists (select 1 from public.appointments where client_id = p_client and status = 'no_show'
               and starts_at > now() - interval '12 months'));
$$;

create or replace function public.nail_art_status(p_client uuid)
returns text language sql stable security definer set search_path = public as $$
  select case (public.level_of(p_client)).nail_art
    when 'every_visit' then 'included'
    when 'monthly' then case when exists (
        select 1 from public.perk_redemptions where client_id = p_client and perk = 'nail_art'
           and period = to_char(public.mx_today(), 'YYYY-MM')) then 'used' else 'available' end
    else 'none' end;
$$;

-- Duración, precio estimado y resumen de una combinación de servicios
create or replace function public.quote_services(p_service_ids smallint[], p_client uuid)
returns table (q_duration int, q_price numeric, q_label text, q_main int)
language sql stable security definer set search_path = public as $$
  with sel as (
    select s.*, case when s.perk = 'nail_art' and p_client is not null
                      and public.nail_art_status(p_client) in ('available','included') then 0 else s.price end as eff_price
      from public.services s where s.id = any(p_service_ids) and s.active
  )
  select coalesce(sum(duration_min), 0)::int,
         coalesce(sum(eff_price), 0),
         coalesce(string_agg(name, ' + ' order by array_position(array['manos','pies','retiro','extra'], category), sort), ''),
         count(*) filter (where category in ('manos','pies'))::int
    from sel;
$$;

-- ---------------------------------------------------------------------
-- 7. Resumen de clienta (reemplaza la versión de 0001)
-- ---------------------------------------------------------------------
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
                           where a.client_id = p_client and a.status in ('pending_deposit','confirmed') and a.starts_at > now()
                           order by a.starts_at limit 1)
  );
end $$;

-- ---------------------------------------------------------------------
-- 8. Visitas (reemplaza 0001): sin x2; cierra la cita del día
-- ---------------------------------------------------------------------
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

  -- Marca como atendida la cita de hoy de esta clienta (la más cercana a la hora actual)
  update public.appointments set status = 'completed', status_at = now()
   where id = (select id from public.appointments
                where client_id = v_client.id and status in ('confirmed','pending_deposit')
                  and (starts_at at time zone 'America/Mexico_City')::date = public.mx_today()
                order by abs(extract(epoch from starts_at - now())) limit 1);

  v_after := public.client_summary(v_client.id);
  return json_build_object(
    'cashback',      v_cash,
    'welcome_bonus', v_welcome,
    'leveled_up',    (v_after->'level'->>'id')::int <> v_level.id,
    'summary',       v_after
  );
end $$;

-- ---------------------------------------------------------------------
-- 9. Beneficios: nail art y regalos de cumpleaños
-- ---------------------------------------------------------------------
create or replace function public.use_nail_art(p_client uuid)
returns json language plpgsql security definer set search_path = public as $$
declare v_status text;
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  v_status := public.nail_art_status(p_client);
  if v_status = 'none' then raise exception 'Su nivel no incluye nail art gratis'; end if;
  if v_status = 'used' then raise exception 'Ya usó su nail art de este mes'; end if;
  if v_status = 'available' then
    insert into public.perk_redemptions (client_id, perk, period)
    values (p_client, 'nail_art', to_char(public.mx_today(), 'YYYY-MM'));
  end if;
  return public.client_summary(p_client);
end $$;

-- Abona el regalo de cumpleaños según el nivel. Lo corre el cron diario a las 00:05 (hora CDMX).
-- Idempotente: no abona dos veces en el mismo año.
create or replace function public.grant_birthday_bonuses()
returns int language plpgsql security definer set search_path = public as $$
declare r record; n int := 0; v_today date := public.mx_today(); v_level public.levels;
begin
  for r in
    select p.id from public.profiles p
     where p.role = 'client' and public.next_birthday(p.birthday, v_today) = v_today
       and not exists (select 1 from public.wallet_ledger w where w.client_id = p.id and w.kind = 'birthday'
                       and extract(year from w.created_at at time zone 'America/Mexico_City') = extract(year from v_today))
  loop
    v_level := public.level_of(r.id);
    if v_level.birthday_bonus > 0 then
      insert into public.wallet_ledger (client_id, kind, amount, note, created_by)
      values (r.id, 'birthday', v_level.birthday_bonus, 'Regalo de cumpleaños · nivel ' || v_level.name, null);
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;

-- Cumpleaños próximos con su regalo (reemplaza 0001: cambia columnas)
drop function public.upcoming_birthdays(int);
create function public.upcoming_birthdays(p_days int default 30)
returns table (client_id uuid, full_name text, phone text, birthday date, next_birthday date,
               days_left int, turning int, level_name text, bonus numeric, gift text, gift_given boolean)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare today date := public.mx_today();
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  return query
    select p.id, p.full_name, p.phone, p.birthday, nb.d,
           (nb.d - today)::int,
           (extract(year from nb.d) - extract(year from p.birthday))::int,
           lv.name, lv.birthday_bonus, lv.birthday_gift,
           exists (select 1 from public.birthday_gifts g where g.client_id = p.id and g.year = extract(year from nb.d)::int)
      from public.profiles p
      cross join lateral (select public.next_birthday(p.birthday, today) as d) nb
      cross join lateral (select * from public.level_of(p.id)) lv
     where p.role = 'client' and nb.d - today <= p_days
     order by nb.d;
end $$;

-- ---------------------------------------------------------------------
-- 10. Agenda: horarios disponibles, reservar, cancelar, estados
-- ---------------------------------------------------------------------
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
             and a2.status in ('pending_deposit','confirmed') and (a2.starts_at at time zone v_tz)::date = p_date) as load
      from cand c join st on st.id = c.staff_id
     where c.start_at >= now() + case when v_admin then interval '0 min' else make_interval(hours => s.min_lead_hours) end
       and not exists (select 1 from public.appointments a
                        where a.staff_id = c.staff_id and a.status in ('pending_deposit','confirmed')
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
        and status in ('pending_deposit','confirmed') and starts_at > now()) >= s.max_active_appointments then
    raise exception 'Ya tienes % citas próximas. Cancela una o escríbenos por WhatsApp.', s.max_active_appointments;
  end if;

  if not exists (select 1 from public.available_slots((p_start at time zone 'America/Mexico_City')::date, p_service_ids, p_staff) x
                  where x.slot_start = p_start and x.slot_staff_id = p_staff) then
    raise exception 'Ese horario ya no está disponible. Elige otro.';
  end if;

  select * into q from public.quote_services(p_service_ids, me);
  v_status := case when public.needs_deposit(me) then 'pending_deposit' else 'confirmed' end;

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

-- Admin: cita por teléfono/WhatsApp o sin cuenta. Puede salirse del horario, pero nunca empalmar.
create or replace function public.admin_book_appointment(
  p_start timestamptz, p_staff uuid, p_service_ids smallint[],
  p_client uuid default null, p_guest_name text default null, p_guest_phone text default null,
  p_notes text default null, p_confirmed boolean default true)
returns uuid language plpgsql security definer set search_path = public as $$
declare s public.settings; q record; v_id uuid;
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  if p_client is null and coalesce(trim(p_guest_name), '') = '' then raise exception 'Indica la clienta o el nombre de la invitada'; end if;
  select * into s from public.settings;
  select * into q from public.quote_services(p_service_ids, p_client);
  if q.q_main = 0 then raise exception 'Elige al menos un servicio de manos o pies'; end if;
  begin
    insert into public.appointments (client_id, guest_name, guest_phone, staff_id, starts_at, ends_at, blocked_until,
                                     status, est_price, services_label, notes)
    values (p_client, nullif(trim(p_guest_name), ''), nullif(regexp_replace(coalesce(p_guest_phone, ''), '\D', '', 'g'), ''),
            p_staff, p_start, p_start + make_interval(mins => q.q_duration),
            p_start + make_interval(mins => q.q_duration + s.buffer_min),
            case when p_confirmed then 'confirmed' else 'pending_deposit' end, q.q_price, q.q_label, nullif(trim(p_notes), ''))
    returning id into v_id;
  exception when exclusion_violation then
    raise exception 'Ese horario se empalma con otra cita de esa manicurista';
  end;
  insert into public.appointment_services (appointment_id, service_id, price, duration_min)
  select v_id, sv.id, sv.price, sv.duration_min from public.services sv where sv.id = any(p_service_ids) and sv.active;
  return v_id;
end $$;

create or replace function public.cancel_appointment(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare a public.appointments; s public.settings;
begin
  select * into s from public.settings;
  select * into a from public.appointments where id = p_id for update;
  if not found then raise exception 'Cita no encontrada'; end if;
  if a.status not in ('pending_deposit','confirmed') then raise exception 'Esta cita ya no está activa'; end if;
  if not public.is_admin() then
    if a.client_id is distinct from auth.uid() then raise exception 'No autorizado'; end if;
    if a.status = 'confirmed' and a.starts_at - now() < make_interval(hours => s.cancel_hours) then
      raise exception 'Faltan menos de % horas para tu cita. Escríbenos por WhatsApp para cancelar.', s.cancel_hours;
    end if;
  end if;
  update public.appointments set status = 'cancelled', status_at = now() where id = p_id;
end $$;

-- Admin: confirmar anticipo, marcar inasistencia, atendida o cancelada
create or replace function public.set_appointment_status(p_id uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
declare a public.appointments;
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  if p_status not in ('confirmed','completed','cancelled','no_show') then raise exception 'Estado inválido'; end if;
  select * into a from public.appointments where id = p_id for update;
  if not found then raise exception 'Cita no encontrada'; end if;
  if p_status = 'confirmed' and a.status <> 'pending_deposit' then raise exception 'Solo se confirman citas con anticipo pendiente'; end if;
  if p_status = 'no_show' and a.starts_at > now() then raise exception 'Aún no es la hora de la cita'; end if;
  begin
    update public.appointments set status = p_status, status_at = now() where id = p_id;
  exception when exclusion_violation then
    raise exception 'No se puede reactivar: ese horario ya está ocupado';
  end;
end $$;

-- Libera horarios cuyo anticipo no llegó a tiempo. Lo corre el cron cada 30 minutos.
create or replace function public.expire_pending_deposits()
returns int language sql security definer set search_path = public as $$
  with x as (
    update public.appointments a set status = 'cancelled', status_at = now(),
           notes = left(coalesce(a.notes || ' · ', '') || 'Liberada: anticipo no recibido', 280)
     where a.status = 'pending_deposit'
       and a.created_at < now() - make_interval(hours => (select deposit_hold_hours from public.settings))
       and a.created_by = a.client_id            -- solo las que reservó la clienta; las del admin no caducan
    returning 1)
  select count(*)::int from x;
$$;

-- ---------------------------------------------------------------------
-- 11. Resúmenes para notificaciones (solo Edge Function con service_role)
-- ---------------------------------------------------------------------
drop function if exists public.birthday_digest();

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
                                          and a.status in ('confirmed','pending_deposit') and a.starts_at > now())), '[]'::json)
  );
$$;

-- ---------------------------------------------------------------------
-- 12. Permisos de ejecución (se rehacen para todas las funciones)
-- ---------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function
  public.is_admin(), public.next_birthday(date, date), public.mx_today(),
  public.client_summary(uuid), public.find_client_by_qr(uuid),
  public.register_visit(uuid, numeric, text), public.redeem_cashback(uuid, numeric, numeric),
  public.regenerate_qr(), public.upcoming_birthdays(int), public.use_nail_art(uuid),
  public.available_slots(date, smallint[], uuid), public.book_appointment(timestamptz, uuid, smallint[], text),
  public.admin_book_appointment(timestamptz, uuid, smallint[], uuid, text, text, text, boolean),
  public.cancel_appointment(uuid), public.set_appointment_status(uuid, text)
  to authenticated;

grant execute on function public.morning_digest(), public.evening_digest(),
  public.grant_birthday_bonuses(), public.expire_pending_deposits()
  to service_role;
