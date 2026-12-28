'use client';
import Link from 'next/link';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useProfile } from '@/components/useProfile';
import { useFinance } from '@/components/useFinance';
import { useMonth } from '@/components/MonthSwitch';
import { AdminTabs } from '@/components/Tabs';
import { Icon } from '@/components/Icon';
import { PageHead, PageSkeleton, Skeleton } from '@/components/ui';
import { Inicio, type Ver } from '@/components/finanzas/Inicio';
import { Ritmo } from '@/components/finanzas/Ritmo';
import { Separar } from '@/components/finanzas/Separar';
import { Servicios } from '@/components/finanzas/Servicios';
import { Gastos } from '@/components/finanzas/Gastos';
import { morphPiece } from '@/lib/motion';
import { mxToday, type Service } from '@/lib/types';
import { buildMonth } from '@/lib/finance';

const TITLES: Record<Ver, string> = { dia: 'Cómo voy', semana: 'Cómo voy', mes: 'Cómo voy', separar: 'Separar un cobro', servicios: 'Mis servicios', gastos: 'Gastos' };
const asVer = (v: string | null) => (v && v in TITLES ? (v as Ver) : null);
/** Un mes ya cerrado no tiene "hoy": al regresar, la vista del día vuelve a la pieza del mes */
const pieceOf = (v: Ver | null) => document.querySelector<HTMLElement>(`[data-ver='${v}']`) ?? (v === 'dia' || v === 'semana' ? document.querySelector<HTMLElement>("[data-ver='mes']") : null);

function Finanzas() {
  const { profile, loading } = useProfile({ adminOnly: true });
  const today = mxToday();
  const [ym, setYm] = useMonth();
  const { data, error } = useFinance(ym, !!profile);
  const m = useMemo(() => data && buildMonth(ym, today, data.settings, data.fixed, data.rentals, data.sales), [data, ym, today]);
  const [services, setServices] = useState<Service[]>([]);
  useEffect(() => {
    if (profile) supabase().from('services').select('*').eq('active', true).in('category', ['manos', 'pies']).order('category').order('sort').then(({ data }) => setServices((data as Service[]) ?? []));
  }, [profile]);

  // La vista va en la dirección (?ver=) para que "atrás" del celular regrese al inicio de Finanzas
  const params = useSearchParams();
  const [ver, setVer] = useState(() => asVer(params.get('ver')));
  useEffect(() => { setVer(asVer(params.get('ver'))); }, [params]);
  const scroll = useRef(0);
  const url = (v: Ver | null) => (v ? `/admin/finanzas?ver=${v}` : '/admin/finanzas');
  const show = (v: Ver | null, y: number) => { flushSync(() => setVer(v)); window.scrollTo(0, y); };
  const open = (v: Ver) => {
    scroll.current = window.scrollY;
    morphPiece(() => pieceOf(v), true, () => show(v, 0));
    window.history.pushState(null, '', url(v));
  };
  const home = () => {
    const from = ver;
    morphPiece(() => pieceOf(from), false, () => show(null, scroll.current));
    window.history.pushState(null, '', url(null));
  };
  const setPer = (v: 'dia' | 'semana' | 'mes') => { setVer(v); window.history.replaceState(null, '', url(v)); };

  if (loading || !profile) return <PageSkeleton />;
  const citas = (v: number) => Math.max(0, Math.ceil(v / Number(data?.settings.target_ticket || 1) - 1e-9));

  return (
    <main className="wrap slim">
      <PageHead title={ver ? TITLES[ver] : 'Finanzas'} onBack={ver ? home : undefined}>
        {!ver && <Link className="btn sm" href="/admin/finanzas/movimientos?tab=cobros&nuevo=1"><Icon name="plus" />Cobro</Link>}
      </PageHead>
      {error && <div className="msg err" role="alert">{error}</div>}
      {!m && !error && <Skeleton heights={[200, 90, 150, 150]} />}
      {m && data && (
        !ver ? <Inicio key={ym} {...{ m, data, services, ym, today, citas, setYm, open }} />
          : ver === 'separar' ? <Separar m={m} cfg={data.settings} services={services} citas={citas} />
          : ver === 'servicios' ? <Servicios m={m} cfg={data.settings} services={services} />
          : ver === 'gastos' ? <Gastos {...{ m, data, ym, setYm }} />
          : <Ritmo {...{ m, data, ym, today, setYm, citas }} per={ver} setPer={setPer} />
      )}
      <AdminTabs />
    </main>
  );
}

export default function Page() {
  return <Suspense fallback={<PageSkeleton />}><Finanzas /></Suspense>;
}
