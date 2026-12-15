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

export const device = (ua: string) =>
  /ipad|tablet/i.test(ua) ? 'tableta' : /mobi|android|iphone/i.test(ua) ? 'movil' : ua ? 'escritorio' : 'otro';
