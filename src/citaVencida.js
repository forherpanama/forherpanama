// Citas cuya hora ya pasó. La base las cierra (citas_vencer); aquí la pantalla las muestra igual desde el primer segundo,
// aunque el cierre todavía no haya corrido. Mismas reglas que migrations/20270211090000_citas_vencidas.sql.
const HORA = 3600000
export const PLAZO_CIERRE = 24 * HORA
// fin_cita: la estilista ve la hora de su parte, pero el plazo corre desde que termina la cita completa
const finDe = (c) => (c.fin_cita ?? c.fin ? +new Date(c.fin_cita ?? c.fin) : +new Date(c.inicio) + HORA / 2)

// Cómo queda la cita a esta hora, sin tocar las que siguen vigentes
export function alDia(c, ahora = Date.now()) {
  if (c.estado === 'solicitada' && +new Date(c.inicio) <= ahora) return { ...c, estado: 'cancelada', cancelada_por: 'sistema', motivo_cancelacion: 'sin_respuesta' }
  if (!['aceptada', 'en_curso'].includes(c.estado) || finDe(c) + PLAZO_CIERRE > ahora) return c
  return c.estado === 'en_curso' || c.pagada ? { ...c, estado: 'completada' } : { ...c, estado: 'cancelada', cancelada_por: 'sistema', motivo_cancelacion: 'sin_cierre' }
}
// Ya terminó su hora y el negocio no ha dicho si la atendió. A la que está en curso se le dan dos horas: el servicio pudo alargarse
export const porCerrar = (c, ahora = Date.now()) => (c.estado === 'aceptada' && finDe(c) <= ahora) || (c.estado === 'en_curso' && finDe(c) + 2 * HORA <= ahora)
// 'sin_respuesta' | 'sin_cierre' | 'por_cerrar' | null: lo que dice la etiqueta en lugar del estado
export const vencida = (c) => (c.estado === 'cancelada' && c.cancelada_por === 'sistema' ? c.motivo_cancelacion : porCerrar(c) ? 'por_cerrar' : null)
// Qué le falta hacer al servidor con esta cita, si algo: cerrarla o avisar al negocio media hora después de terminar
export const pasoPendiente = (c, ahora = Date.now()) => (alDia(c, ahora) !== c ? 'cerrar' : c.estado === 'aceptada' && porCerrar(c, ahora - HORA / 2) && c.origen !== 'manual' ? 'avisar' : null)
