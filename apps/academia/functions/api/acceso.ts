// POST   { email }         → envía un código si ese correo tiene cuenta (la respuesta es siempre la misma)
//        { email, codigo } → abre la sesión en este dispositivo
// DELETE                   → la cierra
import { type Ctx, json, clean, EMAIL_RE, brevo, rpc, codigoNuevo, tokenNuevo, hashCodigo, hashSesion, cookieSesion, tokenDe, dispositivo } from '../_lib/academia';

export const onRequestPost = async ({ request, env, waitUntil }: Ctx) => {
  const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const email = clean(b.email, 254).toLowerCase();
  if (!EMAIL_RE.test(email)) return json({ error: 'Escribe un correo con @ y dominio.' }, 422);

  if (b.codigo === undefined) {
    if (!env.BREVO_API_KEY || !env.SENDER_EMAIL) return json({ error: 'El envío de correos no está configurado.' }, 503);
    const codigo = codigoNuevo();
    // En segundo plano: ni la respuesta ni lo que tarda dicen si ese correo tiene cuenta.
    waitUntil((async () => {
      if (!(await rpc<boolean>(env, 'pedir_codigo', { p_email: email, p_hash: await hashCodigo(env, email, codigo) }))) return;
      const visible = `${codigo.slice(0, 3)} ${codigo.slice(3)}`;
      await brevo(env, 'smtp/email', {
        sender: { name: 'Dr. Juan Luis Vicente', email: env.SENDER_EMAIL },
        to: [{ email }],
        subject: `${visible} es tu código de la academia`,
        textContent: `Tu código para entrar en la academia es ${visible}\n\nCaduca en 10 minutos. No se lo des a nadie.\n\nSi no lo has pedido tú, no hagas nada: sin el código no se puede entrar.`,
      });
    })().catch((e) => console.error(e)));
    return json({ ok: true });
  }

  const codigo = clean(b.codigo, 20).replace(/\D/g, '');
  const token = tokenNuevo();
  const r = codigo.length === 6
    ? await rpc<{ nombre: string; cerrado: string | null } | null>(env, 'entrar', {
        p_email: email, p_hash: await hashCodigo(env, email, codigo), p_sesion: await hashSesion(env, token), p_dispositivo: dispositivo(request.headers.get('user-agent') || ''),
      })
    : null;
  if (!r) return json({ error: 'El código no es correcto o ha caducado. Pide otro si lo necesitas.' }, 401);
  const res = json({ ok: true, cerrado: r.cerrado });
  res.headers.set('set-cookie', cookieSesion(token));
  return res;
};

export const onRequestDelete = async ({ request, env }: Ctx) => {
  const t = tokenDe(request);
  if (t) {
    const yo = await rpc<{ alumno: string; sesion: string } | null>(env, 'sesion', { p_hash: await hashSesion(env, t) });
    if (yo) await rpc(env, 'cerrar_sesion', { p_alumno: yo.alumno, p_id: yo.sesion });
  }
  const res = json({ ok: true });
  res.headers.set('set-cookie', cookieSesion(''));
  return res;
};
