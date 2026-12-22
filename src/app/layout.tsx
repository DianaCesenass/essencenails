import type { Metadata, Viewport } from 'next';
import '@fontsource/bodoni-moda/500.css';
import '@fontsource/bodoni-moda/500-italic.css';
import '@fontsource-variable/instrument-sans';
import './globals.css';
import { SWRegister } from '@/components/SWRegister';
import { NavFade } from '@/components/NavFade';
import { UiHost } from '@/components/ui';

export const metadata: Metadata = {
  metadataBase: new URL('https://app.essencenails.workers.dev'),
  title: 'Essence Club',
  description: 'Cashback, niveles y beneficios para clientas de Essence.',
  appleWebApp: { capable: true, title: 'Essence', statusBarStyle: 'default' },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
    ],
    apple: { url: '/apple-touch-icon.png', sizes: '180x180' },
  },
  openGraph: {
    title: 'Essence Beauty Studio — Reserva tu cita',
    description: 'Cashback, niveles y beneficios para clientas de Essence.',
    type: 'website',
    locale: 'es_MX',
    images: [{ url: '/og-image-1200x630.jpg', width: 1200, height: 630, alt: 'Essence Beauty Studio' }],
  },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = {
  themeColor: '#2B0714',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-MX">
      <body>
        <SWRegister />
        <NavFade />
        {children}
        <UiHost />
      </body>
    </html>
  );
}
