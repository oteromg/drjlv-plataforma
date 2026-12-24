// POST /api/pv · analítica propia sin cookies: suma una página vista o una acción (abrir «Me interesa», descargar, pasos de
// los tests…) por día, ruta, origen, tipo de dispositivo y país. Sin IP ni identificadores: solo contadores.
import { type Env, json, clean, slugOk, origenOk, esBot, sameOrigin, supabase, device } from '../_lib/util';

const EVENTOS = new Set(['pagina', 'intento', 'descarga', 'video', 'test_inicio', 'test_paso', 'test_fin', 'salida']);

export const onRequestPost = async ({ request, env, waitUntil }: { request: Request; env: Env; waitUntil: (p: Promise<unknown>) => void }) => {
  if (!sameOrigin(request)) return json({}, 403);
  const ua = request.headers.get('user-agent') || '';
  const url = new URL(request.url);
  // Las vistas previas de Cloudflare (*.pages.dev) son nuestras pruebas: no cuentan.
  if (esBot(ua) || url.hostname.endsWith('.pages.dev')) return json({});
  let b: Record<string, unknown> = {};
  try { b = JSON.parse(await request.text()); } catch { /* beacon vacío */ }
  const evento = clean(b.ev, 20) || 'pagina';
  const ruta = (clean(b.ruta, 200).split('?')[0].replace(/\.html$/, '') || '/').toLowerCase();
  const objeto = clean(b.obj, 60).toLowerCase();
  if (!EVENTOS.has(evento) || !/^\/[a-z0-9/_-]{0,99}$/.test(ruta) || !/^[a-z0-9._-]*$/.test(objeto)) return json({});
  const cf = (request as unknown as { cf?: { country?: string } }).cf;
  waitUntil(supabase(env, 'rpc/registrar_evento', {
    method: 'POST',
    body: JSON.stringify({
      p_evento: evento, p_ruta: ruta, p_objeto: objeto, p_origen: origenOk(b.o) ?? '', p_link_slug: slugOk(b.r),
      p_dispositivo: device(ua), p_pais: cf?.country ?? '', p_entrada: evento === 'pagina' && b.e === true,
    }),
  }).catch((e) => console.error(e)));
  return json({}, 202);
};
