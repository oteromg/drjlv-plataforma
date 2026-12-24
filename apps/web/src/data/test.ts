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
// Test orientativo (doctor, 24 dic 2026): sin banner de borrador; se mantiene el aviso de que la combinación no está validada clínicamente.
// 17 dic 2026: textos revisados por el doctor según la actualización de 2026 del Ministerio de Sanidad (mismas opciones, puntuación y cortes).
export const TEST_VERSION = 'reserva-v2-2026-12-17';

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
  { id: 'edad', parte: 1, tipo: 'una', t: '¿Cuántos años tienes?',
    ops: [{ t: 'Menos de 40', v: '<40' }, { t: 'De 40 a 49', v: '40' }, { t: 'De 50 a 59', v: '50' }, { t: 'De 60 a 69', v: '60' }, { t: 'De 70 a 79', v: '70' }, { t: '80 o más', v: '80' }] },
  { id: 'sexo', parte: 1, tipo: 'una', t: '¿Cuál es tu sexo?',
    ops: [{ t: 'Mujer', v: 'm' }, { t: 'Hombre', v: 'h' }, { t: 'Prefiero no decirlo', v: 'nd' }] },
  // FRAIL: F (fatiga)
  { id: 'fatiga', parte: 1, tipo: 'una', t: 'Durante las últimas cuatro semanas, ¿cuánto tiempo te has sentido cansado o cansada?',
    ops: [{ t: 'Todo el tiempo', v: 'todo' }, { t: 'La mayor parte del tiempo', v: 'mayor' }, { t: 'Algunas veces', v: 'algunas' }, { t: 'Pocas veces', v: 'pocas' }, { t: 'Nunca', v: 'nunca' }] },
  // FRAIL: R (resistencia)
  { id: 'escaleras', parte: 1, tipo: 'una', t: '¿Te cuesta subir diez escalones seguidos sin descansar, sin ayuda de otra persona y sin usar bastón u otros apoyos?',
    ayuda: 'Responde según lo que te ocurre habitualmente. No hace falta que lo pruebes ahora.',
    ops: [{ t: 'No, ninguna dificultad', v: 'no' }, { t: 'Sí, tengo dificultad', v: 'si' }] },
  // FRAIL: A (deambulación)
  { id: 'caminar', parte: 1, tipo: 'una', t: '¿Te cuesta caminar unos 100 metros por tu cuenta, sin bastón, andador ni otras ayudas?',
    ayuda: 'Más o menos una manzana.',
    ops: [{ t: 'No, ninguna dificultad', v: 'no' }, { t: 'Sí, tengo dificultad', v: 'si' }] },
  // FRAIL: I (enfermedades)
  { id: 'enfermedades', parte: 1, tipo: 'varias', t: '¿Cuáles de estas enfermedades te ha diagnosticado un médico?',
    ayuda: 'Marca todas las enfermedades de la lista que te haya diagnosticado un médico. Si no tienes ninguna, selecciona “Ninguna de las anteriores”.', ops: enfermedades },
  // FRAIL: L (pérdida de peso)
  { id: 'peso', parte: 1, tipo: 'una', t: '¿Has perdido más del 5 % de tu peso en los últimos 12 meses sin proponértelo?',
    ayuda: 'Si hace un año pesabas 70 kg, marca “Sí” si has perdido más de 3,5 kg sin proponértelo. Si no puedes saberlo, elige “No lo sé”.',
    ops: [{ t: 'No', v: 'no' }, { t: 'Sí', v: 'si' }, { t: 'No lo sé', v: 'nose' }] },
  // Hábito (sin puntos)
  { id: 'ejercicio', parte: 1, tipo: 'una', t: '¿Cuántos días a la semana haces ejercicios para fortalecer tus músculos?',
    ayuda: 'Pesas, gomas elásticas, sentadillas o ejercicios con tu propio peso. Caminar no cuenta aquí.',
    ops: [{ t: 'Dos o más días', v: '2' }, { t: 'Un día', v: '1' }, { t: 'De vez en cuando', v: 'ocasional' }, { t: 'Nunca', v: '0' }] },
  // Pruebas físicas (opcionales)
  { id: 'silla', parte: 2, tipo: 'una', t: '¿Cuánto tardas en levantarte cinco veces de una silla sin usar los brazos?',
    ayuda: 'Usa una silla firme, sin ruedas y contra la pared. Apoya los pies y cruza los brazos sobre el pecho. Prueba a levantarte una vez. Si necesitas los brazos, marca esa opción y para. Si puedes seguir, vuelve a sentarte. A la señal, levántate cinco veces tan rápido como puedas con seguridad. Quien te acompaña iniciará el cronómetro a la señal y lo parará cuando estés de pie por quinta vez, antes de volver a sentarte.',
    aviso: 'Hazla solo si puedes hacerla con seguridad.',
    ops: [{ t: '10 segundos o menos', v: 'le10' }, { t: 'Más de 10 y hasta 15 segundos', v: '10a15' }, { t: 'Más de 15 segundos', v: 'gt15' }, { t: 'No puedo hacerlo sin usar los brazos', v: 'no' }, NO_HECHA] },
  { id: 'equilibrio', parte: 2, tipo: 'una', t: '¿Aguantas 10 segundos de pie sobre una sola pierna sin apoyarte?',
    ayuda: 'Con los ojos abiertos, junto a una encimera firme y con alguien a tu lado, intenta mantenerte 10 segundos sobre cada pierna por separado. Puedes hacer hasta tres intentos por pierna, siempre que resulte seguro. Si pierdes estabilidad, apóyate y detente. Si dudas de tu seguridad, omite la prueba.',
    aviso: 'Hazla solo con alguien cerca que pueda ayudarte si pierdes el equilibrio.',
    ops: [{ t: 'Sí, con las dos piernas', v: 'dos' }, { t: 'Solo con una de las piernas', v: 'una' }, { t: 'No, con ninguna', v: 'ninguna' }, NO_HECHA] },
  { id: 'marcha', parte: 2, tipo: 'una', t: '¿Cuánto tardas en caminar cuatro metros a tu paso habitual?',
    ayuda: 'Marca cuatro metros en un pasillo despejado. Sal desde parado, justo detrás de la línea. Camina a tu ritmo habitual, con bastón o andador si los usas. Pide a quien te acompaña que mida desde que empiezas a caminar hasta que cruzas la meta. Si puedes hacerlo con seguridad, repite la prueba y elige el mejor tiempo.',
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

/** Qué priorizar, según el perfil (amarillo = mejorable, rojo = requiere atención). Textos del doctor, 17 dic 2026. */
export const consejos: Record<Dimension, Record<'mejorable' | 'atencion', string>> = {
  fuerza: {
    mejorable: 'Puedes trabajar la fuerza de las piernas con ejercicios adaptados a tu capacidad.',
    atencion: 'Comenta el resultado de la prueba de la silla con tu equipo de salud para valorar qué ejercicios puedes hacer con seguridad.',
  },
  esfuerzo: {
    mejorable: 'Has indicado cansancio o dificultad al subir escaleras. Si es reciente, empeora o te limita, consulta antes de aumentar el esfuerzo.',
    atencion: 'El cansancio y la dificultad para subir escaleras juntos merecen una consulta médica, especialmente si han aparecido hace poco.',
  },
  movilidad: {
    mejorable: 'Si notas inseguridad al caminar o mantener el equilibrio, pide orientación sobre cómo practicar de forma segura.',
    atencion: 'Comenta tus dificultades con tu equipo de salud para valorar cómo prevenir caídas.',
  },
  vulnerabilidad: {
    mejorable: 'Revisa el seguimiento de tus enfermedades o comprueba cómo ha cambiado tu peso. Desconocer tu peso anterior no significa que hayas empeorado.',
    atencion: 'Si has perdido peso sin proponértelo o tienes varias enfermedades crónicas, coméntalo con tu médico.',
  },
};

/** Textos comunes a la pantalla de resultado y al informe por correo. */
export const textosResultado = {
  titulo: 'Tu perfil de reserva',
  leyenda: 'Verde significa favorable. Amarillo señala un aspecto que puedes revisar. Rojo indica que conviene comentarlo con un profesional sanitario. “Sin dato” significa que falta información.',
  frail: 'Este cuestionario adapta la escala FRAIL. Resume cansancio, movilidad, enfermedades y cambios de peso. Si has marcado “No lo sé” en la pregunta sobre el peso, la puntuación puede ser incompleta.',
  fuerzaPocosDias: 'Se recomienda a los adultos fortalecer los principales grupos musculares al menos dos días por semana, según sus capacidades.',
  favorableEntrena: 'Tu perfil es favorable en las áreas evaluadas. Sigue entrenando la fuerza de forma adaptada a ti.',
  favorableNoEntrena: 'Tu perfil es favorable en las áreas evaluadas. Si puedes, incorpora poco a poco ejercicios de fuerza.',
  pruebasOmitidas: 'Tu perfil refleja los datos disponibles. Las pruebas que hayas omitido quedan sin evaluar.',
  aviso: 'Los colores son orientativos. La combinación de preguntas y pruebas no se ha validado como escala clínica. El resultado no mide directamente tu reserva fisiológica ni predice cómo responderías a una enfermedad grave. No sustituye una valoración médica. Ante una emergencia, llama al 112.',
  // Bloque tras «¿Qué deberías priorizar?» y en el correo del informe (doctor, 18 dic 2026).
  plan: { titulo: 'Tu reserva física. ¿Por dónde empezar?', texto: 'Descubre qué significa tu resultado y qué puedes hacer hoy con esta guía gratuita de seis páginas.', boton: 'Descargar mi guía gratuita' },
};

export type Prioridad = { titulo: string | null; texto: string };
/** Lista de prioridades del resultado, igual en pantalla y en el informe. */
export function prioridades(ev: Evaluacion): { items: Prioridad[]; nota: string | null } {
  const orden = (Object.keys(ev.perfil) as Dimension[]).sort((a, b) => (ev.perfil[a] === 'atencion' ? -1 : 0) - (ev.perfil[b] === 'atencion' ? -1 : 0));
  const items: Prioridad[] = [];
  for (const d of orden) {
    const nv = ev.perfil[d];
    if (nv === 'mejorable' || nv === 'atencion') items.push({ titulo: dimensiones[d], texto: consejos[d][nv] });
  }
  const entrena = ev.ejercicio === '2';
  if (!items.length) items.push({ titulo: null, texto: entrena ? textosResultado.favorableEntrena : textosResultado.favorableNoEntrena });
  else if (!entrena) items.push({ titulo: 'Ejercicio de fuerza', texto: textosResultado.fuerzaPocosDias });
  return { items, nota: ev.pruebasHechas < 3 ? textosResultado.pruebasOmitidas : null };
}

// Textos de consentimiento versionados: si cambian, sube la versión (queda registrada con cada alta).
export const CONSENTIMIENTOS = {
  marketing: { version: 'lista-2026-11-28', texto: 'Acepto recibir emails del Dr. Juan Luis Vicente y la política de privacidad.' },
  // Casilla opcional del test, separada del consentimiento para el informe.
  marketingTest: { version: 'lista-test-2026-12-17', texto: 'Quiero recibir Cartas desde la UCI y novedades sobre cursos y guías. Puedo darme de baja cuando quiera.' },
  // Lista de espera del programa Construye tu reserva (doctor, 18 dic 2026): casilla opcional, aparte de las Cartas y del informe.
  avisoReserva: { version: 'aviso-construye-reserva-2026-12-18', texto: 'Quiero que me avises por correo cuando esté disponible el programa Construye tu reserva.' },
  salud: { version: 'salud-2026-12-15', texto: 'Doy mi consentimiento explícito para que se guarden mis respuestas del test (datos de salud, incluidas mis enfermedades) con el único fin de enviarme el informe. Puedo pedir que se borren cuando quiera.' },
};
