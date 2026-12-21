-- =====================================================================
--  Essence Club · Programa de lealtad (cashback, niveles, cumpleaños)
--  Ejecuta este archivo completo en Supabase > SQL Editor.
--  Principio de seguridad: las clientas SOLO leen sus datos; todo
--  movimiento de dinero pasa por funciones que validan que quien llama
--  es admin. Nadie puede escribir directo en visitas ni en el monedero.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. Configuración editable
-- ---------------------------------------------------------------------
create table public.levels (
  id            smallint primary key,
  name          text not null,
  min_visits    int  not null check (min_visits >= 0),
  cashback_pct  numeric(4,2) not null check (cashback_pct between 0 and 30),
  perks         text not null default ''
);

insert into public.levels (id, name, min_visits, cashback_pct, perks) values
  (1, 'Arena',   0,  3, '3% de cashback en cada visita · Cashback doble en tu mes de cumpleaños'),
  (2, 'Cereza',  5,  5, '5% de cashback · Promos exclusivas de nivel · Cashback doble en tu mes'),
  (3, 'Ébano',   12, 7, '7% de cashback · Prioridad para agendar · Detalle sorpresa de cumpleaños');

create table public.settings (
  id                   boolean primary key default true check (id),
  welcome_bonus        numeric(10,2) not null default 50,   -- se abona en la PRIMERA visita (no al registrarse, para evitar cuentas falsas)
  birthday_multiplier  numeric(3,1)  not null default 2,    -- multiplicador de cashback en el mes de cumpleaños
  max_ticket           numeric(10,2) not null default 5000, -- tope por ticket (evita errores de dedo)
  max_redeem_pct       numeric(5,2)  not null default 50,   -- % máximo del ticket que se puede pagar con saldo
  level_window_months  int           not null default 12    -- ventana para calcular nivel (visitas de los últimos N meses)
);
insert into public.settings default values;

-- ---------------------------------------------------------------------
-- 2. Perfiles
-- ---------------------------------------------------------------------
create table public.profiles (
  id                   uuid primary key references auth.users(id) on delete cascade,
  full_name            text not null check (char_length(full_name) between 2 and 80),
  phone                text check (phone ~ '^[0-9]{10}$'),
  birthday             date not null,
  avatar               text not null default 'nails' check (char_length(avatar) <= 20),
  qr_token             uuid not null unique default gen_random_uuid(),
  role                 text not null default 'client' check (role in ('client','admin')),
  privacy_accepted_at  timestamptz not null,
  created_at           timestamptz not null default now()
);

-- Crea el perfil al registrarse leyendo los metadatos del signUp.
-- La clienta NO puede elegir su rol ni su QR.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_birthday date;
  v_phone    text;
begin
  v_birthday := (new.raw_user_meta_data->>'birthday')::date;
  if v_birthday is null or v_birthday < date '1920-01-01' or v_birthday > (current_date - interval '13 years') then
    raise exception 'Fecha de nacimiento inválida';
  end if;
  if coalesce((new.raw_user_meta_data->>'privacy_accepted')::boolean, false) is not true then
    raise exception 'Debes aceptar el aviso de privacidad';
  end if;
  v_phone := nullif(regexp_replace(coalesce(new.raw_user_meta_data->>'phone',''), '\D', '', 'g'), '');

  insert into public.profiles (id, full_name, phone, birthday, privacy_accepted_at)
  values (new.id, trim(new.raw_user_meta_data->>'full_name'), v_phone, v_birthday, now());
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- ---------------------------------------------------------------------
-- 3. Visitas, monedero (libro contable) y detalles de cumpleaños
-- ---------------------------------------------------------------------
create table public.visits (
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid not null references public.profiles(id) on delete cascade,
  amount      numeric(10,2) not null check (amount > 0),
  cashback    numeric(10,2) not null check (cashback >= 0),
  level_id    smallint not null references public.levels(id),
  note        text check (char_length(note) <= 140),
  created_by  uuid not null references public.profiles(id),
  created_at  timestamptz not null default now()
);
create index on public.visits (client_id, created_at desc);

-- Libro contable: solo se agregan renglones, nunca se editan ni borran.
create table public.wallet_ledger (
  id          bigint generated always as identity primary key,
  client_id   uuid not null references public.profiles(id) on delete cascade,
  kind        text not null check (kind in ('cashback','welcome','redeem','adjust')),
  amount      numeric(10,2) not null check (amount <> 0),
  visit_id    uuid references public.visits(id),
  note        text check (char_length(note) <= 140),
  created_by  uuid not null references public.profiles(id),
  created_at  timestamptz not null default now()
);
create index on public.wallet_ledger (client_id, created_at desc);

create table public.birthday_gifts (
  client_id  uuid not null references public.profiles(id) on delete cascade,
  year       int  not null,
  note       text check (char_length(note) <= 140),
  given_by   uuid not null references public.profiles(id) default auth.uid(),
  given_at   timestamptz not null default now(),
  primary key (client_id, year)
);

create table public.push_subscriptions (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 4. Permisos y Row Level Security
-- ---------------------------------------------------------------------
alter table public.levels             enable row level security;
alter table public.settings           enable row level security;
alter table public.profiles           enable row level security;
alter table public.visits             enable row level security;
alter table public.wallet_ledger      enable row level security;
alter table public.birthday_gifts     enable row level security;
alter table public.push_subscriptions enable row level security;

revoke all on public.levels, public.settings, public.profiles, public.visits,
              public.wallet_ledger, public.birthday_gifts, public.push_subscriptions
  from anon, authenticated;

-- Niveles: públicos (se muestran en la portada). Configuración: solo con sesión.
grant select on public.levels to anon, authenticated;
grant select on public.settings to authenticated;
create policy levels_read   on public.levels   for select to anon, authenticated using (true);
create policy settings_read on public.settings for select to authenticated using (true);

-- Perfiles: cada quien ve el suyo; admin ve todos.
-- Solo se pueden editar nombre, teléfono y avatar (ni rol, ni cumpleaños, ni QR).
grant select on public.profiles to authenticated;
grant update (full_name, phone, avatar) on public.profiles to authenticated;
create policy profiles_read on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Visitas y monedero: solo lectura (propias o admin). Escritura únicamente vía funciones.
grant select on public.visits, public.wallet_ledger to authenticated;
create policy visits_read on public.visits for select to authenticated
  using (client_id = auth.uid() or public.is_admin());
create policy ledger_read on public.wallet_ledger for select to authenticated
  using (client_id = auth.uid() or public.is_admin());

-- Detalles de cumpleaños: solo admin
grant select, insert, delete on public.birthday_gifts to authenticated;
create policy gifts_admin_read   on public.birthday_gifts for select to authenticated using (public.is_admin());
create policy gifts_admin_insert on public.birthday_gifts for insert to authenticated with check (public.is_admin());
create policy gifts_admin_delete on public.birthday_gifts for delete to authenticated using (public.is_admin());

-- Suscripciones push: cada usuaria administra las suyas
grant select, insert, delete on public.push_subscriptions to authenticated;
create policy push_own_read   on public.push_subscriptions for select to authenticated using (user_id = auth.uid());
create policy push_own_insert on public.push_subscriptions for insert to authenticated with check (user_id = auth.uid());
create policy push_own_delete on public.push_subscriptions for delete to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- 5. Lógica del programa
-- ---------------------------------------------------------------------

-- Próximo cumpleaños (29 de febrero → 28 en años no bisiestos)
create or replace function public.next_birthday(b date, from_date date default current_date)
returns date language plpgsql immutable as $$
declare y int := extract(year from from_date); d date;
begin
  for i in 0..1 loop
    begin
      d := make_date(y + i, extract(month from b)::int, extract(day from b)::int);
    exception when others then
      d := make_date(y + i, 2, 28);
    end;
    if d >= from_date then return d; end if;
  end loop;
  return d;
end $$;

-- Resumen de una clienta: saldo, nivel, progreso
create or replace function public.client_summary(p_client uuid default auth.uid())
returns json language plpgsql stable security definer set search_path = public as $$
declare
  s        public.settings;
  v_count  int;
  v_level  public.levels;
  v_next   public.levels;
  v_bal    numeric;
  v_prof   public.profiles;
begin
  if p_client is null or (p_client <> auth.uid() and not public.is_admin()) then
    raise exception 'No autorizado';
  end if;
  select * into s from public.settings;
  select * into v_prof from public.profiles where id = p_client;
  if not found then raise exception 'Clienta no encontrada'; end if;

  select count(*) into v_count from public.visits
   where client_id = p_client and created_at >= now() - make_interval(months => s.level_window_months);
  select * into v_level from public.levels where min_visits <= v_count order by min_visits desc limit 1;
  select * into v_next  from public.levels where min_visits >  v_count order by min_visits asc  limit 1;
  select coalesce(sum(amount), 0) into v_bal from public.wallet_ledger where client_id = p_client;

  return json_build_object(
    'client_id',        v_prof.id,
    'full_name',        v_prof.full_name,
    'phone',            v_prof.phone,
    'avatar',           v_prof.avatar,
    'birthday',         v_prof.birthday,
    'is_birthday_month', extract(month from v_prof.birthday) = extract(month from (now() at time zone 'America/Mexico_City')),
    'balance',          v_bal,
    'visits_in_window', v_count,
    'window_months',    s.level_window_months,
    'level',            row_to_json(v_level),
    'next_level',       case when v_next.id is null then null else row_to_json(v_next) end,
    'visits_to_next',   case when v_next.id is null then 0 else v_next.min_visits - v_count end,
    'total_visits',     (select count(*) from public.visits where client_id = p_client)
  );
end $$;

-- Admin: buscar clienta por QR escaneado
create or replace function public.find_client_by_qr(p_qr uuid)
returns json language plpgsql stable security definer set search_path = public as $$
declare v_id uuid;
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  select id into v_id from public.profiles where qr_token = p_qr;
  if v_id is null then raise exception 'QR no válido o ya fue cambiado'; end if;
  return public.client_summary(v_id);
end $$;

-- Admin: registrar visita y abonar cashback
create or replace function public.register_visit(p_qr uuid, p_amount numeric, p_note text default null)
returns json language plpgsql security definer set search_path = public as $$
declare
  s          public.settings;
  v_client   public.profiles;
  v_before   json;
  v_after    json;
  v_pct      numeric;
  v_mult     numeric := 1;
  v_cash     numeric;
  v_visit    uuid;
  v_first    boolean;
  v_welcome  numeric := 0;
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  select * into s from public.settings;
  if p_amount is null or p_amount <= 0 or p_amount > s.max_ticket then
    raise exception 'Monto inválido (máximo %)', s.max_ticket;
  end if;

  select * into v_client from public.profiles where qr_token = p_qr for update;
  if not found then raise exception 'QR no válido'; end if;

  -- Evita doble registro accidental (mismo ticket escaneado dos veces en 2 minutos)
  if exists (select 1 from public.visits where client_id = v_client.id
             and amount = p_amount and created_at > now() - interval '2 minutes') then
    raise exception 'Esta visita ya se registró hace un momento';
  end if;

  v_before := public.client_summary(v_client.id);
  v_pct    := (v_before->'level'->>'cashback_pct')::numeric;
  if (v_before->>'is_birthday_month')::boolean then v_mult := s.birthday_multiplier; end if;
  v_cash   := round(p_amount * v_pct / 100 * v_mult, 2);
  v_first  := not exists (select 1 from public.visits where client_id = v_client.id);

  insert into public.visits (client_id, amount, cashback, level_id, note, created_by)
  values (v_client.id, p_amount, v_cash, (v_before->'level'->>'id')::smallint, p_note, auth.uid())
  returning id into v_visit;

  if v_cash > 0 then
    insert into public.wallet_ledger (client_id, kind, amount, visit_id, note, created_by)
    values (v_client.id, 'cashback', v_cash, v_visit,
            case when v_mult > 1 then 'Cashback x' || trim_scale(v_mult) || ' por cumpleaños' else null end, auth.uid());
  end if;

  if v_first and s.welcome_bonus > 0 then
    v_welcome := s.welcome_bonus;
    insert into public.wallet_ledger (client_id, kind, amount, visit_id, note, created_by)
    values (v_client.id, 'welcome', v_welcome, v_visit, 'Bono de bienvenida', auth.uid());
  end if;

  v_after := public.client_summary(v_client.id);
  return json_build_object(
    'cashback',       v_cash,
    'welcome_bonus',  v_welcome,
    'birthday_boost', v_mult > 1,
    'leveled_up',     (v_after->'level'->>'id') <> (v_before->'level'->>'id'),
    'summary',        v_after
  );
end $$;

-- Admin: canjear saldo como pago parcial de un ticket
create or replace function public.redeem_cashback(p_client uuid, p_amount numeric, p_ticket numeric)
returns json language plpgsql security definer set search_path = public as $$
declare s public.settings; v_bal numeric;
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  select * into s from public.settings;
  perform 1 from public.profiles where id = p_client for update;  -- bloquea para evitar canjes simultáneos
  if not found then raise exception 'Clienta no encontrada'; end if;

  select coalesce(sum(amount), 0) into v_bal from public.wallet_ledger where client_id = p_client;
  if p_amount is null or p_amount <= 0 then raise exception 'Monto inválido'; end if;
  if p_amount > v_bal then raise exception 'Saldo insuficiente (disponible %)', v_bal; end if;
  if p_ticket is null or p_ticket <= 0 or p_amount > round(p_ticket * s.max_redeem_pct / 100, 2) then
    raise exception 'Solo se puede pagar hasta el % del ticket con saldo', trim_scale(s.max_redeem_pct)::text || '%';
  end if;

  insert into public.wallet_ledger (client_id, kind, amount, note, created_by)
  values (p_client, 'redeem', -p_amount, 'Canje en ticket de $' || p_ticket, auth.uid());
  return public.client_summary(p_client);
end $$;

-- Clienta: cambiar su QR (si alguien le tomó foto)
create or replace function public.regenerate_qr()
returns uuid language sql security definer set search_path = public as $$
  update public.profiles set qr_token = gen_random_uuid() where id = auth.uid() returning qr_token;
$$;

-- Admin: cumpleaños próximos
create or replace function public.upcoming_birthdays(p_days int default 30)
returns table (client_id uuid, full_name text, phone text, birthday date,
               next_birthday date, days_left int, turning int, level_name text, gift_given boolean)
language plpgsql stable security definer set search_path = public as $$
declare today date := (now() at time zone 'America/Mexico_City')::date;
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  return query
    select p.id, p.full_name, p.phone, p.birthday,
           public.next_birthday(p.birthday, today) as nb,
           (public.next_birthday(p.birthday, today) - today)::int,
           (extract(year from public.next_birthday(p.birthday, today)) - extract(year from p.birthday))::int,
           ((public.client_summary(p.id))->'level'->>'name'),
           exists (select 1 from public.birthday_gifts g where g.client_id = p.id
                   and g.year = extract(year from public.next_birthday(p.birthday, today))::int)
      from public.profiles p
     where p.role = 'client'
       and public.next_birthday(p.birthday, today) - today <= p_days
     order by 5;
end $$;

-- Interno (solo Edge Function con service_role): resumen diario para el push
create or replace function public.birthday_digest()
returns json language sql stable security definer set search_path = public as $$
  with t as (select (now() at time zone 'America/Mexico_City')::date as today)
  select json_build_object(
    'today', coalesce((select json_agg(full_name) from public.profiles, t
                        where role = 'client' and public.next_birthday(birthday, t.today) = t.today), '[]'::json),
    'in_3_days', coalesce((select json_agg(full_name) from public.profiles, t
                        where role = 'client' and public.next_birthday(birthday, t.today) = t.today + 3), '[]'::json),
    'admin_ids', coalesce((select json_agg(id) from public.profiles where role = 'admin'), '[]'::json)
  );
$$;

-- Las funciones solo se ejecutan por quien debe
revoke execute on all functions in schema public from public, anon;
grant execute on function public.is_admin(), public.next_birthday(date, date),
  public.client_summary(uuid), public.find_client_by_qr(uuid),
  public.register_visit(uuid, numeric, text), public.redeem_cashback(uuid, numeric, numeric),
  public.regenerate_qr(), public.upcoming_birthdays(int)
  to authenticated;
revoke execute on function public.birthday_digest() from authenticated;
grant  execute on function public.birthday_digest() to service_role;

-- ---------------------------------------------------------------------
-- 6. Hazte admin (ejecuta UNA vez después de registrarte en la app)
-- ---------------------------------------------------------------------
-- update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'TU_CORREO@ejemplo.com');
