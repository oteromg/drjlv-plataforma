import { defineConfig } from 'astro/config';

// Aplicación aparte de la web pública: academia.drjuanluisvicente.com.
export default defineConfig({
  site: process.env.SITE_URL || 'https://academia.drjuanluisvicente.com',
  build: { format: 'file' },
  // Ningún script dentro del HTML: la política de seguridad (public/_headers) solo admite archivos propios.
  vite: { build: { assetsInlineLimit: 0 }, server: { fs: { allow: ['../..'] } } },
});
