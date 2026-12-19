// Datos de la marca y enlaces externos. Lo marcado PENDIENTE se rellena cuando el doctor lo entregue.
export const site = {
  nombre: 'Dr. Juan Luis Vicente',
  rol: 'Médico UCI · Ph.D',
  firma: 'Dr. Juan Luis Vicente · Médico UCI · Ph.D',
  // Texto del doctor (14 dic 2026): pie y descripción por defecto.
  descripcion: 'Divulgación médica, formación sanitaria y recursos para pacientes, familias y profesionales de la salud.',
  handle: '@dr.juanluisvicente',
  redes: {
    tiktok: 'https://www.tiktok.com/@dr.juanluisvicente',
    instagram: 'https://www.instagram.com/dr.juanluisvicente/',
    youtube: 'https://www.youtube.com/@dr.juanluisvicente',
  },
  // PENDIENTE: hola@drjuanluisvicente.com cuando el dominio y el reenvío de correo estén activos. Vacío = no se muestra.
  email: '',
  // Titular de la web (LSSI y RGPD). PENDIENTE (doctor): mientras falte un dato, las páginas legales muestran el aviso de borrador.
  titular: {
    nombre: '', // nombre completo o razón social
    nif: '',
    direccion: '', // domicilio a efectos de notificaciones
    emailPrivacidad: '', // buzón para ejercer los derechos de protección de datos
    colegiado: '', // n.º de colegiado
    colegio: '', // p. ej. «Ilustre Colegio Oficial de Médicos de Madrid»
    titulo: 'Licenciado en Medicina, especialista en Medicina Intensiva y doctor (Ph.D)', // PENDIENTE: que el doctor lo confirme
    pais: 'España', // Estado que expidió el título
  },
  // PENDIENTE: enlaces de Cal.com (fase 5). Hasta entonces, los de TidyCal actuales.
  reservas: {
    prequirurgica: '#pendiente-cal-prequirurgica',
    familiarUci: '#pendiente-cal-familiar-uci',
  },
  // Formularios: funciones de Cloudflare Pages (functions/api). Con PUBLIC_FORMS=off (vista previa) no se envía nada.
  formularios: import.meta.env.PUBLIC_FORMS === 'off'
    ? { lista: '', contacto: '', analitica: '', interes: '' }
    : { lista: '/api/lead', contacto: '/api/contacto', analitica: '/api/pv', interes: '/api/interes' },
};

// Menú (doctor, 14 dic 2026): fuera Contenidos (las redes ya están en el inicio) y Consultas (oculto hasta decidir las asesorías).
export const nav: { href: string; label: string; pronto?: boolean }[] = [
  { href: '/test', label: 'Test de Reserva' },
  { href: '/cursos-y-guias', label: 'Cursos y guías' },
  { href: '/guia-uci', label: 'Guía UCI' },
  { href: '/club', label: 'Club', pronto: true },
  { href: '/sobre-mi', label: 'Sobre mí' },
];

export const avisoMedico =
  'La información de esta web tiene fines educativos y no sustituye la valoración de un profesional sanitario. En caso de emergencia, llama al 112.';
