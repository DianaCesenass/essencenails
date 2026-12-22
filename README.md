# Essence Club · app de lealtad para clientas

App web instalable (PWA) con cashback, niveles, QR personal, perfil y avisos de cumpleaños.
Stack: Next.js 15 (exportación estática) + TypeScript + Supabase (Postgres, Auth, RLS, Edge Functions). Se publica gratis en Cloudflare Pages.

## Qué hace

**Clienta (`/app`)**
- Registro con nombre, correo, celular, fecha de nacimiento y aviso de privacidad.
- Saldo, nivel, barra de progreso, historial y QR siempre visible.
- **Agendar** (`/app/agendar`): elige servicios de manos/pies, dice si trae producto puesto (retiro de Essence u otro salón) y extras. La app calcula la duración, muestra solo horarios donde cabe la cita completa y aparta el horario.
- Ve sus citas y cancela desde la app hasta 24 h antes; después, la manda a WhatsApp.
- Primera cita (o si faltó a una en el último año): queda "anticipo pendiente" con los datos de transferencia; si no paga en 12 h, el horario se libera solo.
- Recordatorios push: un día antes de la cita y a los 21 días de su última visita si no tiene cita ("¿agendamos tu retoque?").
- En su cumpleaños recibe su regalo en el monedero automáticamente y una felicitación push.

**Admin (`/admin`)**
- **Cobrar**: escanear QR (de un solo uso) → cobrar con el precio de su cita (editable), sumar visita, usar saldo, calcular la feria, usar el nail art del mes, entregar el aceite de cumpleaños y guardar notas de la clienta (forma, largo, tonos).
- **Agenda** (`/admin/agenda`): día por día, con estado de cada cita, "Anticipo recibido", "No asistió", aceptar o rechazar solicitudes, confirmar por WhatsApp, bloquear horarios, cancelar y "Nueva cita" para clientas registradas o sin cuenta.
- **Ajustes** (`/admin/ajustes`): precios y tiempos de servicios, bloquear días u horarios, reglas de anticipo, cancelación, limpieza entre citas y retoque.
- Cumpleaños próximos con su regalo y botón de WhatsApp.
- Resumen push a las 8:00 a.m.: citas del día, anticipos pendientes y cumpleaños.

## Finanzas (`/admin/finanzas`)

- **Semáforo de hoy y del mes**: rojo = no cubre el local, amarillo = el local se sostiene, verde = local + tu sueldo, verde intenso = lo ideal.
- **Meta de ventas** = (gastos fijos − rentas de estación + utilidad deseada) ÷ (1 − % insumos − % fondo). Con los valores iniciales (fijos $5,100, insumos 20%): nivel 1 sostener el local $6,375/mes (17 citas), nivel 2 local + tu sueldo $19,611 (52 citas), nivel 3 lo ideal $22,040 (58 citas). El fondo de equipo queda fuera de las metas salvo que lo actives en Ajustes.
- **Meta diaria proporcional a las citas posibles**: un sábado (4 citas) pesa el doble que un día entre semana (2). Si el mes va atrasado, la meta de hoy sube para recuperarlo.
- **Calendario** con el color de cada día y lo que necesitas en los días por venir.
- **Cómo va el dinero**: cobros, rentas, saldo canjeado por clientas, insumos, fijos, fondo y lo que te queda.
- **Compras reales contra lo apartado**: te avisa si tus insumos reales no son el 20%.
- **Movimientos**: registrar cobros (los de clientas con app se hacen desde Cobrar y suman cashback), gastos (con botón para cargar los fijos del mes) y rentas de estación.
- **Ajustes de finanzas**: gastos fijos, metas de utilidad, % de insumos y fondo, ticket objetivo y citas posibles por día.

## Reglas del programa

| Nivel | Visitas en 12 meses | Cashback | Cumpleaños | Nail art sencillo | Agenda con |
|---|---|---|---|---|---|
| Clásica | 0 | 1% | $20 en monedero | — | 14 días |
| Glam | 4 | 2% | $40 en monedero | 1 gratis al mes | 21 días |
| Icónica | 10 | 3% | $40 + aceite de cutícula | Gratis en cada visita | 45 días |

- Bono de bienvenida: $20 en la primera visita registrada.
- Canje máximo: 50% del ticket. Tope por ticket: $5,000.
- Todo se edita en las tablas `levels` y `settings` (o en Admin → Ajustes).

## Cómo funciona la agenda (pensada para uñas)

- **Duración real**: servicio principal + retiro + extras. Un gelish con retiro de otro salón aparta 1 h 15 min, no 45.
- **Limpieza entre citas**: 10 min después de cada cita para esterilizar herramienta.
- **Sin empalmes**: una restricción de la base de datos impide dos citas a la vez de la misma manicurista, aunque dos clientas reserven en el mismo segundo.
- **Varias manicuristas**: la clienta elige o deja "con quien esté libre" y se asigna a la menos cargada del día.
- **Comida y descansos**: horario por bloques (10–14 y 15–19 de inicio).
- **Prioridad por nivel**: Icónica ve la agenda 45 días adelante, Clásica 14.
- **Anticipo inteligente**: solo a clientas nuevas o con inasistencia; las frecuentes confirman directo.
- **Límite**: máximo 2 citas próximas por clienta (evita que aparten de más).

## Instalación y publicación gratis

Sigue **DEPLOY.md**: Supabase (base de datos) + Cloudflare Pages (app) + Gmail (correos), todo en plan gratuito.

## Desarrollo local
```bash
cp .env.example .env.local   # llénalo
npm install
npm run dev
```
La cámara del escáner necesita HTTPS o `localhost`.

## Estructura
```
src/app/            páginas (app de clienta, admin, login, registro, legales)
src/components/     escáner, pestañas, invitación a instalar, guardas de sesión
src/lib/            cliente Supabase, push, tipos
public/sw.js        service worker (instalación + notificaciones)
supabase/migrations tablas, RLS y funciones
supabase/functions  Edge Function de avisos push (mañana y tarde)
supabase/cron.sql   tareas automáticas
```
