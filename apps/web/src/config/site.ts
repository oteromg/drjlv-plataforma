// Datos de la marca y enlaces externos. Lo marcado PENDIENTE se rellena cuando el doctor lo entregue.
export const site = {
  nombre: 'Dr. Juan Luis Vicente',
  rol: 'Médico UCI · PhD',
  firma: 'Dr. Juan Luis Vicente · Médico UCI · PhD',
  descripcion:
    'Médico UCI y doctor en Biomedicina. Te explico la UCI, los primeros auxilios y cómo llegar fuerte a los momentos difíciles.',
  handle: '@dr.juanluisvicente',
  redes: {
    tiktok: 'https://www.tiktok.com/@dr.juanluisvicente',
    instagram: 'https://www.instagram.com/dr.juanluisvicente/',
    youtube: 'https://www.youtube.com/@dr.juanluisvicente',
  },
  // PENDIENTE: email de contacto en el dominio del doctor.
  email: 'hola@[dominio-del-doctor]',
  // PENDIENTE: enlaces de Cal.com (fase 5). Hasta entonces, los de TidyCal actuales.
  reservas: {
    prequirurgica: '#pendiente-cal-prequirurgica',
    familiarUci: '#pendiente-cal-familiar-uci',
  },
  // Formularios: funciones de Cloudflare Pages (functions/api). Con PUBLIC_FORMS=off (vista previa) no se envía nada.
  formularios: import.meta.env.PUBLIC_FORMS === 'off'
    ? { lista: '', contacto: '', analitica: '' }
    : { lista: '/api/lead', contacto: '/api/contacto', analitica: '/api/pv' },
};

export const nav = [
  { href: '/test', label: 'Test de Reserva' },
  { href: '/programas', label: 'Programas' },
  { href: '/consultas', label: 'Consultas' },
  { href: '/contenidos', label: 'Contenidos' },
  { href: '/sobre-mi', label: 'Sobre mí' },
];

export const avisoMedico = 'Contenido informativo. No sustituye una consulta médica. Ante síntomas graves, llama al 112.';
