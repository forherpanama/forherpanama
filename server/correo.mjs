// Arma los correos de la cita con los datos reales de la cita.
import { CITA_CONFIRMADA, CITA_CANCELADA, CAMBIOS } from './plantillas.mjs'
import { escapar, puntoHora, partesFecha, SITIO_PUBLICO } from './plantilla.mjs'
import { servicioNombre, makeT } from '../src/i18n.js'

const LOCALES = { es: 'es-PA', en: 'en-US', pt: 'pt-BR' }
const mayus = (x) => x.charAt(0).toUpperCase() + x.slice(1)
const dinero = (c) => `$${(c / 100).toFixed(2)}`
// Fuera de producción los correos abren el sitio de pruebas: la cita de una prueba no existe en producción
const { SITIO_URL, AMPLIFY_ENVIRONMENT_NAME: ENTORNO } = process.env
export const SITIO = (SITIO_URL || (ENTORNO && ENTORNO !== 'production' ? 'https://preview-he5c--forherpanama.amplify.app' : 'https://app.forherpanama.com')).replace(/\/$/, '')

export function correoCita(cita, salon, tipo = 'confirmada', antes = null) {
  const lang = LOCALES[cita.idioma] ? cita.idioma : 'es'
  const d = new Date(cita.inicio), zona = { timeZone: 'America/Panama' }
  const dia = (x) => mayus(x.toLocaleDateString(LOCALES[lang], { ...zona, weekday: 'long', day: 'numeric', month: 'long' })), hora = (x) => puntoHora(x.toLocaleTimeString(LOCALES[lang], { ...zona, hour: 'numeric', minute: '2-digit' }))
  const domicilio = cita.modalidad === 'domicilio'
  const lugar = domicilio ? cita.direccion_servicio : [salon.nombre, salon.direccion, salon.zona_texto].filter(Boolean).join(', ')
  const datos = {
    nombre: (cita.clienta_nombre || '').trim().split(/\s+/)[0] || { es: 'Hola', en: 'Hello', pt: 'Olá' }[lang],
    anio: new Date().getFullYear(),
    ...partesFecha(d, lang),
    fecha: dia(d),
    hora: hora(d),
    antes: antes ? `${dia(new Date(antes))} · ${hora(new Date(antes))}` : '',
    llega: cita.llega_en ? hora(new Date(cita.llega_en)) : '',
    negocio: salon.nombre,
    servicios: (cita.servicios?.length ? cita.servicios : [cita.servicio_clave]).map((k) => servicioNombre(k, lang)).join(' + '),
    lugar: lugar || salon.nombre,
    total: dinero(cita.precio_centavos ?? 0),
    politica: `${makeT(lang)('politica_titulo')} ${makeT(lang)('politica_txt')}`,
    razon: makeT(lang)(cita.estado === 'rechazada' ? `rechazo_${cita.motivo_cancelacion ?? 'otro'}` : `cancelo_${cita.motivo_cancelacion ?? 'negocio'}`).replace('{n}', () => salon.nombre),
    urlInicio: `${SITIO}/`,
    urlCita: `${SITIO}/?citas`,
    urlMapa: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(domicilio && cita.destino_lat != null ? `${cita.destino_lat},${cita.destino_lng}` : domicilio ? (cita.direccion_servicio ?? '').split(' · ')[0] : `${salon.lat},${salon.lng}`)}`,
  }
  const poner = (t, f) => t.replace(/\{\{(\w+)\}\}/g, (_, k) => { if (!(k in datos)) throw new Error(`Dato sin valor: ${k}`); return f(datos[k]) })
  const [primera, ...resto] = (CAMBIOS[tipo] ?? (tipo === 'cancelada' ? CITA_CANCELADA : CITA_CONFIRMADA))[lang].split('\n')
  const asunto = primera.replace(/^\{\{!subject: |\}\}$/g, ''), cuando = `${datos.fecha} · ${datos.hora}`, sinConfirmar = tipo === 'solicitada'
  // Versión sin diseño, para los buzones que no muestran HTML
  const texto = (['cancelada', 'rechazada'].includes(tipo) ? [datos.razon, cuando, datos.servicios, datos.urlInicio]
    : sinConfirmar || tipo === 'recordatorio' || !CAMBIOS[tipo] ? [sinConfirmar && poner(asunto, String), sinConfirmar && makeT(lang)(domicilio ? 'pro_confirmara' : 'salon_confirmara'), cuando, datos.negocio, datos.servicios, datos.lugar, datos.total, datos.urlCita, !sinConfirmar && datos.politica]
      : [poner(asunto, String), datos.llega, datos.negocio, datos.servicios, tipo === 'cambio_rechazado' && datos.razon, tipo === 'reprogramada' ? datos.urlCita : datos.urlInicio]).filter(Boolean).join('\n')
  return {
    subject: poner(asunto, (v) => String(v).replace(/[\r\n]+/g, ' ')),
    html: poner(resto.join('\n').replaceAll(SITIO_PUBLICO, SITIO), escapar),
    text: texto,
  }
}
