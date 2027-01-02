// Antes de compilar: cada filtro de «Dilo» por separado, en salones y en profesionales independientes. Sin navegador ni base de datos.
//   node scripts/prueba-opciones.mjs            (con --detalle muestra una línea por escenario)
// Cada escenario se repite 5 veces con negocios, horarios, precios, distancias y citas distintos. Lo que ofrece la app se
// compara con un cálculo aparte, hecho aquí desde los datos: ni sobra una opción que no cumple, ni falta una que sí.
import { entender } from '../src/entender.js'
import { buscarOpciones } from '../src/opciones.js'
import { buscarNegocios } from '../src/buscar.js'
import { distanciaKm, hoyPanamaISO } from '../src/util.js'

// Reloj fijo, para que el resultado no dependa de la hora en que se compila. RELOJ=2027-03-06T20:00:00Z prueba otro momento
const RELOJ = Date.parse(process.env.RELOJ ?? '2027-01-02T14:00:00Z'); Date.now = () => RELOJ
const HOY = { hoy: hoyPanamaISO(), ahora: new Date(RELOJ - 5 * 36e5).toISOString().slice(11, 16) }
const CORRIDAS = 5, UBIC = { lat: 8.99, lng: -79.52, aprox: false }, SERVICIOS = { corte: 45, manicura: 60, tinte: 120 }
const azar = (semilla) => () => { semilla = (semilla * 1103515245 + 12345) % 2147483648; return semilla / 2147483648 } // siempre los mismos casos
const hm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`, mn = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5))
const instante = (dia, h) => new Date(`${dia}T${h}:00-05:00`)

// Un barrio inventado: 14 salones y 14 independientes, cada uno con su horario, y citas que ocupan parte del día
function mundo(semilla, { abre, lleno = 0.25 } = {}) {
  const z = azar(semilla + 7), de = (xs) => xs[Math.floor(z() * xs.length)], salones = [], precios = [], resenas = []
  for (let id = 1; id <= 28; id++) {
    const casa = id > 14
    salones.push({ id, nombre: `N${id}`, activo: true, verificado: true, tipo: casa ? 'independiente' : 'salon', ofrece_salon: !casa, ofrece_domicilio: casa, radio_km: 15, lat: UBIC.lat + (z() - 0.5) / 6, lng: UBIC.lng + (z() - 0.5) / 6,
      idiomas: z() < 0.4 ? ['es', 'en'] : ['es'], hora_apertura: `${abre ?? de(['07:00', '08:00', '09:00', '10:00', '11:00'])}:00`, hora_cierre: `${de(['17:00', '18:00', '19:00', '21:00'])}:00` })
    for (const k of Object.keys(SERVICIOS)) if (z() < 0.85) precios.push({ salon_id: id, servicio_clave: k, precio_centavos: 1500 + Math.floor(z() * 40) * 100, duracion_min: SERVICIOS[k], en_salon: !casa, a_domicilio: casa })
    for (let n = Math.floor(z() * 4); n > 0; n--) resenas.push({ salon_id: id, estrellas: 1 + Math.floor(z() * 5) })
  }
  const ocupado = new Map() // «negocio|día» → citas
  const citas = (id, dia) => { const k = `${id}|${dia}`; if (!ocupado.has(k)) { const y = azar(semilla * 31 + id * 977 + Number(dia.slice(8)) * 13); ocupado.set(k, Array.from({ length: 28 }, (_, i) => 420 + i * 30).filter(() => y() < lleno).map((m) => ({ inicio: instante(dia, hm(m)).toISOString(), fin: instante(dia, hm(m + 30)).toISOString(), propia: false, exacto: false }))) } return ocupado.get(k) }
  const promos = salones.filter(() => z() < 0.3).map((s) => ({ id: s.id, salon_id: s.id, codigo: `P${s.id}`, tipo: 'descuento', activa: true, publica: true, servicios: [], descuento_tipo: 'porcentaje', valor: 10 + Math.floor(z() * 4) * 10 }))
  const api = {
    from: () => ({ select: async () => ({ data: promos }) }),
    rpc: async (f, p) => (f === 'horas_tomadas' ? { data: citas(p.p_salon, p.p_dia) }
      : { data: (() => { const x = promos.find((q) => q.codigo === p.p_codigo), total = precios.filter((q) => q.salon_id === p.p_salon && p.p_servicios.includes(q.servicio_clave)).reduce((n, q) => n + q.precio_centavos, 0); return { valido: true, codigo: x.codigo, descuento_centavos: Math.round(total * x.valor / 100) } })() }),
  }
  return { datos: { salones, precios, resenas, servicios: [] }, api, citas, promos }
}
// Las horas libres, contadas aparte: dentro del horario, con tiempo para terminar, sin cruzarse con una cita y todavía por venir
function libres(w, s, servicios, dia, mias = []) {
  const dura = servicios.reduce((n, k) => n + SERVICIOS[k], 0), xs = []
  for (let m = mn(s.hora_apertura); m + dura <= mn(s.hora_cierre); m += 30) {
    const a = instante(dia, hm(m)).getTime(), b = a + dura * 60000
    if (a > Date.now() + 1800000 && ![...w.citas(s.id, dia), ...mias].some((c) => new Date(c.inicio).getTime() < b && a < new Date(c.fin).getTime())) xs.push(hm(m))
  }
  return xs
}
const FRANJAS = { manana: ['05:00', '12:00'], mediodia: ['11:00', '14:00'], tarde: ['12:00', '18:30'], noche: ['18:00', '23:30'] }
const sirve = (r, h) => (r.hora ? h === r.hora : r.desde || r.hasta ? h >= (r.desde || '00:00') && h < (r.hasta || '24:00') : r.franja ? h >= FRANJAS[r.franja][0] && h < FRANJAS[r.franja][1] : true)
const sube = (xs) => xs.every((x, i) => !i || xs[i - 1] <= x + 1e-9)
const prom = (w, id) => { const x = w.datos.resenas.filter((q) => q.salon_id === id); return x.length ? x.reduce((n, q) => n + q.estrellas, 0) / x.length : 0 }

// Lo que tiene que cumplir toda respuesta. Devuelve los fallos
function revisar(w, r, x, { orden, mias = [] } = {}) {
  const mal = [], hoy = hoyPanamaISO(), dias = r.dias.length ? r.dias : Array.from({ length: 8 }, (_, i) => hoyPanamaISO(i)), no = (q) => mal.push(q)
  const precio = (s) => r.servicios.reduce((n, k) => n + w.datos.precios.find((p) => p.salon_id === s.id && p.servicio_clave === k).precio_centavos, 0)
  const pueden = w.datos.salones.filter((s) => r.servicios.every((k) => w.datos.precios.some((p) => p.salon_id === s.id && p.servicio_clave === k))
    && (!r.modalidad || (r.modalidad === 'salon') === (s.tipo === 'salon')) && (s.tipo === 'salon' || distanciaKm(UBIC, s) <= 18) && (!r.habla || s.idiomas.includes(r.habla)) && (!r.presupuesto || precio(s) <= r.presupuesto))
  const cumplen = pueden.filter((s) => dias.some((d) => d >= hoy && libres(w, s, r.servicios, d, mias).some((h) => sirve(r, h))))
  for (const c of x.lista) {
    if (!pueden.includes(c.salon)) no(`${c.salon.nombre} no cumple servicio, lugar, idioma o precio`)
    if (!dias.includes(c.dia)) no(`${c.salon.nombre}: día ${c.dia}, pidió ${dias}`)
    if (!libres(w, c.salon, r.servicios, c.dia, mias).includes(c.hora)) no(`${c.salon.nombre}: ${c.hora} no está libre`)
    if (!x.cerca && !sirve(r, c.hora)) no(`${c.salon.nombre}: ${c.hora} no es lo que pidió y no se avisa`)
    if (x.cerca) { const d = (h) => Math.abs(mn(h) - mn(r.hora)), mejor = Math.min(...dias.flatMap((q) => libres(w, c.salon, r.servicios, q, mias)).map(d)); if (d(c.hora) !== mejor) no(`${c.salon.nombre}: ${c.hora} no es su hora más cercana`) }
    if ((c.distancia == null) !== (c.salon.tipo === 'independiente')) no(`${c.salon.nombre}: la distancia es solo de salones`)
    if (c.distancia != null && Math.abs(c.distancia - distanciaKm(UBIC, c.salon)) > 1e-9) no(`${c.salon.nombre}: distancia distinta`)
  }
  if (x.cerca && cumplen.length) no(`avisa que no hay a esa hora y sí hay: ${cumplen.map((s) => s.nombre)}`)
  if (x.cerca) { const d = (h) => Math.abs(mn(h) - mn(r.hora)), todas = pueden.flatMap((s) => dias.flatMap((q) => libres(w, s, r.servicios, q, mias))); if (d(x.cerca) !== Math.min(...todas.map(d))) no(`la más cercana no es ${x.cerca}`) }
  if (!x.cerca && x.lista.length !== Math.min(5, cumplen.length)) no(`muestra ${x.lista.length} y cumplen ${cumplen.length}`)
  if (!x.lista.length && r.hora && pueden.some((s) => dias.some((d) => libres(w, s, r.servicios, d, mias).length))) no('no ofrece nada y había otras horas ese día')
  const l = x.lista, mejores = (f) => { const v = cumplen.map(f).sort((a, b) => a - b).slice(0, 5), y = l.map((c) => f(c.salon)); return JSON.stringify(v) === JSON.stringify(y) }
  if (!x.cerca && orden === 'distancia' && r.modalidad === 'salon' && !mejores((s) => distanciaKm(UBIC, s))) no('no son las más cercanas, en orden')
  if (!x.cerca && orden === 'precio' && !mejores(precio)) no('no son las de menor precio, en orden')
  if (!x.cerca && orden === 'estrellas' && !mejores((s) => -prom(w, s.id))) no('no son las mejor calificadas, en orden')
  if (orden === 'hora') { const primera = (s) => dias.flatMap((d) => libres(w, s, r.servicios, d, mias).filter((h) => sirve(r, h)).map((h) => d + h))[0]; if (JSON.stringify(cumplen.map(primera).sort().slice(0, 5)) !== JSON.stringify(l.map((c) => c.dia + c.hora))) no('no son las horas más próximas, en orden') }
  if (orden === 'oferta' && !sube(l.map((c) => c.total - (c.rebaja ?? 0)))) no('la oferta no va de menor a mayor precio')
  return mal
}

const DIAS = ['mañana', 'pasado mañana', 'el lunes', 'el martes', 'el sábado'], HORAS = ['8 de la mañana', '9 de la mañana', '11 de la mañana', '2 de la tarde', '4:30 de la tarde']
const i5 = (xs) => (i) => xs[i % xs.length]
// [escenario, frase de cada corrida, opciones]
const ESCENARIOS = [
  ['Hora exacta', (i) => `corte ${i5(DIAS)(i)} a las ${HORAS[i]}`, { orden: 'distancia' }],
  ['Hora exacta sin decir «a las»', (i) => `corte ${i5(DIAS)(i)} ${HORAS[i]}`, { orden: 'distancia' }],
  ['Cerrado a esa hora: avisa y da la más cercana', (i) => `corte ${i5(DIAS)(i)} a las 8 de la mañana`, { abre: '10:00', cerca: true }],
  ['Sin espacio a esa hora: avisa y da la más cercana', (i) => `corte ${i5(DIAS)(i)} a las 3 de la tarde`, { lleno: 0.9 }],
  ['Todo lleno: no inventa opciones', (i) => `corte ${i5(DIAS)(i)} a las 3 de la tarde`, { lleno: 1, vacia: true }],
  ['Rango: entre dos horas', (i) => `corte ${i5(DIAS)(i)} entre las ${i5([2, 3, 1, 2, 4])(i)} y las ${i5([4, 5, 3, 6, 6])(i)}`, { orden: 'distancia' }],
  ['Rango: después de', (i) => `manicure ${i5(DIAS)(i)} después de las ${i5([5, 4, 3, 2, 6])(i)}`, { orden: 'distancia' }],
  ['Rango: antes de', (i) => `manicure ${i5(DIAS)(i)} antes de las ${i5([9, 10, 11, 12, 10])(i)}`, { orden: 'distancia' }],
  ['Parte del día', (i) => `corte ${i5(DIAS)(i)} ${i5(['en la mañana', 'al mediodía', 'en la tarde', 'en la noche', 'temprano'])(i)}`, { orden: 'distancia' }],
  ['Día', (i) => `tinte ${i5(DIAS)(i)}`, { orden: 'distancia' }],
  ['Varios días', (i) => `corte ${i5(['el fin de semana', 'lunes o martes', 'la próxima semana', 'mañana o pasado mañana', 'de lunes a viernes'])(i)} a las ${HORAS[i]}`, { orden: 'distancia' }],
  ['Fecha con número', (i) => `corte el ${Number(hoyPanamaISO(i * 4 + 2).slice(8))} a las ${HORAS[i]}`, { dia: (i) => hoyPanamaISO(i * 4 + 2), orden: 'distancia' }],
  ['Ya tiene otra cita a esa hora', (i) => `corte mañana a las ${HORAS[i]}`, { mias: (r) => [{ inicio: instante(r.dias[0], r.hora).toISOString(), fin: instante(r.dias[0], hm(mn(r.hora) + 30)).toISOString() }], cerca: true }],
  ['Distancia', (i) => `corte ${i5(DIAS)(i)}`, { orden: 'distancia', con: { orden: 'distancia', elegido: true } }],
  ['Precio', (i) => `corte ${i5(DIAS)(i)}`, { orden: 'precio', con: { orden: 'precio', elegido: true } }],
  ['Calificación', (i) => `corte ${i5(DIAS)(i)}`, { orden: 'estrellas', con: { orden: 'estrellas', elegido: true } }],
  ['Disponibilidad', (i) => `corte ${i5(DIAS)(i)} en la tarde`, { orden: 'hora', con: { orden: 'disponibilidad', elegido: true } }],
  ['Lo más pronto', () => 'corte', { orden: 'hora', con: { pronto: true } }],
  ['Mejor oferta', (i) => `corte ${i5(DIAS)(i)}`, { orden: 'oferta', con: { oferta: true } }],
  ['Presupuesto', (i) => `corte ${i5(DIAS)(i)} por menos de $${[22, 25, 30, 35, 40][i]}`, { orden: 'distancia' }],
  ['Idioma', (i) => `corte ${i5(DIAS)(i)}`, { orden: 'distancia', con: { habla: 'en' } }],
  ['Dos servicios', (i) => `corte y manicure ${i5(DIAS)(i)} a las ${HORAS[i]}`, { orden: 'distancia' }],
  ['Combinado: hora, precio y presupuesto', (i) => `corte ${i5(DIAS)(i)} a las ${HORAS[i]} por menos de $40`, { orden: 'precio', con: { orden: 'precio', elegido: true } }],
  ['Combinado: rango, calificación e idioma', (i) => `manicure ${i5(DIAS)(i)} después de las 2 de la tarde`, { orden: 'estrellas', con: { orden: 'estrellas', elegido: true, habla: 'en' } }],
]
let bien = 0
const mal = [], tabla = []
for (const [nombre, frase, o] of ESCENARIOS) for (const [lugar, modalidad] of [['salones', 'salon'], ['independientes', 'domicilio']]) {
  let pasan = 0
  for (let i = 0; i < CORRIDAS; i++) {
    const f = `${frase(i)} ${modalidad === 'salon' ? 'en un salón' : 'a domicilio'}`, r = { ...entender(f, HOY), ...o.con }, w = mundo(ESCENARIOS.findIndex((x) => x[0] === nombre) * 100 + i + (modalidad === 'salon' ? 0 : 50), o), mias = o.mias?.(r) ?? []
    const x = await buscarOpciones({ api: w.api, datos: w.datos, ubic: UBIC, lang: 'es', r, mias })
    const fallos = [...(r.modalidad !== modalidad || !r.servicios.length ? ['no entendió el lugar o el servicio'] : []), ...(o.dia && r.dias.join() !== o.dia(i) ? [`entendió ${r.dias}, era ${o.dia(i)}`] : []),
      ...(o.cerca && !x.cerca ? ['tenía que avisar la hora más cercana'] : []), ...(o.vacia && x.lista.length ? ['ofreció una hora ocupada'] : []), ...revisar(w, r, x, { ...o, mias })]
    if (fallos.length) mal.push(`${nombre}, ${lugar}, corrida ${i + 1} («${f}»): ${fallos.slice(0, 3).join('; ')}`); else { bien++; pasan++ }
  }
  tabla.push(`${pasan === CORRIDAS ? '✓' : '✗'} ${nombre} · ${lugar}: ${pasan}/${CORRIDAS}`)
}
const igual = (que, sale, espera) => { if (JSON.stringify(sale) === JSON.stringify(espera)) bien++; else mal.push(`${que}: salió ${JSON.stringify(sale)}, se esperaba ${JSON.stringify(espera)}`) }
// La agenda no responde: se dice eso, no «nadie tiene espacio»
{ const w = mundo(1), x = await buscarOpciones({ api: { rpc: async () => ({ error: true }) }, datos: w.datos, ubic: UBIC, lang: 'es', r: entender('corte mañana a las 9 de la mañana en un salón', HOY) }); igual('Sin conexión', [x.fallo, x.lista.length, x.cerca], [true, 0, '']) }
// La otra lista (elegir salón o profesional): el orden elegido se respeta en los tres idiomas
for (const lang of ['es', 'en', 'pt']) for (const [modalidad, ordenes] of [['salon', { distancia: (c) => c.distancia, precio: (c) => c.precioDesde, estrellas: (c) => -(c.prom ?? 0) }], ['domicilio', { precio: (c) => c.precioDesde, estrellas: (c) => -(c.prom ?? 0) }]])
  for (const [orden, f] of Object.entries(ordenes)) for (let i = 0; i < CORRIDAS; i++) igual(`Lista general, ${modalidad}, ${orden}, ${lang}`, sube(buscarNegocios({ datos: mundo(900 + i).datos, modalidad, servicio: ['corte'], ubic: UBIC, orden, lang }).completos.map(f)), true)

if (process.argv.includes('--detalle')) console.log(tabla.join('\n'))
if (mal.length) { console.error(`«Dilo», filtros: ${mal.length} de ${mal.length + bien} fallan\n${mal.slice(0, 30).join('\n')}`); process.exit(1) }
console.log(`«Dilo», filtros: ${bien} corridas de ${ESCENARIOS.length} escenarios, en salones y en independientes`)
