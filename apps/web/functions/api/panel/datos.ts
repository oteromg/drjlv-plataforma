// GET /api/panel/datos?desde=AAAA-MM-DD&hasta=AAAA-MM-DD[&canal=][&origen=][&link=] · cifras del panel (solo con sesión).
import { type Env, json, slugOk, origenOk, supabase } from '../../_lib/util';
import { sesion } from '../../_lib/panel';
import { productoIds } from '../../../src/data/productos';

const fecha = (v: string | null) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : '');

export const onRequestGet = async ({ request, env }: { request: Request; env: Env }) => {
  try {
    const nombre = await sesion(env, request);
    if (!nombre) return json({ error: 'Sin sesión' }, 401);
    const q = new URL(request.url).searchParams;
    const desde = fecha(q.get('desde')), hasta = fecha(q.get('hasta'));
    const dias = (Date.parse(hasta) - Date.parse(desde)) / 864e5;
    if (!desde || !hasta || dias < 0 || dias > 730) return json({ error: 'Elige un periodo de hasta dos años.' }, 422);
    const datos = await supabase(env, 'rpc/panel_metricas', {
      method: 'POST',
      body: JSON.stringify({
        p_desde: desde, p_hasta: hasta, p_productos: productoIds,
        p_canal: slugOk(q.get('canal')) || null, p_origen: q.has('origen') ? origenOk(q.get('origen')) : null, p_link: slugOk(q.get('link')) || null,
      }),
    });
    return json({ nombre, ...datos });
  } catch (e) {
    console.error(e);
    return json({ error: 'No se han podido leer los datos. Prueba de nuevo en un momento.' }, 502);
  }
};
