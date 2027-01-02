// Qué correo le toca a la clienta según cómo quedó la cita, estuviera confirmada o no.
export function correoQueToca(c) {
  // Nadie respondió a tiempo: el mismo correo de «no aceptada», con su razón. Una cita sin cerrar no lleva correo
  if (c.cancelada_por === 'sistema') return c.motivo_cancelacion !== 'sin_respuesta' ? null : c.cambio_de_agendada ? 'cambio_rechazado' : 'rechazada'
  if (c.estado === 'cancelada') return c.cancelada_por === 'negocio' ? 'cancelada' : 'cancelada_clienta'
  if (c.estado === 'rechazada') return c.cambio_de_agendada ? 'cambio_rechazado' : 'rechazada'
  return c.estado === 'solicitada' && c.reprogramada_de ? 'reprogramada' : null
}
