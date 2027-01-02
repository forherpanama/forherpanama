# Correos de For Her

Correos en español, inglés y portugués, con el mismo diseño de marca.

| Correo | Archivos | Quién lo envía |
| --- | --- | --- |
| Cuenta nueva (confirmar correo) | `email-templates/verification.*.html` | Sistema de sesión de Amplify |
| Contraseña olvidada | `email-templates/resetPassword.*.html` | Sistema de sesión de Amplify |
| Código para entrar (verificación en 2 pasos) | `email-templates/emailOtp.*.html` | Sistema de sesión de Amplify |
| Cita solicitada, confirmada o no aceptada | `correos/cita-solicitada.*.html`, `cita-confirmada.*.html`, `cita-rechazada.*.html` | Servidor de la app |
| Cita cancelada por el negocio o por la clienta | `correos/cita-cancelada.*.html`, `cita-cancelada-clienta.*.html` | Servidor de la app |
| Cambio de horario pedido o no aceptado | `correos/cita-reprogramada.*.html`, `cita-cambio-rechazado.*.html` | Servidor de la app |
| La profesional avisa que va con retraso | `correos/cita-tarde.*.html` | Servidor de la app |
| Recordatorio el día antes | `correos/cita-recordatorio.*.html` | Servidor de la app |

- Remitente: `citas@` del dominio, con el nombre «For Her Panamá».
- Todos los correos, también los del salón, For Her Pro y administración, usan el mismo diseño: `server/plantilla.mjs`.
- Para cambiar un texto edita `correos/textos.mjs`; para el diseño, `server/plantilla.mjs`. Después corre `node correos/generar.mjs`. No edites los `.html` a mano: se vuelven a crear.
- La primera línea de cada archivo es el asunto.
- Datos de la cita: `{{nombre}} {{fecha}} {{hora}} {{negocio}} {{servicios}} {{lugar}} {{total}} {{politica}} {{urlCita}} {{urlMapa}}`.
