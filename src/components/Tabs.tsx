'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon } from './Icon';

const CLIENT = [
  { href: '/app', ico: 'card', label: 'Mi tarjeta' },
  { href: '/app/agendar', ico: 'calendar', label: 'Agendar' },
  { href: '/app/beneficios', ico: 'polish', label: 'Niveles' },
  { href: '/app/perfil', ico: 'user', label: 'Perfil' },
];
const ADMIN = [
  { href: '/admin', ico: 'scan', label: 'Escanear' },
  { href: '/admin/agenda', ico: 'calendar', label: 'Agenda' },
  { href: '/admin/finanzas', ico: 'chart', label: 'Finanzas' },
  { href: '/admin/clientas', ico: 'users', label: 'Clientas' },
  { href: '/admin/cumpleanos', ico: 'cake', label: 'Cumples' },
];

export function Tabs({ admin = false }: { admin?: boolean }) {
  const path = usePathname();
  const items = admin ? ADMIN : CLIENT;
  return (
    <nav className="tabs" aria-label="Navegación principal">
      {items.map((t) => (
        <Link key={t.href} href={t.href} aria-current={path === t.href ? 'page' : undefined}>
          <Icon name={t.ico} />{t.label}
        </Link>
      ))}
    </nav>
  );
}
