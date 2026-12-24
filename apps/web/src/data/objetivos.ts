// Objetivos del panel interno. Salen de la estrategia de lanzamiento (15 dic 2026) y son un punto de partida:
// se cambian aquí. `cuenta`: 'compraria' = personas que dicen sí o quizá al precio; 'altas' = personas apuntadas.
export const decision = { fecha: '2027-01-11', texto: 'decidir qué se graba' };
export const objetivos: Record<string, { meta: number; cuenta: 'compraria' | 'altas' }> = {
  'guia-uci': { meta: 100, cuenta: 'compraria' },
  'guia-primeros-auxilios': { meta: 30, cuenta: 'altas' },
  'guia-emergencias': { meta: 30, cuenta: 'altas' },
};
/** Día del lanzamiento público: antes, casi todas las visitas eran pruebas nuestras. */
export const lanzamiento = '2026-12-23';
