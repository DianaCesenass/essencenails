'use client';
import { supabase } from './supabase';

function urlBase64ToUint8Array(base64: string) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b64);
  const arr = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
  return arr;
}

export function pushSupported() {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

export function isStandalone() {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(display-mode: standalone)').matches ||
    // @ts-expect-error propiedad solo de iOS
    window.navigator.standalone === true;
}

export async function currentSubscription() {
  if (!pushSupported()) return null;
  const reg = await navigator.serviceWorker.ready;
  return reg.pushManager.getSubscription();
}

export async function enablePush(): Promise<string> {
  if (!pushSupported()) {
    return 'Este navegador no admite notificaciones. En iPhone, primero instala la app en la pantalla de inicio y ábrela desde ahí.';
  }
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return 'No diste permiso de notificaciones. Actívalo en la configuración del navegador.';

  const reg = await navigator.serviceWorker.ready;
  // Si en este celular quedaron los avisos de otra cuenta, empieza de cero
  if (!await pushIsMine()) await (await reg.pushManager.getSubscription())?.unsubscribe();
  const sub = await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!),
  });
  const json = sub.toJSON();
  const { error } = await supabase().from('push_subscriptions').upsert(
    { endpoint: sub.endpoint, p256dh: json.keys!.p256dh, auth: json.keys!.auth },
    { onConflict: 'endpoint', ignoreDuplicates: true },
  );
  if (error) return 'No se pudo guardar la suscripción: ' + error.message;
  supabase().functions.invoke('notifications', { body: { event: 'prueba' } }).catch(() => {});
  return 'ok';
}

/** Los avisos de este celular están prendidos y son de la cuenta con sesión */
export async function pushIsMine() {
  const sub = await currentSubscription();
  if (!sub) return false;
  const { data } = await supabase().from('push_subscriptions').select('id').eq('endpoint', sub.endpoint).maybeSingle();
  return !!data;
}

/** Avisa por push del último cambio de una cita. La función decide a quién y qué decir. */
export function notifyAppt(id: string) {
  supabase().functions.invoke('notifications', { body: { event: 'cita', id } }).catch(() => {});
}

/** Cierra sesión y apaga los avisos de esta cuenta en este celular */
export async function signOut() {
  await Promise.race([disablePush().catch(() => {}), new Promise((r) => setTimeout(r, 3000))]);
  await supabase().auth.signOut();
}

export async function disablePush() {
  const sub = await currentSubscription();
  if (!sub) return;
  await supabase().from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
  await sub.unsubscribe();
}
