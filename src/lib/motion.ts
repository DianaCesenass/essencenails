import { flushSync } from 'react-dom';

/** Transiciones del navegador. Sin soporte, o con "Reducir movimiento" activado, el cambio es inmediato. */
export const canAnimate = () =>
  typeof document !== 'undefined' && 'startViewTransition' in document && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function transition(update: () => void | Promise<void>, kind: 'fade' | 'morph') {
  const root = document.documentElement;
  root.dataset.motion = kind;
  const t = document.startViewTransition(update);
  t.ready.catch(() => {}); // otra transición la interrumpió o la app quedó en segundo plano
  return t.finished.catch(() => {}).finally(() => { if (root.dataset.motion === kind) delete root.dataset.motion; });
}

/**
 * El código QR crece desde el ícono que se tocó y regresa a él al cerrar.
 * La hoja lleva view-transition-name: qr en CSS; el ícono lo toma solo mientras la hoja no está.
 */
export function morphQr(icon: Element | null, opening: boolean, update: () => void) {
  if (!canAnimate() || !(icon instanceof HTMLElement || icon instanceof SVGElement) || !icon.isConnected) return update();
  const name = (v: string) => icon.style.setProperty('view-transition-name', v);
  if (opening) name('qr');
  transition(() => {
    if (opening) name('');
    flushSync(update);
    if (!opening) name('qr');
  }, 'morph').then(() => name(''));
}

/**
 * Una pieza de Finanzas crece hasta volverse su vista, y al regresar vuelve a su lugar.
 * El primer bloque de la vista (.lift) lleva view-transition-name: pieza en CSS; `find` devuelve la pieza en el inicio.
 * `update` tiene que dejar la pantalla ya cambiada (flushSync).
 */
export function morphPiece(find: () => HTMLElement | null, opening: boolean, update: () => void) {
  if (!canAnimate()) return update();
  const name = (v: string) => find()?.style.setProperty('view-transition-name', v);
  if (opening) name('pieza');
  transition(() => {
    update();
    if (!opening) name('pieza');
  }, 'morph').then(() => name(''));
}
