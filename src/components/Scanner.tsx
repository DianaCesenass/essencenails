'use client';
import { useEffect, useRef, useState } from 'react';

/**
 * Escáner de QR con la cámara trasera. Llama onScan con el código (sin prefijo).
 * El código sirve una sola vez: se ignoran más lecturas hasta que onScan termine, y si falla espera un momento.
 */
export function Scanner({ onScan }: { onScan: (token: string) => Promise<boolean> }) {
  const cb = useRef(onScan);
  cb.current = onScan;
  const [other, setOther] = useState(false);
  const [noCam, setNoCam] = useState(false);

  useEffect(() => {
    let scanner: import('html5-qrcode').Html5Qrcode | null = null;
    let stopped = false;
    let busy = false;
    (async () => {
      const { Html5Qrcode } = await import('html5-qrcode');
      if (stopped) return;
      scanner = new Html5Qrcode('reader', { verbose: false });
      try {
        await scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 240, height: 240 } },
          async (text) => {
            if (busy || stopped) return;
            const m = text.match(/^essence:([0-9a-f-]{36})$/i);
            setOther(!m);
            if (!m) return;
            busy = true;
            if (!await cb.current(m[1])) setTimeout(() => { busy = false; }, 2500);
          },
          () => {},
        );
        if (stopped) scanner.stop().catch(() => {});
      } catch {
        if (!stopped) setNoCam(true);
      }
    })();
    return () => {
      stopped = true;
      if (scanner?.isScanning) scanner.stop().then(() => scanner?.clear()).catch(() => {});
    };
  }, []);

  return (
    <div className="stack tight">
      <div id="reader" />
      {noCam && <p className="msg err" role="alert">No se pudo abrir la cámara. Da permiso de cámara al navegador o búscala por nombre.</p>}
      {other && <p className="msg warn" role="alert">Ese código no es de Essence. Pídele que abra su app y toque Mi código.</p>}
    </div>
  );
}
