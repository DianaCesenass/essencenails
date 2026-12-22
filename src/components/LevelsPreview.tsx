'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Level } from '@/lib/types';

/** Muestrario de niveles: un esmalte por nivel */
export function LevelsPreview() {
  const [levels, setLevels] = useState<Level[] | null>(null);
  useEffect(() => {
    supabase().from('levels').select('*').order('min_visits').then(({ data }) => setLevels((data as Level[]) ?? []));
  }, []);
  if (!levels) return <div className="sk" style={{ height: 140 }} />;
  if (!levels.length) return null;
  return (
    <div className="levels">
      {levels.map((l) => (
        <div key={l.id}>
          <span className={`swatch lg lv${l.id}`} />
          <b>{l.name}</b>
          <span className="muted">{Number(l.cashback_pct)}% de regreso</span>
        </div>
      ))}
    </div>
  );
}
