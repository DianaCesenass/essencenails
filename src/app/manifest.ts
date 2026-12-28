import type { MetadataRoute } from 'next';
export const dynamic = 'force-static';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Essence, estudio de uñas',
    short_name: 'Essence',
    description: 'Agenda tu cita, mira tu saldo y tus beneficios en Essence.',
    start_url: '/app',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#B58C90',
    theme_color: '#FFE6DE',
    lang: 'es-MX',
    icons: [
      { src: '/icons/essence-192.png?v=2', sizes: '192x192', type: 'image/png' },
      { src: '/icons/essence-512.png?v=2', sizes: '512x512', type: 'image/png' },
      { src: '/icons/essence-maskable-512.png?v=2', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
