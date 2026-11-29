import { defineConfig } from 'astro/config';

// El dominio real lo pone el doctor: se define en SITE_URL al desplegar en Cloudflare Pages.
export default defineConfig({
  site: process.env.SITE_URL || 'https://example.com',
  build: { format: 'file', inlineStylesheets: 'always' },
  trailingSlash: 'never',
  vite: { server: { fs: { allow: ['../..'] } } },
});
