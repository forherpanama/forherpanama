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

// Dónde se hace cada servicio; los que no están aquí van en la silla de peluquería
const PUESTO = Object.fromEntries([
  ...['manicura', 'unas_gel', 'unas_acrilicas', 'diseno_unas', 'retiro_unas'].map((k) => [k, 'mesa']),
  ['pedicura', 'pedicure'],
  ...['laminado_cejas', 'pestanas', 'lifting_pestanas', 'limpieza_facial', 'depilacion_rostro', 'depilacion_bozo', 'depilacion_piernas', 'depilacion_brazos', 'depilacion_axilas', 'depilacion_bikini', 'depilacion_intima', 'depilacion_completa', 'masaje', 'drenaje_linfatico', 'exfoliacion', 'bronceado'].map((k) => [k, 'camilla']),
])
const NOMBRE = { silla: (n) => tx('Silla {0}', n), mesa: (n) => tx('Mesa {0}', n), pedicure: (n) => tx('Pedicure {0}', n), camilla: (n) => tx('Camilla {0}', n) }

// El puesto que más se repite en una lista de servicios; con empate, el primero
function puestoDe(claves) {
  const cuenta = { silla: 0, mesa: 0, pedicure: 0, camilla: 0 }
  for (const k of claves) cuenta[PUESTO[k] ?? 'silla'] += 1
  return Object.keys(cuenta).reduce((a, b) => (cuenta[b] > cuenta[a] ? b : a))
}
export const pasoActual = (b, ahora) => b.pasos.find((p) => ahora < p.fin) ?? b.pasos.at(-1)

// Las que guardó el salón; mientras no guarde ninguna, una por persona que atiende
export function sillasDe(d) {
  if (d.sillas.length) return d.sillas.map((s) => ({ id: s.id, nombre: s.nombre, equipo: d.sillasEquipo.filter((x) => x.silla_id === s.id).map((x) => x.equipo_id) }))
  const van = { silla: 0, mesa: 0, pedicure: 0, camilla: 0 }
  return d.equipo.filter((e) => e.activo && e.rol !== 'recepcion').map((e) => {
    const tipo = puestoDe(e.especialidades ?? [])
    van[tipo] += 1
    return { id: `e${e.id}`, nombre: NOMBRE[tipo](van[tipo]), equipo: [e.id] }
  })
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

// Con clienta o reservada, el dibujo es el de su servicio; si no, el de lo que más se hace ahí
function tipoDe(silla, suyos, { estado, actual, sigue }, equipo, ahora) {
  if (actual) return puestoDe([pasoActual(actual, ahora).clave])
  if (['reservada', 'pend'].includes(estado)) return puestoDe([sigue.pasos[0].clave])
  const propias = equipo.filter((e) => silla.equipo.includes(e.id)).flatMap((e) => e.especialidades ?? [])
  return puestoDe(propias.length ? propias : suyos.flatMap((b) => b.pasos.map((p) => p.clave)))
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
    const suyos = bloques.filter((b) => b.silla === s.id), bloqueos = bloqueosDe(s), vivo = estadoDe(suyos, bloqueos, ahora)
    return { ...s, bloques: suyos, carriles: carriles(suyos), bloqueos, personas: d.equipo.filter((e) => s.equipo.includes(e.id)).map((e) => e.nombre).join(', '), ...vivo, tipo: tipoDe(s, suyos, vivo, d.equipo, ahora) }
  }
  const lista = sillas.map(completa), sueltas = completa({ id: SIN_SILLA, nombre: tx('Sin puesto'), equipo: [] })
  return { inicio, fin, sillas: sueltas.bloques.length ? [...lista, sueltas] : lista }
}
