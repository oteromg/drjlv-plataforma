// Test de Reserva v2 (planteamiento del doctor, 14 dic 2026). Lo usan la página (/test) y el servidor (/api/lead),
// que vuelve a calcular el resultado con esta misma función.
//
// Modelo híbrido:
//  · Escala FRAIL con sus cinco preguntas y su puntuación original (Morley y cols., 2012):
//    0 = sin fragilidad según la escala · 1–2 = prefragilidad · 3–5 = fragilidad.
//  · Tres pruebas físicas opcionales (silla, equilibrio y marcha) que completan el perfil sin cambiar la puntuación FRAIL.
//    Una prueba no hecha nunca cuenta como normal: aparece como «Sin dato».
//  · Edad, sexo y ejercicio de fuerza: sin puntos; sirven para personalizar el informe.
// Es una herramienta divulgativa propia, no una escala clínica validada. Ausencia de fragilidad ≠ «reserva buena».
// BORRADOR: puntos de corte de las pruebas físicas pendientes de la revisión científica que pidió el doctor.
export const TEST_VERSION = 'reserva-v2-2026-12-15';

export type Opcion = { t: string; v: string };
export type Pregunta = {
  id: string;
  parte: 1 | 2;
  tipo: 'una' | 'varias';
  t: string;
  ayuda?: string;
  aviso?: string;
  ops: Opcion[];
};

/** Opción de las pruebas físicas para quien no puede o no quiere hacerlas con seguridad. */
const NO_HECHA: Opcion = { t: 'No la he hecho o prefiero no hacerla', v: 'nd' };

export const enfermedades: Opcion[] = [
  { t: 'Hipertensión arterial', v: 'hta' },
  { t: 'Diabetes', v: 'diabetes' },
  { t: 'Cáncer (excepto un cáncer de piel menor)', v: 'cancer' },
  { t: 'Enfermedad pulmonar crónica', v: 'pulmon' },
  { t: 'Infarto de miocardio', v: 'infarto' },
  { t: 'Insuficiencia cardíaca', v: 'ic' },
  { t: 'Angina de pecho', v: 'angina' },
  { t: 'Asma', v: 'asma' },
  { t: 'Artritis', v: 'artritis' },
  { t: 'Ictus', v: 'ictus' },
  { t: 'Enfermedad renal crónica', v: 'renal' },
];

export const preguntas: Pregunta[] = [
  // Contexto (sin puntos)
  { id: 'edad', parte: 1, tipo: 'una', t: '¿Cuántos años tienes?', ayuda: 'No suma ni resta puntos: sirve para comparar tus pruebas con las de tu edad.',
    ops: [{ t: 'Menos de 40', v: '<40' }, { t: 'De 40 a 49', v: '40' }, { t: 'De 50 a 59', v: '50' }, { t: 'De 60 a 69', v: '60' }, { t: 'De 70 a 79', v: '70' }, { t: '80 o más', v: '80' }] },
  { id: 'sexo', parte: 1, tipo: 'una', t: '¿Cuál es tu sexo?', ayuda: 'Algunos valores de referencia son distintos en mujeres y hombres.',
    ops: [{ t: 'Mujer', v: 'm' }, { t: 'Hombre', v: 'h' }, { t: 'Prefiero no decirlo', v: 'nd' }] },
  // FRAIL: F (fatiga)
  { id: 'fatiga', parte: 1, tipo: 'una', t: 'Durante las últimas cuatro semanas, ¿cuánto tiempo te has sentido cansado o cansada?',
    ops: [{ t: 'Todo el tiempo', v: 'todo' }, { t: 'La mayor parte del tiempo', v: 'mayor' }, { t: 'Algunas veces', v: 'algunas' }, { t: 'Pocas veces', v: 'pocas' }, { t: 'Nunca', v: 'nunca' }] },
  // FRAIL: R (resistencia)
  { id: 'escaleras', parte: 1, tipo: 'una', t: '¿Tienes dificultad para subir diez escalones seguidos sin descansar, sin ayuda de nadie ni de bastón?',
    ayuda: 'Responde según lo que te pasa normalmente. No hace falta que lo pruebes ahora.',
    ops: [{ t: 'No, ninguna dificultad', v: 'no' }, { t: 'Sí, tengo dificultad', v: 'si' }] },
  // FRAIL: A (deambulación)
  { id: 'caminar', parte: 1, tipo: 'una', t: '¿Tienes dificultad para caminar unos 100 metros, sin ayuda de nadie ni de bastón?',
    ayuda: 'Más o menos una manzana.',
    ops: [{ t: 'No, ninguna dificultad', v: 'no' }, { t: 'Sí, tengo dificultad', v: 'si' }] },
  // FRAIL: I (enfermedades)
  { id: 'enfermedades', parte: 1, tipo: 'varias', t: '¿Cuáles de estas enfermedades te ha diagnosticado un médico?',
    ayuda: 'Marca todas las que tengas. Si no tienes ninguna, sigue sin marcar nada.', ops: enfermedades },
  // FRAIL: L (pérdida de peso)
  { id: 'peso', parte: 1, tipo: 'una', t: '¿Has perdido más del 5 % de tu peso en el último año sin proponértelo?',
    ayuda: 'Ejemplo: si pesabas 70 kg, el 5 % son 3,5 kg.',
    ops: [{ t: 'No', v: 'no' }, { t: 'Sí', v: 'si' }, { t: 'No lo sé', v: 'nose' }] },
  // Hábito (sin puntos)
  { id: 'ejercicio', parte: 1, tipo: 'una', t: '¿Cuántos días a la semana haces ejercicios para fortalecer tus músculos?',
    ayuda: 'Pesas, gomas elásticas, sentadillas o ejercicios con tu propio peso. Caminar no cuenta aquí.',
    ops: [{ t: 'Dos o más días', v: '2' }, { t: 'Un día', v: '1' }, { t: 'De vez en cuando', v: 'ocasional' }, { t: 'Nunca', v: '0' }] },
  // Pruebas físicas (opcionales)
  { id: 'silla', parte: 2, tipo: 'una', t: '¿Cuánto tardas en levantarte y sentarte cinco veces de una silla sin usar los brazos?',
    ayuda: 'Silla estable, sin ruedas y apoyada contra la pared. Brazos cruzados sobre el pecho. Empieza sentado y para el reloj al sentarte por quinta vez.',
    aviso: 'Hazla solo si puedes hacerla con seguridad.',
    ops: [{ t: '10 segundos o menos', v: 'le10' }, { t: 'Más de 10 y hasta 15 segundos', v: '10a15' }, { t: 'Más de 15 segundos', v: 'gt15' }, { t: 'No puedo hacerlo sin usar los brazos', v: 'no' }, NO_HECHA] },
  { id: 'equilibrio', parte: 2, tipo: 'una', t: '¿Aguantas 10 segundos de pie sobre una sola pierna sin apoyarte?',
    ayuda: 'Prueba con cada pierna, junto a una pared o una encimera.',
    aviso: 'Hazla solo con alguien cerca que pueda ayudarte si pierdes el equilibrio.',
    ops: [{ t: 'Sí, con las dos piernas', v: 'dos' }, { t: 'Solo con una de las piernas', v: 'una' }, { t: 'No, con ninguna', v: 'ninguna' }, NO_HECHA] },
  { id: 'marcha', parte: 2, tipo: 'una', t: '¿Cuánto tardas en caminar cuatro metros a tu paso habitual?',
    ayuda: 'Marca cuatro metros en el suelo y empieza un poco antes de la línea. Camina como lo haces normalmente, sin correr.',
    aviso: 'Si usas bastón o andador, úsalo también en la prueba.',
    ops: [{ t: '4 segundos o menos', v: 'le4' }, { t: 'Más de 4 y menos de 5 segundos', v: '4a5' }, { t: '5 segundos o más', v: 'ge5' }, { t: 'No puedo caminar esa distancia', v: 'no' }, NO_HECHA] },
];

export type Nivel = 'favorable' | 'mejorable' | 'atencion' | 'sindato';
export const niveles: Record<Nivel, string> = { favorable: 'Favorable', mejorable: 'Mejorable', atencion: 'Requiere atención', sindato: 'Sin dato' };

export type Dimension = 'fuerza' | 'esfuerzo' | 'movilidad' | 'vulnerabilidad';
export const dimensiones: Record<Dimension, string> = {
  fuerza: 'Fuerza muscular',
  esfuerzo: 'Capacidad de esfuerzo',
  movilidad: 'Movilidad y equilibrio',
  vulnerabilidad: 'Vulnerabilidad clínica',
};

export type Frail = 'robusto' | 'prefragil' | 'fragil';
export const frailTexto: Record<Frail, string> = {
  robusto: 'Sin fragilidad según la escala FRAIL',
  prefragil: 'Prefragilidad según la escala FRAIL',
  fragil: 'Fragilidad según la escala FRAIL',
};

export type Evaluacion = {
  frail: number;
  clasificacion: Frail;
  perfil: Record<Dimension, Nivel>;
  pruebasHechas: number;
  ejercicio: string;
};

const peor = (xs: Nivel[]): Nivel => {
  const hay = xs.filter((x) => x !== 'sindato');
  if (!hay.length) return 'sindato';
  return hay.includes('atencion') ? 'atencion' : hay.includes('mejorable') ? 'mejorable' : 'favorable';
};

/** Devuelve la evaluación o null si faltan respuestas obligatorias o no son válidas. */
export function evaluar(r: Record<string, unknown>): Evaluacion | null {
  const val: Record<string, string> = {};
  for (const q of preguntas) {
    if (q.tipo === 'varias') continue;
    const v = r[q.id];
    if (typeof v !== 'string' || !q.ops.some((o) => o.v === v)) {
      if (q.parte === 2 && (v === undefined || v === null)) { val[q.id] = 'nd'; continue; }
      return null;
    }
    val[q.id] = v;
  }
  const enf = Array.isArray(r.enfermedades) ? r.enfermedades.filter((x) => enfermedades.some((e) => e.v === x)) : null;
  if (!enf) return null;
  const nEnf = new Set(enf).size;

  // FRAIL original: un punto por dimensión.
  const F = val.fatiga === 'todo' || val.fatiga === 'mayor' ? 1 : 0;
  const R = val.escaleras === 'si' ? 1 : 0;
  const A = val.caminar === 'si' ? 1 : 0;
  const I = nEnf >= 5 ? 1 : 0;
  const L = val.peso === 'si' ? 1 : 0;
  const frail = F + R + A + I + L;
  const clasificacion: Frail = frail === 0 ? 'robusto' : frail <= 2 ? 'prefragil' : 'fragil';

  // Pruebas físicas: cortes de referencia (pendientes de la revisión del doctor).
  const silla: Nivel = { le10: 'favorable', '10a15': 'mejorable', gt15: 'atencion', no: 'atencion', nd: 'sindato' }[val.silla] as Nivel;
  const equilibrio: Nivel = { dos: 'favorable', una: 'mejorable', ninguna: 'atencion', nd: 'sindato' }[val.equilibrio] as Nivel;
  const marcha: Nivel = { le4: 'favorable', '4a5': 'mejorable', ge5: 'atencion', no: 'atencion', nd: 'sindato' }[val.marcha] as Nivel;

  const perfil: Record<Dimension, Nivel> = {
    fuerza: silla,
    esfuerzo: R && F ? 'atencion' : R || F ? 'mejorable' : 'favorable',
    // Sin las pruebas de equilibrio y marcha, solo la dificultad para caminar puede marcar esta dimensión: nunca «favorable» por omisión.
    movilidad: equilibrio === 'sindato' && marcha === 'sindato' ? (A ? 'atencion' : 'sindato') : peor([equilibrio, marcha, A ? 'atencion' : 'favorable']),
    vulnerabilidad: L || I ? 'atencion' : nEnf >= 2 || val.peso === 'nose' ? 'mejorable' : 'favorable',
  };
  const pruebasHechas = [val.silla, val.equilibrio, val.marcha].filter((x) => x !== 'nd').length;
  return { frail, clasificacion, perfil, pruebasHechas, ejercicio: val.ejercicio };
}

/** Qué priorizar, según el perfil. Textos para revisar por el doctor. */
export const consejos: Record<Dimension, Record<'mejorable' | 'atencion', string>> = {
  fuerza: {
    mejorable: 'Tus piernas responden, pero hay margen. Dos días a la semana de ejercicios de fuerza, como levantarte de la silla varias veces seguidas, marcan la diferencia en pocas semanas.',
    atencion: 'La prueba de la silla está por debajo de lo esperable. Coméntalo con tu médico: la fuerza de las piernas se puede recuperar, y conviene empezar con un plan adaptado a ti.',
  },
  esfuerzo: {
    mejorable: 'Notas el esfuerzo o el cansancio más de lo que deberías. Caminar a buen paso a diario y subir escaleras poco a poco ayuda a ganar fondo.',
    atencion: 'El cansancio y la dificultad para subir escaleras juntos merecen una consulta con tu médico, sobre todo si son recientes.',
  },
  movilidad: {
    mejorable: 'Tu equilibrio o tu forma de caminar tienen margen de mejora. Practicar el apoyo sobre una pierna junto a una encimera es un buen comienzo.',
    atencion: 'Tu movilidad o tu equilibrio requieren atención. Coméntalo con tu médico: es la mejor forma de prevenir caídas.',
  },
  vulnerabilidad: {
    mejorable: 'Tienes varias enfermedades crónicas o no sabes si has perdido peso. Cuidar el control de tus enfermedades y pesarte de vez en cuando también es reserva.',
    atencion: 'Perder peso sin proponérselo o tener muchas enfermedades crónicas son motivos para revisar tu situación con tu médico.',
  },
};

// Textos de consentimiento versionados: si cambian, sube la versión (queda registrada con cada alta).
export const CONSENTIMIENTOS = {
  marketing: { version: 'lista-2026-11-28', texto: 'Acepto recibir emails del Dr. Juan Luis Vicente y la política de privacidad.' },
  salud: { version: 'salud-2026-12-15', texto: 'Doy mi consentimiento explícito para que se guarden mis respuestas del test (datos de salud, incluidas mis enfermedades) con el único fin de enviarme el informe. Puedo pedir que se borren cuando quiera.' },
};
