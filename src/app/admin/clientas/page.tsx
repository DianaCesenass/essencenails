'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useProfile } from '@/components/useProfile';
import { AdminTabs } from '@/components/Tabs';
import { Icon } from '@/components/Icon';
import { CLIENT_TABS, Empty, Initials, Item, PageHead, PageSkeleton, SegLinks, Sheet, Skeleton, ask, notify } from '@/components/ui';
import { waLink } from '@/lib/types';

type Row = { id: string; full_name: string; phone: string | null; birthday: string; qr_token: string; created_at: string };

export default function Clientas() {
  const { profile, loading } = useProfile({ adminOnly: true });
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<Row[] | null>(null);
  const [count, setCount] = useState<number | null>(null);
  const [reset, setReset] = useState<{ name: string; phone: string | null; temp: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [picked, setPicked] = useState<Row | null>(null);

  const resetPassword = async (r: Row) => {
    if (!await ask({ title: '¿Crear contraseña temporal?', text: `La contraseña actual de ${r.full_name} dejará de funcionar.`, ok: 'Crear contraseña' })) return;
    const { data, error } = await supabase().rpc('admin_reset_password', { p_client: r.id });
    if (error) return notify(error.message, 'err');
    setPicked(null);
    setCopied(false);
    setReset({ name: r.full_name, phone: r.phone, temp: data as string });
  };

  useEffect(() => {
    if (!profile) return;
    const t = setTimeout(async () => {
      let query = supabase().from('profiles')
        .select('id, full_name, phone, birthday, qr_token, created_at', { count: 'exact' })
        .eq('role', 'client').order('full_name').limit(50);
      const term = q.trim().replace(/[%,()]/g, '');
      if (term) query = query.or(`full_name.ilike.%${term}%,phone.ilike.%${term}%`);
      const { data, count } = await query;
      setRows((data as Row[]) ?? []); setCount(count);
    }, 250);
    return () => clearTimeout(t);
  }, [q, profile]);

  if (loading || !profile) return <PageSkeleton />;

  const bday = (r: Row) => new Date(r.birthday + 'T12:00:00').toLocaleDateString('es-MX', { day: 'numeric', month: 'long' });

  return (
    <main className="wrap slim">
      <PageHead title="Clientas" sub={count === null ? undefined : `${count} ${count === 1 ? 'registrada' : 'registradas'}`} />
      <SegLinks label="Secciones de clientas" links={CLIENT_TABS} />
      <span className="affix has-ico" style={{ marginBottom: 16 }}>
        <Icon name="search" />
        <input type="search" aria-label="Buscar clienta" placeholder="Nombre o celular" value={q} onChange={(e) => setQ(e.target.value)} />
      </span>
      {!rows ? <Skeleton heights={[260]} /> : rows.length === 0 ? (
        <div className="box"><Empty icon="users" title={q ? 'Sin resultados' : 'Aún no hay clientas'}>{q ? 'Prueba con otro nombre o con su celular.' : 'Aparecerán aquí cuando creen su cuenta.'}</Empty></div>
      ) : (
        <div className="box flush">
          <ul className="rows">
            {rows.map((r) => <li key={r.id}><Item lead={<Initials name={r.full_name} />} title={r.full_name} sub={r.phone ?? 'Sin celular'} onClick={() => setPicked(r)} /></li>)}
          </ul>
        </div>
      )}

      {picked && (
        <Sheet title={picked.full_name} onClose={() => setPicked(null)}>
          <p className="muted" style={{ fontSize: 15 }}>{picked.phone ?? 'Sin celular'} · Cumple el {bday(picked)}</p>
          <div className="stack tight">
            <Link className="btn" href={`/admin/cobrar?qr=${picked.qr_token}`}>Atender y cobrar</Link>
            {picked.phone && <a className="btn line" href={waLink(picked.phone, `Hola ${picked.full_name.split(' ')[0]}, te escribimos de Essence.`)} target="_blank" rel="noopener noreferrer"><Icon name="chat" />Escribir por WhatsApp</a>}
            <button type="button" className="btn line" onClick={() => resetPassword(picked)}><Icon name="key" />Crear contraseña temporal</button>
          </div>
        </Sheet>
      )}
      {reset && (
        <Sheet title="Contraseña temporal" onClose={() => setReset(null)}>
          <p className="msg center" style={{ fontSize: 22, fontWeight: 600, userSelect: 'all' }}>{reset.temp}</p>
          <p className="muted" style={{ fontSize: 15 }}>Antes de mandarla, confirma que hablas con {reset.name.split(' ')[0]}: escríbele al número que tiene registrado. Al entrar, la app le pedirá una contraseña nueva.</p>
          <div className="stack tight">
            {reset.phone && (
              <a className="btn" target="_blank" rel="noopener noreferrer"
                 href={waLink(reset.phone, `Hola ${reset.name.split(' ')[0]}, tu contraseña temporal de la app Essence es: ${reset.temp}\nEntra con tu correo y esta contraseña; la app te pedirá crear una nueva.`)}>
                Mandar por WhatsApp
              </a>
            )}
            <button type="button" className="btn line" onClick={() => navigator.clipboard?.writeText(reset.temp).then(() => setCopied(true))}>{copied ? 'Copiada' : 'Copiar'}</button>
          </div>
        </Sheet>
      )}
      <AdminTabs />
    </main>
  );
}
