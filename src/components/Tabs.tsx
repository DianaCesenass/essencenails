'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import { Icon } from './Icon';
import { morphQr } from '@/lib/motion';
import { supabase } from '@/lib/supabase';
import { Empty, Sheet } from './ui';

type T = { href: string; ico: string; label: string; also?: string[] };
const CLIENT: T[] = [
  { href: '/app', ico: 'home', label: 'Inicio' },
  { href: '/app/agendar', ico: 'calendar', label: 'Citas' },
  { href: '/app/beneficios', ico: 'polish', label: 'Niveles' },
  { href: '/app/perfil', ico: 'user', label: 'Perfil' },
];
const ADMIN: T[] = [
  { href: '/admin', ico: 'home', label: 'Hoy' },
  { href: '/admin/agenda', ico: 'calendar', label: 'Agenda' },
  { href: '/admin/clientas', ico: 'users', label: 'Clientas', also: ['/admin/cumpleanos'] },
  { href: '/admin/finanzas', ico: 'chart', label: 'Finanzas' },
];

function Bar({ items, main, foot }: { items: T[]; main: React.ReactNode; foot?: React.ReactNode }) {
  const path = usePathname();
  const on = (t: T) => path === t.href || !!t.also?.includes(path) || (t.href === '/admin/finanzas' && path.startsWith(t.href));
  const link = (t: T) => (
    <li key={t.href}><Link href={t.href} aria-current={on(t) ? 'page' : undefined}><Icon name={t.ico} />{t.label}</Link></li>
  );
  return (
    <nav className="nav" aria-label="Navegación principal">
      <span className="wordmark" role="img" aria-label="Essence" />
      <ul>{items.slice(0, 2).map(link)}<li className="main">{main}</li>{items.slice(2).map(link)}</ul>
      {foot && <div className="foot">{foot}</div>}
    </nav>
  );
}

/**
 * Código de un solo uso: cambia en cuanto el salón lo escanea.
 * Al abrir se pide el vigente y luego se revisa cada 3 s para avisar que ya se leyó.
 */
export function QrSheet({ token, onClose }: { token: string; onClose: () => void }) {
  const [code, setCode] = useState<string | null>(null);
  const [next, setNext] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    let shown: string | null = null;
    const check = async () => {
      if (document.visibilityState !== 'visible') return;
      const sb = supabase();
      const { data: { session } } = await sb.auth.getSession();
      const { data } = session ? await sb.from('profiles').select('qr_token').eq('id', session.user.id).single() : { data: null };
      if (!live) return;
      const now: string = data?.qr_token ?? shown ?? token;
      if (!shown) { shown = now; setCode(now); } else if (now !== shown) { shown = now; setNext(now); }
    };
    check();
    const t = setInterval(check, 3000);
    return () => { live = false; clearInterval(t); };
  }, [token]);

  if (next) {
    return (
      <Sheet title="Código leído" onClose={onClose}>
        <Empty icon="check" title="Listo, ya te tenemos">Cuando registremos tu cobro verás tu cashback en tu saldo.</Empty>
        <div className="stack tight">
          <button type="button" className="btn" onClick={onClose}>Entendido</button>
          <button type="button" className="btn line" onClick={() => { setCode(next); setNext(null); }}>Mostrar un código nuevo</button>
        </div>
      </Sheet>
    );
  }
  return (
    <Sheet title="Tu código" onClose={onClose}>
      <div className="qr">
        <div>{code ? <QRCodeSVG value={`essence:${code}`} size={250} level="M" fgColor="#2B0714" title="Código QR de tu tarjeta" /> : <div className="sk" style={{ width: 250, height: 250 }} />}</div>
        <p className="muted" style={{ fontSize: 15, maxWidth: 280 }}>Muéstralo al pagar para sumar tu visita y tu cashback. Se usa una sola vez, así que las capturas no sirven.</p>
      </div>
    </Sheet>
  );
}

/** Abre y cierra el código con el efecto de crecer desde el ícono tocado */
export function useQrSheet(token: string) {
  const [open, setOpen] = useState(false);
  const icon = useRef<Element | null>(null);
  const show = (e: React.MouseEvent<HTMLButtonElement>) => {
    icon.current = e.currentTarget.querySelector('.ic, svg');
    morphQr(icon.current, true, () => setOpen(true));
  };
  const sheet = open && <QrSheet token={token} onClose={() => morphQr(icon.current, false, () => setOpen(false))} />;
  return { show, sheet };
}

/** Clienta: su código QR siempre a un toque, desde cualquier pantalla */
export function Tabs({ qr }: { qr: string }) {
  const { show, sheet } = useQrSheet(qr);
  return (
    <>
      <Bar items={CLIENT} main={<button type="button" onClick={show}><span className="ic"><Icon name="qr" /></span>Mi código</button>} />
      {sheet}
    </>
  );
}

export function AdminTabs() {
  return (
    <Bar items={ADMIN}
         main={<Link href="/admin/cobrar"><span className="ic"><Icon name="scan" /></span>Cobrar</Link>}
         foot={<Link href="/admin/ajustes"><Icon name="gear" />Ajustes</Link>} />
  );
}
