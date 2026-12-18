// Catálogo de Cursos y guías (doctor, 14 dic 2026).
// Cada producto tiene uno de cuatro estados y el botón sale del estado:
//   valoracion  → "Me interesa"                     (investigar demanda; se muestra el precio previsto)
//   preparacion → "Avisarme del lanzamiento"        (lista de espera)
//   disponible  → "Comprar" / "Inscribirme"         (venta: enlace de pago en `compra`)
//   cerrado     → "Avisarme de la próxima edición"  (demanda futura)
// Las personas interesadas se guardan en Supabase (tabla interest_signals) con su perfil y si les encaja el precio.

export type Estado = 'valoracion' | 'preparacion' | 'disponible' | 'cerrado';

export const estados: Record<Estado, { texto: string; boton: string }> = {
  valoracion: { texto: 'En valoración', boton: 'Me interesa' },
  preparacion: { texto: 'En preparación', boton: 'Avisarme del lanzamiento' },
  disponible: { texto: 'Disponible', boton: 'Comprar' },
  cerrado: { texto: 'Inscripciones cerradas', boton: 'Avisarme de la próxima edición' },
};

export type Perfil = 'general' | 'familiar' | 'enfermeria' | 'medicina' | 'tcae' | 'fisioterapia' | 'otro-sanitario';
export const perfiles: { id: Perfil; label: string; sanitario: boolean }[] = [
  { id: 'general', label: 'Público general', sanitario: false },
  { id: 'familiar', label: 'Familiar de paciente', sanitario: false },
  { id: 'enfermeria', label: 'Enfermería', sanitario: true },
  { id: 'medicina', label: 'Medicina', sanitario: true },
  { id: 'tcae', label: 'TCAE', sanitario: true },
  { id: 'fisioterapia', label: 'Fisioterapia', sanitario: true },
  { id: 'otro-sanitario', label: 'Otra profesión sanitaria', sanitario: true },
];

type Base = {
  id: string;
  titulo: string;
  estado: Estado;
  /** Precio previsto (en valoración) o precio real (disponible). Vacío = sin precio todavía. */
  precio?: string;
  /** Enlace de pago cuando está disponible. */
  compra?: string;
  icono: string;
};

// A. Guía UCI para familias (tiene página propia: /guia-uci).
export const guiaUci: Base & { formato: string } = {
  id: 'guia-uci',
  titulo: 'Guía UCI para familias',
  formato: 'Vídeos y material descargable',
  // Decidido: se hace (17 dic 2026). Se sigue preguntando si encaja el precio previsto en su página.
  estado: 'preparacion',
  precio: '29 €',
  icono: 'hospital',
};

// B. Guías prácticas de salud (estructura del doctor, 17 dic 2026). Tres líneas a futuro; en la web solo se anuncia
// lo que es un compromiso real. El resto se sondea con «¿Qué te gustaría aprender?» y se añade según la demanda.
export type Guia = Base & { tipo: 'guia' | 'paquete' | 'curso-video'; formato: string; tema: 'primeros-auxilios' | 'entiende-tu-salud' | 'reserva' };
export const temasGuias = [
  { id: 'primeros-auxilios', label: 'Primeros auxilios y emergencias' },
  { id: 'entiende-tu-salud', label: 'Entiende tu salud' },
  { id: 'reserva', label: 'Reserva física y envejecimiento' },
] as const;
// Guías con vídeo: 19 € (doctor, 15 dic). Sin vídeo: 9 €.
export const guias: Guia[] = [
  { id: 'guia-primeros-auxilios', tipo: 'paquete', tema: 'primeros-auxilios', titulo: 'Primeros auxilios para todos', formato: 'Vídeos y guía descargable', estado: 'preparacion', precio: '19 €', icono: 'heart-pulse' },
  { id: 'guia-emergencias', tipo: 'paquete', tema: 'primeros-auxilios', titulo: 'Emergencias médicas. Cómo reconocerlas y actuar', formato: 'Vídeos y guía descargable', estado: 'preparacion', precio: '19 €', icono: 'siren' },
];

/** Temas para sondear en «¿Qué te gustaría aprender?» (posibles guías futuras). */
export const temasPropuestos = [
  'Interpretación de análisis de sangre',
  'Hipertensión arterial',
  'Primeros auxilios infantiles',
  'Fuerza muscular y envejecimiento',
  'Prevención de enfermedades cardiovasculares',
];

// C. Formación sanitaria: un único catálogo con filtros combinables.
// Un curso puede ser para varias profesiones y estar acreditado solo para algunas.
export const areas = [
  { id: 'cardiologia-ecg', label: 'Cardiología y ECG' },
  { id: 'urgencias', label: 'Urgencias y emergencias' },
  { id: 'cuidados-intensivos', label: 'Cuidados intensivos' },
  { id: 'ventilacion', label: 'Ventilación mecánica' },
  { id: 'farmacologia', label: 'Farmacología' },
  { id: 'pruebas', label: 'Interpretación de pruebas diagnósticas' },
  { id: 'cuidados', label: 'Cuidados y procedimientos' },
] as const;
export type Curso = Base & {
  destinatarios: Perfil[];
  /** Profesiones para las que está (o se pide) la acreditación. Vacío = no acreditado. */
  acreditadoPara: Perfil[];
  acreditacion?: string;
  modalidad?: 'Online' | 'Presencial' | 'Mixta';
  duracion?: string;
  area: (typeof areas)[number]['id'];
};
// Sin cursos anunciados todavía (17 dic 2026): el «acompañamiento de familias en UCI» es la Guía UCI para familias.
// Se añadirán según se creen y según la demanda. Los datos sin decidir se muestran como «Por definir».
export const cursos: Curso[] = [];

// Las tres categorías de la portada de Cursos y guías.
export const categorias = [
  {
    id: 'guia-uci',
    icono: 'hospital',
    titulo: 'Guía UCI para familias',
    para: 'Para quienes tienen a un ser querido en cuidados intensivos.',
    texto: 'Entiende qué está ocurriendo, familiarízate con los tratamientos y aprende qué preguntas puedes hacer al equipo médico.',
    formato: 'Vídeos y material descargable.',
    href: '/guia-uci',
    cta: 'Descubrir la guía',
  },
  {
    id: 'guias',
    icono: 'file-text',
    titulo: 'Guías prácticas de salud',
    para: 'Para aprender a cuidar de ti y de los tuyos.',
    texto: 'Recursos visuales y fáciles de consultar para aprender a actuar ante una emergencia y entender mejor tu salud.',
    formato: 'Vídeos y guías descargables.',
    href: '/guias',
    cta: 'Explorar las guías',
  },
  {
    id: 'formacion',
    icono: 'graduation-cap',
    titulo: 'Formación sanitaria',
    para: 'Para profesionales que quieren seguir aprendiendo.',
    texto: 'Cursos online y recursos formativos para ampliar tus conocimientos y aplicarlos en la práctica clínica.',
    formato: 'Enfermería · Medicina · TCAE · Otras profesiones sanitarias.',
    href: '/formacion',
    cta: 'Explorar los cursos',
  },
];

// D. Programa de reserva física (doctor, 18 dic 2026): el producto que sigue al Test de Reserva.
// Solo lista de espera, sin precio ni fecha. El mismo nombre en la web, el informe y el PDF del plan de 7 días.
export const programaReserva = {
  id: 'construye-tu-reserva',
  titulo: 'Construye tu reserva',
  pregunta: '¿Quieres aprender a mejorar tu reserva física?',
  texto: 'Estoy preparando Construye tu reserva, un programa con vídeos y ejercicios prácticos para ayudarte a conservar tu fuerza y autonomía a partir de los 50 años. Hablaremos también de alimentación, suplementación y descanso.',
  casilla: 'Quiero que me avises por correo cuando esté disponible el programa Construye tu reserva.',
  ok: 'Te avisaré cuando esté disponible.',
};

/** Ids válidos para el formulario de interés (los comprueba la función /api/interes). */
export const productoIds = [guiaUci.id, ...guias.map((g) => g.id), ...cursos.map((c) => c.id), programaReserva.id, 'club'];
