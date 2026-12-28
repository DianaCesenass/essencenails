'use client';
import { toneBg } from '@/lib/studio';
import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Icon } from './Icon';

/* ---------- Estructura ---------- */
/** La gota del tono que eligió cada clienta, con sus iniciales */
export function Tone({ name, tone }: { name: string; tone: string }) {
  return <span className={`tone ini${['corazon', 'brillo', 'flor'].includes(tone) ? ' dark' : ''}`} style={toneBg(tone)} aria-hidden>{name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()}</span>;
}
export function PageHead({ title, sub, back, onBack, children }: {
  title: string; sub?: React.ReactNode; back?: { href: string; label: string }; onBack?: () => void; children?: React.ReactNode;
}) {
  return (
    <>
      {back && <Link className="back" href={back.href}><Icon name="left" />{back.label}</Link>}
      {onBack && <button type="button" className="back" onClick={onBack}><Icon name="left" />Atrás</button>}
      <header className="head">
        <div className="grow"><h1>{title}</h1>{sub && <p className="sub">{sub}</p>}</div>
        {children && <div className="acts">{children}</div>}
      </header>
    </>
  );
}

/** Bloque con título. `flush` cuando adentro van renglones. */
export function Group({ title, note, action, flush, bare, children }: {
  title?: string; note?: React.ReactNode; action?: React.ReactNode; flush?: boolean; bare?: boolean; children: React.ReactNode;
}) {
  return (
    <section className="group">
      {title && <header><div><h2>{title}</h2>{note && <p>{note}</p>}</div>{action}</header>}
      {bare ? children : <div className={`box${flush ? ' flush' : ''}`}>{children}</div>}
    </section>
  );
}

type ItemProps = {
  title: React.ReactNode; sub?: React.ReactNode; lead?: React.ReactNode; end?: React.ReactNode;
  href?: string; external?: boolean; onClick?: () => void; className?: string;
};
export function Item({ title, sub, lead, end, href, external, onClick, className = '' }: ItemProps) {
  const body = (
    <>
      {lead}
      <span className="grow"><span className="t">{title}</span>{sub && <span className="s">{sub}</span>}</span>
      {(end || href || onClick) && <span className="end">{end}{(href || onClick) && <Icon name="right" className="chev" />}</span>}
    </>
  );
  const cls = `item ${className}`;
  if (href && external) return <a className={cls} href={href} target="_blank" rel="noopener noreferrer">{body}</a>;
  if (href) return <Link className={cls} href={href}>{body}</Link>;
  if (onClick) return <button type="button" className={cls} onClick={onClick}>{body}</button>;
  return <div className={cls}>{body}</div>;
}

export const Lead = ({ icon, tone = '' }: { icon: string; tone?: '' | 'ice' | 'warn' }) =>
  <span className={`badicon ${tone}`}><Icon name={icon} /></span>;
export const Initials = ({ name }: { name: string }) =>
  <span className="mono" aria-hidden>{name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('')}</span>;

export function Empty({ icon, title, children, action }: { icon: string; title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return <div className="empty"><Lead icon={icon} /><h3>{title}</h3>{children && <p>{children}</p>}{action}</div>;
}

export function Skeleton({ heights = [180, 90, 220] }: { heights?: number[] }) {
  return (
    <div className="stack" role="status">
      <span className="sr">Cargando…</span>
      {heights.map((h, i) => <div key={i} className="sk" style={{ height: h }} />)}
    </div>
  );
}
export const PageSkeleton = () => <main className="wrap"><Skeleton heights={[44, 190, 90, 220]} /></main>;

/* ---------- Pestañas ---------- */
export function Seg<K extends string | number>({ options, value, onChange, label }: {
  options: { k: K; label: string; disabled?: boolean }[]; value: K; onChange: (k: K) => void; label: string;
}) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => <button type="button" key={o.k} disabled={o.disabled} aria-pressed={value === o.k} onClick={() => onChange(o.k)}>{o.label}</button>)}
    </div>
  );
}
export function SegLinks({ links, label }: { links: { href: string; label: string }[]; label: string }) {
  const path = usePathname();
  return (
    <nav className="seg" aria-label={label}>
      {links.map((l) => <Link key={l.href} href={l.href} aria-current={path === l.href ? 'page' : undefined}>{l.label}</Link>)}
    </nav>
  );
}
export const FINANCE_TABS = [
  { href: '/admin/finanzas', label: 'Metas' },
  { href: '/admin/finanzas/movimientos', label: 'Movimientos' },
  { href: '/admin/finanzas/resultados', label: 'Resultados' },
];
export const CLIENT_TABS = [
  { href: '/admin/clientas', label: 'Todas' },
  { href: '/admin/cumpleanos', label: 'Cumpleaños' },
];

/* ---------- Formularios ---------- */
export function Field({ label, hint, children }: { label: string; hint?: React.ReactNode; children: React.ReactNode }) {
  return <label className="field"><span className="l">{label}</span>{children}{hint && <span className="h">{hint}</span>}</label>;
}

/** Campo numérico que se puede dejar vacío mientras se escribe */
export function Num({ value, onChange, pre, suf, ...rest }: {
  value: number; onChange: (n: number) => void; pre?: string; suf?: string;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  const [text, setText] = useState(String(value ?? ''));
  useEffect(() => { setText((t) => (Number(t) === Number(value) ? t : String(value))); }, [value]);
  return (
    <span className={`affix${pre ? ' has-pre' : ''}${suf ? ' has-suf' : ''}`}>
      {pre && <span className="pre">{pre}</span>}
      <input type="number" inputMode="decimal" min={0} {...rest} value={text}
             onChange={(e) => { setText(e.target.value); onChange(Number(e.target.value)); }}
             onBlur={() => setText(String(value))} />
      {suf && <span className="suf">{suf}</span>}
    </span>
  );
}

export function PasswordField({ label, hint, value, onChange, autoComplete, minLength }: {
  label: string; hint?: string; value: string; onChange: (v: string) => void; autoComplete: string; minLength?: number;
}) {
  const id = useId();
  const [show, setShow] = useState(false);
  return (
    <div className="field">
      <label className="l" htmlFor={id}>{label}</label>
      <span className="affix has-btn">
        <input id={id} type={show ? 'text' : 'password'} required autoComplete={autoComplete} minLength={minLength}
               aria-describedby={hint ? `${id}h` : undefined} value={value} onChange={(e) => onChange(e.target.value)} />
        <button type="button" className="icon-btn bare" aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'} onClick={() => setShow(!show)}>
          <Icon name={show ? 'eyeoff' : 'eye'} />
        </button>
      </span>
      {hint && <span className="h" id={`${id}h`}>{hint}</span>}
    </div>
  );
}

export function Chips({ label, options, value, onChange }: { label: string; options: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <div role="group" aria-label={label}>
      <span className="legend">{label}</span>
      <div className="chips">
        {options.map((o) => <button type="button" key={o} className="chip" aria-pressed={value === o} onClick={() => onChange(o)}>{o}</button>)}
      </div>
    </div>
  );
}

export function Switch({ label, on, onChange, disabled }: { label: string; on: boolean; onChange: () => void; disabled?: boolean }) {
  return <button type="button" className="switch" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={onChange} />;
}

/* ---------- Hoja ---------- */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
    d.focus(); // sin resaltar el botón de cerrar al abrir
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; d.close(); };
  }, []);
  return (
    <dialog ref={ref} tabIndex={-1} className="sheet" aria-labelledby={id}
            onCancel={(e) => { if (e.target === ref.current) { e.preventDefault(); onClose(); } }}
            onMouseDown={(e) => { if (e.target === ref.current) onClose(); }}>
      <header>
        <h2 id={id}>{title}</h2>
        <button type="button" className="icon-btn bare" aria-label="Cerrar" onClick={onClose}><Icon name="close" /></button>
      </header>
      <div className="in stack">{children}</div>
    </dialog>
  );
}

/* ---------- Confirmaciones y avisos globales ---------- */
type Ask = { title: string; text?: string; ok: string; no?: string; danger?: boolean; done: (v: boolean) => void };
type Toast = { t: 'ok' | 'err'; m: string; id: number };
let showAsk: (a: Ask) => void = (a) => a.done(false);
let showToast: (t: Toast) => void = () => {};
let seq = 0;

/** Reemplaza a window.confirm con una hoja de la app */
export const ask = (o: Omit<Ask, 'done'>) => new Promise<boolean>((done) => showAsk({ ...o, done }));
export const notify = (m: string, t: 'ok' | 'err' = 'ok') => showToast({ m, t, id: ++seq });

export function UiHost() {
  const [q, setQ] = useState<Ask | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  useEffect(() => { showAsk = setQ; showToast = setToast; }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.t === 'err' ? 7000 : 4000);
    return () => clearTimeout(t);
  }, [toast]);
  const end = (v: boolean) => { q?.done(v); setQ(null); };
  return (
    <>
      <div aria-live="polite">
        {toast && <div key={toast.id} className={`toast ${toast.t}`}><Icon name={toast.t === 'ok' ? 'check' : 'alert'} />{toast.m}</div>}
      </div>
      {q && (
        <Sheet title={q.title} onClose={() => end(false)}>
          {q.text && <p className="muted" style={{ fontSize: 15 }}>{q.text}</p>}
          <div className="stack tight">
            <button className={`btn ${q.danger ? 'danger' : ''}`} onClick={() => end(true)}>{q.ok}</button>
            <button className="btn line" onClick={() => end(false)}>{q.no ?? 'No, regresar'}</button>
          </div>
        </Sheet>
      )}
    </>
  );
}
