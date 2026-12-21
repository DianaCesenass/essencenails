'use client';
import { fmtDur, money, type Service } from '@/lib/types';

type Props = {
  services: Service[];
  selected: number[];
  onChange: (ids: number[]) => void;
  /** true si el nail art sencillo le sale gratis a esta clienta */
  nailArtFree?: boolean;
};

const GROUPS: { key: Service['category']; title: string; hint?: string }[] = [
  { key: 'manos', title: 'Manos' },
  { key: 'pies', title: 'Pies' },
  { key: 'retiro', title: '¿Traes producto puesto?', hint: 'El retiro toma tiempo extra; así apartamos el tiempo justo.' },
  { key: 'extra', title: 'Extras' },
];

export function priceOf(s: Service, nailArtFree?: boolean) {
  return s.perk === 'nail_art' && nailArtFree ? 0 : Number(s.price);
}

export function ServicePicker({ services, selected, onChange, nailArtFree }: Props) {
  const toggle = (s: Service) => {
    if (s.category === 'retiro') {
      const others = selected.filter((id) => services.find((x) => x.id === id)?.category !== 'retiro');
      onChange(selected.includes(s.id) ? others : [...others, s.id]);
    } else {
      onChange(selected.includes(s.id) ? selected.filter((i) => i !== s.id) : [...selected, s.id]);
    }
  };
  const noRetiro = !selected.some((id) => services.find((x) => x.id === id)?.category === 'retiro');

  return (
    <div>
      {GROUPS.map((g) => {
        const items = services.filter((s) => s.category === g.key).sort((a, b) => a.sort - b.sort);
        if (!items.length) return null;
        return (
          <div key={g.key}>
            <div className="section-title">{g.title}</div>
            {g.hint && <p className="muted" style={{ margin: '-4px 0 8px' }}>{g.hint}</p>}
            <div className="stack" style={{ gap: 8 }}>
              {g.key === 'retiro' && (
                <button type="button" className="svc" aria-pressed={noRetiro}
                        onClick={() => onChange(selected.filter((id) => services.find((x) => x.id === id)?.category !== 'retiro'))}>
                  <span className="check">{noRetiro ? '✓' : ''}</span>
                  <span>Uña natural, sin producto</span>
                </button>
              )}
              {items.map((s) => {
                const on = selected.includes(s.id);
                const p = priceOf(s, nailArtFree);
                return (
                  <button type="button" key={s.id} className="svc" aria-pressed={on} onClick={() => toggle(s)}>
                    <span className="check">{on ? '✓' : ''}</span>
                    <span>
                      <span style={{ display: 'block' }}>{s.name}</span>
                      {s.description && <span className="muted" style={{ fontSize: 13 }}>{s.description}</span>}
                    </span>
                    <span className="meta">
                      {p === 0 && s.perk === 'nail_art' && nailArtFree
                        ? <b style={{ color: 'var(--rose-deep)' }}>Gratis por tu nivel</b>
                        : p === 0 ? 'Incluido' : `${s.price_from ? 'desde ' : ''}${money(p)}`}
                      <br /><span className="muted" style={{ fontSize: 12 }}>{fmtDur(s.duration_min)}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function quote(services: Service[], ids: number[], nailArtFree?: boolean) {
  const sel = services.filter((s) => ids.includes(s.id));
  return {
    duration: sel.reduce((a, s) => a + s.duration_min, 0),
    price: sel.reduce((a, s) => a + priceOf(s, nailArtFree), 0),
    from: sel.some((s) => s.price_from),
    hasMain: sel.some((s) => s.category === 'manos' || s.category === 'pies'),
  };
}
