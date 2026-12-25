// Utilidades comunes de las funciones de Cloudflare Pages.
export interface Env {
  SUPABASE_URL: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  BREVO_API_KEY?: string;
  BREVO_LIST_ID?: string;
  BREVO_DOI_TEMPLATE_ID?: string;
  BREVO_INFORME_TEMPLATE_ID?: string;
  SENDER_EMAIL?: string;
  NOTIFY_EMAIL?: string;
  SITE_URL?: string;
}

export const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

export const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export const clean = (v: unknown, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
export const slugOk = (v: unknown) => (typeof v === 'string' && /^[a-z0-9][a-z0-9-]{1,48}$/.test(v) ? v : '');

/** Devuelve el slug solo si es un enlace corto activo de la tabla links (las columnas link_slug llevan clave ajena).
 *  Una etiqueta ?r= escrita a mano que no esté dada de alta no debe romper el formulario: se guarda sin origen. */
export async function linkActivo(env: Env, v: unknown): Promise<string | null> {
  const s = slugOk(v);
  if (!s) return null;
  try {
    const rows = (await supabase(env, `links?slug=eq.${s}&activo=eq.true&select=slug`)) as { slug: string }[];
    return rows.length ? s : null;
  } catch {
    return null;
  }
}

/** Solo aceptamos envíos desde nuestra propia web. */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return true;
  return origin === new URL(req.url).origin;
}

export async function supabase(env: Env, path: string, init: RequestInit = {}) {
  const res = await fetch(`${env.SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      'content-type': 'application/json',
      ...(init.headers || {}),
    },
  });
  if (!res.ok) throw new Error(`supabase ${path} ${res.status}: ${await res.text()}`);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

export async function brevo(env: Env, path: string, body: unknown) {
  if (!env.BREVO_API_KEY) return null;
  const res = await fetch(`https://api.brevo.com/v3/${path}`, {
    method: 'POST',
    headers: { 'api-key': env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok && res.status !== 204) throw new Error(`brevo ${path} ${res.status}: ${await res.text()}`);
  const text = await res.text();
  try { return text ? JSON.parse(text) : null; } catch { return null; }
}

/** Bots y vistas previas de enlaces (WhatsApp, Telegram, Facebook…): no son personas. */
export const esBot = (ua: string) => /bot|crawl|spider|preview|facebookexternalhit|whatsapp\/|headless/i.test(ua);

/** De dónde viene la visita: web, app o utm_source. '' = directo; null = no se sabe. */
export const origenOk = (v: unknown): string | null =>
  typeof v === 'string' && /^[a-z0-9._-]{0,80}$/.test(v.toLowerCase()) ? v.toLowerCase().replace(/^www\./, '') : null;

/** Anota qué origen trajo un alta (solo la primera vez). Si falla, el alta ya está guardada y no se pierde. */
export async function origenAlta(env: Env, contactId: unknown, interes: string, v: unknown) {
  const origen = origenOk(v);
  if (origen === null || typeof contactId !== 'string') return;
  try {
    await supabase(env, `contact_interests?contact_id=eq.${encodeURIComponent(contactId)}&interes=eq.${encodeURIComponent(interes)}&origen=is.null`, {
      method: 'PATCH', headers: { prefer: 'return=minimal' }, body: JSON.stringify({ origen }),
    });
  } catch (e) { console.error(e); }
}

export const device = (ua: string) =>
  /ipad|tablet/i.test(ua) ? 'tableta' : /mobi|android|iphone/i.test(ua) ? 'movil' : ua ? 'escritorio' : 'otro';

/** Guarda una señal de interés (lista de espera o «Me interesa»). Una sola por persona y producto: si ya existe, no se duplica. */
export async function senalInteres(env: Env, s: { contact_id: string; tipo: 'producto' | 'propuesta'; producto?: string | null; perfil?: string | null; precio?: string | null; tema?: string | null; novedades: boolean; ruta: string; link_slug: string | null }) {
  if (s.tipo === 'producto' && s.producto) {
    const prev = (await supabase(env, `interest_signals?contact_id=eq.${encodeURIComponent(s.contact_id)}&tipo=eq.producto&producto=eq.${encodeURIComponent(s.producto)}&select=id&limit=1`)) as { id: string }[];
    if (prev.length) {
      // Ya estaba apuntada: solo se actualiza lo que ahora sí contesta (perfil o precio).
      const cambios = Object.fromEntries(Object.entries({ perfil: s.perfil, precio: s.precio }).filter(([, v]) => v));
      if (Object.keys(cambios).length) await supabase(env, `interest_signals?id=eq.${prev[0].id}`, { method: 'PATCH', headers: { prefer: 'return=minimal' }, body: JSON.stringify(cambios) });
      return;
    }
  }
  await supabase(env, 'interest_signals', { method: 'POST', headers: { prefer: 'return=minimal' }, body: JSON.stringify({ ...s, producto: s.producto || null, tema: s.tema || null }) });
}
