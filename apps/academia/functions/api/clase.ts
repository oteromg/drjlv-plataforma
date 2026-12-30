// GET ?id=…  → datos de una clase
// POST { id, terminada?, nota? } → guarda «terminada» o las notas
import { type Ctx, json, clean, rpc, uuid } from '../_lib/academia';
const no = () => json({ error: 'No tienes acceso a esta clase.' }, 404);

export const onRequestGet = async ({ request, env, data: { yo } }: Ctx) => {
  const id = uuid(new URL(request.url).searchParams.get('id'));
  const c = id && (await rpc<object | null>(env, 'clase', { p_alumno: yo.alumno, p_clase: id }));
  return c ? json(c) : no();
};
export const onRequestPost = async ({ request, env, data: { yo } }: Ctx) => {
  const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const id = uuid(b.id);
  const ok = id && (await rpc<boolean>(env, 'guardar', {
    p_alumno: yo.alumno, p_clase: id,
    p_terminada: typeof b.terminada === 'boolean' ? b.terminada : null,
    p_nota: typeof b.nota === 'string' ? clean(b.nota, 5000) : null,
  }));
  return ok ? json({ ok: true }) : no();
};
