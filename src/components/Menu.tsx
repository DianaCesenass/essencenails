import { fmtDur, money, type Service } from '@/lib/types';

/** Los cuatro apartados del menú */
export const MENU: { key: Service['category']; title: string; tone: string; note?: string }[] = [
  { key: 'manos', title: 'Manos', tone: 'vino' },
  { key: 'pies', title: 'Pies', tone: 'noche' },
  { key: 'retiro', title: 'Retiros', tone: 'cacao', note: '¿Traes producto puesto? Lo quito con cuidado y aparto ese tiempo en tu cita.' },
  { key: 'extra', title: 'Extras', tone: 'malva' },
];
/** Bajo el título Retiros sobra decir "Retiro de"; en tu cita y en WhatsApp sí va completo */
export const menuName = (s: Service) => (s.category === 'retiro' ? s.name.replace(/^Retiro de (.)/, (_, c: string) => c.toUpperCase()) : s.name);
export const bySort = (a: Service, b: Service) => a.sort - b.sort;

export function MenuSection({ cat, children }: { cat: (typeof MENU)[number]; children: React.ReactNode }) {
  return (
    <section className="menu">
      <header>
        <h2 className={`trazo ${cat.tone}`}>{cat.title}</h2>
        {cat.note && <p>{cat.note}</p>}
      </header>
      {children}
    </section>
  );
}

export function Cost({ s, free, dur = true }: { s: Pick<Service, 'price' | 'price_from' | 'duration_min'>; free?: boolean; dur?: boolean }) {
  return (
    <span className="cost">
      {free ? <span className="free">Gratis</span> : <>{s.price_from && <small>desde</small>}{money(s.price)}</>}
      {dur && <small className="dur">{fmtDur(s.duration_min)}</small>}
    </span>
  );
}
