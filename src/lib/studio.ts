/** Datos del estudio que ven las clientas. Al abrir el 2114 A, cambia aquí `inside` y `address`. */
export const STUDIO = {
  inside: 'Obsession',
  address: 'Prol. Pino Suárez 2114 B',
  area: 'Col. Hipódromo, Durango',
  maps: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('Prol. Pino Suárez 2114 B, Hipódromo, 34270 Durango, Dgo.'),
  instagram: '_essence.studio_',
};

/** Esmaltes dibujados en 3D para cada nivel (public/img). Si le cambias el nombre a un nivel, se usa el esmalte liso con el nombre escrito encima. */
const CARDS: Record<string, string> = { Clásica: 'clasica', Glam: 'glam', Icónica: 'iconica' };
export const levelArt = (name?: string) => {
  const own = name ? CARDS[name] : undefined;
  return { src: `/img/card-${own ?? 'lisa'}.webp`, named: !!own };
};

/** Tu tono: la gota de esmalte que cada clienta elige en su perfil. Las llaves son las que ya estaban guardadas. */
export const TONES: Record<string, { name: string; img: string }> = {
  nails: { name: 'Malva', img: 'malva' }, cereza: { name: 'Vino', img: 'vino' }, fresa: { name: 'Rojo', img: 'rojo' }, tulipan: { name: 'Coral', img: 'coral' }, flor: { name: 'Rosa', img: 'rosa' },
  corazon: { name: 'Leche', img: 'leche' }, brillo: { name: 'Champaña', img: 'champana' }, diamante: { name: 'Ciruela', img: 'ciruela' }, mariposa: { name: 'Azul', img: 'azul' }, luna: { name: 'Noche', img: 'noche' },
};
export const toneBg = (key: string) => ({ backgroundImage: `url(/img/gota-${(TONES[key] ?? TONES.nails).img}.webp)` });
