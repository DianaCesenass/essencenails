'use client';
import { useEffect, useRef } from 'react';

/** Vuelve a consultar cada 30 s y al regresar a la app, para ver lo que se registró en otro dispositivo */
export function useRefresh(fn: () => void, enabled = true) {
  const cb = useRef(fn);
  cb.current = fn;
  useEffect(() => {
    if (!enabled) return;
    const run = () => { if (document.visibilityState === 'visible') cb.current(); };
    const t = setInterval(run, 30_000);
    document.addEventListener('visibilitychange', run);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', run); };
  }, [enabled]);
}
