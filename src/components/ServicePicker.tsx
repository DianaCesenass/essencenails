'use client';
import { Cost, MENU, MenuSection, bySort, menuName } from './Menu';
import { type Service } from '@/lib/types';

type Props = {
  services: Service[];
  selected: number[];
  onChange: (ids: number[]) => void;
  /** true si el nail art sencillo le sale gratis a esta clienta */
  nailArtFree?: boolean;
};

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
      {MENU.map((cat) => {
        const items = services.filter((s) => s.category === cat.key).sort(bySort);
        if (!items.length) return null;
        const radio = cat.key === 'retiro';
        return (
          <MenuSection key={cat.key} cat={cat}>
            <div role={radio ? 'radiogroup' : 'group'} aria-label={cat.title}>
              {radio && (
                <button type="button" className="line" role="radio" aria-checked={noRetiro} onClick={clearRetiro}>
                  <span className="pick" /><span className="t">No traigo nada</span>
                </button>
              )}
              {items.map((s) => (
                <button type="button" key={s.id} className="line" role={radio ? 'radio' : 'checkbox'} aria-checked={selected.includes(s.id)} onClick={() => toggle(s)}>
                  <span className="pick" />
                  <span><span className="t">{menuName(s)}</span>{s.description && <span className="s">{s.description}</span>}</span>
                  <Cost s={{ ...s, price: priceOf(s, nailArtFree) }} free={s.perk === 'nail_art' && nailArtFree} />
                </button>
              ))}
            </div>
          </MenuSection>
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
