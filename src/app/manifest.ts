import type { MetadataRoute } from 'next';
export const dynamic = 'force-static';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Essence Club',
    short_name: 'Essence',
    description: 'Tu monedero de cashback, niveles y beneficios en Essence.',
    start_url: '/app',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#2B0714',
    theme_color: '#2B0714',
    lang: 'es-MX',
    icons: [
      { src: '/icons/essence-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/essence-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/essence-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
