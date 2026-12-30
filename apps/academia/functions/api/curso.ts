import { type Ctx, json, rpc } from '../_lib/academia';
export const onRequestGet = async ({ request, env, data: { yo } }: Ctx) => {
  const c = await rpc<object | null>(env, 'curso', { p_alumno: yo.alumno, p_curso: (new URL(request.url).searchParams.get('id') || '').slice(0, 50) });
  return c ? json(c) : json({ error: 'No tienes acceso a este curso.' }, 404);
};
