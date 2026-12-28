'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { levelDrop } from '@/lib/studio';
import type { Level } from '@/lib/types';

/** Los niveles, cada uno con su gota */
export function LevelsPreview() {
  const [levels, setLevels] = useState<Level[] | null>(null);
  useEffect(() => {
    supabase().from('levels').select('*').order('min_visits').then(({ data }) => setLevels((data as Level[]) ?? []));
  }, []);
  if (!levels) return <div className="sk" style={{ height: 210 }} />;
  if (!levels.length) return null;
  return (
    <ul className="levels">
      {levels.map((l) => (
        <li key={l.id}>
          <span className="tone" style={levelDrop(l.name)} aria-hidden />
          <div><h3>{l.name}</h3><p>{Number(l.cashback_pct)}% regresa a tu saldo<br />{l.min_visits === 0 ? 'Desde tu primera visita' : `Desde ${l.min_visits} visitas al año`}</p></div>
        </li>
      ))}
    </ul>
  );
}
