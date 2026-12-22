import { fmtDay, fmtTime, money, waLink, type Appointment } from './types';

export type ApptRow = Appointment & { profiles: { full_name: string; phone: string | null } | null };
export const APPT_SELECT = '*, profiles!appointments_client_id_fkey(full_name, phone)';

/** Tolerancia al llegar. También está escrita en los Términos y en la función notifications. */
export const LATE_MIN = 15;

export const apptName = (r: ApptRow) => r.profiles?.full_name ?? r.guest_name ?? 'Sin nombre';
export const apptPhone = (r: ApptRow) => r.profiles?.phone ?? r.guest_phone;

/** Pantalla de cobro con la cita ya cargada */
export function chargeHref(r: ApptRow) {
  if (r.client_id) return `/admin/cobrar?${new URLSearchParams({ clienta: r.client_id, cita: r.id })}`;
  return `/admin/finanzas/movimientos?${new URLSearchParams({
    tab: 'cobros', nuevo: '1', appt: r.id, name: r.guest_name ?? '', amount: String(r.est_price), service: r.services_label.split(' + ')[0],
  })}`;
}

export type Deposit = { deposit_amount: number; deposit_info: string; deposit_hold_hours: number };
/** Los datos de pago siguen con los [corchetes] de ejemplo: no se le muestran a nadie */
export const depositReady = (d: Deposit) => !!d.deposit_info.trim() && !d.deposit_info.includes('[');

/** Mensaje de WhatsApp listo para mandar, según el estado de la cita */
export function apptMessage(r: ApptRow, d: Deposit | null) {
  const hi = `Hola ${apptName(r).split(' ')[0]}`;
  const when = `${fmtDay(r.starts_at)}, ${fmtTime(r.starts_at)}`;
  if (r.status === 'confirmed') {
    return `${hi}, tu cita en Essence está confirmada 💅\n\n${when}\n${r.services_label}\nTotal aproximado: ${money(r.est_price)}\n\nSi necesitas cambiarla, avísanos por aquí.`;
  }
  if (r.status === 'pending_deposit' && d) {
    return `${hi}, sí tenemos lugar para tu cita en Essence 💅\n\n${when}\n${r.services_label}\n\nPara confirmarla, envíanos tu anticipo de ${money(d.deposit_amount)}. Se descuenta de tu servicio.${depositReady(d) ? `\n${d.deposit_info}` : ''}\n\nTe apartamos el horario ${d.deposit_hold_hours} horas. Mándanos tu comprobante por aquí.`;
  }
  if (r.status === 'cancelled') {
    return `${hi}, no podremos atenderte en Essence el ${when}. ¿Te ayudamos a buscar otro horario?`;
  }
  return `${hi}, te escribimos de Essence sobre tu cita del ${when}`;
}
export const apptWa = (r: ApptRow, d: Deposit | null) => {
  const phone = apptPhone(r);
  return phone ? waLink(phone, apptMessage(r, d)) : null;
};

/** Fecha YYYY-MM-DD en CDMX de un instante */
export const mxDate = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' });
export const dayStart = (ymd: string) => new Date(`${ymd}T00:00:00-06:00`).toISOString();
