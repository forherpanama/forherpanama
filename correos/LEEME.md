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
| Recordatorio el día antes | `correos/cita-recordatorio.*.html` | Servidor de la app |

- Remitente: `citas@` del dominio, con el nombre «For Her Panamá».
- Para cambiar un texto o el diseño, edita `correos/generar.py` y corre `python3 correos/generar.py`. No edites los `.html` a mano: se vuelven a crear.
- La primera línea de cada archivo es el asunto.
- Datos de la cita: `{{nombre}} {{fecha}} {{hora}} {{negocio}} {{servicios}} {{lugar}} {{total}} {{politica}} {{urlCita}} {{urlMapa}}`.
