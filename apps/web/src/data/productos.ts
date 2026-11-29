// Escalera de oferta (plan de construcción, 28 nov 2026). Estado: 'abierto' | 'lista' (lista de espera) | 'pronto'.
export type Producto = {
  id: string;
  nombre: string;
  para: string;
  audiencia: string;
  precio: string;
  nota: string;
  formato: string;
  puntos: string[];
  estado: 'abierto' | 'lista' | 'pronto';
  fecha?: string;
  href: string;
  cta: string;
  destacado?: boolean;
};

export const productos: Producto[] = [
  {
    id: 'test',
    formato: '5 pruebas · 2 minutos',
    nombre: 'Test de Reserva',
    para: 'Para saber cuánto margen tiene tu cuerpo hoy.',
    audiencia: 'Gratis',
    precio: '0 €',
    nota: '2 minutos',
    puntos: ['Pruebas que haces en casa, sin material', 'Resultado al momento', 'Informe completo por email'],
    estado: 'abierto',
    fecha: '21 dic 2026',
    href: '/test',
    cta: 'Hacer el test',
    destacado: true,
  },
  {
    id: 'guia-uci',
    formato: '6 vídeos y una guía en PDF',
    nombre: 'Guía UCI para familias',
    para: 'Para quien tiene a alguien querido ingresado en la UCI.',
    audiencia: 'Familias',
    precio: '29 €',
    nota: 'pago único',
    puntos: ['Qué hace cada máquina y cada cable', 'Cómo hablar con el equipo médico', 'Seis vídeos cortos y una guía en PDF'],
    estado: 'lista',
    fecha: '1 feb 2027',
    href: '/guia-uci',
    cta: 'Ver la guía',
  },
  {
    id: 'guias',
    formato: 'Guías en PDF de un solo tema',
    nombre: 'Guías prácticas',
    para: 'Un tema, resuelto en una tarde.',
    audiencia: 'Para todos',
    precio: '9 €',
    nota: 'cada guía',
    puntos: ['RCP en casa paso a paso', 'Ejercicios contra la pérdida de músculo', 'La maleta para un ingreso'],
    estado: 'pronto',
    fecha: 'feb 2027',
    href: '/programas#guias',
    cta: 'Avisarme',
  },
  {
    id: 'rcp',
    formato: '8 lecciones en vídeo',
    nombre: 'Curso de RCP para familias',
    para: 'Para saber qué hacer en los primeros minutos.',
    audiencia: 'Familias',
    precio: '39 €',
    nota: 'pago único',
    puntos: ['RCP en adultos y niños, y uso del DEA', 'Atragantamiento, hemorragias y torniquete', 'Ocho lecciones en vídeo'],
    estado: 'pronto',
    fecha: 'jun 2027',
    href: '/programas#rcp',
    cta: 'Avisarme',
  },
  {
    id: 'programa',
    formato: '6 semanas · 18 lecciones',
    nombre: 'Programa Reserva',
    para: 'Seis semanas para ganar fuerza según tu test.',
    audiencia: '40–70 años',
    precio: '129 €',
    nota: 'pago único',
    puntos: ['Tres días de fuerza a la semana', 'Plan ajustado a tu resultado del test', '18 lecciones cortas'],
    estado: 'pronto',
    fecha: 'abr 2027',
    href: '/programas#programa',
    cta: 'Avisarme',
  },
  {
    id: 'prehab',
    formato: 'Valoración, plan y 2 revisiones',
    nombre: 'Prehabilitación antes de operarte',
    para: 'Para llegar a la cirugía con más margen.',
    audiencia: 'Si te vas a operar',
    precio: '390 €',
    nota: 'con el doctor',
    puntos: ['Valoración individual', 'Plan de seis semanas', 'Dos revisiones'],
    estado: 'pronto',
    fecha: 'mar 2027',
    href: '/consultas#prehab',
    cta: 'Avisarme',
  },
];

export const estadoTexto = { abierto: 'Disponible', lista: 'Lista de espera', pronto: 'Próximamente' } as const;
