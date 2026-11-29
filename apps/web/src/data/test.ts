// Test de Reserva: preguntas y puntuación. Lo usan la página (/test) y el servidor (/api/lead), que recalcula el resultado.
// BORRADOR: pendiente de validación del doctor antes del 21 dic 2026.
export const TEST_VERSION = 'borrador-2026-11-28';

export type Pregunta = { id: string; t: string; ayuda: string; ops: [string, number][] };

export const preguntas: Pregunta[] = [
  { id: 'silla', t: 'Siéntate en una silla sin usar los brazos. ¿Cuánto tardas en levantarte y sentarte 5 veces?', ayuda: 'Brazos cruzados sobre el pecho. Cuenta con el reloj del móvil.', ops: [['Menos de 10 segundos', 3], ['Entre 10 y 12 segundos', 2], ['Entre 12 y 15 segundos', 1], ['Más de 15 segundos o no puedo', 0]] },
  { id: 'equilibrio', t: '¿Aguantas 10 segundos de pie sobre una sola pierna?', ayuda: 'Cerca de una pared, por seguridad. Prueba con las dos piernas.', ops: [['Sí, con las dos piernas', 2], ['Solo con una', 1], ['No', 0]] },
  { id: 'escaleras', t: '¿Puedes subir dos pisos de escaleras sin parar?', ayuda: 'Sin agarrarte a la barandilla para tirar de ti.', ops: [['Sí, sin esfuerzo', 2], ['Sí, pero acabo cansado', 1], ['No', 0]] },
  { id: 'carga', t: '¿Llevas una bolsa de la compra de 5 kg en cada mano durante una calle?', ayuda: 'Unos cinco litros de agua en cada mano.', ops: [['Sí, sin problema', 2], ['Me cuesta', 1], ['No', 0]] },
  { id: 'fuerza', t: '¿Cuántos días a la semana haces ejercicio de fuerza?', ayuda: 'Pesas, gomas, sentadillas o subir cuestas cargado. Caminar no cuenta aquí.', ops: [['Dos o más', 2], ['Uno', 1], ['Ninguno', 0]] },
];

export const PUNTUACION_MAX = preguntas.reduce((s, q) => s + Math.max(...q.ops.map((o) => o[1])), 0);

export type Resultado = 'baja' | 'ajustada' | 'buena';

/** Puntúa las respuestas (índice de opción elegida por pregunta). Devuelve null si faltan o no son válidas. */
export function puntuar(respuestas: Record<string, unknown>): { puntuacion: number; resultado: Resultado } | null {
  let total = 0;
  for (const q of preguntas) {
    const i = Number(respuestas[q.id]);
    if (!Number.isInteger(i) || i < 0 || i >= q.ops.length) return null;
    total += q.ops[i][1];
  }
  const resultado: Resultado = total <= 4 ? 'baja' : total <= 8 ? 'ajustada' : 'buena';
  return { puntuacion: total, resultado };
}

// Textos de consentimiento versionados: si cambian, sube la versión (queda registrada con cada alta).
export const CONSENTIMIENTOS = {
  marketing: { version: 'lista-2026-11-28', texto: 'Acepto recibir emails del Dr. Juan Luis Vicente y la política de privacidad.' },
  salud: { version: 'salud-2026-11-28', texto: 'Doy mi consentimiento explícito para que se guarden mis respuestas del test (datos de salud) con el único fin de enviarme el informe. Puedo pedir que se borren cuando quiera.' },
};
