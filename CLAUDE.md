# Essence Club — guía para trabajar con Claude Code

Este archivo sirve para dos cosas:

1. **Parte A** es para Diana: cómo instalar Claude Code y abrir este proyecto en tu computadora.
2. **Parte B** es para Claude: el contexto completo del proyecto. Claude Code lee este archivo solo al empezar cada sesión, así que no tienes que volver a explicarle nada.

---

## Parte A — Pasos para Diana

### 1. Lo que necesitas instalado

| Programa | Para qué | Cómo revisar si ya lo tienes |
|---|---|---|
| **Node.js 20 o más nuevo** | Compilar la app | `node --version` |
| **Git** | Bajar y subir el código a GitHub | `git --version` |
| **Claude Code** | Trabajar con Claude en la terminal | `claude --version` |

- **Node.js:** descárgalo de https://nodejs.org (elige la versión LTS).
- **Git en Windows:** https://git-scm.com/downloads/win. Claude Code también lo usa para correr comandos.
- **Claude Code**, en una terminal:
  - Mac o Linux: `curl -fsSL https://claude.ai/install.sh | bash`
  - Windows PowerShell: `irm https://claude.ai/install.ps1 | iex`
  - Cuando termine, abre una terminal nueva y escribe `claude --version`. Si sale un número, quedó instalado.

Claude Code funciona con tu suscripción de Claude: la primera vez que lo abras te pide iniciar sesión en el navegador.

### 2. Bajar el proyecto

```bash
cd ~/Documents            # o la carpeta donde guardes tus proyectos
git clone https://github.com/DianaCesenass/essencenails.git
cd essencenails
npm install
```

El repositorio es privado. Si Git te pide iniciar sesión, usa tu cuenta de GitHub (DianaCesenass). En Windows se abre una ventana para autorizar.

### 3. Abrir Claude en el proyecto

```bash
cd essencenails
claude
```

Ya puedes pedirle cosas en español, por ejemplo: *"agrega un servicio de francés a $300"* o *"el semáforo de hoy marca mal, revisa"*.

### 4. Conectar Supabase y Cloudflare dentro de Claude Code (opcional, recomendado)

Así Claude puede consultar la base de datos y revisar los despliegues igual que en el chat:

```bash
claude mcp add --transport http supabase "https://mcp.supabase.com/mcp?project_ref=zkpyenohwwzvbeqaajih"
claude mcp add --transport http cloudflare https://mcp.cloudflare.com/mcp
```

Luego, dentro de Claude, escribe `/mcp`, elige cada uno y autoriza en el navegador.

### 5. Comandos del día a día

| Qué quieres | Comando |
|---|---|
| Ver la app en tu compu mientras editas | `npm run dev` y abre http://localhost:3000 |
| Revisar que compila antes de subir | `npm run build` |
| Publicar los cambios | `git add -A && git commit -m "lo que cambié" && git push` |

**Publicar es automático:** cada `git push` a la rama `main` hace que Cloudflare construya y publique la app en 2 a 4 minutos. Puedes pedirle a Claude: *"sube los cambios"*.

### 6. Cosas que NUNCA van en el código ni en el chat

- La llave privada VAPID y el `CRON_SECRET`. Están solo en Supabase → Edge Functions → Secrets, y en tu archivo `llaves-essence.txt`. Guarda ese archivo fuera de esta carpeta.
- Tus contraseñas de GitHub, Supabase o Cloudflare.
- La llave `service_role` de Supabase.

---

## Parte B — Contexto del proyecto (para Claude)

### Qué es

PWA de lealtad, agenda y finanzas para **Essence**, salón de uñas de Diana en Col. Hipódromo, Durango, México. Las clientas la instalan en su celular. Diana la administra desde el panel `/admin`.

- Idioma de la interfaz y de las respuestas: **español de México**. Moneda MXN. Zona horaria **America/Mexico_City**.
- Diana prefiere instrucciones **de una en una** cuando tiene que hacer algo manual: espera a que diga "listo" antes de dar la siguiente.
- Sin correos electrónicos: los avisos son push y por WhatsApp. El WhatsApp del salón es **618 270 9386**.

### Dónde vive cada cosa

| Pieza | Dónde |
|---|---|
| Código | GitHub `DianaCesenass/essencenails` (privado), rama `main` |
| Web | Cloudflare Workers, worker **`app`** (static assets de `./out`). Builds desde GitHub: build `npm run build`, deploy `npx wrangler deploy` |
| URL actual | `app.essencenails.workers.dev` |
| Base de datos | Supabase, proyecto **essence**, ref `zkpyenohwwzvbeqaajih`, región us-east-1, plan gratis |
| Notificaciones | Edge Function `notifications` (Deno, `npm:web-push`), `verify_jwt=false`. Las tareas programadas entran con `x-cron-secret`; la app entra con la sesión (`event: cita` o `prueba`, ver `notifyAppt` en `src/lib/push.ts`) |
| Tareas programadas | pg_cron: `essence-regalo-cumple` (06:05 UTC), `essence-liberar-anticipos` (cada 30 min), `essence-avisos-manana` (14:00 UTC) y `essence-avisos-tarde` (00:00 UTC) |

Las llaves públicas (URL de Supabase, publishable key, VAPID pública y WhatsApp) están como valores por defecto en `next.config.mjs`. No son secretas.

### Stack

- Next.js 15 (App Router) + TypeScript, **export estático** (`output: 'export'`). No hay servidor: todo es cliente + Supabase.
  - Nada de rutas API, `getServerSideProps`, middleware ni `next/image` optimizado.
  - Toda ruta dinámica necesita `force-static` o ser solo del lado del cliente.
- `@supabase/supabase-js` en el cliente. La seguridad depende de **RLS + RPCs `SECURITY DEFINER`** con `is_admin()`.
- PWA: `src/app/manifest.ts` (`start_url: /app`), `public/sw.js`, `public/_headers` (cabeceras de seguridad, `no-cache` para sw.js).
- Tipografías: Federo (títulos, precios, horas y cantidades) + Figtree (todo lo demás), las mismas de la guía de marca.
- **Sistema de diseño** en `src/app/globals.css` (reglas al inicio del archivo) y `src/components/ui.tsx`. Antes de crear algo nuevo, usa esos componentes: `PageHead`, `Group`, `Item`, `Field`, `Num`, `Chips`, `Seg`, `Sheet`, `Empty`, `Skeleton`, `ask()` (en lugar de `confirm`) y `notify()`.
  - Paleta: café noche `#3B2B2E` (texto y botón principal), vino `#8E3040` (selección y ligas), blush `#EED7D3`, malva `#B58C90`, perla `#FAF6F3`. El esmalte en 3D (`public/img`) va en la portada (pincel) y en gotas (nivel, elegido o logrado); los títulos del menú y del panel llevan un trazo fino debajo (`.trazo`) y la tarjeta de la clienta (`.club`) es una pieza de gel con brillo de ojo de gato, en el tono de su nivel. Sin emojis, flores ni destellos; la app habla en primera persona.
  - Una sola acción principal por pantalla. Lo relacionado va en un mismo `Group`. Crear y editar se hace en una hoja (`Sheet`), no en formularios sueltos dentro de la lista.
  - Movimiento (`src/lib/motion.ts`, `NavFade`): crossfade entre pantallas, el QR crece desde el ícono tocado (`useQrSheet`) y blur suave detrás de hojas y menú. Usa View Transitions; sin soporte o con "Reducir movimiento" el cambio es inmediato.
  - En celular la navegación va abajo; desde 960 px pasa a una barra lateral. Mantener el estilo elegante y sencillo.

### Estructura

```
src/app/            páginas
  page.tsx          portada (LevelsPreview)
  login, registro, restablecer (cambio obligatorio de contraseña temporal)
  app/              clienta: inicio (tarjeta + QR), agendar (citas), beneficios (niveles), perfil
  admin/            Hoy (siguiente cita, venta del día, pendientes), cobrar (escáner y cobro),
                    agenda, clientas (+ cumpleanos), finanzas (inicio y vistas en ?ver=dia|semana|mes|
                    separar|servicios|gastos; movimientos, resultados, ajustes) y ajustes (?ver=servicios|horario|citas|anticipos)
src/components/     ui.tsx (piezas base), Tabs (navegación), AuthShell, Goals (semáforo de Hoy), finanzas/ (una pieza por vista), ServicePicker,
                    SlotPicker, ClientSearch, Scanner, PushRow, useProfile, useFinance…
src/lib/            supabase.ts, finance.ts (lógica del semáforo), push.ts, types.ts
supabase/migrations 0001–0010 (ver nota abajo)
supabase/functions/notifications/index.ts
supabase/cron.sql   jobs HTTP (usa el marcador TU_CRON_SECRET; el real nunca va al repo)
wrangler.jsonc      name "app" — debe coincidir con el nombre del worker en Cloudflare
```

**Nota sobre las migraciones:** en la base real se aplicaron con estos nombres: `0001_init`, `0002a_agenda_tablas`, `0002b_agenda_funciones`, `0003_finanzas`, `0004_ajustes_y_tareas`, `0005_reset_por_admin`, `0006_precios_y_cashback`, `0007_nombres_de_niveles`, `0008_citas_por_aceptar_y_qr_de_un_uso`, `0009_cobro_con_saldo` y `0010_aviso_de_nivel`. El contenido equivale a los archivos del repo. Los cambios nuevos van en `0011_…sql` y se aplican con `apply_migration`. Nunca se edita una migración ya aplicada.

### Reglas del negocio

**Niveles** (por visitas en los últimos 12 meses):

| Nivel | Visitas | Cashback | Cumpleaños (monedero) | Nail art sencillo | Agenda con anticipación |
|---|---|---|---|---|---|
| Clásica | 0 | 1 % | $20 | — | 14 días |
| Glam | 4 | 2 % | $40 | 1 gratis al mes | 21 días |
| Icónica | 10 | 3 % | $40 + aceite de cutícula | en cada visita | 45 días |

- El nivel baja solo cuando las visitas cumplen 12 meses; el saldo no caduca. `level_expiry()` calcula la fecha y cuántas visitas faltan: se avisa en la app desde 30 días antes (`LevelNotice`) y por push 30 y 7 días antes.
- Monedero: tabla `wallet_ledger`, **solo se agregan movimientos**, nunca se edita. Cumpleaños con fecha de nacimiento validada (mínimo 13 años). Se toma en cuenta el 29 de febrero.
- **Agenda:** horario L–V 08:00–12:00 y sábado 10:30–19:00.
  - Colchón de 10 min, intervalos de 15 min, reservar con 2 h de anticipación como mínimo, cancelar con 24 h.
  - Anticipo de $100 que se aparta 12 h. Máximo 2 citas activas por clienta. Sugerir la siguiente cita a los 21 días.
  - Una restricción de exclusión (btree_gist) evita que se encimen las citas.
  - **La admin acepta cada cita.** La clienta la solicita (`requested`, "Por confirmar") y el horario queda apartado. La admin la acepta (`confirmed`), la acepta pidiendo anticipo (`pending_deposit`) o la rechaza, y manda el aviso por WhatsApp con el mensaje ya escrito (`apptMessage` en `src/lib/appointments.ts`). Las 12 h del anticipo cuentan desde que se acepta. Una solicitud sin aceptar se libera al llegar su hora.
  - Tolerancia de 15 minutos al llegar: es solo un aviso (`LATE_MIN`, Términos y recordatorio de un día antes). Nada se cancela solo; la admin decide cuándo marcar "No asistió".
  - Los horarios se bloquean desde Agenda o Ajustes (`time_off`, componente `BlockSheet`).
- **Servicios:** 13 en `services` (Gel sencillo $150, Rubber $280, Soft gel $380, etc.). Los precios con "desde" son variables.
- **Contraseñas:** no hay recuperación por correo. La admin usa `admin_reset_password` y obtiene una contraseña temporal `essence-XXXXXXXX`. La clienta debe cambiarla al entrar (`must_change_password`). La temporal solo se manda por WhatsApp al número registrado de la clienta.

### Finanzas / semáforo (`src/lib/finance.ts`, tablas `finance_settings`, `fixed_costs`, `sales`, `expenses`, `station_rentals`)

- Pantallas: el inicio responde una sola cosa (cuántas citas faltan) y cada función abre su vista (`src/components/finanzas`). Lo nuevo va en su vista, no en el inicio. Colores fijos: material, local (malva) y tú (vino), siempre con su nombre.
- Gastos fijos: $5,100 al mes (renta con agua incluida $4,000, CFE $900, limpieza $200, internet $0).
- Ventas necesarias = (fijos − rentas de estación + utilidad) / (1 − % insumos [− % fondo]). Insumos 20 %, fondo 5 % (apagado por defecto).
- Niveles del mes, sin rentas de estación:

| Nivel | Ventas | Citas | Color del semáforo |
|---|---|---|---|
| Mínimo (el local se sostiene) | $6,375 | 17 | amarillo |
| Local + sueldo base ($10,589, salario mínimo 2027) | $19,611 | 52 | verde |
| Lo ideal | $22,040 | 58 | verde fuerte |

  Debajo del mínimo el semáforo es rojo.
- Meta diaria proporcional a la capacidad de cada día `[0,2,2,2,2,2,4]` (domingo a sábado). La meta de hoy nunca baja de la meta diaria normal y sube si el mes va atrasado.
- **Cobro:** con cuenta se usa `checkout_client()`, que descuenta el saldo (máximo 50 % del total, `max_redeem_pct`), registra la venta, la visita y el cashback y cierra la cita, todo o nada. Sin cuenta se usa `checkout()`. El cashback y la venta se calculan sobre el total completo; el saldo usado se resta en Resultados.
- El total sale del precio que eligió al agendar y la admin lo puede cambiar antes de registrar. En efectivo, `CashChange` calcula la feria (no se guarda).
- **Código QR de un solo uso:** `scan_client_qr()` cambia `qr_token` al leerlo. Las pantallas de la admin usan el id de la clienta, nunca el código.

### Reglas de seguridad para cualquier cambio

- Toda tabla nueva lleva **RLS activado** y sus políticas. Lo que solo ve la admin se hace con RPCs que revisan `is_admin()` y `set search_path = public`.
- Nunca le des a la clienta permiso de escritura directa sobre `role`, `birthday`, `wallet_ledger`, `visits` ni las tablas de finanzas.
- Después de cada migración, revisa los advisors de seguridad de Supabase. Solo se aceptan las advertencias intencionales de SECURITY DEFINER.
- No escribas secretos en el repo. El repositorio es privado, pero igual.
- Antes de hacer push corre `npm run build`. Si falla, no subas.

### Pendientes

1. Reinstalar la PWA desde la URL nueva (`app.essencenails.workers.dev`). Hacerlo antes de compartirla con las clientas.
2. Poner la URL final en Supabase → Auth → URL Configuration → Site URL.
3. Prueba completa con una clienta de prueba: registro, QR, cobro, cashback, cita y push.
4. Opcional: dominio propio (por ejemplo, `essence.at11-11.com`).
