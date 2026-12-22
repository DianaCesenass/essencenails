'use client';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { canAnimate, transition } from '@/lib/motion';

const MAX_WAIT = 350; // con internet lento no se congela la pantalla: cambia sin efecto

/** Desvanece una pantalla en la otra al tocar cualquier enlace interno */
export function NavFade() {
  const router = useRouter();
  const path = usePathname();
  const arrived = useRef<(() => void) | null>(null);

  useEffect(() => { arrived.current?.(); arrived.current = null; }, [path]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !canAnimate()) return;
      const a = (e.target as Element).closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || a.target || a.hasAttribute('download') || a.origin !== location.origin || a.pathname === location.pathname) return;
      e.preventDefault(); // Link respeta esto y no navega dos veces
      const to = a.pathname + a.search + a.hash;
      transition(() => new Promise<void>((done) => {
        arrived.current = done;
        setTimeout(done, MAX_WAIT);
        router.push(to);
      }), 'fade');
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [router]);

  return null;
}
