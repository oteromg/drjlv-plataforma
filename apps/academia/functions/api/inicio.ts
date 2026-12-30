import { type Ctx, json, rpc } from '../_lib/academia';
export const onRequestGet = async ({ env, data: { yo } }: Ctx) =>
  json({ nombre: yo.nombre, ...(await rpc<object>(env, 'inicio', { p_alumno: yo.alumno })) });
