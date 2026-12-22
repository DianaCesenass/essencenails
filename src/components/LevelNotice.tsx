'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Group } from './ui';
import { addDays, mxToday, type Summary } from '@/lib/types';

const DAYS_BEFORE = 30;
type Expiry = { level_name: string; expires_on: string; visits_needed: number };
const longDate = (ymd: string) => new Date(`${ymd}T12:00:00Z`).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', timeZone: 'UTC' });

/** Aparece cuando faltan 30 días o menos para que baje de nivel. Se quita al registrar las visitas que faltan.
 *  `cta`: muestra el botón de agendar (en Inicio ya hay uno abajo). */
export function LevelNotice({ sum, cta }: { sum: Summary; cta?: boolean }) {
  const [x, setX] = useState<Expiry | null>(null);
  useEffect(() => {
    supabase().rpc('my_level_expiry').then(({ data }) => setX((data as Expiry[] | null)?.[0] ?? null));
  }, [sum.visits_in_window, sum.level.id]);

  if (!x || x.expires_on > addDays(mxToday(), DAYS_BEFORE)) return null;
  const next = sum.next_appointment;
  const nextDay = next && new Date(next.starts_at).toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' });
  const covered = x.visits_needed === 1 && !!nextDay && nextDay < x.expires_on;
  return (
    <Group title={`Conserva tu nivel ${x.level_name}`}>
      <div className="stack">
        <p>{covered
          ? `Con tu próxima cita sigues en ${x.level_name}.`
          : `Te ${x.visits_needed === 1 ? 'falta 1 visita' : `faltan ${x.visits_needed} visitas`} antes del ${longDate(x.expires_on)} para seguir en ${x.level_name}.`}</p>
        {cta && !covered && <Link className="btn line" href="/app/agendar?nueva=1">Agendar cita</Link>}
      </div>
    </Group>
  );
}
