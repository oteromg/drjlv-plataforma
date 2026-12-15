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
  estado: 'valoracion',
  precio: '29 €',
  icono: 'hospital',
};

// B. Guías prácticas de salud: catálogo visual. Admite guías sueltas, paquetes y, más adelante, cursos en vídeo.
export type Guia = Base & { tipo: 'guia' | 'paquete' | 'curso-video'; formato: string; tema: 'primeros-auxilios' | 'dia-a-dia' };
export const temasGuias = [
  { id: 'primeros-auxilios', label: 'Primeros auxilios' },
  { id: 'dia-a-dia', label: 'Salud en el día a día' },
] as const;
// PENDIENTE (doctor): confirmar el precio previsto de cada guía. 9 € es el escalón de guías del plan.
export const guias: Guia[] = [
  { id: 'guia-atragantamiento', tipo: 'guia', tema: 'primeros-auxilios', titulo: 'Qué hacer ante un atragantamiento', formato: 'PDF ilustrado', estado: 'valoracion', precio: '9 €', icono: 'hand-helping' },
  { id: 'guia-rcp', tipo: 'guia', tema: 'primeros-auxilios', titulo: 'Aprende a realizar una RCP', formato: 'PDF ilustrado', estado: 'valoracion', precio: '9 €', icono: 'heart-pulse' },
  { id: 'guia-ictus', tipo: 'guia', tema: 'primeros-auxilios', titulo: 'Cómo reconocer un ictus', formato: 'PDF ilustrado y vídeo', estado: 'valoracion', precio: '19 €', icono: 'brain' },
  { id: 'guia-primeros-auxilios-casa', tipo: 'guia', tema: 'primeros-auxilios', titulo: 'Primeros auxilios en casa', formato: 'PDF descargable', estado: 'valoracion', precio: '9 €', icono: 'house-plus' },
  { id: 'guia-convulsion', tipo: 'guia', tema: 'primeros-auxilios', titulo: 'Qué hacer ante una convulsión', formato: 'PDF ilustrado', estado: 'valoracion', precio: '9 €', icono: 'zap' },
  { id: 'guia-analitica', tipo: 'guia', tema: 'dia-a-dia', titulo: 'Cómo interpretar tu analítica', formato: 'PDF descargable', estado: 'valoracion', precio: '9 €', icono: 'test-tube' },
  { id: 'guia-tension', tipo: 'guia', tema: 'dia-a-dia', titulo: 'Cómo medir correctamente tu tensión arterial', formato: 'PDF descargable', estado: 'valoracion', precio: '9 €', icono: 'gauge' },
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
// Curso confirmado por el doctor (15 dic 2026). El resto se añadirá según se creen y según la demanda.
// Los datos que aún no están decididos (duración, modalidad, acreditación, precio) se muestran como «Por definir».
export const cursos: Curso[] = [
  {
    id: 'curso-familias-uci',
    titulo: 'Acompañamiento de familias en la UCI',
    destinatarios: ['enfermeria', 'medicina', 'tcae', 'otro-sanitario'],
    acreditadoPara: [],
    area: 'cuidados-intensivos',
    estado: 'preparacion',
    icono: 'heart-handshake',
  },
];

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
    texto: 'Guías breves, visuales y fáciles de consultar sobre primeros auxilios, prevención y situaciones de la vida cotidiana.',
    formato: 'PDF descargables.',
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

/** Ids válidos para el formulario de interés (los comprueba la función /api/interes). */
export const productoIds = [guiaUci.id, ...guias.map((g) => g.id), ...cursos.map((c) => c.id), 'club'];
