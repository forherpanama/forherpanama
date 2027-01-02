// Centro de la Ciudad de Panamá cuando la clienta no comparte su ubicación
export const PANAMA_CENTRO = { lat: 8.9936, lng: -79.5197 }

export function distanciaKm(a, b) {
  const R = 6371
  const rad = (x) => (x * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

/** Precio de un servicio: sin decimales o con uno ($22, $125.5). Uno guardado con dos se muestra completo, para que sea lo que se cobra */
export const precioServ = (c) => (c % 100 === 0 || c % 10 !== 0 ? dinero(c) : `$${(c / 100).toFixed(1)}`)
/** Lo que se escribe en una casilla de precio de servicio: hasta 4 cifras y un decimal */
export const unDecimal = (x) => String(x).replace(',', '.').match(/^\d{0,4}(?:\.\d?)?/)[0]

export function dinero(centavos) {
  return `$${(centavos / 100).toFixed(centavos % 100 === 0 ? 0 : 2)}`
}

const LOCALES = { es: 'es-PA', en: 'en-US', pt: 'pt-BR' }
export function fechaHora(iso, lang) {
  return new Date(iso).toLocaleString(LOCALES[lang] || 'es-PA', {
    timeZone: 'America/Panama', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit',
  })
}
// «Domingo 3 de enero · 6:00 p. m.»
export function fechaLarga(iso, lang) {
  const d = new Date(iso), en = { timeZone: 'America/Panama' }, l = LOCALES[lang] || 'es-PA'
  const dia = d.toLocaleDateString(l, { ...en, weekday: 'long', day: 'numeric', month: 'long' }).replace(/^(\S+?),/, lang === 'en' ? '$1,' : '$1')
  return `${dia.charAt(0).toUpperCase() + dia.slice(1)} · ${d.toLocaleTimeString(l, { ...en, hour: 'numeric', minute: '2-digit' })}`
}
// «Hoy 3:30 p. m.», «Mañana 9:00 a. m.», «Lun 4 · 9:00 a. m.»
export function cuandoCorto({ dia, hora }, lang, t) {
  const h = hora12(hora, lang).join(' ').trim().replace(/ /g, '\u00a0'), [sem, num] = partesDia(dia, lang)
  return dia === hoyPanamaISO(0) ? `${t('hoy')} ${h}` : dia === hoyPanamaISO(1) ? `${t('manana_dia')} ${h}` : `${sem.charAt(0).toUpperCase() + sem.slice(1)} ${num} · ${h}`
}
// Día de la semana corto y número, por separado, para los botones de fecha
export function partesDia(fechaISO, lang) {
  const d = new Date(`${fechaISO}T12:00:00-05:00`)
  const sem = d.toLocaleDateString(LOCALES[lang] || 'es-PA', { timeZone: 'America/Panama', weekday: 'short' }).replace('.', '')
  return [sem, d.getUTCDate()]
}
export function mesDe(fechaISO, lang) {
  const t = new Date(`${fechaISO}T12:00:00-05:00`).toLocaleDateString(LOCALES[lang] || 'es-PA', { timeZone: 'America/Panama', month: 'long', year: 'numeric' })
  return t.charAt(0).toUpperCase() + t.slice(1)
}

// Panamá es UTC−5 todo el año (sin horario de verano)
export function instantePanama(fechaISO, hhmm) {
  return new Date(`${fechaISO}T${hhmm}:00-05:00`)
}
export function hoyPanamaISO(offsetDias = 0) {
  const d = new Date(Date.now() - 5 * 3600 * 1000 + offsetDias * 86400 * 1000)
  return d.toISOString().slice(0, 10)
}

// Horarios cada 30 min entre apertura y cierre, sin pasar el cierre con la duración
export function horarios(apertura, cierre, duracionMin, fechaISO) {
  const [ha, ma] = apertura.split(':').map(Number)
  const [hc, mc] = cierre.split(':').map(Number)
  const out = []
  for (let m = ha * 60 + ma; m + duracionMin <= hc * 60 + mc; m += 30) {
    const hhmm = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
    if (instantePanama(fechaISO, hhmm).getTime() > Date.now() + 30 * 60 * 1000) out.push(hhmm)
  }
  return out
}

// Horas libres de un día para esa duración: dentro del horario del negocio y sin cruzarse con lo ocupado
export function horasLibres(salon, minutos, dia, ocupados, reprograma) {
  if (!minutos) return []
  return horarios(salon.hora_apertura.slice(0, 5), salon.hora_cierre.slice(0, 5), minutos, dia).filter((h) => {
    const ini = instantePanama(dia, h).getTime(), fin = ini + minutos * 60000
    return !ocupados.some((o) => (o.exacto ? new Date(o.inicio).getTime() === ini : !(reprograma && o.propia) && new Date(o.inicio).getTime() < fin && ini < new Date(o.fin ?? o.inicio).getTime() + (o.fin ? 0 : 1800000)))
  })
}

// Hora corta en el formato de cada idioma: ['12:30', 'p. m.']; en portugués va en 24 h
const PERIODO = { es: ['a. m.', 'p. m.'], en: ['AM', 'PM'] }
export function hora12(hhmm, lang) {
  const [h, m] = hhmm.split(':').map(Number)
  const p = PERIODO[lang === 'pt' ? 'pt' : lang === 'en' ? 'en' : 'es']
  return p ? [`${(h + 11) % 12 + 1}:${String(m).padStart(2, '0')}`, p[h < 12 ? 0 : 1]] : [hhmm, '']
}
export function promedio(resenas) {
  if (!resenas?.length) return null
  return resenas.reduce((a, r) => a + r.estrellas, 0) / resenas.length
}
