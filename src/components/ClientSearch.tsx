'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Icon } from './Icon';
import { Initials, Item } from './ui';

export type ClientHit = { id: string; full_name: string; phone: string | null; qr_token: string };

/** Busca clientas por nombre o celular */
export function ClientSearch({ onPick }: { onPick: (c: ClientHit) => void }) {
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<ClientHit[] | null>(null);

  useEffect(() => {
    const term = q.trim().replace(/[%,()]/g, '');
    if (term.length < 2) { setHits(null); return; }
    let live = true;
    const t = setTimeout(async () => {
      const { data } = await supabase().from('profiles').select('id, full_name, phone, qr_token')
        .eq('role', 'client').or(`full_name.ilike.%${term}%,phone.ilike.%${term}%`).limit(8);
      if (live) setHits((data as ClientHit[]) ?? []);
    }, 250);
    return () => { live = false; clearTimeout(t); };
  }, [q]);

  return (
    <div className="stack tight">
      <span className="affix has-ico">
        <Icon name="search" />
        <input type="search" aria-label="Buscar clienta" placeholder="Nombre o celular" value={q} onChange={(e) => setQ(e.target.value)} />
      </span>
      {hits?.length === 0 && <p className="muted">Nadie coincide con “{q.trim()}”.</p>}
      {!!hits?.length && (
        <div className="box flush">
          <ul className="rows">
            {hits.map((h) => <li key={h.id}><Item lead={<Initials name={h.full_name} />} title={h.full_name} sub={h.phone ?? 'Sin celular'} onClick={() => onPick(h)} /></li>)}
          </ul>
        </div>
      )}
    </div>
  );
}
