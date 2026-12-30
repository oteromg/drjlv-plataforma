// POST { id, forzar? }     → permiso para ver el vídeo de una clase: de un solo uso, caduca en 5 minutos y lleva el nombre del alumno
// PUT  { id, segundo }     → latido cada 15 s: guarda por dónde va y dice si este dispositivo puede seguir
import { type Ctx, json, rpc, uuid } from '../_lib/academia';

export const onRequestPost = async ({ request, env, data: { yo } }: Ctx) => {
  const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const id = uuid(b.id);
  const p = id ? await rpc<{ video?: string; marca?: string; ocupado?: true; limite?: true } | null>(env, 'permiso_video', { p_alumno: yo.alumno, p_sesion: yo.sesion, p_clase: id, p_forzar: b.forzar === true }) : null;
  if (!p) return json({ error: 'No tienes acceso a esta clase.' }, 404);
  if (p.ocupado) return json({ ocupado: true }, 409);
  if (p.limite) return json({ error: 'Has abierto muchos vídeos en poco tiempo. Espera un rato y vuelve a probar.' }, 429);
  if (p.video?.startsWith('prueba:')) return json({ tipo: 'prueba', src: p.video.slice(7), marca: p.marca });
  if (!p.video) return json({ error: 'Este vídeo todavía no está listo.' }, 404);
  if (!env.VDOCIPHER_API_SECRET) return json({ error: 'El vídeo no está disponible en este momento.' }, 503);

  const res = await fetch(`https://dev.vdocipher.com/api/videos/${encodeURIComponent(p.video)}/otp`, {
    method: 'POST',
    headers: { authorization: `Apisecret ${env.VDOCIPHER_API_SECRET}`, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      ttl: 300,
      whitelisthref: new URL(request.url).hostname,
      annotate: JSON.stringify([{ type: 'rtext', text: p.marca, alpha: '0.55', color: '0xFFFFFF', size: '14', interval: '6000' }]),
    }),
  });
  if (!res.ok) throw new Error(`vdocipher ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const { otp, playbackInfo } = (await res.json()) as { otp: string; playbackInfo: string };
  return json({ tipo: 'vdocipher', otp, playbackInfo });
};

export const onRequestPut = async ({ request, env, data: { yo } }: Ctx) => {
  const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const id = uuid(b.id);
  const s = Number(b.segundo);
  const sigue = !!id && Number.isFinite(s) && (await rpc<boolean>(env, 'latido', { p_alumno: yo.alumno, p_sesion: yo.sesion, p_clase: id, p_segundo: Math.floor(Math.min(Math.max(s, 0), 86400)) }));
  return json({ sigue });
};
