'use client';
import { useEffect, useState } from 'react';
import { currentSubscription, disablePush, enablePush, isStandalone, pushSupported } from '@/lib/push';
import { Item, Lead, Switch } from './ui';

/** Renglón para prender o apagar los avisos push en este celular */
export function PushRow({ title, sub }: { title: string; sub: string }) {
  const [on, setOn] = useState<boolean | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [iosWeb, setIosWeb] = useState(false);
  useEffect(() => {
    setIosWeb(/iPhone|iPad/.test(navigator.userAgent) && !isStandalone());
    if (!pushSupported()) { setOn(false); return; }
    currentSubscription().then((s) => setOn(!!s)).catch(() => setOn(false));
    // Si el service worker tarda, no dejes el control bloqueado
    const t = setTimeout(() => setOn((v) => v ?? false), 4000);
    return () => clearTimeout(t);
  }, []);
  const toggle = async () => {
    setErr(null);
    if (on) { await disablePush(); setOn(false); return; }
    const r = await enablePush();
    if (r === 'ok') setOn(true); else setErr(r);
  };
  return (
    <>
      <Item lead={<Lead icon="bell" tone="ice" />} title={title} sub={sub} end={<Switch label={title} on={!!on} disabled={on === null} onChange={toggle} />} />
      {iosWeb && <p className="muted" style={{ padding: '0 16px 16px' }}>En iPhone, instala la app en tu pantalla de inicio y ábrela desde ahí para activarlos.</p>}
      {err && <div className="msg err" role="alert" style={{ margin: '0 16px 16px' }}>{err}</div>}
    </>
  );
}
