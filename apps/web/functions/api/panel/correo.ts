// GET /api/panel/correo · lista de correo y últimas cartas, leídas de Brevo (solo con sesión). Sin nombres ni direcciones.
import { type Env, json } from '../../_lib/util';
import { sesion } from '../../_lib/panel';

type Stats = { delivered?: number; uniqueViews?: number; uniqueClicks?: number; unsubscriptions?: number; hardBounces?: number };
type Campana = { name: string; subject?: string; sentDate?: string; statistics?: { globalStats?: Stats } };

export const onRequestGet = async ({ request, env }: { request: Request; env: Env }) => {
  try {
    if (!(await sesion(env, request))) return json({ error: 'Sin sesión' }, 401);
    if (!env.BREVO_API_KEY || !env.BREVO_LIST_ID) return json({ configurado: false });
    const leer = async (ruta: string) => {
      const r = await fetch(`https://api.brevo.com/v3/${ruta}`, { headers: { 'api-key': env.BREVO_API_KEY!, accept: 'application/json' } });
      if (!r.ok) throw new Error(`brevo ${ruta} ${r.status}: ${await r.text()}`);
      return r.json();
    };
    const [lista, envios] = (await Promise.all([
      leer(`contacts/lists/${Number(env.BREVO_LIST_ID)}`),
      leer('emailCampaigns?status=sent&statistics=globalStats&limit=20&sort=desc&excludeHtmlContent=true'),
    ])) as [{ uniqueSubscribers: number; totalBlacklisted: number }, { campaigns?: Campana[] }];
    return json({
      configurado: true,
      confirmados: lista.uniqueSubscribers,
      bajas: lista.totalBlacklisted,
      cartas: (envios.campaigns ?? []).map((c) => {
        const s = c.statistics?.globalStats ?? {};
        return { asunto: c.subject || c.name, fecha: c.sentDate ?? null, entregados: s.delivered ?? 0, abiertos: s.uniqueViews ?? 0, clics: s.uniqueClicks ?? 0, bajas: s.unsubscriptions ?? 0 };
      }),
    });
  } catch (e) {
    console.error(e);
    return json({ error: 'Brevo no ha respondido. Prueba de nuevo en un momento.' }, 502);
  }
};
