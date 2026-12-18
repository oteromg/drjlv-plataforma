// Materiales del Test de Reserva (doctor, 18 dic 2026). Cada bloque se muestra solo cuando su archivo existe.
// Sin import.meta: lo leen también las funciones de Cloudflare (functions/api/lead.ts).
//   planPdf → «Tu reserva física. ¿Por dónde empezar?» con el botón de descarga, en pantalla y en el correo del informe.
//   video   → vídeo del doctor, de 2 a 3 minutos, que explica los resultados (poster opcional).
// PENDIENTE: el doctor manda el PDF (public/descargas/Tu_reserva_fisica.pdf) y el vídeo (public/video/, máx. 25 MiB).
export const reserva = { planPdf: '', video: '', poster: '' };
