// POST /api/pv · analítica propia sin cookies: suma una visita agregada por día, ruta, origen y enlace /r/.
import { type Env, json, clean, slugOk, sameOrigin, supabase } from '../_lib/util';

export const onRequestPost = async ({ request, env, waitUntil }: { request: Request; env: Env; waitUntil: (p: Promise<unknown>) => void }) => {
  if (!sameOrigin(request)) return json({}, 403);
  if (/bot|crawl|spider|preview/i.test(request.headers.get('user-agent') || '')) return json({});
  let b: Record<string, unknown> = {};
  try { b = JSON.parse(await request.text()); } catch { /* beacon vacío */ }
  const ruta = clean(b.ruta, 200).split('?')[0] || '/';
  let host = '';
  try { host = b.ref ? new URL(String(b.ref)).hostname.replace(/^www\./, '') : ''; } catch { host = ''; }
  if (host === new URL(request.url).hostname) host = '';
  waitUntil(supabase(env, 'rpc/track_pageview', {
    method: 'POST', body: JSON.stringify({ p_ruta: ruta, p_referer_host: host, p_link_slug: slugOk(b.r) }),
  }).catch((e) => console.error(e)));
  return json({}, 202);
};
