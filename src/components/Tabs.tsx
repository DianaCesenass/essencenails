'use client';
import Link from 'next/link';
import { useState } from 'react';
import { usePathname } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import { Icon } from './Icon';
import { Sheet } from './ui';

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

export function QrSheet({ token, onClose }: { token: string; onClose: () => void }) {
  return (
    <Sheet title="Tu código" onClose={onClose}>
      <div className="qr">
        <div><QRCodeSVG value={`essence:${token}`} size={250} level="M" fgColor="#2B0714" title="Código QR de tu tarjeta" /></div>
        <p className="muted" style={{ fontSize: 15, maxWidth: 280 }}>Muéstralo al pagar para sumar tu visita y tu cashback.</p>
      </div>
    </Sheet>
  );
}

/** Clienta: su código QR siempre a un toque, desde cualquier pantalla */
export function Tabs({ qr }: { qr: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Bar items={CLIENT} main={<button type="button" onClick={() => setOpen(true)}><span className="ic"><Icon name="qr" /></span>Mi código</button>} />
      {open && <QrSheet token={qr} onClose={() => setOpen(false)} />}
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
