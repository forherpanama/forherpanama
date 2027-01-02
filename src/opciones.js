// Qué opciones se ofrecen para un pedido de «Dilo»: quién hace el servicio, dónde, a qué hora de verdad está libre, por cuánto y en qué orden.
// Sin pantalla, para poder probar cada filtro por separado: scripts/prueba-opciones.mjs
import { mejorHora } from './entender.js'
import { buscarNegocios, porCercania } from './buscar.js'
import { enPanama } from './zonas.js'
import { horasLibres, hoyPanamaISO, instantePanama } from './util.js'

const SORPRESAS = ['manicura', 'pedicura', 'masaje', 'limpieza_facial', 'secado', 'peinado', 'exfoliacion']
// Si dijo algo que no quedó claro («arreglarme el pelo»), la sorpresa sale de ahí. Primero los servicios que todavía no le salieron
const sorpresas = (r, vistas) => {
  const todas = r.sugiere.length ? r.sugiere : SORPRESAS, nuevas = todas.filter((k) => !vistas.some((v) => v.endsWith(`-${k}`)))
  return [...(nuevas.length ? nuevas : todas)].sort(() => Math.random() - 0.5).slice(0, 4)
}
// Las promociones de servicios distintos se turnan: si no, el descuento más alto llena toda la lista con el mismo servicio
const turnar = (xs) => { const n = {}; return xs.map((c) => { const k = c.servicios.join(); n[k] = (n[k] ?? -1) + 1; return [n[k], c] }).sort((a, b) => a[0] - b[0]).map(([, c]) => c) }
// Cómo se ordenan las opciones. Sin pedir nada, por cercanía; el precio es lo que se paga, con la promoción ya aplicada
const POR = {
  disponibilidad: (a, b) => b.puntaje - a.puntaje,
  estrellas: (a, b) => (b.prom ?? 0) - (a.prom ?? 0) || porCercania(a, b),
  precio: (a, b) => (a.total - (a.rebaja ?? 0)) - (b.total - (b.rebaja ?? 0)) || porCercania(a, b),
  distancia: porCercania,
}
// Por cercanía se ordenan los salones; a domicilio no hay distancia que comparar. Si salen los dos, se turnan para que ninguno tape al otro
const ordenar = (lista, orden) => {
  const todas = [...lista].sort(POR[orden])
  if (orden !== 'distancia') return todas
  const salon = todas.filter((c) => c.modalidad === 'salon'), casa = todas.filter((c) => c.modalidad !== 'salon')
  return Array.from({ length: Math.max(salon.length, casa.length) }, (_, i) => [salon[i], casa[i]]).flat().filter(Boolean)
}
const descuentoAprox = (p, total) => (p.descuento_tipo === 'porcentaje' ? total * p.valor / 100 : p.descuento_tipo === 'monto' ? Math.min(p.valor, total) : p.descuento_tipo === 'precio_fijo' ? Math.max(0, total - p.valor) : 0)
const TANDA = 8, MUESTRA = 5
const minutosDe = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5))

/**
 * Opciones reales: precio de lista, hora libre según la agenda del negocio y, si se pidió, la promoción validada por el servidor.
 * Con una hora exacta salen solo quienes la tienen libre. Si no la tiene nadie, `cerca` trae la hora más próxima, para decirla en pantalla, y cada opción va con la suya.
 * `fallo`: no se pudo consultar la agenda; no es lo mismo que no haber espacio.
 */
export async function buscarOpciones({ api, datos, ubic, lang, r, evitar = [], mias = [] }) {
  const hoy = hoyPanamaISO(), tope = hoyPanamaISO(27)
  const dias = (r.dias.length ? r.dias : Array.from({ length: r.sorpresa ? 3 : 8 }, (_, i) => hoyPanamaISO(i))).filter((d) => d >= hoy && d <= tope)
  if (!dias.length) return { lejos: true, lista: [] }
  let promos = []
  if (r.oferta) { const { data } = await api.from('promociones').select('*'); promos = (data ?? []).filter((p) => p.tipo !== 'tarjeta_regalo' && p.activa && p.publica) }
  const conjuntos = r.servicios.length ? [r.servicios] : r.oferta ? [...new Set(promos.filter((p) => p.salon_id).flatMap((p) => p.servicios))].map((k) => [k]) : sorpresas(r, evitar).map((k) => [k])
  const cand = []
  for (const servicios of conjuntos) for (const modalidad of r.modalidad ? [r.modalidad] : ['salon', 'domicilio']) {
    for (const x of buscarNegocios({ datos, modalidad, servicio: servicios, ubic, orden: r.orden || 'disponibilidad', habla: r.habla, lang }).completos) {
      const filas = servicios.map((k) => datos.precios.find((p) => p.salon_id === x.salon.id && p.servicio_clave === k))
      cand.push({ ...x, servicios, modalidad, total: filas.reduce((n, p) => n + p.precio_centavos, 0), minutos: filas.reduce((n, p) => n + p.duracion_min, 0) })
    }
  }
  const minimo = cand.length ? Math.min(...cand.map((c) => c.total)) : null
  let quedan = r.presupuesto ? cand.filter((c) => c.total <= r.presupuesto) : cand
  if (cand.length && !quedan.length) return { lista: [], minimo }
  const promoDe = (c) => promos.filter((p) => (!p.salon_id || p.salon_id === c.salon.id) && (!p.servicios.length || p.servicios.some((k) => c.servicios.includes(k))) && (!p.solo_domicilio || c.modalidad === 'domicilio') && c.total >= (p.minimo_centavos ?? 0))
    .sort((a, b) => descuentoAprox(b, c.total) - descuentoAprox(a, c.total))
  // «Mejor oferta» con el servicio ya dicho: entran todas y manda lo que se paga al final, con la promoción aplicada o sin ella
  const final = (c) => c.total - (c.rebaja ?? 0), porPrecio = r.oferta && r.servicios.length > 0
  if (porPrecio) quedan = quedan.map((c) => ({ ...c, promos: promoDe(c) })).sort((a, b) => (a.total - (a.promos[0] ? descuentoAprox(a.promos[0], a.total) : 0)) - (b.total - (b.promos[0] ? descuentoAprox(b.promos[0], b.total) : 0)))
  else if (r.oferta) quedan = turnar(quedan.map((c) => ({ ...c, promos: promoDe(c) })).filter((c) => c.promos.length).sort((a, b) => descuentoAprox(b.promos[0], b.total) / b.total - descuentoAprox(a.promos[0], a.total) / a.total))
  else if (r.sorpresa) quedan = quedan.filter((c) => !evitar.includes(`${c.salon.id}-${c.servicios}`)).sort((a, b) => (b.prom ?? 4) - (a.prom ?? 4) + (Math.random() - 0.5))
  else quedan = ordenar(quedan, r.orden || 'distancia')
  let fallo = false
  const vistas = new Map()
  const ocupadas = (c, dia) => {
    const k = `${c.salon.id}|${c.servicios}|${dia}|${c.modalidad}`
    if (!vistas.has(k)) vistas.set(k, api.rpc('horas_tomadas', { p_salon: c.salon.id, p_dia: dia, p_servicios: c.servicios, ...(c.modalidad === 'domicilio' && !ubic.aprox && enPanama(ubic) && { p_lat: ubic.lat, p_lng: ubic.lng }) }))
    return vistas.get(k)
  }
  const opcion = async (c, cerca) => {
    // Primero los días en que la promoción vale; si no hay ninguno, el precio de lista
    for (const intentos of porPrecio ? [c.promos, [null]] : [c.promos ?? [null]]) {
      let consultas = 0, mejor = null
      if (intentos.length) for (const dia of dias) {
        if (!mejorHora(horasLibres(c.salon, c.minutos, dia, mias, false), r, cerca)) continue
        if (++consultas > (intentos[0] ? 3 : TANDA)) break
        const { data, error } = await ocupadas(c, dia)
        if (error) { fallo = true; return null }
        const libres = horasLibres(c.salon, c.minutos, dia, [...(data ?? []), ...mias], false)
        for (const promo of intentos) {
          const dentro = promo?.hora_desde ? libres.filter((h) => h >= promo.hora_desde.slice(0, 5) && h < promo.hora_hasta.slice(0, 5)) : libres
          const hora = mejorHora(dentro, r, cerca); if (!hora) continue
          if (!promo) {
            if (!cerca) return { ...c, dia, hora }
            const lejos = Math.abs(minutosDe(hora) - minutosDe(r.hora))
            if (!mejor || lejos < mejor.lejos) mejor = { ...c, dia, hora, lejos }
            continue
          }
          const v = await api.rpc('validar_codigo', { p_codigo: promo.codigo, p_salon: c.salon.id, p_servicios: c.servicios, p_inicio: instantePanama(dia, hora).toISOString(), p_modalidad: c.modalidad })
          if (v.data?.valido && v.data.descuento_centavos > 0) return { ...c, dia, hora, ...(cerca && { lejos: Math.abs(minutosDe(hora) - minutosDe(r.hora)) }), promo: v.data, rebaja: v.data.descuento_centavos, relampago: promo.tipo === 'oferta_relampago' }
        }
      }
      if (mejor) return mejor
    }
    return null
  }
  // De ocho en ocho, hasta juntar las que se muestran: así no se dice «nadie» cuando sí hay alguien más abajo.
  // Si manda la hora, hay que mirarlas todas antes de ordenar
  const revisar = async (cerca) => {
    const hayHora = quedan.filter((c) => dias.some((d) => mejorHora(horasLibres(c.salon, c.minutos, d, mias, false), r, cerca))), xs = []
    for (let i = 0; i < hayHora.length && (xs.length < (r.sorpresa ? 1 : MUESTRA) || cerca || r.pronto || r.orden === 'disponibilidad'); i += TANDA) xs.push(...(await Promise.all(hayHora.slice(i, i + TANDA).map((c) => opcion(c, cerca)))).filter(Boolean))
    return xs
  }
  let buenas = await revisar(false)
  const cerca = !buenas.length && !!r.hora && !fallo
  if (cerca) buenas = await revisar(true)
  const antes = (a, b) => `${a.dia}${a.hora}`.localeCompare(`${b.dia}${b.hora}`)
  if (r.orden === 'disponibilidad' && !r.pronto && !r.oferta && !r.sorpresa) buenas.sort(antes)
  else if (r.elegido) buenas = ordenar(buenas, r.orden)
  else if (porPrecio) buenas.sort((a, b) => final(a) - final(b))
  else if (r.oferta) buenas = turnar(buenas.sort((a, b) => b.rebaja / b.total - a.rebaja / a.total))
  else if (r.pronto) buenas.sort(antes)
  else if (cerca && !r.orden) buenas.sort((a, b) => a.lejos - b.lejos)
  return { lista: buenas.slice(0, r.sorpresa ? 1 : MUESTRA), minimo, cerca: cerca && buenas.length ? [...buenas].sort((a, b) => a.lejos - b.lejos)[0].hora : '', fallo: fallo && !buenas.length }
}
