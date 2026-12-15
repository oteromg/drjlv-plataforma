// POST /api/contacto · formulario de empresas y prensa. Guarda el mensaje y avisa por email.
import { type Env, json, clean, linkActivo, EMAIL_RE, sameOrigin, supabase, brevo } from '../_lib/util';

const MOTIVOS = new Set(['Taller de RCP', 'Colaboración con marca', 'Prensa', 'Otro']);

export const onRequestPost = async ({ request, env, waitUntil }: { request: Request; env: Env; waitUntil: (p: Promise<unknown>) => void }) => {
  if (!sameOrigin(request)) return json({ error: 'origen no permitido' }, 403);
  let b: Record<string, unknown>;
  try { b = await request.json(); } catch { return json({ error: 'Formato no válido' }, 400); }
  if (clean(b.web)) return json({ ok: true });

  const nombre = clean(b.nombre, 120), email = clean(b.email, 254).toLowerCase();
  if (nombre.length < 2) return json({ error: 'Escribe tu nombre.' }, 422);
  if (!EMAIL_RE.test(email)) return json({ error: 'Escribe un email con @ y dominio.' }, 422);
  if (b.consentimiento !== true) return json({ error: 'Falta aceptar la política de privacidad.' }, 422);
  const row = {
    nombre, email,
    organizacion: clean(b.organizacion, 160) || null,
    motivo: MOTIVOS.has(clean(b.motivo)) ? clean(b.motivo) : 'Otro',
    mensaje: clean(b.mensaje, 4000) || null,
    link_slug: await linkActivo(env, b.r),
  };
  try {
    await supabase(env, 'contact_requests', { method: 'POST', body: JSON.stringify(row), headers: { prefer: 'return=minimal' } });
  } catch (e) {
    console.error(e);
    return json({ error: 'No se ha podido enviar. Prueba de nuevo en un momento.' }, 502);
  }
  if (env.NOTIFY_EMAIL) {
    waitUntil(brevo(env, 'smtp/email', {
      sender: { name: 'Web Dr. Juan Luis Vicente', email: env.SENDER_EMAIL || env.NOTIFY_EMAIL },
      to: [{ email: env.NOTIFY_EMAIL }],
      replyTo: { email, name: nombre },
      subject: `Nuevo mensaje: ${row.motivo}`,
      textContent: `${nombre} <${email}>\n${row.organizacion ?? ''}\n\n${row.mensaje ?? ''}`,
    }).catch((e) => console.error(e)));
  }
  return json({ ok: true });
};
