// GET ?id=…&descargar=1 → el PDF con el nombre del comprador. El original nunca sale del almacén privado.
import { type Ctx, type Env, json, rpc, uuid } from '../_lib/academia';
import { firmar } from '../_lib/pdf';

const objeto = (env: Env, ruta: string, init: RequestInit = {}) =>
  fetch(`${env.SUPABASE_URL}/storage/v1/object/academia/${ruta.split('/').map(encodeURIComponent).join('/')}`, {
    ...init, headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`, ...init.headers },
  });

export const onRequestGet = async ({ request, env, data: { yo }, waitUntil }: Ctx) => {
  const q = new URL(request.url).searchParams;
  const id = uuid(q.get('id'));
  const m = id ? await rpc<{ ruta: string; titulo: string; nombre: string; pedido: number; copia: string; limite?: true } | null>(env, 'material', { p_alumno: yo.alumno, p_sesion: yo.sesion, p_material: id }) : null;
  if (!m) return json({ error: 'No tienes acceso a este material.' }, 404);
  if (m.limite) return json({ error: 'Has abierto muchas guías en poco tiempo. Espera un rato y vuelve a probar.' }, 429);

  // La copia de cada persona se genera una vez y se guarda en el mismo almacén privado.
  const hecha = await objeto(env, `copias/${m.copia}`);
  let pdf: BodyInit;
  if (hecha.ok) pdf = await hecha.arrayBuffer();
  else {
    // Solo para probar: un PDF que ya es público en la web del doctor.
    const prueba = m.ruta.startsWith('prueba:https://drjuanluisvicente.com/');
    const original = prueba ? await fetch(m.ruta.slice(7)) : await objeto(env, m.ruta);
    if (!original.ok) throw new Error(`material ${m.ruta}: ${original.status}`);
    const copia = await firmar(await original.arrayBuffer(), m.nombre, m.pedido, m.titulo);
    pdf = copia as unknown as BodyInit;
    waitUntil(objeto(env, `copias/${m.copia}`, { method: 'POST', headers: { 'content-type': 'application/pdf', 'x-upsert': 'true' }, body: pdf })
      .then(async (r) => { if (!r.ok) console.error('copia', r.status, await r.text()); }).catch((e) => console.error(e)));
  }
  const nombre = m.titulo.normalize('NFD').replace(/[^\w -]/g, '').trim().replace(/\s+/g, '-') || 'guia';
  return new Response(pdf, { headers: {
    'content-type': 'application/pdf', 'cache-control': 'private, no-store',
    'content-disposition': `${q.get('descargar') ? 'attachment' : 'inline'}; filename="${nombre}.pdf"`,
  } });
};
