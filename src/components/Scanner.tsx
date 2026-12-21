'use client';
import { useEffect, useRef } from 'react';

/** Escáner de QR con la cámara trasera. Llama onScan con el token (sin prefijo). */
export function Scanner({ onScan }: { onScan: (token: string) => void }) {
  const cb = useRef(onScan);
  cb.current = onScan;

  useEffect(() => {
    let scanner: import('html5-qrcode').Html5Qrcode | null = null;
    let stopped = false;
    (async () => {
      const { Html5Qrcode } = await import('html5-qrcode');
      if (stopped) return;
      scanner = new Html5Qrcode('reader', { verbose: false });
      try {
        await scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 240, height: 240 } },
          (text) => {
            const m = text.match(/^essence:([0-9a-f-]{36})$/i);
            if (m) cb.current(m[1]);
          },
          () => {},
        );
      } catch {
        const el = document.getElementById('reader');
        if (el) el.innerHTML = '<p class="msg err">No se pudo abrir la cámara. Da permiso de cámara al navegador o busca a la clienta en "Clientas".</p>';
      }
    })();
    return () => {
      stopped = true;
      if (scanner?.isScanning) scanner.stop().then(() => scanner?.clear()).catch(() => {});
    };
  }, []);

  return <div id="reader" />;
}
