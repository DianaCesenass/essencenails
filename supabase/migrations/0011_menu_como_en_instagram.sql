-- =====================================================================
-- 0011 · El menú se llama igual que en las historias de precios (27 dic 2026)
-- NO cambia precios, duraciones ni horarios. Solo nombres, descripciones y orden.
-- =====================================================================

-- La portada enseña los precios sin tener que crear cuenta (ya son públicos en Instagram)
grant select on public.services to anon;
drop policy if exists services_read_anon on public.services;
create policy services_read_anon on public.services for select to anon using (active);

update public.services s set name = v.name, description = v.descr, sort = v.sort
  from (values
    (13, 'Gel sencillo',                         'Gel sencillo',                  'Un tono en tu uña natural',     0),
    (1,  'Rubber (1 tono)',                      'Rubber base',                   'Nivelación, un tono',           1),
    (2,  'Soft gel · set completo',              'Soft gel, set completo',        'Uñas largas con tips',          2),
    (3,  'Soft gel · retoque',                   'Soft gel, retoque',             'Mantenimiento de tu set',       3),
    (4,  'Gel de construcción',                  'Builder gel',                   'Para alargar o reforzar',       4),
    (15, 'Gel en pies',                          'Gel en pies',                   'Un tono',                       0),
    (16, 'Gel en manos y pies',                  'Gel en manos y pies',           'En la misma cita',              1),
    (5,  'Pedicure con gel',                     'Pedicure con gel',              'Con tina y exfoliación',        2),
    (14, 'Retiro de gel regular',                'Retiro de gel regular',         'En uña natural',                0),
    (7,  'Retiro de producto',                   'Retiro de rubber o soft gel',   'Retiro de producto',            1),
    (8,  'Retiro de acrílico o builder',         'Retiro de acrílico o builder',  'También de otro salón',         2),
    (9,  'Nail art sencillo (2 uñas)',           'Nail art sencillo',             'En 2 uñas',                     1),
    (11, 'Efectos (cromo, aurora, ojo de gato)', 'Efectos',                       'Cromo, aurora u ojo de gato',   2),
    (12, 'Cristalería',                          'Cristalería',                   'Piedras y cristales',           3),
    (10, 'Diseño elaborado',                     'Diseño elaborado',              'A mano, 3D o encapsulado',      4)
  ) as v(id, antes, name, descr, sort)
 where s.id = v.id and s.name = v.antes;   -- si ya le cambiaste el nombre en Ajustes, se respeta

-- Pedicure spa se guarda para cuando haya tarima: queda oculto, no borrado (se prende en Ajustes > Servicios)
update public.services set active = false where id = 6 and name = 'Pedicure spa';
