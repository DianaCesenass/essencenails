'use client';
import { Icon } from './Icon';
import { Group } from './ui';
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
  { key: 'retiro', title: '¿Traes producto puesto?', hint: 'Quitarlo toma tiempo extra y lo apartamos en tu cita.' },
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

  const clearRetiro = () => onChange(selected.filter((id) => services.find((x) => x.id === id)?.category !== 'retiro'));

  return (
    <div>
      {GROUPS.map((g) => {
        const items = services.filter((s) => s.category === g.key).sort((a, b) => a.sort - b.sort);
        if (!items.length) return null;
        const radio = g.key === 'retiro';
        return (
          <Group key={g.key} title={g.title} note={g.hint} flush>
            <div className="rows" role={radio ? 'radiogroup' : 'group'} aria-label={g.title}>
              {radio && (
                <button type="button" className="svc" role="radio" aria-checked={noRetiro} onClick={clearRetiro}>
                  <span className="tick"><Icon name="check" /></span>
                  <span className="t">Uña natural, sin producto</span>
                </button>
              )}
              {items.map((s) => {
                const p = priceOf(s, nailArtFree);
                const free = s.perk === 'nail_art' && nailArtFree;
                return (
                  <button type="button" key={s.id} className="svc" role={radio ? 'radio' : 'checkbox'} aria-checked={selected.includes(s.id)} onClick={() => toggle(s)}>
                    <span className="tick"><Icon name="check" /></span>
                    <span>
                      <span className="t">{s.name}</span>
                      {s.description && <span className="muted">{s.description}</span>}
                    </span>
                    <span className="meta">
                      {free ? <span className="pos">Gratis</span> : p === 0 ? 'Incluido' : `${s.price_from ? 'desde ' : ''}${money(p)}`}
                      <small>{fmtDur(s.duration_min)}</small>
                    </span>
                  </button>
                );
              })}
            </div>
          </Group>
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
