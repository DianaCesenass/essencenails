/** Marco de las pantallas de entrada: el trazo de esmalte de la marca y el formulario */
export function AuthShell({ title, sub, children }: { title: string; sub?: React.ReactNode; children: React.ReactNode }) {
  return (
    <main className="auth">
      <div className="brand" aria-hidden />
      <div className="panel">
        <span className="wordmark" role="img" aria-label="Essence" />
        <h1>{title}</h1>
        {sub && <p className="muted" style={{ fontSize: 16 }}>{sub}</p>}
        {children}
      </div>
    </main>
  );
}
