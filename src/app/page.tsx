'use client';
import Link from 'next/link';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { LevelsPreview } from '@/components/LevelsPreview';
import { Item, Lead } from '@/components/ui';

export default function Home() {
  const router = useRouter();
  useEffect(() => {
    supabase().auth.getSession().then(({ data }) => { if (data.session) router.replace('/app'); });
  }, [router]);

  return (
    <main className="auth land">
      <div className="brand">
        <img src="/brand/logo-essence.png" width={765} height={310} alt="Essence Beauty Studio" />
        <h1>Tus uñas te regresan dinero</h1>
        <p>Cashback en cada visita y tu próxima cita desde el celular.</p>
        <div className="acts">
          <Link className="btn soft" href="/registro">Crear mi cuenta</Link>
          <Link className="btn line" href="/login">Ya tengo cuenta</Link>
        </div>
      </div>
      <div className="panel">
        <h2 style={{ marginBottom: 4 }}>Tu nivel sube con tus visitas</h2>
        <p className="muted" style={{ marginBottom: 20 }}>Cada nivel te regresa más de lo que pagas.</p>
        <LevelsPreview />
        <ul className="rows" style={{ marginTop: 24 }}>
          <li><Item className="plain" lead={<Lead icon="wallet" />} title="$20 de bienvenida" sub="Los recibes en tu primera visita." /></li>
          <li><Item className="plain" lead={<Lead icon="gift" />} title="Regalo de cumpleaños" sub="Saldo en tu monedero ese día." /></li>
          <li><Item className="plain" lead={<Lead icon="calendar" tone="ice" />} title="Citas desde la app" sub="Elige servicio, día y hora." /></li>
        </ul>
      </div>
    </main>
  );
}
