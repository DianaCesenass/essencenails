// Supabase Edge Function: avisos push de Essence.
//   Con x-cron-secret (tareas programadas):
//   job "morning" (8:00):  a las admins → resumen del día (citas, anticipos, cumpleaños)
//                          a la cumpleañera → felicitación con su regalo
//   job "evening" (18:00): a clientas → recordatorio de su cita de mañana, aviso de retoque y de nivel por vencer
//   Desde la app, con la sesión de quien llama:
//   event "cita":          solicitud o cancelación de la clienta → a las admins
//                          aceptada, con anticipo o rechazada por la admin → a la clienta
//   event "prueba":        a quien acaba de activar sus avisos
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

const admins = async () => ((await sb.from('profiles').select('id').eq('role', 'admin')).data ?? []).map((p) => p.id as string);
const day = (iso: string) => new Date(iso).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Mexico_City' }).replace(/^./, (c) => c.toUpperCase());

/** Aviso de un cambio de cita. El texto sale de la base, nunca de lo que mande la app. */
async function apptEvent(caller: string, id: string) {
  const { data: a } = await sb.from('appointments')
    .select('id, client_id, status, status_at, created_at, starts_at, services_label, profiles!appointments_client_id_fkey(full_name)').eq('id', id).maybeSingle();
  if (!a?.client_id) return 0;
  const isAdmin = (await admins()).includes(caller);
  if (caller !== a.client_id && !isAdmin) return 0;
  // Solo cambios de hace un momento, para que no se puedan repetir avisos viejos
  if (Date.now() - Math.max(Date.parse(a.status_at), Date.parse(a.created_at)) > 3 * 60_000) return 0;

  const when = `${day(a.starts_at)}, ${time(a.starts_at)}`;
  const name = (a.profiles as unknown as { full_name: string } | null)?.full_name ?? 'Clienta';
  const tag = `cita-${a.id}`;
  const agenda = `/admin/agenda?fecha=${new Date(a.starts_at).toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' })}&cita=${a.id}`;
  if (a.status === 'requested') {
    return sendTo(await admins(), { title: `${name} pide una cita`, body: `${when}\n${a.services_label}. Toca para aceptarla.`, url: agenda, tag });
  }
  if (a.status === 'cancelled' && caller === a.client_id) {
    return sendTo(await admins(), { title: `${name} canceló su cita`, body: `${when}\nEl horario quedó libre.`, url: agenda, tag });
  }
  if (!isAdmin) return 0;
  const { data: s } = await sb.from('settings').select('deposit_amount, deposit_hold_hours').single();
  const text: Record<string, [string, string]> = {
    confirmed: ['Tu cita está confirmada 💅', `${when}\n${a.services_label}. ¡Te esperamos!`],
    pending_deposit: ['Falta tu anticipo', `${when}\nEnvía ${money(s?.deposit_amount ?? 0)} en las próximas ${s?.deposit_hold_hours ?? 12} horas para confirmar tu cita.`],
    cancelled: ['No pudimos tomar tu cita', `${when}\nElige otro horario en la app o escríbenos.`],
  };
  const m = text[a.status];
  return m ? sendTo([a.client_id], { title: m[0], body: m[1], url: '/app/agendar', tag }) : 0;
}

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const vapid = () => webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT')!, Deno.env.get('VAPID_PUBLIC_KEY')!, Deno.env.get('VAPID_PRIVATE_KEY')!);

async function fromApp(req: Request) {
  const { data: { user } } = await sb.auth.getUser(req.headers.get('authorization')!.replace(/^Bearer /i, ''));
  if (!user) return Response.json({ error: 'No autorizado' }, { status: 401, headers: CORS });
  const { event, id } = (await req.json().catch(() => null)) ?? {};
  vapid();
  let sent = 0;
  if (event === 'cita' && typeof id === 'string' && /^[0-9a-f-]{36}$/i.test(id)) sent = await apptEvent(user.id, id);
  if (event === 'prueba') sent = await sendTo([user.id], { title: 'Avisos activados', body: 'Así te van a llegar los avisos de Essence.', url: '/', tag: 'prueba' });
  return Response.json({ sent }, { headers: CORS });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.headers.has('authorization') && !req.headers.has('x-cron-secret')) return fromApp(req);

  const secret = Deno.env.get('CRON_SECRET');
  if (!secret || req.headers.get('x-cron-secret') !== secret) return new Response('forbidden', { status: 403 });
  vapid();
  const { job } = await req.json().catch(() => ({ job: 'morning' }));
  const today = new Date().toISOString().slice(0, 10);
  let sent = 0;

  if (job === 'morning') {
    const { data: d, error } = await sb.rpc('morning_digest');
    if (error) return new Response(error.message, { status: 500 });

    const lines: string[] = [];
    if (d.appointments_today) lines.push(`📅 ${d.appointments_today} citas hoy`);
    if (d.pending_requests) lines.push(`🙋‍♀️ ${d.pending_requests} citas por aceptar`);
    if (d.pending_deposits) lines.push(`⏳ ${d.pending_deposits} anticipos por confirmar`);
    for (const b of d.birthdays_today) lines.push(`🎂 Hoy cumple ${b.name}${b.gift ? ` (entregar ${b.gift.toLowerCase()})` : ''}`);
    for (const b of d.birthdays_in_3) lines.push(`🎁 En 3 días: ${b.name}${b.gift ? ` · prepara ${b.gift.toLowerCase()}` : ''}`);
    if (lines.length) {
      sent += await sendTo(d.admin_ids, { title: 'Buenos días, Essence', body: lines.join('\n'), url: '/admin/agenda', tag: `admin-${today}` });
    }
    for (const b of d.birthdays_today) {
      sent += await sendTo([b.id], {
        title: `¡Feliz cumpleaños! 🎂`,
        body: `Te regalamos ${money(b.bonus)} en tu monedero Essence${b.gift ? ` y un ${b.gift.toLowerCase()} en tu próxima visita` : ''}.`,
        url: '/app', tag: `bday-${today}`,
      });
    }
  }

  if (job === 'evening') {
    const { data: d, error } = await sb.rpc('evening_digest');
    if (error) return new Response(error.message, { status: 500 });
    for (const r of d.reminders) {
      sent += await sendTo([r.user_id], r.status === 'pending_deposit'
        ? { title: 'Tu cita de mañana está sin confirmar', body: `${time(r.starts_at)} · ${r.label}. Envía tu anticipo para no perder el horario.`, url: '/app/agendar', tag: `rem-${today}` }
        : { title: 'Mañana te esperamos 💅', body: `${time(r.starts_at)} · ${r.label}. Te esperamos hasta 15 minutos después de tu hora. Si no puedes venir, avísanos por WhatsApp.`, url: '/app/agendar', tag: `rem-${today}` });
    }
    for (const r of d.levels) {
      const date = new Date(`${r.expires_on}T12:00:00Z`).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', timeZone: 'UTC' });
      sent += await sendTo([r.user_id], {
        title: `Conserva tu nivel ${r.level}`,
        body: `Te ${r.visits_needed === 1 ? 'falta 1 visita' : `faltan ${r.visits_needed} visitas`} antes del ${date} para seguir en ${r.level}.`,
        url: '/app/agendar', tag: `nivel-${today}`,
      });
    }
    for (const r of d.rebook) {
      sent += await sendTo([r.user_id], {
        title: `${r.name}, ¿agendamos tu retoque?`,
        body: 'Ya toca tu retoque. Aparta tu horario antes de que se llene la agenda.',
        url: '/app/agendar', tag: `rebook-${today}`,
      });
    }
  }

  return Response.json({ job, sent });
});
