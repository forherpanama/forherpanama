// Eventos especiales: tipos, roles sugeridos, cálculo de precios y cronograma. Lo usan la app, el panel y For Her Pro.
export const TIPOS = ['boda', 'quince', 'comunion', 'graduacion', 'cumpleanos', 'grupo', 'otro']
// Al elegir el tipo de evento se propone este grupo; la clienta lo cambia como quiera
export const SUGERIDOS = {
  boda: [['novia', 1, ['peinado', 'maquillaje']], ['mama', 1, ['peinado', 'maquillaje']], ['dama', 4, ['maquillaje']]],
  quince: [['quinceanera', 1, ['peinado', 'maquillaje']], ['mama', 1, ['peinado', 'maquillaje']], ['dama', 2, ['peinado']]],
  comunion: [['nina', 1, ['peinado']], ['mama', 1, ['peinado', 'maquillaje']]],
  graduacion: [['graduada', 1, ['peinado', 'maquillaje']]],
  cumpleanos: [['cumpleanera', 1, ['peinado', 'maquillaje']], ['invitada', 3, ['manicura']]],
  grupo: [['invitada', 4, ['manicura']]],
  otro: [['invitada', 1, []]],
}
export const ROLES = {
  boda: ['novia', 'mama', 'dama', 'madrina', 'familiar', 'invitada'], quince: ['quinceanera', 'mama', 'dama', 'madrina', 'familiar', 'invitada'],
  comunion: ['nina', 'mama', 'madrina', 'familiar', 'invitada'], graduacion: ['graduada', 'mama', 'familiar', 'invitada'],
  cumpleanos: ['cumpleanera', 'mama', 'familiar', 'invitada'], grupo: ['invitada', 'familiar'], otro: ['invitada', 'mama', 'familiar'],
}
const PRINCIPALES = ['novia', 'quinceanera', 'nina', 'graduada', 'cumpleanera']
export const esPrincipal = (rol) => PRINCIPALES.includes(rol)
export const MAX_NEGOCIOS = 5
export const ANTES = 15 // minutos de holgura: todas listas un poco antes de la hora

export const totalPersonas = (grupos) => grupos.reduce((n, g) => n + (Number(g.cantidad) || 0), 0)
export const serviciosPedidos = (grupos) => [...new Set(grupos.flatMap((g) => g.servicios))]
export const min = (hhmm) => { const [h, m] = String(hhmm).split(':').map(Number); return h * 60 + m }
export const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

// Precio de lista de un grupo en un negocio. precios: filas de servicios_salon de ese negocio
export function precioGrupo(g, precios) {
  return g.cantidad * g.servicios.reduce((n, k) => n + (precios.find((p) => p.servicio_clave === k)?.precio_centavos ?? 0), 0)
}
export const estimado = (grupos, precios) => grupos.reduce((n, g) => n + precioGrupo(g, precios), 0)

const duracion = (g, precios) => g.servicios.reduce((n, k) => { const p = precios.find((x) => x.servicio_clave === k); return n + (p ? p.duracion_min + (p.preparacion_min ?? 0) : 60) }, 0)

// Reparte a las personas entre las estilistas y calcula a qué hora empezar para que todas estén listas a tiempo.
// La persona principal va de última: es quien más debe durar arreglada.
export function cronograma({ grupos, precios, estilistas = 1, hora, domicilio }) {
  const orden = [...grupos.filter((g) => !esPrincipal(g.rol)), ...grupos.filter((g) => esPrincipal(g.rol))]
  const sillas = Array(Math.max(1, estilistas)).fill(0)
  const turnos = []
  for (const g of orden) {
    const d = duracion(g, precios)
    for (let i = 1; i <= g.cantidad; i++) {
      const s = sillas.indexOf(Math.min(...sillas))
      turnos.push({ de: sillas[s], rol: g.rol, i, servicios: g.servicios, solo: g.cantidad === 1 })
      sillas[s] += d
    }
  }
  const largo = Math.max(...sillas)
  const inicio = Math.floor((min(hora) - ANTES - largo) / 5) * 5
  if (inicio < 0) return { inicio: null, pasos: [], minutos: largo }
  // Mismo rol, misma hora y mismos servicios: un solo renglón («Damas 1 a 3»)
  const filas = []
  for (const x of turnos.sort((a, b) => a.de - b.de)) {
    const u = filas.find((f) => f.t === x.de && f.rol === x.rol && f.servicios.join() === x.servicios.join())
    if (u) u.a = Math.max(u.a, x.i), u.de = Math.min(u.de, x.i)
    else filas.push({ t: x.de, que: 'turno', rol: x.rol, de: x.solo ? 0 : x.i, a: x.solo ? 0 : x.i, servicios: x.servicios })
  }
  const pasos = filas.map(({ t, ...f }) => ({ hora: hhmm(inicio + t), ...f }))
  if (domicilio) pasos.unshift({ hora: hhmm(Math.max(0, inicio - ANTES)), que: 'llegada' })
  pasos.push({ hora: hhmm(min(hora)), que: 'listas' })
  return { inicio: hhmm(inicio), pasos, minutos: largo }
}
// Cuántas estilistas hacen falta para no empezar antes de las 5:00 ni pasar de 5 horas
export function equipoSugerido(datos) {
  for (let n = 1; n <= 30; n++) { const c = cronograma({ ...datos, estilistas: n }); if (c.inicio && min(c.inicio) >= 300 && c.minutos <= 300) return n }
  return Math.min(30, totalPersonas(datos.grupos))
}
export const paraWhatsApp = (tel) => String(tel ?? '').replace(/\D/g, '').replace(/^(?=\d{8}$)/, '507')
