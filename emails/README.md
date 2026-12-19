# Plantillas de correo (Brevo)

Plantillas HTML del sistema de diseño Clara para pegar en Brevo (Campañas › Plantillas › Nueva › «Pegar tu código»).
Usan la sintaxis de Brevo: `{{ params.X }}` para los datos que manda la web y `{{ contact.X }}` para los atributos del contacto.
Las imágenes se sirven desde https://drjuanluisvicente.com, así que el dominio tiene que estar conectado antes de probarlas.

| Archivo | Tipo en Brevo | Variable de Cloudflare | Quién lo envía |
| --- | --- | --- | --- |
| `informe-test.html` | Transaccional | `BREVO_INFORME_TEMPLATE_ID` | `functions/api/lead.ts` al terminar el Test de Reserva, se apunte o no a la lista |
| `confirmacion-alta.html` | Doble confirmación (DOI) | `BREVO_DOI_TEMPLATE_ID` | `lead.ts` e `interes.ts` en cada alta con consentimiento de correo |
| `bienvenida.html` | Automatización: «contacto añadido a la lista» | — | Brevo, después de confirmar |

Asuntos propuestos:
- Informe: «Tu perfil de reserva física»
- Confirmación: «Confirma tu correo, por favor»
- Bienvenida: «Ya estás dentro. Esto es lo que te llegará»

Remitente: Dr. Juan Luis Vicente · `SENDER_EMAIL` (por ejemplo, hola@drjuanluisvicente.com, con el dominio autenticado en Brevo).

Atributos de contacto que hay que crear en Brevo (Contactos › Configuración › Atributos): `NOMBRE` (texto), `INTERES` (texto), `PERFIL` (texto), `RESULTADO_TEST` (texto), `PUNTOS_TEST` (número) y `AVISO_RESERVA` (booleano).
