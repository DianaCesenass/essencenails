/** Marco de las pantallas de entrada: marca sobre ciruela y formulario en un panel */
export function AuthShell({ title, sub, children }: { title: string; sub?: React.ReactNode; children: React.ReactNode }) {
  return (
    <main className="auth">
      <div className="brand"><img src="/brand/logo-essence.png" width={765} height={310} alt="Essence Beauty Studio" /></div>
      <div className="panel">
        <h1>{title}</h1>
        {sub && <p className="muted" style={{ fontSize: 15 }}>{sub}</p>}
        {children}
      </div>
    </main>
  );
}
