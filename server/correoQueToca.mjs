// Qué correo le toca a la clienta según cómo quedó la cita, estuviera confirmada o no.
export function correoQueToca(c) {
  if (c.estado === 'cancelada') return c.cancelada_por === 'negocio' ? 'cancelada' : 'cancelada_clienta'
  if (c.estado === 'rechazada') return c.cambio_de_agendada ? 'cambio_rechazado' : 'rechazada'
  return c.estado === 'solicitada' && c.reprogramada_de ? 'reprogramada' : null
}
