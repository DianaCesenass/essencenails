'use client';
import { useEffect, useState } from 'react';
import { disablePush, enablePush, isStandalone, pushIsMine, pushSupported } from '@/lib/push';
import { Group, Item, Lead, Switch, notify } from './ui';

/** Renglón para prender o apagar los avisos push en este celular. `invite`: solo aparece si están apagados. */
export function PushRow({ title, sub, invite }: { title: string; sub: string; invite?: boolean }) {
  const [on, setOn] = useState<boolean | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [iosWeb, setIosWeb] = useState(false);
  useEffect(() => {
    setIosWeb(/iPhone|iPad/.test(navigator.userAgent) && !isStandalone());
    if (!pushSupported()) { setOn(false); return; }
    pushIsMine().then(setOn).catch(() => setOn(false));
    // Si el service worker tarda, no dejes el control bloqueado
    const t = setTimeout(() => setOn((v) => v ?? false), 4000);
    return () => clearTimeout(t);
  }, []);
  const toggle = async () => {
    setErr(null);
    if (on) { await disablePush(); setOn(false); return; }
    const r = await enablePush();
    if (r === 'ok') { setOn(true); notify('Avisos activados. Te mandamos uno de prueba.'); } else setErr(r);
  };
  if (invite && (on === null || on)) return null;
  const row = (
    <>
      <Item lead={<Lead icon="bell" tone="ice" />} title={title} sub={sub} end={<Switch label={title} on={!!on} disabled={on === null} onChange={toggle} />} />
      {iosWeb && <p className="muted" style={{ padding: '0 16px 16px' }}>En iPhone, instala la app en tu pantalla de inicio y ábrela desde ahí para activarlos.</p>}
      {err && <div className="msg err" role="alert" style={{ margin: '0 16px 16px' }}>{err}</div>}
    </>
  );
  return invite ? <Group flush>{row}</Group> : row;
}
