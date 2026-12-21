import Link from 'next/link';

export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="wrap">
      <Link href="/" className="muted">← Volver</Link>
      <h1 style={{ margin: '14px 0' }}>{title}</h1>
      <article className="card" style={{ lineHeight: 1.6, fontSize: 15 }}>{children}</article>
    </main>
  );
}
