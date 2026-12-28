// GET /api/panel/correo · lista de correo y últimas cartas, leídas de Brevo (solo con sesión). Sin nombres ni direcciones.
import { type Env, json } from '../../_lib/util';
import { sesion } from '../../_lib/panel';

type Stats = { delivered?: number; uniqueViews?: number; uniqueClicks?: number; unsubscriptions?: number; hardBounces?: number };
type Campana = { name: string; subject?: string; sentDate?: string; statistics?: { globalStats?: Stats } };

class FalloBrevo extends Error {
  constructor(public estado: number, public cuerpo: string) { super(`brevo ${estado}: ${cuerpo}`); }
}
/** Explica en claro por qué Brevo no ha dado un dato, con su código para poder arreglarlo. */
function motivo(que: string, e: unknown) {
  console.error(que, e);
  if (!(e instanceof FalloBrevo)) return `No puedo leer ${que}: Brevo no ha respondido.`;
  const porque =
    e.estado === 401 && /\bIP\b/i.test(e.cuerpo) ? 'Brevo bloquea la conexión por su lista de IP autorizadas'
    : e.estado === 401 ? 'Brevo no acepta la clave de la API'
    : e.estado === 403 ? 'la clave de Brevo no tiene permiso para leerlo'
    : e.estado === 404 ? 'Brevo no lo encuentra; revisa el número de lista en Cloudflare'
    : e.estado === 429 ? 'demasiadas consultas seguidas; prueba en un minuto'
    : 'Brevo ha devuelto un error';
  let codigo = '';
  try { codigo = String((JSON.parse(e.cuerpo) as { code?: unknown }).code ?? '').replace(/[^\w-]/g, '').slice(0, 40); } catch { /* sin código */ }
  return `No puedo leer ${que}: ${porque} (${[e.estado, codigo].filter(Boolean).join(' ')}).`;
}

export const onRequestGet = async ({ request, env }: { request: Request; env: Env }) => {
  try {
    if (!(await sesion(env, request))) return json({ error: 'Sin sesión' }, 401);
    if (!env.BREVO_API_KEY || !env.BREVO_LIST_ID) return json({ configurado: false });
    const leer = async (ruta: string) => {
      const r = await fetch(`https://api.brevo.com/v3/${ruta}`, { headers: { 'api-key': env.BREVO_API_KEY!, accept: 'application/json' } });
      if (!r.ok) throw new FalloBrevo(r.status, await r.text());
      return r.json();
    };
    // Cada parte por separado: si falla una, la otra se muestra igual y el panel dice por qué.
    const [lista, envios] = await Promise.allSettled([
      leer(`contacts/lists/${Number(env.BREVO_LIST_ID)}`) as Promise<{ uniqueSubscribers: number; totalBlacklisted: number }>,
      leer('emailCampaigns?status=sent&statistics=globalStats&limit=20&sort=desc&excludeHtmlContent=true') as Promise<{ campaigns?: Campana[] }>,
    ]);
    const avisos: string[] = [];
    if (lista.status === 'rejected') avisos.push(motivo('la lista de contactos', lista.reason));
    if (envios.status === 'rejected') avisos.push(motivo('las cartas enviadas', envios.reason));
    return json({
      configurado: true,
      avisos,
      confirmados: lista.status === 'fulfilled' ? lista.value.uniqueSubscribers : null,
      bajas: lista.status === 'fulfilled' ? lista.value.totalBlacklisted : null,
      cartas: envios.status === 'rejected' ? null : (envios.value.campaigns ?? []).map((c) => {
        const s = c.statistics?.globalStats ?? {};
        return { asunto: c.subject || c.name, fecha: c.sentDate ?? null, entregados: s.delivered ?? 0, abiertos: s.uniqueViews ?? 0, clics: s.uniqueClicks ?? 0, bajas: s.unsubscriptions ?? 0 };
      }),
    });
  } catch (e) {
    console.error(e);
    return json({ error: 'Brevo no ha respondido. Prueba de nuevo en un momento.' }, 502);
  }
};
