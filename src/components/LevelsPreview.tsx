'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { levelArt } from '@/lib/studio';
import type { Level } from '@/lib/types';

/** Los niveles, cada uno en su esmalte */
export function LevelsPreview() {
  const [levels, setLevels] = useState<Level[] | null>(null);
  useEffect(() => {
    supabase().from('levels').select('*').order('min_visits').then(({ data }) => setLevels((data as Level[]) ?? []));
  }, []);
  if (!levels) return <div className="sk" style={{ height: 210 }} />;
  if (!levels.length) return null;
  return (
    <div className="levels" tabIndex={0} role="group" aria-label="Niveles">
      {levels.map((l) => (
        <div key={l.id}>
          <img src={levelArt(l.name).src} width={1140} height={756} alt={l.name} loading="lazy" />
          <p><b>{Number(l.cashback_pct)}% regresa a tu saldo</b>{l.min_visits === 0 ? 'Desde tu primera visita' : `Desde ${l.min_visits} visitas al año`}</p>
        </div>
      ))}
    </div>
  );
}
