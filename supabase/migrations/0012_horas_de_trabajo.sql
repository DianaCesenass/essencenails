-- =====================================================================
-- 0012 · Horas de trabajo al mes, para saber cuánto te deja cada hora
-- 75 horas es la cuenta con la que se revisaron los precios (27 dic 2026). Se cambia en Finanzas > Metas y gastos fijos.
-- No cambia precios, ventas ni gastos.
-- =====================================================================
alter table public.finance_settings
  add column if not exists work_hours numeric(5,1) not null default 75 check (work_hours between 1 and 400);
