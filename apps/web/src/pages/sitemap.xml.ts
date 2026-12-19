// Sitemap para Google con el dominio de SITE_URL. Solo páginas públicas e indexables (sin gracias ni 404).
import type { APIRoute } from 'astro';
const rutas = ['/', '/test', '/test-primeros-auxilios', '/cursos-y-guias', '/guia-uci', '/guias', '/formacion', '/club', '/sobre-mi', '/empresas', '/aviso-legal', '/privacidad', '/cookies', '/aviso-medico'];
export const GET: APIRoute = ({ site }) => {
  const hoy = new Date().toISOString().slice(0, 10);
  const urls = rutas.map((r) => `  <url><loc>${new URL(r, site)}</loc><lastmod>${hoy}</lastmod></url>`).join('\n');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`, { headers: { 'content-type': 'application/xml; charset=utf-8' } });
};
