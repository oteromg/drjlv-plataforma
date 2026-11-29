# Plataforma Dr. Juan Luis Vicente

Monorepo de la web y la plataforma. Marca madre: **Dr. Juan Luis Vicente**. Reserva es un producto (Test de Reserva, Programa Reserva).

```
apps/web                 Web pública (Astro, estática). Cloudflare Pages.
apps/web/functions       API en Cloudflare Pages Functions: /api/lead, /api/contacto, /api/pv, /r/<slug>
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
