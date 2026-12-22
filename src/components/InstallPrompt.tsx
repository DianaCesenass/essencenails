'use client';
import { useEffect, useState } from 'react';
import { isStandalone } from '@/lib/push';
import { Icon } from './Icon';
import { Lead } from './ui';

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

export function InstallPrompt() {
  const [evt, setEvt] = useState<BIPEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    if (isStandalone()) return;
    try { if (localStorage.getItem('essence-install-dismissed')) return; } catch {}
    const ua = navigator.userAgent;
    if (/iPhone|iPad|iPod/.test(ua)) { setIos(true); setHidden(false); }
    const onPrompt = (e: Event) => { e.preventDefault(); setEvt(e as BIPEvent); setHidden(false); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  if (hidden) return null;
  const dismiss = () => { setHidden(true); try { localStorage.setItem('essence-install-dismissed', '1'); } catch {} };

  return (
    <div className="box stack" style={{ gap: 12, marginBottom: 28 }}>
      <div className="row">
        <Lead icon="phone" />
        <h3 className="grow">Instala Essence en tu celular</h3>
        <button type="button" className="icon-btn bare" onClick={dismiss} aria-label="Cerrar"><Icon name="close" /></button>
      </div>
      {ios ? (
        <p className="muted">En Safari toca <b>Compartir</b> (el cuadrito con flecha) y luego <b>Agregar a pantalla de inicio</b>.</p>
      ) : (
        <button type="button" className="btn soft" onClick={async () => { await evt?.prompt(); dismiss(); }}>Instalar app</button>
      )}
    </div>
  );
}
