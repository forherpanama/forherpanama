// Qué pasa hoy en cada silla: cruza las sillas, quién trabaja en ellas y el reparto de cada cita. Sin pantalla, solo cálculo.
import { aMin, diaDe, minDelDia } from './comun.jsx'
import { tareasDe } from './Cita.jsx'
import { tx } from '../idiomaPro.js'

export const AVISO_MIN = 60 // con una cita a menos de una hora, la silla ya se muestra reservada
const SIN_SILLA = 'sin'

// Cuánto le falta a la clienta para desocupar la silla: 0 ya debía terminar, 1 poco, 2 algo, 3 mucho
const POCO_MIN = 15, ALGO_MIN = 45
export function nivelFalta(min) {
  if (min <= 0) return 0
  if (min <= POCO_MIN) return 1
  return min <= ALGO_MIN ? 2 : 3
}

// Las que guardó el salón; mientras no guarde ninguna, una por persona que atiende
export function sillasDe(d) {
  if (d.sillas.length) return d.sillas.map((s) => ({ id: s.id, nombre: s.nombre, equipo: d.sillasEquipo.filter((x) => x.silla_id === s.id).map((x) => x.equipo_id) }))
  return d.equipo.filter((e) => e.activo && e.rol !== 'recepcion').map((e, i) => ({ id: `e${e.id}`, nombre: tx('Silla {0}', i + 1), equipo: [e.id] }))
}

// Servicios seguidos en la misma silla forman un solo bloque
function tramos(d, cita, sillaDe) {
  const lista = []
  for (const t of [...tareasDe(d, cita)].sort((a, b) => a.orden - b.orden)) {
    const silla = sillaDe.get(t.equipo_id) ?? SIN_SILLA, ultimo = lista.at(-1), ini = minDelDia(t.inicio)
    const paso = { clave: t.servicio_clave, ini, fin: Math.max(ini + 5, ini + Math.round((new Date(t.fin) - new Date(t.inicio)) / 60000)) }
    if (ultimo?.silla === silla) { ultimo.pasos.push(paso); ultimo.fin = paso.fin } else lista.push({ silla, cita, ini, fin: paso.fin, pasos: [paso] })
  }
  return lista
}

// hecha · curso · conf · pend · no_show
function marcar(lista, ahora) {
  const { estado } = lista[0].cita
  const actual = Math.max(0, lista.findLastIndex((b) => b.ini <= ahora))
  const deCurso = (i) => (i < actual ? 'hecha' : i === actual ? 'curso' : 'conf')
  const fijo = { completada: 'hecha', no_show: 'no_show', aceptada: 'conf', solicitada: 'pend' }
  lista.forEach((b, i) => { b.estado = estado === 'en_curso' ? deCurso(i) : fijo[estado] })
}

// Dos citas a la vez en una silla compartida se ven una sobre otra, no encimadas
function carriles(bloques) {
  const fines = []
  for (const b of bloques) {
    const libre = fines.findIndex((f) => f <= b.ini)
    b.carril = libre < 0 ? fines.length : libre
    fines[b.carril] = b.fin
  }
  return Math.max(1, fines.length)
}

function estadoDe(bloques, bloqueos, ahora) {
  const actual = bloques.find((b) => b.estado === 'curso')
  const sigue = bloques.find((b) => b !== actual && ['conf', 'pend'].includes(b.estado) && b.fin > ahora)
  if (actual) return { estado: 'ocupada', actual, sigue }
  if (sigue && sigue.ini - ahora <= AVISO_MIN) return { estado: sigue.estado === 'pend' ? 'pend' : 'reservada', sigue }
  if (bloqueos.some((b) => b.ini <= ahora && ahora < b.fin)) return { estado: 'bloqueada', sigue }
  return { estado: 'libre', sigue }
}

export function sillasEnVivo(d, salon, hoy, ahora) {
  const sillas = sillasDe(d), sillaDe = new Map(sillas.flatMap((s) => s.equipo.map((e) => [e, s.id])))
  const bloques = d.citas.filter((c) => diaDe(c.inicio) === hoy && !['cancelada', 'rechazada'].includes(c.estado)).flatMap((c) => {
    const lista = tramos(d, c, sillaDe)
    marcar(lista, ahora)
    return lista
  }).sort((a, b) => a.ini - b.ini)
  const inicio = Math.floor(Math.min(aMin(salon.hora_apertura) ?? 540, ...bloques.map((b) => b.ini)) / 60) * 60
  const fin = Math.ceil(Math.max(aMin(salon.hora_cierre) ?? 1080, ...bloques.map((b) => b.fin)) / 60) * 60
  const bloqueosDe = (s) => d.bloqueos.filter((b) => diaDe(b.inicio) <= hoy && diaDe(b.fin) >= hoy && (b.profesional_id == null || (s.equipo.length === 1 && s.equipo[0] === b.profesional_id)))
    .map((b) => ({ id: b.id, motivo: b.motivo, ini: Math.max(inicio, diaDe(b.inicio) < hoy ? inicio : minDelDia(b.inicio)), fin: Math.min(fin, diaDe(b.fin) > hoy ? fin : minDelDia(b.fin)) })).filter((b) => b.fin > b.ini)
  const completa = (s) => {
    const suyos = bloques.filter((b) => b.silla === s.id), bloqueos = bloqueosDe(s)
    return { ...s, bloques: suyos, carriles: carriles(suyos), bloqueos, personas: d.equipo.filter((e) => s.equipo.includes(e.id)).map((e) => e.nombre).join(', '), ...estadoDe(suyos, bloqueos, ahora) }
  }
  const lista = sillas.map(completa), sueltas = completa({ id: SIN_SILLA, nombre: tx('Sin silla'), equipo: [] })
  return { inicio, fin, sillas: sueltas.bloques.length ? [...lista, sueltas] : lista }
}
