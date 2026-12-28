'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useRefresh } from './useRefresh';
import { monthDays, shiftMonth, type Expense, type FinanceSettings, type FixedCost, type Rental, type Sale } from '@/lib/finance';

export type FinanceData = {
  settings: FinanceSettings; fixed: FixedCost[]; rentals: Rental[]; sales: Sale[]; expenses: Expense[]; redeemed: number;
};

/** Lo último que se leyó de cada mes: al cambiar de vista o de mes se ve de inmediato y se actualiza atrás. Solo vive en memoria. */
const seen = new Map<string, FinanceData>();

export function useFinance(ym: string, enabled: boolean) {
  const [, bump] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const sb = supabase();
    const first = `${ym}-01`;
    const last = monthDays(ym).at(-1)!;
    const [s, f, r, sa, e, l] = await Promise.all([
      sb.from('finance_settings').select('*').single(),
      sb.from('fixed_costs').select('*').order('sort'),
      sb.from('station_rentals').select('*').eq('month', ym).order('id'),
      sb.from('sales').select('*').gte('sold_on', first).lte('sold_on', last).order('sold_on', { ascending: false }).order('sold_at', { ascending: false }),
      sb.from('expenses').select('*').gte('spent_on', first).lte('spent_on', last).order('spent_on', { ascending: false }),
      sb.from('wallet_ledger').select('amount').eq('kind', 'redeem')
        .gte('created_at', new Date(`${first}T00:00:00-06:00`).toISOString())
        .lt('created_at', new Date(`${shiftMonth(ym, 1)}-01T00:00:00-06:00`).toISOString()),
    ]);
    const err = [s, f, r, sa, e, l].find((x) => x.error)?.error;
    if (err) { setError(err.message); return; }
    setError(null);
    seen.set(ym, {
      settings: s.data as FinanceSettings,
      fixed: (f.data as FixedCost[]) ?? [],
      rentals: (r.data as Rental[]) ?? [],
      sales: (sa.data as Sale[]) ?? [],
      expenses: (e.data as Expense[]) ?? [],
      redeemed: ((l.data as { amount: number }[]) ?? []).reduce((a, x) => a - Number(x.amount), 0),
    });
    bump((v) => v + 1);
  }, [ym]);

  useEffect(() => { if (enabled) load(); }, [enabled, load]);
  useRefresh(load, enabled);
  return { data: seen.get(ym) ?? null, error, reload: load };
}
