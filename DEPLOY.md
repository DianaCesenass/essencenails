# Publicar Essence Club gratis

Costo: **$0**. Tiempo: ~45 minutos la primera vez.

| Pieza | Servicio | Plan gratis |
|---|---|---|
| App (PWA) | Cloudflare Pages | Ancho de banda ilimitado, permite uso comercial |
| Base de datos, login, tareas automáticas | Supabase | 500 MB, 50,000 usuarias al mes |
| Avisos push | Web Push (VAPID) | Gratis, sin proveedor |

Dirección gratis: `https://essence-club.pages.dev` (o el nombre que elijas). Un dominio propio es opcional.

---

## 1. Supabase (base de datos)
1. Crea cuenta en supabase.com → **New project**. Región: `East US (North Virginia)` o `West US`. Guarda la contraseña de la base de datos.
2. **SQL Editor** → pega y ejecuta, en este orden:
   `supabase/migrations/0001_init.sql` → `0002_agenda_y_beneficios.sql` → `0003_finanzas.sql`.
3. **Project Settings → API**: copia `Project URL` y la llave `anon public` (o `publishable`).

## 2. Sin correos: entrada directa y contraseñas por WhatsApp
- **Authentication → Sign In / Providers → Email**: desactiva **Confirm email**. Las clientas entran en cuanto se registran.
- Si una clienta olvida su contraseña: **Admin → Clientas → Contraseña**. La app genera una temporal, se la mandas por WhatsApp y al entrar la obliga a crear una nueva.

## 3. Llaves para notificaciones push
En tu computadora:
```bash
npx web-push generate-vapid-keys
```
Guarda la **Public Key** y la **Private Key**.

## 4. Subir el código a GitHub
1. Crea un repositorio **privado** en github.com (por ejemplo `essence-club`).
2. Desde la carpeta del proyecto:
```bash
git init && git add . && git commit -m "Essence Club"
git branch -M main
git remote add origin https://github.com/TU-USUARIO/essence-club.git
git push -u origin main
```

## 5. Publicar en Cloudflare Pages
1. Crea cuenta en dash.cloudflare.com → **Workers & Pages → Create → Pages → Connect to Git** → elige el repo.
2. Configuración de build:
   - Framework preset: **None**
   - Build command: `npm run build`
   - Build output directory: `out`
3. **Environment variables** (Production):
   | Nombre | Valor |
   |---|---|
   | `NODE_VERSION` | `22` |
   | `NEXT_PUBLIC_SUPABASE_URL` | Project URL de Supabase |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | llave anon/publishable |
   | `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Public Key del paso 3 |
   | `NEXT_PUBLIC_WHATSAPP` | 10 dígitos del local |
4. **Save and Deploy**. En 2–3 minutos queda en `https://TU-PROYECTO.pages.dev`.

Cada vez que hagas `git push`, Cloudflare vuelve a publicar solo.

## 6. Conectar Supabase con tu dirección
**Authentication → URL Configuration**:
- Site URL: `https://TU-PROYECTO.pages.dev`
- Redirect URLs: `https://TU-PROYECTO.pages.dev/**`

## 7. Hazte admin
1. Abre tu app, regístrate con tu correo y confírmalo.
2. SQL Editor:
```sql
update public.profiles set role = 'admin'
where id = (select id from auth.users where email = 'TU_CORREO@gmail.com');
```

## 8. Tareas automáticas y avisos
```bash
npx supabase login
npx supabase link --project-ref TU-REF        # el ref está en la URL del proyecto
npx supabase secrets set VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... VAPID_SUBJECT=mailto:TU_CORREO@gmail.com CRON_SECRET=una-frase-larga-secreta
npx supabase functions deploy notifications --no-verify-jwt
```
Luego en Supabase: **Database → Extensions** → activa `pg_cron` y `pg_net`. Abre `supabase/cron.sql`, cambia `TU-PROYECTO` y `TU_CRON_SECRET`, y ejecútalo en SQL Editor.

## 9. Prueba de punta a punta (antes de anunciarla)
1. En tu celular abre la app → instálala en la pantalla de inicio.
2. Con otra cuenta (clienta de prueba): regístrate, agenda una cita.
3. Desde admin: confirma la cita, escanea el QR, cobra.
4. Admin → Cumpleaños → **Activar** avisos. Para probar el push sin esperar a las 8 a. m.:
```bash
curl -X POST https://TU-REF.supabase.co/functions/v1/notifications \
  -H "x-cron-secret: una-frase-larga-secreta" -H "Content-Type: application/json" -d '{"job":"morning"}'
```
5. Revisa Finanzas: debe aparecer el cobro de prueba. Bórralo después (Movimientos → Cobros) y borra la clienta de prueba en Authentication → Users.

---

## Lo que el plan gratis no hace (y cómo cubrirlo)
- **Pausa por inactividad:** Supabase pausa proyectos gratis con poca actividad en 7 días y avisa por correo antes. Con clientas usando la app no pasa; en vacaciones, entra al dashboard cuando llegue el aviso.
- **Sin respaldos automáticos:** respalda tu dinero cada semana. Opción fácil: Table Editor → `sales`, `expenses`, `station_rentals`, `wallet_ledger` → **Export → CSV**. Si tu negocio crece, el plan Pro (25 USD/mes) incluye respaldos diarios.
- **Sin correos automáticos:** las contraseñas olvidadas las restableces tú desde Admin → Clientas.
