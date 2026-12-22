'use client';
import { useRouter } from 'next/navigation';
import { PageHead } from './ui';

export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  const router = useRouter();
  // Se abre en pestaña nueva desde el registro: sin historial, regresa a la portada
  const back = () => (window.history.length > 1 ? router.back() : router.push('/'));
  return (
    <main className="wrap bare slim">
      <PageHead title={title} onBack={back} />
      <article className="box legal">{children}</article>
    </main>
  );
}
