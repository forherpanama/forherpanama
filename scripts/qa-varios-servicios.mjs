// QA: buscar varios servicios a la vez, con los datos publicados y la misma lógica de la app.
// Uso: AMPLIFY_BACKEND_URL=… AMPLIFY_BACKEND_PUBLISHABLE_KEY=… node scripts/qa-varios-servicios.mjs
import { createClient } from '@aws-amplifygen3/backend-client-js'
import { buscarNegocios } from '../src/buscar.js'

const api = createClient(process.env.AMPLIFY_BACKEND_URL, process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY)
const [s, sv, p, r] = await Promise.all([
  api.from('salones').select('id, nombre, tipo, owner_id'), api.from('servicios').select('*').order('orden'),
  api.from('servicios_salon').select('*').eq('activo', true).eq('revision', 'aprobado'), api.from('resenas').select('salon_id, estrellas'),
])
const datos = { salones: s.data ?? [], precios: p.data ?? [], resenas: r.data ?? [] }
const claves = (sv.data ?? []).map((x) => x.clave)
const LUGARES = { 'Centro': { lat: 8.9936, lng: -79.5197 }, 'Costa del Este': { lat: 9.0095, lng: -79.47 }, 'Juan Díaz': { lat: 9.045, lng: -79.44 } }
let bien = 0, mal = 0
const ok = (c, txt) => { if (c) bien++; else { mal++; console.log('✗', txt) } }
const combos = (xs, k) => (k === 0 ? [[]] : xs.flatMap((x, i) => combos(xs.slice(i + 1), k - 1).map((c) => [x, ...c])))

ok(datos.salones.length >= 20, 'hay negocios de prueba'); ok(claves.length >= 15, 'hay servicios')

// 1. El caso reportado: corte + secado + maquillaje + manicura
const caso = ['corte', 'secado', 'maquillaje', 'manicura']
for (const [lugar, ubic] of Object.entries(LUGARES)) for (const modalidad of ['salon', 'domicilio']) {
  const b = buscarNegocios({ datos, modalidad, servicio: caso, ubic })
  console.log(`${lugar} · ${modalidad}: con los 4 → ${b.completos.map((x) => x.salon.nombre).join(', ') || 'nadie'} | parciales → ${b.parciales.slice(0, 3).map((x) => `${x.salon.nombre} (falta ${x.faltan.join('+')})`).join(', ') || 'nadie'}`)
}

// 2. Todas las combinaciones de 1 a 4 servicios, en salón y a domicilio
for (const modalidad of ['salon', 'domicilio']) for (const k of [1, 2, 3, 4]) {
  let total = 0, conTodo = 0, soloParte = 0, vacia = 0, salvada = 0
  for (const c of combos(claves, k)) {
    total++
    const ubic = LUGARES['Centro']
    const { completos, parciales } = buscarNegocios({ datos, modalidad, servicio: c, ubic })
    if (completos.length) conTodo++
    else {
      if (parciales.length) soloParte++; else vacia++
      if (buscarNegocios({ datos, modalidad: modalidad === 'salon' ? 'domicilio' : 'salon', servicio: c, ubic }).completos.length) salvada++
    }
    const precio = (it, k2) => datos.precios.find((x) => x.salon_id === it.salon.id && x.servicio_clave === k2)?.precio_centavos
    if (completos.some((it) => c.some((x) => precio(it, x) == null) || it.precioDesde !== c.reduce((n, x) => n + precio(it, x), 0))) ok(false, `completo mal calculado: ${c}`)
    if (parciales.some((it) => !it.faltan.length || it.faltan.some((x) => precio(it, x) != null) || it.precioDesde !== c.filter((x) => !it.faltan.includes(x)).reduce((n, x) => n + precio(it, x), 0))) ok(false, `parcial mal calculado: ${c}`)
    if (parciales.some((it, i) => i && it.faltan.length < parciales[i - 1].faltan.length)) ok(false, `parciales mal ordenados: ${c}`)
  }
  const pc = (n) => `${((n / total) * 100).toFixed(1)} %`
  console.log(`${modalidad} · ${k} servicio(s): ${total} combinaciones | alguien con todo ${pc(conTodo)} | solo parciales ${pc(soloParte)} | sin nadie ${pc(vacia)} | resuelto en la otra modalidad ${salvada}`)
  ok(true, 'combinaciones revisadas'); ok(vacia === 0, `${modalidad}: ${vacia} combinaciones de ${k} sin ninguna opción`)
}
console.log(`\nResultado: ${bien} correctas, ${mal} fallidas`)
process.exit(mal ? 1 : 0)
