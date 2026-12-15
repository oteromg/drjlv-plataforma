// Genera los PDF descargables de la web a partir de las plantillas HTML de esta carpeta.
// Uso: node scripts/pdf/generar.mjs  (necesita Playwright con Chromium)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'); // Playwright global (NODE_PATH) o del proyecto
import { fileURLToPath } from 'node:url';
const here = (f) => fileURLToPath(new URL(f, import.meta.url));
const pdfs = [['hoja-preguntas.html', '../../apps/web/public/descargas/hoja-preguntas-parte-medico.pdf']];
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [src, out] of pdfs) {
  await page.goto('file://' + here(src));
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({ path: here(out), format: 'A4', printBackground: true, preferCSSPageSize: true });
  console.log('PDF:', out);
}
await browser.close();
