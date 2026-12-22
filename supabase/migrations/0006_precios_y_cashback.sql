-- Cambios pedidos por Diana el 2026-12-21: cashback 1/2/3 %, bienvenida de $20 y servicio nuevo.
update public.levels set cashback_pct = 1, perks = replace(perks, '3% de cashback', '1% de cashback') where id = 1;
update public.levels set cashback_pct = 2, perks = replace(perks, '4% de cashback', '2% de cashback') where id = 2;
update public.levels set cashback_pct = 3, perks = replace(perks, '5% de cashback', '3% de cashback') where id = 3;

update public.settings set welcome_bonus = 20;

insert into public.services (category, name, description, duration_min, price, price_from, perk, sort)
select 'manos', 'Gel sencillo', 'Gel de un tono en uña natural', 60, 150, false, null, 0
where not exists (select 1 from public.services where name = 'Gel sencillo');
