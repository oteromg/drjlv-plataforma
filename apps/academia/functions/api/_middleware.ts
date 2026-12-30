// Portero de toda la API: sin sesión válida no se llega a ninguna función. La única puerta abierta es /api/acceso.
import { type Ctx, type Alumno, json, sameOrigin, tokenDe, hashSesion, rpc } from '../_lib/academia';

export const onRequest = async (ctx: Ctx) => {
  const { request, env } = ctx;
  if (request.method !== 'GET' && !sameOrigin(request)) return json({ error: 'origen no permitido' }, 403);
  try {
    if (new URL(request.url).pathname !== '/api/acceso') {
      const t = tokenDe(request);
      const yo = t ? await rpc<Alumno | null>(env, 'sesion', { p_hash: await hashSesion(env, t) }) : null;
      if (!yo) return json({ error: 'sesion' }, 401);
      ctx.data.yo = yo;
    }
    return await ctx.next();
  } catch (e) {
    console.error(e);
    return json({ error: 'Algo ha fallado. Prueba de nuevo en un momento.' }, 502);
  }
};
