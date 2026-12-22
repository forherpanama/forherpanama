import { distanciaKm, promedio } from './util.js'

const POR = {
  disponibilidad: (a, b) => b.puntaje - a.puntaje,
  estrellas: (a, b) => (b.prom ?? 0) - (a.prom ?? 0) || a.distancia - b.distancia,
  precio: (a, b) => a.precioDesde - b.precioDesde,
  distancia: (a, b) => a.distancia - b.distancia,
}

// Negocios para los servicios elegidos.
// completos: ofrecen todos. parciales: ofrecen al menos uno, primero los que cubren más.
export function buscarNegocios({ datos, modalidad, servicio = [], ubic, orden = 'disponibilidad', habla = '', lang = 'es' }) {
  const completos = [], parciales = []
  for (const s of datos.salones) {
    if (!s.activo || !s.verificado) continue
    if (habla && !(s.idiomas ?? ['es']).includes(habla)) continue
    if (modalidad === 'salon' && !s.ofrece_salon) continue
    if (modalidad === 'domicilio' && !s.ofrece_domicilio) continue
    const ofrecidos = datos.precios.filter((p) => p.salon_id === s.id && (!servicio.length || servicio.includes(p.servicio_clave)))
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
