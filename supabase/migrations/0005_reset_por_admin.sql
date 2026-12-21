-- =====================================================================
--  Essence Club · 0004: la admin restablece contraseñas (sin correo)
--  + tareas automáticas (pg_cron). Ejecuta después de 0004.
-- =====================================================================

alter table public.profiles add column must_change_password boolean not null default false;

-- Admin: genera una contraseña temporal para una clienta y la obliga a cambiarla al entrar
create or replace function public.admin_reset_password(p_client uuid)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_chars text := 'abcdefghjkmnpqrstuvwxyz23456789';   -- sin letras confusas (l, i, o, 0, 1)
  v_temp  text := '';
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  if not exists (select 1 from public.profiles where id = p_client and role = 'client') then
    raise exception 'Clienta no encontrada';
  end if;
  for i in 1..8 loop
    v_temp := v_temp || substr(v_chars, 1 + floor(random() * length(v_chars))::int, 1);
  end loop;
  v_temp := 'essence-' || v_temp;

  update auth.users
     set encrypted_password = extensions.crypt(v_temp, extensions.gen_salt('bf')),
         updated_at = now()
   where id = p_client;
  delete from auth.sessions where user_id = p_client;           -- cierra sus sesiones abiertas
  update public.profiles set must_change_password = true where id = p_client;
  return v_temp;
end $$;

-- Clienta: avisa que ya cambió la contraseña temporal
create or replace function public.password_changed()
returns void language sql security definer set search_path = public as $$
  update public.profiles set must_change_password = false where id = auth.uid();
$$;

revoke execute on function public.admin_reset_password(uuid), public.password_changed() from public, anon;
grant execute on function public.admin_reset_password(uuid), public.password_changed() to authenticated;
