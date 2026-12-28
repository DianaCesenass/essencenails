import { fmtDur, money, type Service } from '@/lib/types';

/** Los cuatro apartados del menú, con la misma placa de esmalte que las historias de precios */
export const MENU: { key: Service['category']; title: string; note?: string }[] = [
  { key: 'manos', title: 'Manos' },
  { key: 'pies', title: 'Pies' },
  { key: 'retiro', title: 'Retiros', note: '¿Traes producto puesto? Lo quito con cuidado y aparto ese tiempo en tu cita.' },
  { key: 'extra', title: 'Extras' },
];
/** Dentro de la placa de Retiros sobra decir "Retiro de"; en tu cita y en WhatsApp sí va completo */
export const menuName = (s: Service) => (s.category === 'retiro' ? s.name.replace(/^Retiro de (.)/, (_, c: string) => c.toUpperCase()) : s.name);
export const bySort = (a: Service, b: Service) => a.sort - b.sort;

export function MenuSection({ cat, children }: { cat: (typeof MENU)[number]; children: React.ReactNode }) {
  return (
    <section className="menu">
      <header>
        <h2 style={{ lineHeight: 0 }}><img src={`/img/placa-${cat.key}.webp`} width={1000} height={350} alt={cat.title} /></h2>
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
