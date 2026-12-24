import { distanciaKm, promedio } from './util.js'

const POR = {
  disponibilidad: (a, b) => b.puntaje - a.puntaje,
  estrellas: (a, b) => (b.prom ?? 0) - (a.prom ?? 0) || a.distancia - b.distancia,
  precio: (a, b) => a.precioDesde - b.precioDesde,
  distancia: (a, b) => a.distancia - b.distancia,
}

// Un servicio cuenta solo si el negocio lo ofrece en esa modalidad (cada servicio marca «en salón», «a domicilio» o ambas)
export const ofreceEn = (p, modalidad) => (modalidad === 'domicilio' ? p.a_domicilio : p.en_salon)
// Dónde sería la cita: lo que pidió la clienta, o lo único que ofrece el negocio
export const modoDe = (s, modalidad) => (modalidad === 'domicilio' ? (s?.ofrece_domicilio ? 'domicilio' : 'salon') : s?.ofrece_salon ? 'salon' : 'domicilio')

// Negocios para los servicios elegidos.
// completos: ofrecen todos. parciales: ofrecen al menos uno, primero los que cubren más.
export function buscarNegocios({ datos, modalidad, servicio = [], ubic, orden = 'disponibilidad', habla = '', lang = 'es' }) {
  const pide = [].concat(habla).filter(Boolean)
  const completos = [], parciales = []
  for (const s of datos.salones) {
    if (!s.activo || !s.verificado) continue
    if (pide.length && !(s.idiomas ?? ['es']).some((i) => pide.includes(i))) continue   // basta con que hable uno de los marcados
    if (modalidad === 'salon' && !s.ofrece_salon) continue
    if (modalidad === 'domicilio' && !s.ofrece_domicilio) continue
    const ofrecidos = datos.precios.filter((p) => p.salon_id === s.id && ofreceEn(p, modalidad) && (!servicio.length || servicio.includes(p.servicio_clave)))
    if (!ofrecidos.length) continue
    const d = distanciaKm(ubic, s)
    if (modalidad === 'domicilio' && d > Number(s.radio_km) + 3) continue
    const faltan = servicio.filter((c) => !ofrecidos.some((p) => p.servicio_clave === c))
    const precioDesde = servicio.length > 1
      ? ofrecidos.reduce((n, p) => n + p.precio_centavos, 0)
      : Math.min(...ofrecidos.map((p) => p.precio_centavos))
    const rs = datos.resenas.filter((r) => r.salon_id === s.id)
    const prom = promedio(rs)
    // Disponibilidad: 0,5 cercanía + 0,3 calificación + 0,2 horario (todas abren hoy en la demo)
    const puntaje = 0.5 * (1 - Math.min(d, 15) / 15) + 0.3 * ((prom ?? 4) / 5) + 0.2
    ;(faltan.length ? parciales : completos).push({ salon: s, distancia: d, precioDesde, prom, nRes: rs.length, puntaje, faltan })
  }
  // Con la app en inglés o portugués, primero quienes hablan ese idioma
  const suyo = (x) => (lang === 'es' || (x.salon.idiomas ?? []).includes(lang) ? 0 : 1)
  completos.sort((a, b) => suyo(a) - suyo(b) || POR[orden](a, b))
  parciales.sort((a, b) => a.faltan.length - b.faltan.length || suyo(a) - suyo(b) || POR[orden](a, b))
  return { completos, parciales }
}

// Nadie tiene todo: cómo repartir los servicios en las menos citas posibles, mezclando salones y profesionales.
// Con `solo`, sin salir de la modalidad que eligió. Devuelve hasta `max` planes; cada parte dice cuántas opciones hay en salón y a domicilio. Lo que nadie ofrece queda en `sinNadie`
export function repartir({ datos, servicio, ubic, habla = '', lang = 'es', modalidad = 'salon', solo = false, max = 3 }) {
  const cubre = [] // lo que puede hacer cada negocio, en cada modalidad
  for (const m of solo ? [modalidad] : ['salon', 'domicilio']) {
    const { completos, parciales } = buscarNegocios({ datos, modalidad: m, servicio, ubic, habla, lang })
    for (const x of [...completos, ...parciales]) cubre.push({ m, id: x.salon.id, tiene: servicio.filter((c) => !x.faltan.includes(c)) })
  }
  const sinNadie = servicio.filter((c) => !cubre.some((x) => x.tiene.includes(c)))
  const pedir = servicio.filter((c) => !sinNadie.includes(c))
  const cuenta = (g) => { const en = (m) => new Set(cubre.filter((x) => x.m === m && g.every((c) => x.tiene.includes(c))).map((x) => x.id)).size; return { servicios: g, salon: en('salon'), domicilio: en('domicilio') } }
  const clave = (g) => [...g].sort().join()
  // Partir por el grupo más grande que alguien cubra y seguir con el resto
  const seguir = (resto) => {
    if (!resto.length) return [[]]
    const grupos = new Map()
    for (const x of cubre) { const g = resto.filter((c) => x.tiene.includes(c)); if (g.length) { const k = clave(g), v = grupos.get(k) ?? { g, afin: false }; v.afin ||= x.m === modalidad; grupos.set(k, v) } }
    const orden = [...grupos.values()].sort((a, b) => b.g.length - a.g.length || Number(b.afin) - Number(a.afin)).slice(0, 6)
    return orden.flatMap(({ g }) => seguir(resto.filter((c) => !g.includes(c))).map((r) => [g, ...r]))
  }
  const vistos = new Set(), planes = []
  for (const p of seguir(pedir).sort((a, b) => a.length - b.length || b[0].length - a[0].length)) {
    const k = p.map(clave).sort().join('|'); if (!p.length || vistos.has(k)) continue
    vistos.add(k); planes.push(p.map(cuenta))
  }
  return { sinNadie, planes: planes.filter((p) => p.length === planes[0].length).slice(0, max) }
}

export const sinTildes = (x) => String(x ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

// Búsqueda por nombre del negocio o de alguien de su equipo, en las dos modalidades y a cualquier distancia.
// aparte: por qué no saldría en la lista normal ('modalidad' | 'lejos' | '')
export function buscarPorNombre({ datos, texto, modalidad, servicio = [], ubic }) {
  const palabras = sinTildes(texto).trim().split(/\s+/).filter(Boolean)
  if (palabras.join('').length < 2) return []
  const coincide = (x) => { const partes = sinTildes(x).split(/[^a-z0-9]+/); return palabras.every((p) => partes.some((y) => y.startsWith(p))) }
  const salida = []
  for (const s of datos.salones) {
    if (!s.activo || !s.verificado) continue
    const persona = coincide(s.nombre) ? null : datos.equipo.find((e) => e.salon_id === s.id && coincide(e.nombre))
    if (!persona && !coincide(s.nombre)) continue
    // Si solo atiende en la otra modalidad, se muestra lo que ofrece allí
    const precios = datos.precios.filter((p) => p.salon_id === s.id && ofreceEn(p, modoDe(s, modalidad)))
    if (!precios.length) continue
    const suyos = precios.filter((p) => servicio.includes(p.servicio_clave))
    const rs = datos.resenas.filter((r) => r.salon_id === s.id), distancia = distanciaKm(ubic, s)
    const aqui = modalidad === 'salon' ? s.ofrece_salon : s.ofrece_domicilio
    salida.push({
      salon: s, distancia, prom: promedio(rs), nRes: rs.length, persona: persona?.nombre ?? '',
      precioDesde: suyos.length > 1 ? suyos.reduce((n, p) => n + p.precio_centavos, 0) : Math.min(...(suyos.length ? suyos : precios).map((p) => p.precio_centavos)),
      faltan: servicio.filter((c) => !precios.some((p) => p.servicio_clave === c)),
      aparte: !aqui ? 'modalidad' : modalidad === 'domicilio' && distancia > Number(s.radio_km) + 3 ? 'lejos' : '',
    })
  }
  return salida.sort((a, b) => Boolean(a.persona) - Boolean(b.persona) || Boolean(a.aparte) - Boolean(b.aparte) || a.distancia - b.distancia)
}
