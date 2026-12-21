// Supabase Edge Function: avisos push de Essence.
//   job "morning" (8:00):  a las admins → resumen del día (citas, anticipos, cumpleaños)
//                          a la cumpleañera → felicitación con su regalo
//   job "evening" (18:00): a clientas → recordatorio de su cita de mañana y aviso de retoque
// Despliegue:  supabase functions deploy notifications --no-verify-jwt
// Secretos:    supabase secrets set VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... VAPID_SUBJECT=mailto:tu@correo.com CRON_SECRET=...
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

type Msg = { title: string; body: string; url: string; tag: string };
const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const money = (n: number) => `$${Number(n).toLocaleString('es-MX', { maximumFractionDigits: 0 })}`;
const time = (iso: string) => new Date(iso).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Mexico_City' });

async function sendTo(userIds: string[], msg: Msg) {
  if (!userIds.length) return 0;
  const { data: subs } = await sb.from('push_subscriptions').select('id, endpoint, p256dh, auth').in('user_id', userIds);
  let sent = 0;
  for (const s of subs ?? []) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(msg));
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await sb.from('push_subscriptions').delete().eq('id', s.id);
    }
  }
  return sent;
}

Deno.serve(async (req) => {
  const secret = Deno.env.get('CRON_SECRET');
  if (!secret || req.headers.get('x-cron-secret') !== secret) return new Response('forbidden', { status: 403 });
  webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT')!, Deno.env.get('VAPID_PUBLIC_KEY')!, Deno.env.get('VAPID_PRIVATE_KEY')!);
  const { job } = await req.json().catch(() => ({ job: 'morning' }));
  const day = new Date().toISOString().slice(0, 10);
  let sent = 0;

  if (job === 'morning') {
    const { data: d, error } = await sb.rpc('morning_digest');
    if (error) return new Response(error.message, { status: 500 });

    const lines: string[] = [];
    if (d.appointments_today) lines.push(`📅 ${d.appointments_today} citas hoy`);
    if (d.pending_deposits) lines.push(`⏳ ${d.pending_deposits} anticipos por confirmar`);
    for (const b of d.birthdays_today) lines.push(`🎂 Hoy cumple ${b.name}${b.gift ? ` (entregar ${b.gift.toLowerCase()})` : ''}`);
    for (const b of d.birthdays_in_3) lines.push(`🎁 En 3 días: ${b.name}${b.gift ? ` · prepara ${b.gift.toLowerCase()}` : ''}`);
    if (lines.length) {
      sent += await sendTo(d.admin_ids, { title: 'Buenos días, Essence', body: lines.join('\n'), url: '/admin/agenda', tag: `admin-${day}` });
    }
    for (const b of d.birthdays_today) {
      sent += await sendTo([b.id], {
        title: `¡Feliz cumpleaños! 🎂`,
        body: `Te regalamos ${money(b.bonus)} en tu monedero Essence${b.gift ? ` y un ${b.gift.toLowerCase()} en tu próxima visita` : ''}.`,
        url: '/app', tag: `bday-${day}`,
      });
    }
  }

  if (job === 'evening') {
    const { data: d, error } = await sb.rpc('evening_digest');
    if (error) return new Response(error.message, { status: 500 });
    for (const r of d.reminders) {
      sent += await sendTo([r.user_id], r.status === 'pending_deposit'
        ? { title: 'Tu cita de mañana está sin confirmar', body: `${time(r.starts_at)} · ${r.label}. Envía tu anticipo para no perder el horario.`, url: '/app/agendar', tag: `rem-${day}` }
        : { title: 'Mañana te esperamos 💅', body: `${time(r.starts_at)} · ${r.label}. Si no puedes venir, cancela desde la app.`, url: '/app/agendar', tag: `rem-${day}` });
    }
    for (const r of d.rebook) {
      sent += await sendTo([r.user_id], {
        title: `${r.name}, ¿agendamos tu retoque?`,
        body: 'Ya toca tu retoque. Aparta tu horario antes de que se llene la agenda.',
        url: '/app/agendar', tag: `rebook-${day}`,
      });
    }
  }

  return Response.json({ job, sent });
});
