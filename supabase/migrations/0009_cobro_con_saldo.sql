-- =====================================================================
--  Essence Club · 0009: cobro con saldo en un solo paso
--  Descuenta el saldo y registra el cobro juntos: si algo falla no se guarda nada,
--  y el tope (settings.max_redeem_pct) se revisa una sola vez por cuenta.
-- =====================================================================
create function public.checkout_client(
  p_client uuid, p_amount numeric, p_method text, p_service text,
  p_redeem numeric default 0, p_source text default null, p_extras text default null,
  p_appointment uuid default null)
returns json language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  if p_client is null then raise exception 'Clienta no encontrada'; end if;
  if coalesce(p_redeem, 0) < 0 then raise exception 'Monto inválido'; end if;
  if coalesce(p_redeem, 0) > 0 then
    perform public.redeem_cashback(p_client, p_redeem, p_amount);
  end if;
  return public.checkout(p_amount => p_amount, p_method => p_method, p_service => p_service, p_source => p_source,
                         p_extras => p_extras, p_appointment => p_appointment, p_note => left(p_extras, 140), p_client => p_client);
end $$;
revoke execute on function public.checkout_client(uuid, numeric, text, text, numeric, text, text, uuid) from public, anon;
grant  execute on function public.checkout_client(uuid, numeric, text, text, numeric, text, text, uuid) to authenticated;
