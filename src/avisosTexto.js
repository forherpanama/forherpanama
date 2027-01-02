// Texto de cada aviso. Lo usan la app, el panel, el push y el correo, para que digan lo mismo.
import { servicioNombre } from './i18n.js'
import { traductor, localeDe, LANG } from './idiomaPro.js'
import { DOCUMENTOS } from './documentos.js'

const Z = { timeZone: 'America/Panama' }
const eventos = (tx) => ({ boda: tx('boda'), quince: tx('15 años'), comunion: tx('comunión'), graduacion: tx('graduación'), cumple: tx('cumpleaños'), cumpleanos: tx('cumpleaños') })
export const CON_CORREO = ['solicitud', 'cancelo_clienta', 'cita_asignada', 'cita_agendada', 'cita_cancelada', 'cita_reasignada', 'cita_por_cerrar', 'cita_sin_respuesta', 'cita_sin_cierre', 'evento_nuevo', 'evento_elegido', 'evento_cancelado', 'alta_aprobada', 'servicio_aprobado', 'servicio_rechazado', 'documento_rechazado']
// También cuando la clienta retira una solicitud sin confirmar: el negocio ya recibió el correo de la solicitud y podría estar guardando esa hora
export const llevaCorreo = (n) => CON_CORREO.includes(n.tipo)
export const URGENTES = ['solicitud', 'recordatorio', 'evento_nuevo', 'cita_salir']

export function textoAviso(n, lang = LANG) {
  const tx = traductor(lang), LOCALE = localeDe(lang)
  const d = n.datos ?? {}, quien = d.nombre || tx('Una clienta')
  const servicios = (d.servicios ?? []).map((k) => servicioNombre(k, lang)).join(' + ')
  const lugar = d.modalidad === 'domicilio' ? tx('A domicilio') : tx('En el local')
  const momento = (x) => new Date(x).toLocaleString(LOCALE, { ...Z, weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
  const cuando = d.inicio
    ? momento(d.inicio)
    : d.fecha ? new Date(`${d.fecha}T12:00:00-05:00`).toLocaleDateString(LOCALE, { ...Z, weekday: 'short', day: 'numeric', month: 'short' }) : ''
  const cita = [servicios, cuando, lugar].filter(Boolean).join(' · ')
  const evento = [d.titulo || eventos(tx)[d.evento] || tx('Evento especial'), cuando, d.personas ? `${d.personas} ${d.personas === 1 ? tx('persona') : tx('personas')}` : ''].filter(Boolean).join(' · ')
  switch (n.tipo) {
    case 'solicitud': if (d.antes) return { titulo: tx('{0} quiere cambiar su cita', quien), texto: tx('Nuevo: {0}. Antes: {1}', cita, momento(d.antes)), boton: tx('Ver y responder') }
      return { titulo: tx('Solicitud nueva de {0}', quien), texto: cita, boton: tx('Ver y responder') }
    case 'recordatorio': return { titulo: tx('{0} espera tu respuesta', quien), texto: cita, boton: tx('Ver y responder') }
    case 'cancelo_clienta': return { titulo: tx('{0} canceló su cita', quien), texto: cita, boton: tx('Ver mi agenda') }
    case 'cita_asignada': return { titulo: tx('Tienes una cita nueva'), texto: cita, boton: tx('Ver la cita') }
    case 'cita_agendada': return { titulo: d.antes ? tx('Cambio confirmado: cita con {0}', quien) : tx('Cita agendada con {0}', quien), texto: cita, boton: tx('Ver la cita') }
    case 'cita_cancelada': return { titulo: d.cambio ? tx('La clienta cambió el horario de tu cita') : tx('Se canceló una de tus citas'), texto: d.cambio ? tx('Quedó libre: {0}', cita) : cita, boton: tx('Ver mi agenda') }
    case 'cita_reasignada': return { titulo: tx('Otra persona atenderá una de tus citas'), texto: tx('Quedó libre: {0}', cita), boton: tx('Ver mi agenda') }
    case 'cita_por_cerrar': return { titulo: tx('¿Atendiste a {0}?', quien), texto: tx('Ciérrala en las próximas 24 horas o se cancelará sola: {0}', cita), boton: tx('Cerrar la cita') }
    case 'cita_sin_respuesta': return { titulo: tx('Venció la solicitud de {0}', quien), texto: tx('Pasó su hora sin respuesta: {0}', cita), boton: tx('Ver mi agenda') }
    case 'cita_sin_cierre': return { titulo: tx('Se canceló la cita de {0}', quien), texto: tx('Pasaron 24 horas sin cerrarla: {0}', cita), boton: tx('Ver mi agenda') }
    case 'evento_nuevo': return { titulo: tx('Te piden cotizar un evento'), texto: evento, boton: tx('Ver y cotizar') }
    case 'evento_elegido': return { titulo: tx('¡Te eligieron para un evento!'), texto: evento, boton: tx('Ver el evento') }
    case 'evento_cancelado': return { titulo: tx('La clienta canceló el evento'), texto: evento, boton: tx('Ver eventos') }
    case 'resena': return { titulo: tx('Reseña nueva: {0}', '★'.repeat(d.estrellas ?? 0)), texto: tx('{0} dejó su opinión.', quien), boton: tx('Ver reseña') }
    case 'alta_aprobada': return { titulo: tx('¡Ya apareces en For Her!'), texto: tx('{0} está publicado. Las clientas ya pueden pedirte citas.', d.negocio || tx('Tu negocio')), boton: tx('Abrir mi agenda') }
    case 'servicio_aprobado': return { titulo: tx('Aprobado: {0}', servicios), texto: tx('Las clientas ya pueden reservarlo.'), boton: tx('Ver mis servicios') }
    case 'servicio_rechazado': return { titulo: tx('Falta corregir: {0}', servicios), texto: d.nota || tx('Revisa el certificado y súbelo otra vez.'), boton: tx('Corregirlo') }
    case 'documento_rechazado': return { titulo: tx('Falta corregir: {0}', tx(DOCUMENTOS[d.documento] ?? 'Documentos')), texto: d.nota || tx('Sube el documento otra vez.'), boton: tx('Corregirlo') }
    case 'cita_salir': return { titulo: tx('Es hora de salir'), texto: tx('Unos {0} min de camino: {1}', d.minutos, cita), boton: tx('Ver la cita') }
    case 'sigue_ocupada': return { titulo: tx('Sigues como «Ocupada»'), texto: tx('Las clientas no te ven. Si ya puedes atender, ponte «Disponible».'), boton: tx('Abrir mi agenda') }
    default: return { titulo: 'For Her', texto: '', boton: tx('Abrir') }
  }
}

// Lo mismo, dato por dato, para leerlo de un vistazo en el correo. Sin dirección ni teléfono: esos se ven al abrir la cita
export function datosAviso(n, lang, total) {
  const tx = traductor(lang), d = n.datos ?? {}
  if (!n.cita_id || !d.inicio) return []
  const momento = (x) => new Date(x).toLocaleString(localeDe(lang), { ...Z, weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }).replace(/^./, (y) => y.toUpperCase())
  return [['clienta', tx('Clienta'), d.nombre], ['servicio', tx('Servicio'), (d.servicios ?? []).map((k) => servicioNombre(k, lang)).join(' + ')], ['inicio', tx('Fecha y hora'), momento(d.inicio)], ['antes', tx('Antes'), d.antes && momento(d.antes)],
    ['lugar', tx('Lugar'), d.modalidad === 'domicilio' ? tx('A domicilio') : tx('En el local')], ['total', tx('Total'), total]].filter(([, , v]) => v)
}

// Estado que encabeza el correo y una frase que dice qué pasó o qué sigue
export function estadoAviso(n, lang) {
  const tx = traductor(lang), libre = tx('Esa hora quedó libre en tu agenda.')
  switch (n.tipo) {
    case 'solicitud': case 'recordatorio': return [['espera', tx('Por responder')], n.datos?.antes ? tx('Te pide este horario nuevo. Respóndele para confirmarlo.') : tx('Respóndele para que sepa si cuenta con su cita.')]
    case 'cita_agendada': return [['bien', tx('Confirmada')], tx('Ya está en tu agenda. Te avisaremos si hay algún cambio.')]
    case 'cita_asignada': return [['bien', tx('Confirmada')], tx('Tu salón te la asignó y ya está en tu agenda.')]
    case 'cancelo_clienta': return [['mal', tx('Cancelada')], libre]
    case 'cita_cancelada': return [n.datos?.cambio ? ['aviso', tx('Cambio')] : ['mal', tx('Cancelada')], libre]
    case 'cita_reasignada': return [['aviso', tx('Cambio')], libre]
    case 'cita_por_cerrar': return [['espera', tx('Por cerrar')], tx('Dinos si la atendiste o si no llegó. Si no la cierras en 24 horas, se cancelará sola.')]
    case 'cita_sin_respuesta': return [['mal', tx('Sin respuesta')], tx('Pasó la hora sin que respondieras y la cita se canceló sola.')]
    case 'cita_sin_cierre': return [['mal', tx('Sin cerrar')], tx('Pasaron 24 horas sin cerrarla y se canceló sola.')]
    case 'evento_nuevo': return [['espera', tx('Por responder')]]
    case 'evento_elegido': case 'alta_aprobada': case 'servicio_aprobado': return [['bien', tx('Buena noticia')]]
    case 'evento_cancelado': return [['mal', tx('Cancelado')]]
    case 'servicio_rechazado': case 'documento_rechazado': return [['espera', tx('Por corregir')]]
    default: return []
  }
}

export const porqueAviso = (lang) => { const tx = traductor(lang); return tx('Recibes este correo porque atiendes con For Her. Puedes apagarlo en Notificaciones.') }

// A dónde lleva el aviso en cada aplicación
export function enlaceAviso(n, app) {
  if (app === 'salon') {
    const sec = n.tipo === 'resena' ? 'resenas' : n.evento_id ? 'eventos' : n.tipo.startsWith('servicio_') ? 'servicios' : n.tipo === 'documento_rechazado' ? 'ajustes' : ['solicitud', 'recordatorio'].includes(n.tipo) ? 'solicitudes' : 'agenda'
    return `/salon/#${sec}`
  }
  return n.evento_id ? `/pro/?evento=${n.evento_id}` : n.cita_id && !['resena', 'cita_reasignada'].includes(n.tipo) ? `/pro/?cita=${n.cita_id}` : '/pro/'
}
