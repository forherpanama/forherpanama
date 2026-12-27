// Texto de cada aviso. Lo usan la app, el panel, el push y el correo, para que digan lo mismo.
import { servicioNombre } from './i18n.js'
import { tx, LANG, LOCALE } from './idiomaPro.js'
import { DOCUMENTOS } from './documentos.js'

const Z = { timeZone: 'America/Panama' }
const EVENTOS = { boda: tx('boda'), quince: tx('15 años'), comunion: tx('comunión'), graduacion: tx('graduación'), cumple: tx('cumpleaños'), cumpleanos: tx('cumpleaños') }
export const CON_CORREO = ['solicitud', 'cancelo_clienta', 'cita_cancelada', 'evento_nuevo', 'evento_elegido', 'evento_cancelado', 'alta_aprobada', 'servicio_aprobado', 'servicio_rechazado', 'documento_rechazado']
// Si la clienta retira una solicitud que nadie había confirmado, basta el aviso en la app
export const llevaCorreo = (n) => CON_CORREO.includes(n.tipo) && !(n.tipo === 'cancelo_clienta' && n.datos?.agendada === false)
export const URGENTES = ['solicitud', 'recordatorio', 'evento_nuevo']

export function textoAviso(n) {
  const d = n.datos ?? {}, quien = d.nombre || tx('Una clienta')
  const servicios = (d.servicios ?? []).map((k) => servicioNombre(k, LANG)).join(' + ')
  const lugar = d.modalidad === 'domicilio' ? tx('A domicilio') : tx('En el local')
  const momento = (x) => new Date(x).toLocaleString(LOCALE, { ...Z, weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
  const cuando = d.inicio
    ? momento(d.inicio)
    : d.fecha ? new Date(`${d.fecha}T12:00:00-05:00`).toLocaleDateString(LOCALE, { ...Z, weekday: 'short', day: 'numeric', month: 'short' }) : ''
  const cita = [servicios, cuando, lugar].filter(Boolean).join(' · ')
  const evento = [d.titulo || EVENTOS[d.evento] || tx('Evento especial'), cuando, d.personas ? `${d.personas} ${d.personas === 1 ? tx('persona') : tx('personas')}` : ''].filter(Boolean).join(' · ')
  switch (n.tipo) {
    case 'solicitud': if (d.antes) return { titulo: tx('{0} quiere cambiar su cita', quien), texto: tx('Nuevo: {0}. Antes: {1}', cita, momento(d.antes)), boton: tx('Ver y responder') }
      return { titulo: tx('Solicitud nueva de {0}', quien), texto: cita, boton: tx('Ver y responder') }
    case 'recordatorio': return { titulo: tx('{0} espera tu respuesta', quien), texto: cita, boton: tx('Ver y responder') }
    case 'cancelo_clienta': return { titulo: tx('{0} canceló su cita', quien), texto: cita, boton: tx('Ver mi agenda') }
    case 'cita_asignada': return { titulo: tx('Tienes una cita nueva'), texto: cita, boton: tx('Ver la cita') }
    case 'cita_cancelada': return { titulo: d.cambio ? tx('La clienta cambió el horario de tu cita') : tx('Se canceló una de tus citas'), texto: d.cambio ? tx('Quedó libre: {0}', cita) : cita, boton: tx('Ver mi agenda') }
    case 'evento_nuevo': return { titulo: tx('Te piden cotizar un evento'), texto: evento, boton: tx('Ver y cotizar') }
    case 'evento_elegido': return { titulo: tx('¡Te eligieron para un evento!'), texto: evento, boton: tx('Ver el evento') }
    case 'evento_cancelado': return { titulo: tx('La clienta canceló el evento'), texto: evento, boton: tx('Ver eventos') }
    case 'resena': return { titulo: tx('Reseña nueva: {0}', '★'.repeat(d.estrellas ?? 0)), texto: tx('{0} dejó su opinión.', quien), boton: tx('Ver reseña') }
    case 'alta_aprobada': return { titulo: tx('¡Ya apareces en For Her!'), texto: tx('{0} está publicado. Las clientas ya pueden pedirte citas.', d.negocio || tx('Tu negocio')), boton: tx('Abrir mi agenda') }
    case 'servicio_aprobado': return { titulo: tx('Aprobado: {0}', servicios), texto: tx('Las clientas ya pueden reservarlo.'), boton: tx('Ver mis servicios') }
    case 'servicio_rechazado': return { titulo: tx('Falta corregir: {0}', servicios), texto: d.nota || tx('Revisa el certificado y súbelo otra vez.'), boton: tx('Corregirlo') }
    case 'documento_rechazado': return { titulo: tx('Falta corregir: {0}', DOCUMENTOS[d.documento] ?? tx('Documentos')), texto: d.nota || tx('Sube el documento otra vez.'), boton: tx('Corregirlo') }
    case 'sigue_ocupada': return { titulo: tx('Sigues como «Ocupada»'), texto: tx('Las clientas no te ven. Si ya puedes atender, ponte «Disponible».'), boton: tx('Abrir mi agenda') }
    default: return { titulo: 'For Her', texto: '', boton: tx('Abrir') }
  }
}

// A dónde lleva el aviso en cada aplicación
export function enlaceAviso(n, app) {
  if (app === 'salon') {
    const sec = n.tipo === 'resena' ? 'resenas' : n.evento_id ? 'eventos' : n.tipo.startsWith('servicio_') ? 'servicios' : n.tipo === 'documento_rechazado' ? 'ajustes' : ['solicitud', 'recordatorio'].includes(n.tipo) ? 'solicitudes' : 'agenda'
    return `/salon/#${sec}`
  }
  return n.evento_id ? `/pro/?evento=${n.evento_id}` : n.cita_id && n.tipo !== 'resena' ? `/pro/?cita=${n.cita_id}` : '/pro/'
}
