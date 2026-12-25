// POST /api/interes · validación de demanda.
//   tipo 'producto'  → "Me interesa" en un producto (perfil y si le encaja el precio previsto). Implica aceptar emails sobre él.
//   tipo 'propuesta' → "¿Qué te gustaría aprender?" (perfil y tema libre). Las novedades por email son opcionales.
import { type Env, json, clean, linkActivo, EMAIL_RE, sameOrigin, supabase, brevo, senalInteres, origenAlta } from '../_lib/util';
import { CONSENTIMIENTOS } from '../../src/data/test';
import { productoIds, perfiles, programaReserva } from '../../src/data/productos';

const PRODUCTOS = new Set(productoIds);
const PERFILES = new Set(perfiles.map((p) => p.id as string));
const PRECIOS = new Set(['si', 'quiza', 'no']);

export const onRequestPost = async ({ request, env, waitUntil }: { request: Request; env: Env; waitUntil: (p: Promise<unknown>) => void }) => {
  if (!sameOrigin(request)) return json({ error: 'origen no permitido' }, 403);
  let b: Record<string, unknown>;
  try { b = await request.json(); } catch { return json({ error: 'Formato no válido' }, 400); }
  if (clean(b.web)) return json({ ok: true });

  const tipo = clean(b.tipo) === 'propuesta' ? 'propuesta' : 'producto';
  const email = clean(b.email, 254).toLowerCase();
  if (!EMAIL_RE.test(email)) return json({ error: 'Escribe un email con @ y dominio, por ejemplo carmen@correo.es.' }, 422);
  if (b.consentimiento !== true) return json({ error: 'Falta aceptar la política de privacidad.' }, 422);

  const producto = tipo === 'producto' ? clean(b.producto, 60) : '';
  if (tipo === 'producto' && !PRODUCTOS.has(producto)) return json({ error: 'Producto no válido.' }, 422);
  const tema = tipo === 'propuesta' ? clean(b.tema, 2000) : '';
  if (tipo === 'propuesta' && tema.length < 3) return json({ error: 'Cuéntame sobre qué te gustaría aprender.' }, 422);
  const perfil = PERFILES.has(clean(b.perfil)) ? clean(b.perfil) : null;
  const precio = PRECIOS.has(clean(b.precio)) ? clean(b.precio) : null;
  // "Me interesa" = quiere que le escriba sobre ese producto. En propuestas, solo si marca "recibir novedades".
  const marketing = tipo === 'producto' || b.novedades === true;
  const ruta = clean(b.ruta, 200) || '/';
  const r = await linkActivo(env, b.r);
  const nombre = clean(b.nombre, 80);

  try {
    const contactId = await supabase(env, 'rpc/registrar_contacto', {
      method: 'POST',
      body: JSON.stringify({
        p_email: email, p_nombre: nombre, p_interes: tipo === 'producto' ? producto : 'propuesta', p_ruta: ruta, p_link_slug: r ?? '',
        p_texto_marketing: marketing ? (producto === programaReserva.id ? CONSENTIMIENTOS.avisoReserva.version : CONSENTIMIENTOS.marketing.version) : null,
      }),
    });
    await origenAlta(env, contactId, tipo === 'producto' ? producto : 'propuesta', b.o);
    await senalInteres(env, { contact_id: contactId, tipo, producto, perfil, precio, tema, novedades: marketing, ruta, link_slug: r });
  } catch (e) {
    console.error(e);
    return json({ error: 'No se ha podido guardar. Prueba de nuevo en un momento.' }, 502);
  }

  if (marketing && env.BREVO_API_KEY && env.BREVO_LIST_ID && env.BREVO_DOI_TEMPLATE_ID) {
    waitUntil(
      brevo(env, 'contacts/doubleOptinConfirmation', {
        email,
        attributes: { NOMBRE: nombre, INTERES: producto || 'propuesta', ...(perfil ? { PERFIL: perfil } : {}) },
        includeListIds: [Number(env.BREVO_LIST_ID)],
        templateId: Number(env.BREVO_DOI_TEMPLATE_ID),
        redirectionUrl: `${env.SITE_URL || new URL(request.url).origin}/gracias`,
      }).catch((e) => console.error(e)),
    );
  }
  return json({ ok: true });
};
