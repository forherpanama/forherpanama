// Arma el correo de cita confirmada con los datos reales de la cita.
import { CITA_CONFIRMADA, CITA_CANCELADA } from './plantillas.mjs'
import { servicioNombre, makeT } from '../src/i18n.js'

const LOCALES = { es: 'es-PA', en: 'en-US', pt: 'pt-BR' }
const escapar = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const mayus = (x) => x.charAt(0).toUpperCase() + x.slice(1)
const dinero = (c) => `$${(c / 100).toFixed(2)}`
export const SITIO = (process.env.SITIO_URL || 'https://forherpanama.amplify.app').replace(/\/$/, '')

export function correoCita(cita, salon, tipo = 'confirmada') {
  const lang = LOCALES[cita.idioma] ? cita.idioma : 'es'
  const d = new Date(cita.inicio), zona = { timeZone: 'America/Panama' }
  const domicilio = cita.modalidad === 'domicilio'
  const lugar = domicilio ? cita.direccion_servicio : [salon.nombre, salon.direccion, salon.zona_texto].filter(Boolean).join(', ')
  const datos = {
    nombre: (cita.clienta_nombre || '').trim().split(/\s+/)[0] || { es: 'Hola', en: 'Hello', pt: 'Olá' }[lang],
    fecha: mayus(d.toLocaleDateString(LOCALES[lang], { ...zona, weekday: 'long', day: 'numeric', month: 'long' })),
    hora: d.toLocaleTimeString(LOCALES[lang], { ...zona, hour: 'numeric', minute: '2-digit' }),
    negocio: salon.nombre,
    servicios: (cita.servicios?.length ? cita.servicios : [cita.servicio_clave]).map((k) => servicioNombre(k, lang)).join(' + '),
    lugar: lugar || salon.nombre,
    total: dinero(cita.precio_centavos ?? 0),
    politica: `${makeT(lang)('politica_titulo')} ${makeT(lang)('politica_txt')}`,
    razon: makeT(lang)(`cancelo_${cita.motivo_cancelacion ?? 'negocio'}`).replace('{n}', () => salon.nombre),
    urlInicio: `${SITIO}/`,
    urlCita: `${SITIO}/?citas`,
    urlMapa: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(domicilio ? (cita.direccion_servicio ?? '').split(' · ')[0] : `${salon.lat},${salon.lng}`)}`,
  }
  const poner = (t, f) => t.replace(/\{\{(\w+)\}\}/g, (_, k) => { if (!(k in datos)) throw new Error(`Dato sin valor: ${k}`); return f(datos[k]) })
  const [primera, ...resto] = (tipo === 'cancelada' ? CITA_CANCELADA : CITA_CONFIRMADA)[lang].split('\n')
  return {
    subject: poner(primera.replace(/^\{\{!subject: |\}\}$/g, ''), (v) => String(v).replace(/[\r\n]+/g, ' ')),
    html: poner(resto.join('\n'), escapar),
    text: tipo === 'cancelada' ? [datos.razon, `${datos.fecha}, ${datos.hora}`, datos.servicios, datos.urlInicio].join('\n') : Object.values({ a: `${datos.fecha}, ${datos.hora}`, b: datos.negocio, c: datos.servicios, d: datos.lugar, e: datos.total, f: datos.urlCita, g: datos.politica }).join('\n'),
  }
}
