/**
 * Lógica del semáforo financiero de Essence.
 *
 * Meta mensual de ventas para que te queden U pesos libres:
 *   ventas = (gastos fijos − rentas de estación + U) / (1 − %insumos [− %fondo si así se configura])
 *   Nivel 1 · U = 0           → mínimo: sostener el local (amarillo)
 *   Nivel 2 · U = tu sueldo   → local + tu sueldo base (verde)
 *   Nivel 3 · U = lo ideal    → lo ideal (verde intenso)
 * La meta de cada día es proporcional a cuántas citas caben ese día
 * (un sábado con 4 citas pesa el doble que un martes con 2).
 */

export type FinanceSettings = {
  supplies_pct: number;
  reserve_pct: number;
  profit_goal: number;
  strong_profit_goal: number;
  target_ticket: number;
  weekday_capacity: number[]; // [dom..sáb]
  include_reserve: boolean;
  work_hours?: number; // horas de trabajo al mes (reparten el local y tu sueldo por hora)
};
export type FixedCost = { id: number; name: string; amount: number; active: boolean; sort: number };
export type Sale = {
  id: string; sold_on: string; sold_at: string; client_name: string; source: string; service: string;
  extras: string | null; amount: number; payment_method: string; duration_min: number | null; visit_id: string | null;
};
export type Expense = { id: number; spent_on: string; kind: string; concept: string; amount: number; receipt_url: string | null };
export type Rental = { id: number; month: string; tenant: string; shift: string; amount: number; paid: boolean };

export type Light = 'red' | 'yellow' | 'green' | 'top' | 'off';
export const LIGHT_LABEL: Record<Light, string> = {
  red: 'No cubre el local',
  yellow: 'Mínimo: el local se sostiene',
  green: 'Local y tu sueldo cubiertos',
  top: 'Lo ideal',
  off: 'Cerrado',
};

export type Goals = { keep: number; gain: number; strong: number };

const n = (v: unknown) => Number(v) || 0;

/** Lista de fechas YYYY-MM-DD de un mes YYYY-MM */
export function monthDays(ym: string): string[] {
  const [y, m] = ym.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: last }, (_, i) => `${ym}-${String(i + 1).padStart(2, '0')}`);
}
export const weekday = (ymd: string) => new Date(ymd + 'T12:00:00Z').getUTCDay();
export const slotsOf = (ymd: string, s: FinanceSettings) => n(s.weekday_capacity[weekday(ymd)]);

/** Metas mensuales de ventas para cada luz del semáforo */
export function monthlyGoals(s: FinanceSettings, fixed: FixedCost[], rentals: Rental[]) {
  const fixedBudget = fixed.filter((f) => f.active).reduce((a, f) => a + n(f.amount), 0);
  const rentalIncome = rentals.reduce((a, r) => a + n(r.amount), 0);
  const fixedNet = Math.max(0, fixedBudget - rentalIncome);
  const margin = 1 - (n(s.supplies_pct) + (s.include_reserve ? n(s.reserve_pct) : 0)) / 100; // lo que queda de cada peso vendido
  const salesFor = (profit: number) => Math.max(0, (fixedNet - Math.max(0, rentalIncome - fixedBudget) + profit) / margin);
  const goals: Goals = { keep: salesFor(0), gain: salesFor(n(s.profit_goal)), strong: salesFor(n(s.strong_profit_goal)) };
  return { fixedBudget, rentalIncome, fixedNet, margin, goals };
}

export function lightFor(sales: number, g: Goals, open = true): Light {
  if (!open && sales === 0) return 'off';
  if (sales >= g.strong && g.strong > 0) return 'top';
  if (sales >= g.gain && g.gain > 0) return 'green';
  if (sales >= g.keep) return 'yellow';
  return 'red';
}

const scale = (g: Goals, f: number): Goals => ({ keep: g.keep * f, gain: g.gain * f, strong: g.strong * f });

export const workHours = (s: FinanceSettings) => n(s.work_hours) || 75;
/** Lo que tiene que dejarte cada hora para llegar a tu sueldo */
export const hourGoal = (s: FinanceSettings) => n(s.profit_goal) / workHours(s);
/** Lo que te deja una hora de un servicio, ya sin material (ni fondo, si lo cuentas) ni la parte del local */
export function perHour(price: number, minutes: number, s: FinanceSettings, margin: number, fixedNet: number) {
  return (n(price) * margin) / (n(minutes) / 60) - fixedNet / workHours(s);
}
/** Cómo se reparte un cobro cuando el mes llega a tu sueldo: material, fondo (si lo cuentas), local y tú */
export function split(amount: number, s: FinanceSettings, margin: number, fixedNet: number, gain: number) {
  const supplies = amount * n(s.supplies_pct) / 100;
  const reserve = s.include_reserve ? amount * n(s.reserve_pct) / 100 : 0;
  const local = Math.min(amount * margin, gain > 0 ? amount * fixedNet / gain : 0);
  return { supplies, reserve, local, you: amount - supplies - reserve - local };
}

/** Lo que te deja una cita de un servicio, y a dónde se va el resto: la parte del local depende del tiempo que ocupa */
export function perVisit(price: number, minutes: number, s: FinanceSettings, margin: number, fixedNet: number) {
  const hours = n(minutes) / 60;
  const local = (fixedNet / workHours(s)) * hours;
  return { apart: n(price) * (1 - margin), local, you: n(price) * margin - local, hour: perHour(price, minutes, s, margin, fixedNet) };
}

export type DayRow = { date: string; slots: number; sales: number; count: number; goals: Goals; light: Light; future: boolean };

/** Todo lo que necesita el tablero para un mes */
export function buildMonth(ym: string, today: string, s: FinanceSettings, fixed: FixedCost[], rentals: Rental[], sales: Sale[]) {
  const base = monthlyGoals(s, fixed, rentals);
  const days = monthDays(ym);
  const totalSlots = days.reduce((a, d) => a + slotsOf(d, s), 0) || 1;
  const byDay: Record<string, { sales: number; count: number }> = {};
  for (const x of sales) {
    byDay[x.sold_on] ??= { sales: 0, count: 0 };
    byDay[x.sold_on].sales += n(x.amount);
    byDay[x.sold_on].count += 1;
  }

  const rows: DayRow[] = days.map((date) => {
    const slots = slotsOf(date, s);
    const goals = scale(base.goals, slots / totalSlots);
    const d = byDay[date] ?? { sales: 0, count: 0 };
    const future = date > today;
    return { date, slots, sales: d.sales, count: d.count, goals, future,
             light: future ? 'off' : lightFor(d.sales, goals, slots > 0) };
  });

  const totalSales = rows.reduce((a, r) => a + r.sales, 0);
  const totalCount = rows.reduce((a, r) => a + r.count, 0);
  const isCurrent = today.startsWith(ym);
  const isPast = ym < today.slice(0, 7);

  // Acumulado a la fecha contra la meta acumulada a la fecha
  const elapsed = rows.filter((r) => r.date <= today);
  const elapsedSlots = elapsed.reduce((a, r) => a + r.slots, 0);
  const toDate = scale(base.goals, (isPast ? totalSlots : elapsedSlots) / totalSlots);
  const toDateLight = lightFor(totalSales, toDate);

  // Proyección al cierre al ritmo actual (ventas por cita disponible)
  const projection = isPast ? totalSales : elapsedSlots > 0 ? (totalSales / elapsedSlots) * totalSlots : 0;

  // Meta de hoy ajustada: lo que falta del mes repartido entre los días que quedan (incluido hoy)
  let today_: null | { row: DayRow; adjusted: Goals; before: number } = null;
  if (isCurrent) {
    const row = rows.find((r) => r.date === today)!;
    const before = rows.filter((r) => r.date < today).reduce((a, r) => a + r.sales, 0);
    const remainingSlots = rows.filter((r) => r.date >= today).reduce((a, r) => a + r.slots, 0);
    const part = remainingSlots > 0 ? row.slots / remainingSlots : 0;
    // Nunca menos que la meta normal del día; sube solo si el mes va atrasado
    const adj = (goal: number, normal: number) => Math.max(normal, (goal - before) * part);
    today_ = { row, before, adjusted: {
      keep: adj(base.goals.keep, row.goals.keep), gain: adj(base.goals.gain, row.goals.gain), strong: adj(base.goals.strong, row.goals.strong) } };
  }

  return { ...base, rows, totalSlots, totalSales, totalCount, toDate, toDateLight, projection, today: today_, isCurrent, isPast };
}

export type Month = ReturnType<typeof buildMonth>;

/** Días del mes agrupados de lunes a domingo (la primera y la última semana pueden venir incompletas) */
export function weeksOf(rows: DayRow[]): DayRow[][] {
  const weeks: DayRow[][] = [];
  for (const r of rows) {
    if (!weeks.length || weekday(r.date) === 1) weeks.push([]);
    weeks[weeks.length - 1].push(r);
  }
  return weeks;
}
/** Ventas, cobros y metas de varios días juntos */
export const sumDays = (rows: DayRow[]) => rows.reduce((a, r) => ({
  sales: a.sales + r.sales, count: a.count + r.count, slots: a.slots + r.slots,
  goals: { keep: a.goals.keep + r.goals.keep, gain: a.goals.gain + r.goals.gain, strong: a.goals.strong + r.goals.strong },
}), { sales: 0, count: 0, slots: 0, goals: { keep: 0, gain: 0, strong: 0 } });
/** Cuántas citas caben todavía en el mes, contando hoy */
export const slotsLeft = (rows: DayRow[], today: string) =>
  rows.filter((r) => r.date >= today).reduce((a, r) => a + Math.max(0, r.slots - (r.date === today ? r.count : 0)), 0);

/** Estado de resultados del mes */
export function statement(s: FinanceSettings, fixedBudget: number, sales: number, rentals: Rental[], expenses: Expense[], redeemed: number) {
  const sum = (k: string) => expenses.filter((e) => e.kind === k).reduce((a, e) => a + n(e.amount), 0);
  const rentalIncome = rentals.reduce((a, r) => a + n(r.amount), 0);
  const rentalPaid = rentals.filter((r) => r.paid).reduce((a, r) => a + n(r.amount), 0);
  const supplies = sales * n(s.supplies_pct) / 100;
  const reserve = sales * n(s.reserve_pct) / 100;
  const other = sum('Otro');
  const free = sales + rentalIncome - redeemed - supplies - fixedBudget - other; // libre para ti, antes de apartar el fondo
  const profit = free - reserve;
  return {
    sales, rentalIncome, rentalPaid, redeemed, supplies, suppliesReal: sum('Insumo'), reserve,
    reserveUsed: sum('Equipo') + sum('Trámite'), fixedBudget, fixedReal: sum('Fijo'), other, free, profit,
    suppliesRealPct: sales > 0 ? (sum('Insumo') / sales) * 100 : 0,
  };
}

export const money0 = (v: number) => v.toLocaleString('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 });
export const ymOf = (ymd: string) => ymd.slice(0, 7);
export const shiftMonth = (ym: string, d: number) => {
  const [y, m] = ym.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1 + d, 1));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}`;
};
export const plural = (v: number, one: string, many = one + 's') => `${v} ${v === 1 ? one : many}`;
/** "enero", para usar dentro de una frase */
export const monthWord = (ym: string) => new Date(ym + '-15T12:00:00Z').toLocaleDateString('es-MX', { month: 'long', timeZone: 'UTC' });
export const monthName = (ym: string) => {
  const t = new Date(ym + '-15T12:00:00Z').toLocaleDateString('es-MX', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return t.charAt(0).toUpperCase() + t.slice(1);
};
