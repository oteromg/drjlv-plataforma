// POST /api/panel/acceso   { email }          → envía un código si esa persona tiene acceso (la respuesta es siempre la misma)
//                          { email, codigo }  → abre la sesión
// DELETE /api/panel/acceso                    → cierra la sesión
import { type Env, json, clean, EMAIL_RE, sameOrigin, supabase, brevo } from '../../_lib/util';
import { resumen, codigoNuevo, tokenNuevo, cookieSesion, tokenDe } from '../../_lib/panel';

type Ctx = { request: Request; env: Env; waitUntil: (p: Promise<unknown>) => void };

export const onRequestPost = async ({ request, env, waitUntil }: Ctx) => {
  if (!sameOrigin(request)) return json({ error: 'origen no permitido' }, 403);
  let b: Record<string, unknown>;
  try { b = await request.json(); } catch { return json({ error: 'Formato no válido' }, 400); }
  const email = clean(b.email, 254).toLowerCase();
  if (!EMAIL_RE.test(email)) return json({ error: 'Escribe un correo con @ y dominio.' }, 422);

  if (b.codigo === undefined) {
    if (!env.BREVO_API_KEY || !env.SENDER_EMAIL) return json({ error: 'El envío de correos no está configurado.' }, 503);
    const codigo = codigoNuevo();
    // En segundo plano: ni la respuesta ni el tiempo que tarda dicen si ese correo tiene acceso.
    waitUntil((async () => {
      const ok = await supabase(env, 'rpc/panel_pedir_codigo', { method: 'POST', body: JSON.stringify({ p_email: email, p_hash: await resumen(env, `codigo:${email}:${codigo}`) }) });
      if (!ok) return;
      const visible = `${codigo.slice(0, 4)} ${codigo.slice(4)}`;
      await brevo(env, 'smtp/email', {
        sender: { name: 'Panel Dr. Juan Luis Vicente', email: env.SENDER_EMAIL },
        to: [{ email }],
        subject: `${visible} es tu código del panel`,
        textContent: `Tu código para entrar en el panel es ${visible}\n\nCaduca en 10 minutos. Si no lo has pedido tú, no hagas nada: sin el código no se puede entrar.`,
      });
    })().catch((e) => console.error(e)));
    return json({ ok: true });
  }

  const codigo = clean(b.codigo, 20).replace(/\D/g, '');
  const token = tokenNuevo();
  let nombre: string | null = null;
  try {
    if (codigo.length === 8) {
      nombre = (await supabase(env, 'rpc/panel_entrar', {
        method: 'POST',
        body: JSON.stringify({ p_email: email, p_hash: await resumen(env, `codigo:${email}:${codigo}`), p_sesion: await resumen(env, `sesion:${token}`) }),
      })) as string | null;
    }
  } catch (e) {
    console.error(e);
    return json({ error: 'No se ha podido comprobar el código. Prueba de nuevo en un momento.' }, 502);
  }
  if (!nombre) return json({ error: 'El código no es correcto o ha caducado. Pide otro si lo necesitas.' }, 401);
  const res = json({ ok: true, nombre });
  res.headers.set('set-cookie', cookieSesion(token));
  return res;
};

export const onRequestDelete = async ({ request, env }: Ctx) => {
  if (!sameOrigin(request)) return json({}, 403);
  const t = tokenDe(request);
  if (t) await supabase(env, `panel_sesiones?hash=eq.${await resumen(env, `sesion:${t}`)}`, { method: 'DELETE' }).catch((e) => console.error(e));
  const res = json({ ok: true });
  res.headers.set('set-cookie', cookieSesion(''));
  return res;
};
