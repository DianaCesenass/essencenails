'use client';
import Link from 'next/link';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { LevelsPreview } from '@/components/LevelsPreview';

export default function Home() {
  const router = useRouter();
  useEffect(() => {
    supabase().auth.getSession().then(({ data }) => { if (data.session) router.replace('/app'); });
  }, [router]);

  return (
    <main className="wrap" style={{ paddingTop: 56, paddingBottom: 40 }}>
      <div className="center">
        <div className="brand">ESSENCE</div>
        <p className="muted" style={{ marginTop: 6 }}>nail studio</p>
      </div>

      <h1 className="center" style={{ fontSize: 40, margin: '40px 0 12px' }}>Tus uñas te regresan dinero</h1>
      <p className="center muted" style={{ fontSize: 16, maxWidth: 320, margin: '0 auto' }}>
        Cashback en cada visita, un regalo en tu cumpleaños y agenda en dos toques.
      </p>

      <div className="card" style={{ marginTop: 32 }}>
        <LevelsPreview />
        <p className="muted center" style={{ margin: '8px 0 0' }}>Tu esmalte cambia mientras más nos visitas.</p>
      </div>

      <div className="stack" style={{ marginTop: 24 }}>
        <Link className="btn rose" href="/registro">Crear mi cuenta</Link>
        <Link className="btn ghost" href="/login">Ya tengo cuenta</Link>
      </div>
      <p className="muted center" style={{ marginTop: 16 }}>Recibe $50 de bienvenida en tu primera visita.</p>
    </main>
  );
}
