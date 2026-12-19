// robots.txt con el dominio de SITE_URL (Cloudflare Pages) para apuntar al sitemap.
import type { APIRoute } from 'astro';
export const GET: APIRoute = ({ site }) =>
  new Response(`User-agent: *\nAllow: /\nDisallow: /gracias\n\nSitemap: ${new URL('/sitemap.xml', site)}\n`, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
