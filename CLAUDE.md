# FlowDesk: contexto para Claude

CRM ligero tipo Kanban para emprendedores y pymes (público hispanohablante, principalmente Chile).
Repo: `github.com/fwaldbaum/FlowDesk`, rama de trabajo `claude/flowdesk-crm` (es también la rama de producción en
Vercel). El dueño del proyecto escribe en español: **responde en español**. El código y los commits van en inglés;
**toda la UI va en español**.

## Stack

- **Monorepo npm workspaces**: `server/` (Node 20+, Express 5, ESM, `pg`, Zod, Socket.io, nodemailer) y `client/`
  (React 18 + TypeScript estricto, Vite 6, Tailwind 3, `@dnd-kit`, `lucide-react`, `motion`).
- **PostgreSQL** (Neon/Supabase en producción). Sin ORM: SQL parametrizado a mano.
- **Despliegue: Vercel Services** (`vercel.json`): servicio `client` (Vite, fallback SPA a `index.html`) y servicio
  `server` (preset Express, entrada `server/src/app.js` con `export default app`). `/api/*` llega al servidor con la
  ruta original.

## Comandos

```bash
npm install
npm run dev                      # API :3001 + Vite :5173 (proxy de /api y /socket.io)
npm run build                    # build del cliente (tsc -b && vite build)
npm start                        # servidor único: API + client/dist + Socket.io en :3001
npm run db:migrate               # aplica el esquema (también corre solo al arrancar / en la 1.ª petición)
npm run db:seed -- correo@x.cl   # 9 leads demo en el espacio de esa cuenta (reemplaza sus leads)
npm run admin:grant -- correo@x.cl
npx tsc -b client                # typecheck del cliente (hazlo siempre antes de commitear)
```

Para desarrollo local usa un `.env` en la raíz (ignorado por git), por ejemplo `EMAIL_TRANSPORT=console`, que
imprime los correos y sus enlaces en el log del servidor. No hay suite de tests en el repo: la verificación se hace
con `tsc`, el build y pruebas E2E manuales con Playwright (Chromium está en `/opt/pw-browsers` en los entornos
cloud de Claude).

## Arquitectura

### Servidor (`server/src`)
- `app.js`: app Express. El orden importa: `/api/health` (diagnóstico de BD sin secretos) → middleware que corre
  `migrate()` (memoizado) → rutas públicas (`authRouter`, `publicWebhooksRouter`, `publicFormsRouter`) →
  `requireAuth` → rutas protegidas. Sirve `client/dist` si existe (fuera de Vercel).
- `index.js`: servidor HTTP + Socket.io para despliegues tradicionales (no corre en Vercel).
- `db.js`: busca la cadena de conexión en `DATABASE_URL`, `POSTGRES_URL` y variables con prefijo de integraciones.
  Aplica `sslmode` con semántica libpq (lo quita de la URL porque `pg` trata `require` como `verify-full`).
  `explainDbError()` traduce errores a mensajes accionables. En Vercel nunca cae a localhost.
- `schema.js`: **esquema idempotente en un string JS** (no `.sql`: el bundler de Vercel no incluiría el archivo). Se
  aplica en una transacción con `pg_advisory_xact_lock`. Las migraciones son **aditivas** (`ADD COLUMN IF NOT EXISTS`,
  bloques `DO $$`) y se agregan al final por versión (v3, v4…). Nunca reescribas secciones anteriores.
- `services/leads.js`: lógica de leads y notas. **Toda función recibe el `workspace_id` primero** y filtra por él.
- `services/auth.js`: scrypt, sesiones (cookie `fd_session` httpOnly; en la BD solo el SHA-256 del token), tokens de
  correo de un solo uso, rate limiter en memoria, `publicUser()`.
- `services/email.js`: SMTP (`SMTP_HOST`…) > Resend (`RESEND_API_KEY`) > consola. Sin proveedor, `emailEnabled` es
  falso y **la verificación no se exige**.
- `realtime.js`: `broadcast(workspaceId, event, payload)`. En modo `socket` emite a la sala `workspace:<id>`; en modo
  `poll` (por defecto en Vercel) guarda el evento en la tabla `events` y los clientes consultan
  `/api/events?after=` cada 3 s. **Hay que hacer `await` de broadcast** (en serverless la instancia se congela al
  responder).
- `routes/`: `auth.js` (registro, login, verificación, olvido/restablecer, encuesta, video de bienvenida, equipo), `leads.js` (+ `/today`,
  `/leads/import`, `/leads/:id/contact`), `webhooks.js`, `workspace.js` (ajustes y formulario público `/api/forms/:key`),
  `admin.js` (panel de plataforma con auditoría), `events.js`, `zero.js` (planes pagados en ZERO, público y firmado). `store.js`: **tiendas online hechas con ZERO** (v8). Se conectan con
  aprobación del dueño en `GET/POST /api/tienda/conectar` (página HTML del servidor; `volver` sin esquema por el firewall de
  zerosolutions.cl; sin sesión guarda la cookie `fd_return` y `/api/auth/zero` vuelve ahí), código de un solo uso +
  verificador tipo PKCE en `POST /api/tienda/v1/canje` → clave `fk_…` (solo su SHA-256 en `store_connections`). Con la
  cabecera `X-Flowdesk-Key`: `GET /v1/negocio`, `POST /v1/ventas` (cada compra = un lead en Ganado, idempotente por
  `leads.external_ref`; se acepta en todos los planes, como el formulario), `POST /v1/ventas/estado`, `POST /v1/desconectar`.
  Configuración → «Tiendas conectadas» lista y desconecta (`/api/tienda/conexiones`).
- `validation.js`: todos los esquemas Zod, con mensajes en español.

### Cliente (`client/src`)
- `main.tsx`: rutas con **code splitting** (`lazy`). `/f/:key` (formulario embebible) va fuera de `AuthProvider` para
  que sea liviano.
- `auth/AuthContext.tsx`: sesión; `RequireAuth step=…` aplica las puertas en orden: verificar correo
  (`/verifica-tu-correo`) → encuesta (`/bienvenida`) → `/app`.
- `store/AppStore.tsx`: estado de leads y notas (reducer), transporte en tiempo real (Socket.io o sondeo; ambos usan el
  mismo `handle(type, payload)` idempotente), toasts, resumen de "Hoy" y ajustes del espacio.
- `views/`: `LandingPage`, `AuthPages` (login, registro, verificación, olvido, reset), `OnboardingPage`, `TodayView`,
  `BoardView` (Kanban con dnd-kit; mover = `POST /leads/:id/move {status, beforeId}`), `ContactsView`
  (importar/exportar CSV), `SettingsView` (formulario, WhatsApp, webhook, equipo, cuenta), `integrations/` (catálogo de 20 guías en `guides.tsx`: anuncios, mensajería, web,
  correo y avisos; cada guía con `source` muestra su estado leyendo el log del webhook), `AdminView` +
  `AdminUserPanel`, `PublicFormPage`.
- `views/landing/fx.tsx`: versión React del kit de animaciones de ZERO (`SplitText`, `RotatingText`, `DotGrid`, `Magnet`,
  `ClickSpark`, `VelocityMarquee`); el borde animado `.star-border` está en `index.css`. `landing/Pricing.tsx` muestra los planes
  con `PLAN_PRICES` de `lib/plans.ts` (espejo de los precios de `zero/public_html/app/plans.php`).
- `components/motion.tsx`: presets de animación compartidos (`spring`, `panelMotion`, `dialogMotion`, `Reveal`,
  `CountUp`…). `MotionConfig reducedMotion="user"` está en `main.tsx`.
- `lib/`: `api.ts` (cliente fetch tipado, maneja 401), `types.ts`, `csv.ts` (parser e importación), `contact.ts`
  (número y plantilla de WhatsApp), `format.ts`, `constants.ts`.

### ZERO Solutions (`zero/`)
- Sitio de la empresa (zerosolutions.cl) y **cuentas ZERO**, en **PHP 8.1+ y MySQL** porque el hosting es un cPanel
  compartido sin Node. Va completo a `public_html`; `app/` está bloqueado por `.htaccess`, y `app/config.php` va fuera
  de git. Guía de instalación en `zero/README.md`.
- Estilo distinto al de FlowDesk: **blanco y azul** (`#2563EB`), minimalista. CSS propio en `assets/css/zero.css`,
  sin build. La portada usa `assets/css/home.css` y el kit de animaciones compartido `assets/js/zfx.js` + `assets/css/zfx.css`
  (se activa con atributos `data-*`; Venu, Repeat y Pido llevan una copia). También aquí: sin emojis (iconos Lucide en `app/icons.php`).
- SSO: `/abrir/<app>` firma un pase HMAC de un solo uso (2 min, solo correos confirmados). FlowDesk lo verifica en
  `GET /api/auth/zero` (`verifyZeroTicket`, nonce en `zero_sso_nonces`) con `ZERO_SSO_SECRET`, que debe ser igual a
  `sso_secret` de ZERO.
- Productos nuevos: agrégalos en `zero/public_html/app/apps.php`.
- **App de escritorio ZERO** (`zero/desktop/`, Electron + React + Vite + Tailwind, íconos Flaticon UIcons con crédito en
  «Acerca de», componentes de React Bits): inicio de sesión, cuenta, plan y pagos, dispositivos y lanzador que «instala»
  cada app (ventana propia con `partition` aislada, SSO y acceso directo). El token del dispositivo vive cifrado con
  `safeStorage` en el proceso principal; la UI solo habla por `preload.js`. API en `app/desktop_api.php`
  (`/api/desktop/*`, token `zd.<id>.<secreto>` en `zero_devices`, v6) y `/desktop/continuar` (enlace de un solo uso
  para abrir la web con sesión, p. ej. para pagar). Descarga pública en `/descargas` (`app/downloads.php`: versión,
  tamaños y SHA-256; instaladores de Windows y macOS en `public_html/archivos/zero/`, fuera de git; Linux no se ofrece
  porque no cabe en la cuota de 500 MB del hosting). Instaladores: `npm run dist:linux|dist:win` (wine) aquí y macOS por
  `.github/workflows/zero-desktop.yml`. `ZERO_SERVER` apunta la app a otro servidor para pruebas.
- **Admin de plataforma** en `/admin` (`app/admin.php`, vistas `app/views/admin/`): solo cuentas confirmadas de
  `admin_emails` (por defecto `facundo@zerosolutions.cl`). Repeat (`rp_*`), Venu (`vn_*`) y Pido (`pd_*`) comparten la BD de ZERO
  y se administran ahí directo; FlowDesk tiene su propio admin y `/admin` solo enlaza a él. Regalar o terminar planes,
  confirmar correos, cerrar sesiones y despublicar eventos de Venu; todo queda en `zero_admin_actions` (v5).
- **Planes y pagos** se venden en ZERO (`/precios`, `/cuenta/plan`) con **Mercado Pago** (Checkout Pro; Flow se retiró):
  `app/plans.php` (precios CLP con IVA, `covers` por app), `app/mercadopago.php` (preferencias, `GET /v1/payments`, firma
  `x-signature` del webhook `/pagos/mp/webhook`), `app/billing.php` (periodos prepagados,
  `zero_payments`/`zero_subscriptions`, crédito en días al subir de plan), `app/cron.php` (recordatorios). Un pago
  confirmado se aplica una sola vez y se avisa a cada app con la misma firma (`X-Zero-Signature` sobre el cuerpo
  exacto): FlowDesk en `POST /api/zero/plan`, Repeat en `POST /zero/plan`. El ticket SSO también trae `plan`.
  Planes: FlowDesk Pro/Max, **Repeat Pro** (`repeat_pro`, $6.990 con `list_price` tachado de $14.990), **Venu Pro**
  (`venu_pro`, $5.990 con $22.990 tachado; Venu avisado en `POST /zero/plan`), **Pido Pro** (`pido_pro`, $9.990 con $19.990
  tachado; Pido, tótem de autoservicio en pido.zerosolutions.cl, repo local `pido/`, avisado en `POST /zero/plan`) y ZERO Plus (cubre todo). Repeat (repo `fwaldbaum/repeat`, repeat.zerosolutions.cl) y Venu (entradas y eventos, venu.zerosolutions.cl) aparecen en la
  portada y en `/precios#repeat` y `/precios#venu`. En FlowDesk: `workspaces.plan` (`free|pro|max`) y
  `plan_expires_at` (v7); `applyZeroPlan` solo avanza (más tier o más tiempo). **Límites por plan** en
  `server/src/services/plans.js` (`PLAN_LIMITS`, espejo en `client/src/lib/plans.ts`): Gratis = 1 usuario, 100 leads, sin
  CSV, sin webhook y mensaje de WhatsApp por defecto; Pro = 3 usuarios; Max = 15. El servidor responde 402
  `PLAN_REQUIRED` y el cliente abre `UpgradeDialog` (`askUpgrade`). El formulario web sigue recibiendo leads sobre el
  límite y nunca se borra nada al vencer un plan. Insignia del plan en `Sidebar` y uso en Configuración → Plan.
- En FlowDesk, `ZeroAnnouncement` (portada y `/app`, no en `/f/:key`) anuncia la unión con ZERO una vez por navegador
  (`localStorage` `fd_zero_announcement_v1`); las cuentas nuevas no lo ven. Logos de ZERO en `client/public/brand/`.
- **FlowDesk se publica en zerosolutions.cl/flowdesk** (portada) y `/flowdesk/app` (panel) mediante el proxy PHP
  `zero/public_html/app/flowdesk_proxy.php`, que reenvía todo a Vercel (`flowdesk_upstream` en `config.php`), reescribe
  `Location` e `index.html` e inyecta `window.__FD_BASE__='/flowdesk'`. Por eso el cliente **no usa rutas absolutas**:
  `BASE`/`withBase()`/`publicUrl()` de `client/src/lib/base.ts`, `basename` del router y `renderBuiltUrl` en
  `vite.config.ts`. El servidor confía en `X-Zero-Client-IP`/`X-Zero-Host`/`X-Zero-Prefix` solo si `X-Zero-Proxy` es
  igual a `ZERO_SSO_SECRET` (`req.publicBase` alimenta `appUrl()`). WebSockets no pasan por el proxy: en Vercel se usa
  `poll`.
- Desde `ZERO_MOVE_AT` (`client/src/lib/zero.ts`, 14-oct-2026 08:00 Chile) la portada `/` del dominio de Vercel redirige
  a zerosolutions.cl/flowdesk (`MovedToZero`); nunca bajo el proxy. La app, el login, el registro y `/f/:key` siguen
  funcionando en ambos dominios.

### My Scroll Wrapped (`wrapped/`)
- Resumen del año en TikTok, en https://myscrollwraped.zerosolutions.cl (cPanel, carpeta propia y base `azero747_wrapped`;
  independiente de FlowDesk y ZERO). JS sin build + three.js en `vendor/`, `api.php` para las cuentas con código por
  correo. La configuración vive solo en el servidor, en `~/myscrollwraped_privado/config.php`. El video tutorial sale de
  `video/tutorial/`; las canciones buscadas (fragmentos de Deezer) viven en `myscrollwraped_privado/canciones/` solo mientras
  se ve el resumen. Detalle en `wrapped/README.md`.

## Modelo de datos y reglas de negocio

- **Multi-tenant**: `workspaces` 1—N `users` (`role` owner|member), `leads`, `webhook_events`, `events`. Cada registro
  crea su propio espacio. **Nunca devuelvas ni modifiques filas de otro espacio**: cualquier consulta nueva debe
  filtrar por `workspace_id` (las notas, a través de su lead).
- **Administrador de plataforma** (`users.is_admin`): la primera cuenta de la instalación y los correos de
  `ADMIN_EMAILS` (solo si el correo está verificado). Un admin no puede suspenderse, quitarse permisos ni eliminarse
  a sí mismo. Toda acción de admin se registra en `admin_actions`.
- Etapas: `new`, `contacted`, `proposal`, `won`, `lost` (etiquetas en `client/src/lib/constants.ts`). Las posiciones
  son enteros densos por columna; el servidor renumera la columna destino.
- El webhook se autentica con `workspaces.webhook_key` (`X-Webhook-Key` o `?key=`). El formulario usa una
  `form_key` distinta, con honeypot (`website`) y rate limit.
- Usuarios suspendidos (`banned_at`): sin sesión válida; el motivo se muestra solo tras una contraseña correcta.
- Encuesta (`survey_responses`): obligatoria para owners; los miembros invitados no la responden.
- Bienvenida: las cuentas nuevas ven una vez el video `client/public/media/flowdesk-tour.mp4` en un pop-up
  (`WelcomeVideo`, `users.welcome_seen_at`, `POST /api/auth/welcome`). Al confirmar el correo por primera vez, el owner
  recibe el correo de bienvenida con ese video adjunto (el proveedor lo descarga desde `APP_URL`). El video sale de
  la composición `FlowDeskTour` de `video/` (grabaciones reales de la app con Playwright + voz Kokoro).

## Estilo y diseño (exigencias del dueño)

- Tema oscuro tipo Linear/Vercel: fondo `#0B0F17` (`canvas`), tarjetas `#161B26` (`surface`), bordes `#262D3D`
  (`line`), texto `#F3F4F6` (`fg`), acento índigo `#4F46E5` (`accent`). Tokens en `client/tailwind.config.js`.
- **Prohibido usar emojis en la UI**: solo iconos `lucide-react`. Nada de "AI slop": sin gradientes exagerados, sin
  texto de relleno ni métricas inventadas, y animaciones cortas y con propósito.
- Comentarios de código escasos y útiles; sigue el estilo existente (componentes funcionales, `clsx`, Tailwind).

## Variables de entorno

`DATABASE_URL` (o la que inyecte la integración), `ADMIN_EMAILS`, `APP_URL`, `SMTP_HOST`/`SMTP_PORT`/`SMTP_USER`/
`SMTP_PASS` (Gmail con contraseña de aplicación es la opción gratuita), `RESEND_API_KEY`, `EMAIL_FROM`,
`EMAIL_TRANSPORT=console` (desarrollo), `ZERO_SSO_SECRET` (inicio de sesión desde cuentas ZERO), `REALTIME_MODE` (`socket`|`poll`), `NODE_ENV`, `TRUST_PROXY`, `PGSSL`.
Detalle en `.env.example` y `README.md`.

## Al hacer cambios

1. Lee el archivo antes de editarlo y respeta el aislamiento por `workspace_id`.
2. Cambios de esquema: agrega una sección nueva al final de `schema.js`, idempotente y que funcione sobre datos
   existentes.
3. Rutas nuevas: decide si son públicas (antes de `requireAuth` en `app.js`) o protegidas; valida con Zod; usa
   `await broadcast(ws, …)` si cambian datos que otros ven.
4. Verifica con `npx tsc -b client`, `npm run build` y, si tocas el flujo, una prueba real en navegador.
5. Commits en inglés y descriptivos; push a `claude/flowdesk-crm` (Vercel despliega solo).

## Pendientes conocidos / ideas

- El rate limiter es en memoria (en Vercel es por instancia).
- No hay tests automatizados en el repo.
- Ideas acordadas para el futuro: responsable por lead, etiquetas y campos personalizados, motivo de pérdida,
  reportes (embudo y rendimiento por origen), automatizaciones, integración con Meta Lead Ads o WhatsApp Business,
  modo claro y PWA.
