'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Level } from '@/lib/types';

/** Muestrario de niveles: un swatch de esmalte por nivel */
export function LevelsPreview() {
  const [levels, setLevels] = useState<Level[]>([]);
  useEffect(() => {
    supabase().from('levels').select('*').order('min_visits').then(({ data }) => setLevels((data as Level[]) ?? []));
  }, []);
  if (!levels.length) return null;
  return (
    <div className="levels" style={{ marginTop: 8 }}>
      {levels.map((l) => (
        <div key={l.id} className="center" style={{ padding: '8px 0' }}>
          <span className={`swatch lg lv${l.id}`} />
          <div style={{ fontFamily: 'var(--serif)', fontSize: 20, marginTop: 10 }}>{l.name}</div>
          <div className="muted">{Number(l.cashback_pct)}% de regreso</div>
        </div>
      ))}
    </div>
  );
}
