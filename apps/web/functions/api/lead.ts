// POST /api/lead · alta en la lista (y, si viene del test, guarda las respuestas con consentimiento de salud).
import { type Env, json, clean, slugOk, EMAIL_RE, sameOrigin, supabase, brevo } from '../_lib/util';
import { evaluar, prioridades, textosResultado, niveles, dimensiones, frailTexto, TEST_VERSION, CONSENTIMIENTOS, type Evaluacion } from '../../src/data/test';

const INTERESES = new Set(['general', 'cartas', 'test', 'guia-uci', 'club', 'prehab', 'lanzamientos']);

export const onRequestPost = async ({ request, env, waitUntil }: { request: Request; env: Env; waitUntil: (p: Promise<unknown>) => void }) => {
  if (!sameOrigin(request)) return json({ error: 'origen no permitido' }, 403);
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return json({ error: 'Formato no válido' }, 400); }

  if (clean(body.web)) return json({ ok: true }); // trampa para bots: el campo oculto viene relleno
  const email = clean(body.email, 254).toLowerCase();
  if (!EMAIL_RE.test(email)) return json({ error: 'Escribe un email con @ y dominio, por ejemplo carmen@correo.es.' }, 422);
  const interes = INTERESES.has(clean(body.interes)) ? clean(body.interes) : 'general';
  const nombre = clean(body.nombre, 80);
  const ruta = clean(body.ruta, 200) || '/';
  const r = slugOk(body.r);
  const marketing = body.consentimiento === true;
  if (interes !== 'test' && !marketing) return json({ error: 'Falta aceptar la política de privacidad.' }, 422);

  let test: null | { version: string; respuestas: Record<string, unknown>; puntuacion: number; resultado: string } = null;
  if (interes === 'test') {
    if (body.consentimiento_salud !== true) return json({ error: 'Para guardar tus respuestas necesito tu consentimiento explícito.' }, 422);
    const respuestas = (body.respuestas && typeof body.respuestas === 'object' ? body.respuestas : {}) as Record<string, unknown>;
    const ev = evaluar(respuestas);
    if (!ev) return json({ error: 'Faltan respuestas del test.' }, 422);
    // puntuacion = escala FRAIL (0–5); resultado = su clasificación; el perfil por dimensiones va con las respuestas.
    test = { version: TEST_VERSION, respuestas: { ...respuestas, evaluacion: ev }, puntuacion: ev.frail, resultado: ev.clasificacion };
  }

  try {
    await supabase(env, 'rpc/registrar_contacto', {
      method: 'POST',
      body: JSON.stringify({
        p_email: email, p_nombre: nombre, p_interes: interes, p_ruta: ruta, p_link_slug: r,
        p_texto_marketing: marketing ? (test ? CONSENTIMIENTOS.marketingTest.version : CONSENTIMIENTOS.marketing.version) : null,
        p_texto_salud: test ? CONSENTIMIENTOS.salud.version : null,
        p_test: test,
      }),
    });
  } catch (e) {
    console.error(e);
    return json({ error: 'No se ha podido guardar. Prueba de nuevo en un momento.' }, 502);
  }

  // Informe del test por email (transaccional): se envía aunque no se apunte a la lista.
  if (test && env.BREVO_INFORME_TEMPLATE_ID && env.SENDER_EMAIL) {
    waitUntil(
      brevo(env, 'smtp/email', {
        sender: { name: 'Dr. Juan Luis Vicente', email: env.SENDER_EMAIL },
        to: [{ email, name: nombre || undefined }],
        templateId: Number(env.BREVO_INFORME_TEMPLATE_ID),
        params: informe(nombre, (test.respuestas as { evaluacion: Evaluacion }).evaluacion),
      }).catch((e) => console.error(e)),
    );
  }

  // Brevo: doble confirmación y alta en la lista (solo con consentimiento de marketing). No bloquea la respuesta.
  if (marketing && env.BREVO_API_KEY && env.BREVO_LIST_ID && env.BREVO_DOI_TEMPLATE_ID) {
    waitUntil(
      brevo(env, 'contacts/doubleOptinConfirmation', {
        email,
        attributes: { NOMBRE: nombre, INTERES: interes, ...(test ? { RESULTADO_TEST: test.resultado, PUNTOS_TEST: test.puntuacion } : {}) },
        includeListIds: [Number(env.BREVO_LIST_ID)],
        templateId: Number(env.BREVO_DOI_TEMPLATE_ID),
        redirectionUrl: `${env.SITE_URL || new URL(request.url).origin}/gracias`,
      }).catch((e) => console.error(e)),
    );
  }

  return json({ ok: true, ...(test ? { resultado: test.resultado, puntuacion: test.puntuacion } : {}) });
};

/** Parámetros del informe por correo: los mismos textos que la pantalla de resultado (src/data/test.ts). */
function informe(nombre: string, ev: Evaluacion) {
  const pr = prioridades(ev);
  return {
    NOMBRE: nombre,
    TITULO: textosResultado.titulo,
    LEYENDA: textosResultado.leyenda,
    PERFIL: (Object.keys(dimensiones) as (keyof typeof dimensiones)[]).map((d) => ({ dimension: dimensiones[d], nivel: ev.perfil[d], texto: niveles[ev.perfil[d]] })),
    FRAIL_PUNTOS: ev.frail,
    FRAIL_TEXTO: frailTexto[ev.clasificacion],
    FRAIL_NOTA: textosResultado.frail,
    PRIORIDADES: pr.items,
    NOTA_PRUEBAS: pr.nota || '',
    AVISO: textosResultado.aviso,
  };
}
