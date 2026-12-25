// GET /r/<slug> · enlace corto con atribución. Registra el clic (sin IP) y lleva a la página con ?r=<slug>.
import { type Env, slugOk, supabase, device, esBot } from '../_lib/util';

export const onRequestGet = async ({ request, env, params, waitUntil }: { request: Request; env: Env; params: { slug: string }; waitUntil: (p: Promise<unknown>) => void }) => {
  const slug = slugOk(String(params.slug || '').toLowerCase());
  const home = new URL('/', request.url);
  if (!slug) return Response.redirect(home.toString(), 302);
  let destino = '/';
  try {
    const rows = (await supabase(env, `links?slug=eq.${slug}&activo=eq.true&select=destino`)) as { destino: string }[];
    if (!rows.length) return Response.redirect(home.toString(), 302);
    destino = rows[0].destino;
  } catch (e) {
    console.error(e);
    return Response.redirect(home.toString(), 302);
  }
  const cf = (request as unknown as { cf?: { country?: string } }).cf;
  const ua = request.headers.get('user-agent') || '';
  if (!esBot(ua)) waitUntil(supabase(env, 'clicks', {
    method: 'POST', headers: { prefer: 'return=minimal' },
    body: JSON.stringify({ link_slug: slug, pais: cf?.country ?? null, referer: (request.headers.get('referer') || '').slice(0, 200) || null, dispositivo: device(ua) }),
  }).catch((e) => console.error(e)));
  const url = new URL(destino, request.url);
  url.searchParams.set('r', slug);
  return new Response(null, { status: 302, headers: { location: url.toString(), 'cache-control': 'no-store' } });
};
