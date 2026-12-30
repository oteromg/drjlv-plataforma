// Sesión y permisos de la academia. Mismo patrón que el panel: el navegador nunca habla con Supabase.
import { type Env as Base, supabase } from '../../../web/functions/_lib/util';
import { resumen, tokenNuevo } from '../../../web/functions/_lib/panel';

export { json, clean, EMAIL_RE, sameOrigin, supabase, brevo } from '../../../web/functions/_lib/util';
export { resumen, tokenNuevo };

export interface Env extends Base { VDOCIPHER_API_SECRET?: string }
export interface Alumno { sesion: string; alumno: string; nombre: string; email: string }
export type Ctx = { request: Request; env: Env; data: { yo: Alumno }; waitUntil: (p: Promise<unknown>) => void; next: () => Promise<Response> };

const COOKIE = '__Host-academia';
export const cookieSesion = (token: string) => `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${token ? 60 * 86400 : 0}`;
export const tokenDe = (req: Request) => new RegExp(`(?:^|;\\s*)${COOKIE}=([a-f0-9]{64})`).exec(req.headers.get('cookie') || '')?.[1] ?? '';

export const rpc = <T>(env: Env, fn: string, args: Record<string, unknown>) =>
  supabase(env, `rpc/academia_${fn}`, { method: 'POST', body: JSON.stringify(args) }) as Promise<T>;

export const hashSesion = (env: Env, token: string) => resumen(env, `academia:sesion:${token}`);
export const hashCodigo = (env: Env, email: string, codigo: string) => resumen(env, `academia:codigo:${email}:${codigo}`);

/** Código de 6 cifras, sin que unas salgan más que otras. */
export function codigoNuevo(): string {
  const n = new Uint32Array(1);
  do crypto.getRandomValues(n); while (n[0] >= 4_294_000_000);
  return String(n[0] % 1_000_000).padStart(6, '0');
}

export const uuid = (v: unknown) => (typeof v === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v) ? v : '');

/** Nombre sencillo del dispositivo, para que la persona lo reconozca en su cuenta. */
export function dispositivo(ua: string): string {
  const so = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? (/Mobile/.test(ua) ? 'Móvil Android' : 'Tableta Android')
    : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'Mac' : /CrOS/.test(ua) ? 'Chromebook' : /Linux/.test(ua) ? 'Linux' : 'Otro dispositivo';
  const nav = /Edg/.test(ua) ? 'Edge' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /SamsungBrowser/.test(ua) ? 'Samsung' : /CriOS|Chrome/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : '';
  return nav ? `${so} con ${nav}` : so;
}
