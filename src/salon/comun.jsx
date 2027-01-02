// Piezas comunes del panel del salón
import { servicioNombre } from '../i18n.js'
import { precioServ, unDecimal } from '../util.js'
export { precioServ, unDecimal }
import { tx, LANG, LOCALE } from '../idiomaPro.js'
import { porCerrar, vencida } from '../citaVencida.js'

export const TZ = 'America/Panama'
export const ZONAS = { cabello: tx('Cabello'), rostro: tx('Rostro'), manos_pies: tx('Uñas'), cuerpo: tx('Cuerpo') }
export const ESTADOS = {
  solicitada: tx('Por confirmar'), aceptada: tx('Confirmada'), en_curso: tx('En curso'), completada: tx('Atendida'),
  cancelada: tx('Cancelada'), rechazada: tx('Rechazada'), no_show: tx('No show'),
}
export const ACTIVAS = ['solicitada', 'aceptada', 'en_curso']
export const DIAS = [tx('Dom'), tx('Lun'), tx('Mar'), tx('Mié'), tx('Jue'), tx('Vie'), tx('Sáb')]
export const ROLES = { administradora: tx('Administradora'), recepcion: tx('Recepción'), estilista: tx('Estilista (solo su agenda)') }
export const TIPOS_EVENTO = { boda: tx('Boda'), quince: tx('15 años'), comunion: tx('Primera comunión'), graduacion: tx('Graduación'), cumpleanos: tx('Cumpleaños'), grupo: tx('Grupo'), otro: tx('Otro') }

export const nombreServ = (k) => servicioNombre(k, LANG)
export const serviciosDe = (c) => (c.servicios?.length ? c.servicios : [c.servicio_clave])
export const nombresCita = (c) => serviciosDe(c).map(nombreServ).join(' + ')

export function dinero(c) {
  if (c == null) return '—'
  const v = c / 100
  return `$${Number.isInteger(v) ? v : v.toFixed(2)}`
}
// Fechas en hora de Panamá
export const diaDe = (iso) => new Date(iso).toLocaleDateString('en-CA', { timeZone: TZ })
// La base rechaza sin decir por qué (cruce de horario o regla): se muestra una explicación clara, nunca el texto técnico
export const motivoError = (error, siRechaza) => (error.code === 'WRITE_CONFLICT' ? siRechaza : error.message || error.code || '')
export const horaDe = (iso) => new Date(iso).toLocaleTimeString('es-PA', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false })
export const minDelDia = (iso) => { const [h, m] = horaDe(iso).split(':').map(Number); return h * 60 + m }
export const hoyISO = (offset = 0) => { const d = new Date(Date.now() + offset * 86400000); return d.toLocaleDateString('en-CA', { timeZone: TZ }) }
export const sumarDias = (iso, n) => { const d = new Date(`${iso}T12:00:00-05:00`); d.setUTCDate(d.getUTCDate() + n); return d.toLocaleDateString('en-CA', { timeZone: TZ }) }
export const diaSemana = (iso) => new Date(`${iso}T12:00:00-05:00`).getUTCDay()
export const instante = (iso, hhmm) => new Date(`${iso}T${hhmm}:00-05:00`)
export const fechaLarga = (iso) => new Date(`${iso}T12:00:00-05:00`).toLocaleDateString(LOCALE, { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' })
export const fechaCorta = (iso) => new Date(iso).toLocaleDateString(LOCALE, { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short' })
export const aMin = (hhmm) => { if (!hhmm) return null; const [h, m] = hhmm.slice(0, 5).split(':').map(Number); return h * 60 + m }
export const aHHMM = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
export const inicioMes = (desplazar = 0) => { const h = hoyISO(); const [y, m] = h.split('-').map(Number); const d = new Date(Date.UTC(y, m - 1 + desplazar, 1)); return d.toISOString().slice(0, 7) }

const PATHS = {
  inicio: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10', // la misma casa de For Her
  agenda: 'M4 5h16v15H4zM4 10h16M9 3v4M15 3v4',
  sillas: 'M7 3h10v9H7zM4 10v5h16v-5M12 15v5M8 21h8',
  solicitudes: 'M4 13l2.5-8h11L20 13v6H4zM4 13h5l1.5 2.5h3L15 13h5',
  equipo: 'M9 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM17 11.5a2.5 2.5 0 1 0 0-5M2.5 20c1-3.5 3.8-5.5 6.5-5.5s5.5 2 6.5 5.5M15.5 14.5c2.5 0 4.6 1.6 5.5 4.5',
  servicios: 'M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8.1 7.9L20 18M8.1 16.1L20 6',
  eventos: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
  promociones: 'M20 12l-8 8-9-9V3h8zM7 7h.01',
  clientas: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  resenas: 'M4 5h16v11H9l-5 4zM8 9h8M8 12h5',
  valor: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  ajustes: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  mas: 'M12 5v14M5 12h14',
  cerrar: 'M6 6l12 12M18 6L6 18',
  izq: 'M15 6l-6 6 6 6',
  der: 'M9 6l6 6-6 6',
  buscar: 'M4 11a7 7 0 1 0 14 0 7 7 0 0 0-14 0M20 20l-3.5-3.5',
  salir: 'M10 17l5-5-5-5M15 12H3M14 3h6v18h-6',
  app: 'M7 2h10v20H7zM11 18h2',
  imprimir: 'M6 9V3h12v6M6 18H4v-7h16v7h-2M7 14h10v7H7z',
  inventario: 'M4 4h7v7H4zM13 13h7v7h-7zM13 6.5h7M16.5 3v7M4 16.5h7M7.5 13v7',
  alerta: 'M12 3l10 18H2zM12 10v5M12 18h.01',
  check: 'M5 12l5 5 9-10',
  candado: 'M6 11h12v10H6zM8.5 11V7.5a3.5 3.5 0 0 1 7 0V11M12 15v2',
  reloj: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
}
export function Ico({ n, size = 18 }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[n]} />
    </svg>
  )
}

export function Kpi({ valor, txt, nota }) {
  return <div className="kpi"><b>{valor}</b><span>{txt}</span>{nota && <small>{nota}</small>}</div>
}

export function Modal({ titulo, onCerrar, children, ancho = 560 }) {
  return (
    <div className="modal-fondo" onMouseDown={onCerrar}>
      <div className="modal" role="dialog" aria-label={titulo} style={{ maxWidth: ancho }} onMouseDown={(e) => e.stopPropagation()}>
        <header><h2>{titulo}</h2><button className="icono" aria-label={tx('Cerrar')} onClick={onCerrar}><Ico n="cerrar" /></button></header>
        <div className="modal-cuerpo">{children}</div>
      </div>
    </div>
  )
}

// Con la cita completa dice también si se cerró sola o si falta cerrarla
export const VENCIDAS = { sin_respuesta: tx('Sin respuesta'), sin_cierre: tx('Sin cerrar'), por_cerrar: tx('Por cerrar') }
export function Estado({ e, c }) { return <span className={`estado es-${c && porCerrar(c) ? 'no_show' : e}`}>{VENCIDAS[c && vencida(c)] ?? ESTADOS[e] ?? e}</span> }

export function Estrellas({ v }) {
  return <span className="estrellas" aria-label={tx('{0} de 5', v)}>{'★★★★★'.slice(0, Math.round(v))}<span>{'★★★★★'.slice(Math.round(v))}</span></span>
}

export const TODOS = [tx('Abrir todos'), tx('Cerrar todos')]   // botón de <ListaServicios>
// Servicios del negocio listos para <ListaServicios>: nombre, zona del catálogo y, si se pide, el precio
export const itemsServ = (d, lista, precio) => lista.map((s) => ({ clave: s.servicio_clave, nombre: nombreServ(s.servicio_clave),
  zona: d.catalogo?.find((c) => c.clave === s.servicio_clave)?.zona, detalle: precio ? precioServ(s.precio_centavos) : null }))

// Por qué se rechaza una solicitud: obligatorio, la clienta lo ve y sirve para medir reservas perdidas
export const MOTIVOS_RECHAZO = { ocupada: tx('Ya no tengo ese horario'), zona: tx('No llego a esa zona'), servicio: tx('No puedo hacer ese servicio'), imprevisto: tx('Tuve un imprevisto'), otro: tx('Otro motivo') }
export const motivosRechazo = (c) => Object.entries(MOTIVOS_RECHAZO).filter(([k]) => k !== 'zona' || c.modalidad === 'domicilio')
