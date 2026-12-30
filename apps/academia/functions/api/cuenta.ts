// GET → datos de la cuenta · DELETE ?sesion=… → cierra otro dispositivo · POST { pedido, email, nombre } → invita a un familiar
import { type Ctx, json, clean, brevo, rpc, uuid } from '../_lib/academia';

export const onRequestGet = async ({ env, data: { yo } }: Ctx) => json(await rpc(env, 'cuenta', { p_alumno: yo.alumno, p_sesion: yo.sesion }));

export const onRequestDelete = async ({ request, env, data: { yo } }: Ctx) => {
  const id = uuid(new URL(request.url).searchParams.get('sesion'));
  if (id) await rpc(env, 'cerrar_sesion', { p_alumno: yo.alumno, p_id: id });
  return json({ ok: true });
};

const errores: Record<string, string> = {
  correo: 'Escribe un correo con @ y dominio.',
  permiso: 'Solo puede invitar quien hizo la compra.',
  lleno: 'Ya has usado todos los accesos de esta compra.',
  repetido: 'Esa persona ya tiene acceso.',
};
export const onRequestPost = async ({ request, env, data: { yo }, waitUntil }: Ctx) => {
  const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const email = clean(b.email, 254).toLowerCase();
  const pedido = uuid(b.pedido);
  const r = pedido ? await rpc<string>(env, 'invitar', { p_alumno: yo.alumno, p_pedido: pedido, p_email: email, p_nombre: clean(b.nombre, 80) }) : 'permiso';
  if (!r.startsWith('ok:')) return json({ error: errores[r] ?? 'No se ha podido invitar.' }, 422);
  if (env.SENDER_EMAIL) waitUntil(brevo(env, 'smtp/email', {
    sender: { name: 'Dr. Juan Luis Vicente', email: env.SENDER_EMAIL },
    to: [{ email }],
    subject: 'Tienes acceso a la academia del Dr. Juan Luis Vicente',
    textContent: `${yo.nombre || 'Un familiar'} te ha dado acceso a «${r.slice(3)}».\n\nEntra en ${new URL(request.url).origin} con este mismo correo. Te enviaremos un código, no necesitas contraseña.`,
  }).catch((e) => console.error(e)));
  return json({ ok: true });
};
