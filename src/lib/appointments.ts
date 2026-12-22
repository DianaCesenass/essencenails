import type { Appointment } from './types';

export type ApptRow = Appointment & { profiles: { full_name: string; phone: string | null; qr_token: string } | null };
export const APPT_SELECT = '*, profiles!appointments_client_id_fkey(full_name, phone, qr_token)';

export const apptName = (r: ApptRow) => r.profiles?.full_name ?? r.guest_name ?? 'Sin nombre';
export const apptPhone = (r: ApptRow) => r.profiles?.phone ?? r.guest_phone;

/** Pantalla de cobro con la cita ya cargada */
export function chargeHref(r: ApptRow) {
  if (r.profiles) {
    return `/admin/cobrar?${new URLSearchParams({ qr: r.profiles.qr_token, monto: String(r.est_price), servicio: r.services_label })}`;
  }
  return `/admin/finanzas/movimientos?${new URLSearchParams({
    tab: 'cobros', nuevo: '1', appt: r.id, name: r.guest_name ?? '', amount: String(r.est_price), service: r.services_label.split(' + ')[0],
  })}`;
}

/** Fecha YYYY-MM-DD en CDMX de un instante */
export const mxDate = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' });
export const dayStart = (ymd: string) => new Date(`${ymd}T00:00:00-06:00`).toISOString();
