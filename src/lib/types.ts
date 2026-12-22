export type Level = {
  id: number;
  name: string;
  min_visits: number;
  cashback_pct: number;
  perks: string;
  birthday_bonus: number;
  birthday_gift: string | null;
  booking_window_days: number;
  nail_art: 'none' | 'monthly' | 'every_visit';
};

export type NextAppointment = { id: string; starts_at: string; status: ApptStatus; services_label: string; staff: string } | null;

export type Summary = {
  client_id: string;
  full_name: string;
  phone: string | null;
  avatar: string;
  birthday: string;
  is_birthday_month: boolean;
  is_birthday_today: boolean;
  birthday_bonus_granted: boolean;
  gift_pending: boolean;
  balance: number;
  visits_in_window: number;
  window_months: number;
  level: Level;
  next_level: Level | null;
  visits_to_next: number;
  total_visits: number;
  last_visit_at: string | null;
  nail_art_status: 'none' | 'available' | 'used' | 'included';
  needs_deposit: boolean;
  next_appointment: NextAppointment;
};

export type LedgerRow = {
  id: number;
  kind: 'cashback' | 'welcome' | 'redeem' | 'adjust' | 'birthday';
  amount: number;
  note: string | null;
  created_at: string;
};

export type Service = {
  id: number;
  category: 'manos' | 'pies' | 'retiro' | 'extra';
  name: string;
  description: string | null;
  duration_min: number;
  price: number;
  price_from: boolean;
  perk: 'nail_art' | null;
  sort: number;
  active: boolean;
};

export type Slot = { slot_start: string; slot_staff_id: string; slot_staff_name: string };
export type Staff = { id: string; name: string };

export type ApptStatus = 'requested' | 'pending_deposit' | 'confirmed' | 'completed' | 'cancelled' | 'no_show';

export type Appointment = {
  id: string;
  client_id: string | null;
  guest_name: string | null;
  guest_phone: string | null;
  staff_id: string;
  starts_at: string;
  ends_at: string;
  status: ApptStatus;
  est_price: number;
  services_label: string;
  notes: string | null;
  created_at: string;
};

export const STATUS_LABEL: Record<ApptStatus, string> = {
  requested: 'Por confirmar',
  pending_deposit: 'Anticipo pendiente',
  confirmed: 'Confirmada',
  completed: 'Atendida',
  cancelled: 'Cancelada',
  no_show: 'No asistió',
};

export const AVATARS: Record<string, string> = {
  nails: '💅', flor: '🌸', brillo: '✨', mariposa: '🦋', luna: '🌙',
  diamante: '💎', fresa: '🍓', tulipan: '🌷', corazon: '🤍', cereza: '🍒',
};

export const money = (n: number | string) =>
  Number(n).toLocaleString('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: Number(n) % 1 ? 2 : 0 });

export const LEDGER_LABEL: Record<LedgerRow['kind'], string> = {
  cashback: 'Cashback de tu visita',
  welcome: 'Bono de bienvenida',
  redeem: 'Canje de saldo',
  adjust: 'Ajuste',
  birthday: 'Regalo de cumpleaños',
};

const TZ = 'America/Mexico_City';
export const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit', timeZone: TZ });
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
export const fmtDay = (iso: string) =>
  cap(new Date(iso).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long', timeZone: TZ }));
export const fmtDur = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}` : `${min} min`);

/** Fecha de hoy en CDMX como YYYY-MM-DD */
export const mxToday = () => new Date().toLocaleDateString('en-CA', { timeZone: TZ });
export const addDays = (ymd: string, n: number) => {
  const d = new Date(ymd + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
export const dayChip = (ymd: string) => {
  const d = new Date(ymd + 'T12:00:00Z');
  return {
    dow: d.toLocaleDateString('es-MX', { weekday: 'short', timeZone: 'UTC' }).replace('.', ''),
    day: d.getUTCDate(),
    month: d.toLocaleDateString('es-MX', { month: 'short', timeZone: 'UTC' }).replace('.', ''),
  };
};

export const waLink = (phone: string, text: string) => `https://wa.me/52${phone}?text=${encodeURIComponent(text)}`;
