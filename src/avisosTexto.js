// Texto de cada aviso. Lo usan la app, el panel, el push y el correo, para que digan lo mismo.
import { servicioNombre } from './i18n.js'

const Z = { timeZone: 'America/Panama' }
const EVENTOS = { boda: 'boda', quince: '15 años', comunion: 'comunión', graduacion: 'graduación', cumple: 'cumpleaños', cumpleanos: 'cumpleaños' }
export const CON_CORREO = ['solicitud', 'cancelo_clienta', 'cita_cancelada', 'evento_nuevo', 'evento_elegido', 'evento_cancelado', 'alta_aprobada', 'servicio_aprobado', 'servicio_rechazado']
// Si la clienta retira una solicitud que nadie había confirmado, basta el aviso en la app
export const llevaCorreo = (n) => CON_CORREO.includes(n.tipo) && !(n.tipo === 'cancelo_clienta' && n.datos?.agendada === false)
export const URGENTES = ['solicitud', 'recordatorio', 'evento_nuevo']

export function textoAviso(n) {
  const d = n.datos ?? {}, quien = d.nombre || 'Una clienta'
  const servicios = (d.servicios ?? []).map((k) => servicioNombre(k, 'es')).join(' + ')
  const lugar = d.modalidad === 'domicilio' ? 'A domicilio' : 'En el local'
  const momento = (x) => new Date(x).toLocaleString('es-PA', { ...Z, weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
  const cuando = d.inicio
    ? momento(d.inicio)
    : d.fecha ? new Date(`${d.fecha}T12:00:00-05:00`).toLocaleDateString('es-PA', { ...Z, weekday: 'short', day: 'numeric', month: 'short' }) : ''
  const cita = [servicios, cuando, lugar].filter(Boolean).join(' · ')
  const evento = [d.titulo || EVENTOS[d.evento] || 'Evento especial', cuando, d.personas ? `${d.personas} ${d.personas === 1 ? 'persona' : 'personas'}` : ''].filter(Boolean).join(' · ')
  switch (n.tipo) {
    case 'solicitud': if (d.antes) return { titulo: `${quien} quiere cambiar su cita`, texto: `Nuevo: ${cita}. Antes: ${momento(d.antes)}`, boton: 'Ver y responder' }
      return { titulo: `Solicitud nueva de ${quien}`, texto: cita, boton: 'Ver y responder' }
    case 'recordatorio': return { titulo: `${quien} espera tu respuesta`, texto: cita, boton: 'Ver y responder' }
    case 'cancelo_clienta': return { titulo: `${quien} canceló su cita`, texto: cita, boton: 'Ver mi agenda' }
    case 'cita_asignada': return { titulo: 'Tienes una cita nueva', texto: cita, boton: 'Ver la cita' }
    case 'cita_cancelada': return { titulo: d.cambio ? 'La clienta cambió el horario de tu cita' : 'Se canceló una de tus citas', texto: d.cambio ? `Quedó libre: ${cita}` : cita, boton: 'Ver mi agenda' }
    case 'evento_nuevo': return { titulo: 'Te piden cotizar un evento', texto: evento, boton: 'Ver y cotizar' }
    case 'evento_elegido': return { titulo: '¡Te eligieron para un evento!', texto: evento, boton: 'Ver el evento' }
    case 'evento_cancelado': return { titulo: 'La clienta canceló el evento', texto: evento, boton: 'Ver eventos' }
    case 'resena': return { titulo: `Reseña nueva: ${'★'.repeat(d.estrellas ?? 0)}`, texto: `${quien} dejó su opinión.`, boton: 'Ver reseña' }
    case 'alta_aprobada': return { titulo: '¡Ya apareces en For Her!', texto: `${d.negocio || 'Tu negocio'} está publicado. Las clientas ya pueden pedirte citas.`, boton: 'Abrir mi agenda' }
    case 'servicio_aprobado': return { titulo: `Aprobado: ${servicios}`, texto: 'Las clientas ya pueden reservarlo.', boton: 'Ver mis servicios' }
    case 'servicio_rechazado': return { titulo: `Falta corregir: ${servicios}`, texto: d.nota || 'Revisa el certificado y súbelo otra vez.', boton: 'Corregirlo' }
    default: return { titulo: 'For Her', texto: '', boton: 'Abrir' }
  }
}

// A dónde lleva el aviso en cada aplicación
export function enlaceAviso(n, app) {
  if (app === 'salon') {
    const sec = n.tipo === 'resena' ? 'resenas' : n.evento_id ? 'eventos' : n.tipo.startsWith('servicio_') ? 'servicios' : ['solicitud', 'recordatorio'].includes(n.tipo) ? 'solicitudes' : 'agenda'
    return `/salon/#${sec}`
  }
  return n.evento_id ? `/pro/?evento=${n.evento_id}` : n.cita_id && n.tipo !== 'resena' ? `/pro/?cita=${n.cita_id}` : '/pro/'
}
