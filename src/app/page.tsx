'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { LevelsPreview } from '@/components/LevelsPreview';
import { Cost, MENU, MenuSection, bySort, menuName } from '@/components/Menu';
import { Icon } from '@/components/Icon';
import { STUDIO } from '@/lib/studio';
import { waLink, type Service } from '@/lib/types';

const WORKS = [
  { img: 'unas-ojo-de-gato', name: 'Ojo de gato nude' },
  { img: 'unas-rojo', name: 'Rojo ojo de gato' },
  { img: 'unas-piedras', name: 'Con piedras de colores' },
  { img: 'unas-cristal', name: 'Cristales ámbar' },
];

export default function Home() {
  const router = useRouter();
  const [services, setServices] = useState<Service[]>([]);
  useEffect(() => {
    supabase().auth.getSession().then(({ data }) => { if (data.session) router.replace('/app'); });
    // Los precios salen del sistema: lo que cambias en Ajustes se ve aquí. Si no se pueden leer, el apartado no aparece.
    supabase().from('services').select('*').eq('active', true).then(({ data }) => setServices((data as Service[]) ?? []));
  }, [router]);
  const wa = process.env.NEXT_PUBLIC_WHATSAPP;
  const waHref = wa && waLink(wa, 'Hola, quiero agendar en Essence. Me interesa: ');

  return (
    <main className="land">
      <div className="land-hero">
        <div className="paint" aria-hidden />
        <div className="copy">
          <span className="wordmark" role="img" aria-label="Essence" />
          <h1>Tus uñas, con calma y detalle</h1>
          <p className="lede">Estudio de uñas en Durango, con cita y diseño a mano.</p>
          <div className="acts">
            <Link className="btn" href="/registro">Agendar mi cita</Link>
            <Link className="btn line" href="/login">Ya tengo cuenta</Link>
          </div>
          {waHref && <p>¿Prefieres escribirme? <a href={waHref} target="_blank" rel="noopener noreferrer">Agenda por WhatsApp</a></p>}
        </div>
      </div>

      <section>
        <h2>Trabajos</h2>
        <div className="works" tabIndex={0} role="group" aria-label="Trabajos">
          {WORKS.map((w) => (
            <figure key={w.img}><img src={`/img/${w.img}.webp`} width={640} height={781} alt={`Uñas: ${w.name}`} loading="lazy" /><figcaption>{w.name}</figcaption></figure>
          ))}
        </div>
      </section>

      {services.length > 0 && (
        <section>
          <h2>Precios</h2>
          <div className="menus">
            {MENU.map((cat) => {
              const items = services.filter((s) => s.category === cat.key).sort(bySort);
              return items.length > 0 && (
                <MenuSection key={cat.key} cat={{ ...cat, note: undefined }}>
                  {items.map((s) => <div key={s.id} className="line"><span><span className="t">{menuName(s)}</span>{s.description && <span className="s">{s.description}</span>}</span><Cost s={s} dur={false} /></div>)}
                </MenuSection>
              );
            })}
          </div>
        </section>
      )}

      <section>
        <h2>Cada visita te regresa algo</h2>
        <p>Una parte de lo que pagas vuelve a tu saldo, y tu nivel sube solo.</p>
        <LevelsPreview />
      </section>

      <section className="place">
        <img className="scene" src="/img/ubicacion.webp" width={900} height={625} alt="" loading="lazy" />
        <p className="muted">Te atiendo dentro de</p>
        <h2 style={{ fontSize: 44 }}>{STUDIO.inside}</h2>
        <p style={{ marginBottom: 20 }}><b style={{ color: 'var(--ink)' }}>{STUDIO.address}</b><br />{STUDIO.area}</p>
        <a className="btn line" href={STUDIO.maps} target="_blank" rel="noopener noreferrer"><Icon name="pin" />Cómo llegar</a>
      </section>

      <footer className="foot muted">
        <Link href="/aviso-privacidad">Aviso de privacidad</Link> · <Link href="/terminos">Términos</Link>
      </footer>
    </main>
  );
}
