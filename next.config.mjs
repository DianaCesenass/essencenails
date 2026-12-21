/** @type {import('next').NextConfig} */
// Exportación estática: la app completa son archivos HTML/JS publicados en Cloudflare.
// Los encabezados de seguridad van en public/_headers.
// Valores públicos (no son secretos): se pueden sobrescribir con variables de entorno.
const nextConfig = {
  output: 'export',
  reactStrictMode: true,
  poweredByHeader: false,
  images: { unoptimized: true },
  env: {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://zkpyenohwwzvbeqaajih.supabase.co',
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_uwmJKdUNPQpw0UfiiEPCIw_VJibP0BI',
    NEXT_PUBLIC_VAPID_PUBLIC_KEY: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || 'BNcNsfu1UnvRICPG9seVeepLdDUVL7ti4Tvm4_pw6DboaADcW_mJMcM1c0tBCNIt-eOKOybEoUB0OXn_ftp_FIY',
    NEXT_PUBLIC_WHATSAPP: process.env.NEXT_PUBLIC_WHATSAPP || '6182709386',
  },
};
export default nextConfig;
