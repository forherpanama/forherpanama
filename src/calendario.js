// La cita en el calendario de la clienta: enlaces de Google y Outlook, y archivo .ics para Apple y los demás.
// Nada sale del teléfono hasta que ella elige su calendario; For Her no pide permiso para leerlo.
const iso = (f) => new Date(f).toISOString().replace(/\.\d{3}/, '')
const corta = (f) => iso(f).replace(/[-:]/g, '')
const consulta = (datos) => Object.entries(datos).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')

/** Datos del evento. El lugar de una independiente solo se muestra cuando ya aceptó, igual que en Mis citas. */
export function eventoDeCita({ t, salon, servicios, inicio, fin, modalidad, direccion = '', estado = 'solicitada', sitio }) {
  const domicilio = modalidad === 'domicilio'
  const visible = salon.tipo !== 'independiente' || estado === 'aceptada'
  return {
    id: `${salon.id}-${new Date(inicio).getTime()}@forherpanama.com`, // la misma cita agregada dos veces no se repite en Apple ni Outlook
    titulo: t(domicilio ? 'cal_con' : 'cal_en').replace('{s}', () => servicios).replace('{n}', () => salon.nombre),
    inicio, fin,
    lugar: domicilio ? direccion : (visible && salon.direccion) || salon.zona_texto || '',
    nota: `${t('cal_nota')} ${sitio}`,
  }
}

/** La misma cita, vista por la profesional: con quién es y a dónde va. */
export const eventoDePro = ({ cita, servicios, clienta, lugar, nota, sitio }) => ({
  id: `pro-${cita.id}@forherpanama.com`, titulo: `${servicios} · ${clienta}`, inicio: cita.inicio, fin: cita.fin ?? new Date(+new Date(cita.inicio) + 36e5).toISOString(), lugar, nota: `${nota} ${sitio}`,
})

export const enGoogle = (e) => `https://calendar.google.com/calendar/render?${consulta({ action: 'TEMPLATE', text: e.titulo, dates: `${corta(e.inicio)}/${corta(e.fin)}`, details: e.nota, location: e.lugar })}`
export const enOutlook = (e) => `https://outlook.live.com/calendar/0/deeplink/compose?${consulta({ path: '/calendar/action/compose', rru: 'addevent', startdt: iso(e.inicio), enddt: iso(e.fin), subject: e.titulo, body: e.nota, location: e.lugar })}`

// El formato (RFC 5545) pide escapar signos y partir las líneas de más de 75 bytes sin cortar letras
const limpio = (x) => String(x).replace(/[\\;,]/g, '\\$&').replace(/\r\n|\r|\n/g, '\\n')
function partida(linea) {
  const bytes = new TextEncoder(), trozos = ['']
  for (const letra of linea) {
    const limite = trozos.length > 1 ? 74 : 75
    if (bytes.encode(trozos.at(-1) + letra).length > limite) trozos.push(letra); else trozos[trozos.length - 1] += letra
  }
  return trozos.join('\r\n ')
}
export const archivoIcs = (e, ahora = new Date()) => `${[
  'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//For Her//Citas//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
  `UID:${e.id}`, `DTSTAMP:${corta(ahora)}`, `DTSTART:${corta(e.inicio)}`, `DTEND:${corta(e.fin)}`,
  `SUMMARY:${limpio(e.titulo)}`, `LOCATION:${limpio(e.lugar)}`, `DESCRIPTION:${limpio(e.nota)}`, 'END:VEVENT', 'END:VCALENDAR',
].map(partida).join('\r\n')}\r\n`
