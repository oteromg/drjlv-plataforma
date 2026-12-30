# Plataforma Dr. Juan Luis Vicente

Monorepo de la web y la plataforma. Marca madre: **Dr. Juan Luis Vicente**. Reserva es un producto (Test de Reserva, Programa Reserva).

```
apps/web                 Web pública (Astro, estática). Cloudflare Pages.
apps/web/functions       API en Cloudflare Pages Functions: /api/lead, /api/interes, /api/contacto, /api/pv, /api/panel/*, /r/<slug>
apps/academia            Academia de cursos de pago (Astro + Pages Functions). Otro proyecto de Cloudflare Pages.
supabase/migrations      Base de datos (contactos, consentimientos, enlaces, clics, test en esquema `salud`)
packages/design-tokens   Sistema de diseño v2 "Clara": tokens.css, components.css, tokens.json
scripts/check-design.mjs Control: rechaza colores, fuentes o clases fuera del sistema
.github/workflows        Build y control del sistema en cada PR
```

## Uso

```bash
npm install
npm run dev        # http://localhost:4321
npm run build      # control del sistema de diseño + build en apps/web/dist
```

## Despliegue

**Supabase** (región UE): aplicar `supabase/migrations/*.sql` y después `supabase/seed.sql` (enlaces de las bios).

**Cloudflare Pages**, conectado al repositorio:
- Directorio raíz: `apps/web`
- Comando de build: `npm --prefix ../.. ci && npm --prefix ../.. run build`
- Directorio de salida: `dist`
- Variables (cifradas): las de `apps/web/.dev.vars.example`. La clave de servicio de Supabase solo vive aquí, nunca en el navegador.
- Regla de límite de peticiones en `/api/*` (WAF de Cloudflare, p. ej. 20 por minuto e IP).

**Brevo**: una lista, una plantilla de doble confirmación (redirige a `/gracias`) y una plantilla de informe del test con los parámetros `NOMBRE`, `RESULTADO`, `PUNTOS`.

## Cómo fluyen los datos

1. Un vídeo enlaza a `/r/<slug>` → se guarda el clic (país y dispositivo, sin IP) → la web abre con `?r=<slug>`.
2. La web guarda ese `r` en la pestaña (sin cookies) y lo envía con cualquier formulario y con la visita agregada.
3. `/api/lead` registra contacto, interés y consentimiento con la versión exacta del texto aceptado. Si viene del test, recalcula la puntuación en el servidor y guarda las respuestas en `salud.test_submissions` solo con consentimiento explícito.
4. La vista `atribucion_iniciativas` da clics y contactos por vídeo o bio.
5. Derecho de supresión: `select borrar_contacto('email')` borra el contacto y sus respuestas del test.

## Panel interno (`/panel`)

Métricas del negocio para Miguel y el doctor: resumen, tráfico, enlaces, productos, tests y correo. No enseña correos, nombres ni respuestas del Test de Reserva.

- **Dar acceso**, en el editor SQL de Supabase: `insert into panel_usuarios (email, nombre) values ('persona@correo.es', 'Nombre');`. Para quitarlo: `update panel_usuarios set activo = false where email = '…';`.
- **Entrar**: con un código de un solo uso que llega por correo (Brevo, con `SENDER_EMAIL`). La sesión dura 30 días.
- **Medición**: `/api/pv` suma contadores por día en `eventos_diarios`, sin cookies ni identificadores. No cuentan los bots, las vistas previas `*.pages.dev` ni los navegadores que han entrado en el panel.
- **Canales**: se calculan al leer con la función `canal_de()`. Al crear un enlace en `links`, rellena también `red`.
- **Objetivos**: `apps/web/src/data/objetivos.ts`.
- **Despliegue**: aplicar primero la migración `20261224000001_panel_metricas.sql` y después publicar la web.

## Academia (`apps/academia`)

Cursos de pago en `academia.drjuanluisvicente.com`. El HTML es solo el marco: cursos, textos, vídeos y PDF llegan de `/api/*` con la sesión abierta.

- **Permisos**: las tablas viven en el esquema `academia`, que la API de Supabase no expone. El servidor llama a las funciones `public.academia_*` y cada una comprueba la compra dentro de la base de datos.
- **Entrada**: código de 6 cifras por correo (10 minutos, 5 intentos). Hasta 3 dispositivos: el cuarto cierra el que lleva más tiempo sin usarse.
- **Vídeo**: VdoCipher, con cifrado DRM y el nombre del alumno encima. Cada permiso vale para una reproducción y caduca en 5 minutos. Un solo vídeo a la vez por persona.
- **PDF**: los originales están en el almacén privado `academia` y nunca se entregan. Cada alumno recibe una copia con su nombre y su pedido en todas las páginas.
- **Dar acceso a mano**, en el editor SQL de Supabase: `select academia_dar_acceso('persona@correo.es', 'Nombre Apellido', 'guia-uci');`
- **Retirar una compra**: `update academia.pedidos set estado = 'devuelto' where numero = 2001;`
- **Probar los permisos**: `npm run test:academia`, con un PostgreSQL vacío y las variables `PGHOST`, `PGUSER`…

Despliegue: aplicar `supabase/migrations/20261230000001_academia.sql` y crear otro proyecto de Cloudflare Pages:
- Directorio raíz: `apps/academia`. Salida: `dist`.
- Comando de build: `npm --prefix ../.. ci && npm --prefix ../.. run build:academia`
- Variables cifradas: las de `apps/academia/.dev.vars.example`.
- Límite de peticiones del WAF solo en `/api/acceso`: el vídeo avisa cada 15 segundos y un límite general lo cortaría.
- Firmar un PDF supera los 10 ms de CPU del plan gratuito de Workers: hace falta el de pago.

## Páginas

| Ruta | Para qué |
| --- | --- |
| `/` | Inicio: tres caminos (test, familias UCI, programa), temas, vídeos, sobre mí, carta semanal |
| `/test` | Test de Reserva interactivo (preguntas en BORRADOR hasta que las valide el doctor) |
| `/programas` | Escalera de productos con estado (disponible, lista de espera, próximamente) |
| `/guia-uci` | Página de venta plantilla: para quién, módulos, precio, garantía, FAQ de objeciones |
| `/consultas` | Videollamadas (prequirúrgica 49 €, familiar UCI 15 €) y prehab |
| `/contenidos` | Biblioteca de vídeos con filtro por tema |
| `/sobre-mi` | Historia y credenciales (texto en BORRADOR) |
| `/empresas` | Talleres de RCP, marcas, prensa y formulario de contacto |
| `/aviso-medico`, `/privacidad`, `/cookies`, `/aviso-legal` | Legales (plantillas para revisar) |

## Pendiente de conectar

Todo lo marcado `PENDIENTE` en `apps/web/src/config/site.ts`:

- Dominio (`SITE_URL`) y email de contacto.
- Proyecto de Supabase y variables en Cloudflare (los formularios ya están conectados a `/api/*`).
- Plantillas de Brevo (doble confirmación e informe del test).
- Enlaces de Cal.com para las consultas (hasta entonces, TidyCal).
- Stripe en `/guia-uci` (cambiar `abierto` a `true` el 1 feb 2027).
- Retrato del doctor (huecos marcados "Retrato pendiente").
- Validación del doctor: preguntas del test, textos de "Sobre mí" y frases destacadas.

## Reglas del sistema de diseño

Sistema v2 "Clara" (29 nov 2026): fondo claro, una sola fuente (Figtree, autoalojada) y el verde vital #4FD1C5 solo como relleno; el texto verde usa `--vital` (#0A6E65). Ningún color, fuente o radio escrito a mano: todo sale de `var(--…)` y de las clases `jlv-`. Si falta algo, se añade primero al sistema de diseño. `npm run check:design` lo comprueba.
