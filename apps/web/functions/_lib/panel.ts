// Acceso al panel interno: código de un solo uso por correo y sesión en una cookie HttpOnly.
import { type Env, supabase } from './util';

const COOKIE = '__Host-panel';
export const DIAS_SESION = 30;

/** Resumen HMAC con la clave de servicio: en la base de datos nunca hay códigos ni sesiones en claro. */
export async function resumen(env: Env, texto: string): Promise<string> {
  const enc = new TextEncoder();
  const k = await crypto.subtle.importKey('raw', enc.encode(env.SUPABASE_SERVICE_ROLE_KEY), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(texto))));
}
const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');

/** Código de 8 cifras. Se descartan los valores que harían unas cifras más probables que otras. */
export function codigoNuevo(): string {
  const n = new Uint32Array(1);
  do crypto.getRandomValues(n); while (n[0] >= 4_200_000_000);
  return String(n[0] % 100_000_000).padStart(8, '0');
}
export const tokenNuevo = () => hex(crypto.getRandomValues(new Uint8Array(32)));

export const cookieSesion = (token: string) => `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${token ? DIAS_SESION * 86400 : 0}`;
export const tokenDe = (req: Request) => new RegExp(`(?:^|;\\s*)${COOKIE}=([a-f0-9]{64})`).exec(req.headers.get('cookie') || '')?.[1] ?? '';

/** Nombre de quien ha entrado, o null si no hay sesión válida. */
export async function sesion(env: Env, req: Request): Promise<string | null> {
  const t = tokenDe(req);
  if (!t) return null;
  return (await supabase(env, 'rpc/panel_sesion', { method: 'POST', body: JSON.stringify({ p_hash: await resumen(env, `sesion:${t}`) }) })) as string | null;
}
