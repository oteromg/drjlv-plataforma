/// <reference types="astro/client" />
interface Window {
  /** Medición sin cookies (layouts/Base.astro): cuenta una acción, una vez por página. */
  __ev?: (evento: string, objeto?: string, entrada?: boolean) => void;
}
