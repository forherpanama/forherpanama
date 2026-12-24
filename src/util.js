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

export function dinero(centavos) {
  return `$${(centavos / 100).toFixed(centavos % 100 === 0 ? 0 : 2)}`
}

const LOCALES = { es: 'es-PA', en: 'en-US', pt: 'pt-BR' }
export function fechaHora(iso, lang) {
  return new Date(iso).toLocaleString(LOCALES[lang] || 'es-PA', {
    timeZone: 'America/Panama', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit',
  })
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

// Hora corta en el formato de cada idioma: ['12:30', 'p. m.']; en portugués va en 24 h
const PERIODO = { es: ['a. m.', 'p. m.'], en: ['AM', 'PM'] }
export function hora12(hhmm, lang) {
  const [h, m] = hhmm.split(':').map(Number)
  const p = PERIODO[lang === 'pt' ? 'pt' : lang === 'en' ? 'en' : 'es']
  return p ? [`${(h + 11) % 12 + 1}:${String(m).padStart(2, '0')}`, p[h < 12 ? 0 : 1]] : [hhmm, '']
}
// Tres horas sugeridas: la primera, la más cercana a las 12:30 y la última. Con 3 o menos se muestran todas
export function sugerirHoras(slots) {
  if (slots.length <= 1) return slots.map((h) => [h, 'unica'])
  const min = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3)), ult = slots.length - 1
  if (ult === 1) return [[slots[0], 'primera'], [slots[1], 'ultima']]
  const cerca = slots.slice(1, ult).reduce((a, b) => (Math.abs(min(b) - 750) < Math.abs(min(a) - 750) ? b : a))
  const medio = Math.abs(min(cerca) - 750) <= 60 ? [cerca, 'mediodia'] : [slots[Math.round(ult / 2)], 'intermedia']
  return [[slots[0], 'primera'], medio, [slots[ult], 'ultima']]
}

export function promedio(resenas) {
  if (!resenas?.length) return null
  return resenas.reduce((a, r) => a + r.estrellas, 0) / resenas.length
}
