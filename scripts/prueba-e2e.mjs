// Prueba de punta a punta de For Her contra el ambiente local o el de PREVIEW (nunca producción).
// Crea 5 usuarias de prueba (correos @example.com, nombres con "(prueba)") y recorre:
// registro, inicio de sesión, reservas en salón y a domicilio, horario ocupado,
// reglas de seguridad (RLS), panel del salón, pago, cancelación, reseñas de 5 estrellas
// y reporte de valor.
//
// Uso: npm run pruebas (todo local). Contra la vista previa:
//   export SITIO_URL=https://preview-... AMPLIFY_BACKEND_URL=... AMPLIFY_BACKEND_PUBLISHABLE_KEY=...
//   PRUEBA_PASSWORD="$(openssl rand -base64 18)" node scripts/prueba-e2e.mjs
import { PUBLICO } from '../src/negocio.js'
import { createClient } from '@aws-amplifygen3/backend-client-js'
import { consultar, exigirAmbienteDePrueba } from './pruebas/entorno.mjs'

const URL = process.env.AMPLIFY_BACKEND_URL
const KEY = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY
const PASS = process.env.PRUEBA_PASSWORD
if (!URL || !KEY || !PASS) throw new Error('Faltan AMPLIFY_BACKEND_URL, AMPLIFY_BACKEND_PUBLISHABLE_KEY o PRUEBA_PASSWORD')
await exigirAmbienteDePrueba({ backend: URL, sitio: process.env.SITIO_URL })

let ok = 0, fallas = 0
const check = (nombre, cond, extra = '') => {
  if (cond) { ok++; console.log(`  ✓ ${nombre}`) } else { fallas++; console.log(`  ✗ ${nombre} ${extra}`) }
}
const nuevo = () => createClient(URL, KEY)

const USUARIAS = [
  { clave: 'laura', nombre: 'Laura (prueba)', rol: 'clienta' },
  { clave: 'sofia', nombre: 'Sofía (prueba)', rol: 'clienta' },
  { clave: 'mariana', nombre: 'Mariana (prueba)', rol: 'clienta' },
  { clave: 'duena-salon', nombre: 'Carmen (prueba) · dueña de salón', rol: 'salon' },
  { clave: 'duena-domicilio', nombre: 'Valeria (prueba) · profesional', rol: 'salon' },
]

console.log('\n1 · Registro e inicio de sesión de 5 usuarias')
const u = {}
for (const x of USUARIAS) {
  const email = `prueba-${x.clave}@example.com`
  const c = nuevo()
  let r = await c.auth.signUp.email({ email, password: PASS, name: x.nombre })
  if (r.error?.code?.startsWith('USER_ALREADY_EXISTS')) r = await c.auth.signIn.email({ email, password: PASS })
  check(`${x.nombre}: cuenta lista (${email})`, !r.error, r.error?.message)
  const s = await c.auth.signIn.email({ email, password: PASS })
  check(`${x.nombre}: inicia sesión`, !s.error, s.error?.message)
  const { data } = await c.auth.getSession()
  u[x.clave] = { c, id: data?.session?.user?.id, nombre: x.nombre, email }
}

// Citas que dejó abiertas una corrida interrumpida: ocuparían los horarios de esta
for (const k of ['laura', 'sofia', 'mariana']) for (const e of ['solicitada', 'aceptada']) await u[k].c.from('citas').update({ estado: 'cancelada' }).eq('clienta_id', u[k].id).eq('estado', e)

const anon = nuevo()
const { data: salones } = await anon.from('salones').select(PUBLICO)
const { data: precios } = await anon.from('servicios_salon').select('*')
check('Visitante sin cuenta ve los salones de ejemplo', salones?.length >= 16, `(${salones?.length})`)
const casa = salones.find((s) => s.nombre === 'Casa Lirio')
const valeria = salones.find((s) => s.nombre.startsWith('Valeria Nails'))
const servCasa = precios.find((p) => p.salon_id === casa.id && p.servicio_clave === 'manicura')
  ?? precios.find((p) => p.salon_id === casa.id)
const servVal = precios.find((p) => p.salon_id === valeria.id && p.servicio_clave === 'manicura')
  ?? precios.find((p) => p.salon_id === valeria.id)

console.log('\n2 · El salón y la profesional toman su panel')
for (const [k, s] of [['duena-salon', casa], ['duena-domicilio', valeria]]) {
  const { data: actual } = await u[k].c.from('salones').select('id, owner_id').eq('id', s.id).single()
  if (actual?.owner_id && actual.owner_id !== u[k].id) {
    check(`${s.nombre} ya tenía otra dueña (se usa igual para leer)`, false)
  } else if (!actual?.owner_id) {
    const { data: tomado, error } = await u[k].c.from('salones').update({ owner_id: u[k].id }).eq('id', s.id).is('owner_id', null).select('id')
    check(`${u[k].nombre} administra "${s.nombre}"`, !error && tomado?.length === 1, error?.message ?? 'no se pudo tomar: ¿está encendido tomar_ejemplos?')
  } else check(`${u[k].nombre} ya administraba "${s.nombre}"`, true)
}
const { error: robo } = await u.laura.c.from('salones').update({ owner_id: u.laura.id }).eq('id', casa.id).select('id')
const { data: casaDespues } = await u["duena-salon"].c.from('salones').select('owner_id').eq('id', casa.id).single()
check('Una clienta NO puede quitarle el salón a su dueña', !robo && casaDespues.owner_id === u['duena-salon'].id)

console.log('\n3 · Reservas')
// Mañana 10:00 y 11:00 hora de Panamá, con un minuto aleatorio fijo por corrida para no chocar con corridas anteriores
const manana = new Date(Date.now() + 86400000 - 5 * 3600000).toISOString().slice(0, 10)
const mins = String(Math.floor(Math.random() * 6) * 5).padStart(2, '0')
const aMediodia = (dias) => new Date(`${new Date(Date.now() + dias * 86400000).toISOString().slice(0, 10)}T${10 + Math.floor(Math.random() * 6)}:${String(Math.floor(Math.random() * 12) * 5).padStart(2, '0')}:00-05:00`).toISOString()   // dentro del horario
const t10 = new Date(`${manana}T10:${mins}:00-05:00`).toISOString()
// El registro no pide el celular: sin él la base no crea la cita, y a domicilio tampoco sin una dirección que sirva
const ponCelular = (c, id, telefono = '6000-0000') => c.from('perfiles').upsert({ usuario_id: id, telefono }, { onConflict: 'usuario_id' })
{
  const pide = (mas) => u.mariana.c.from('citas').insert({ salon_id: valeria.id, servicio_clave: servVal.servicio_clave, inicio: new Date(`${manana}T15:${mins}:00-05:00`).toISOString(), modalidad: 'domicilio', metodo_preferido: 'efectivo', clienta_nombre: u.mariana.nombre, ...mas }).select('id')
  const casaBuena = { direccion_servicio: 'Costa del Este, PH de prueba, apto 4B' }
  await ponCelular(u.mariana.c, u.mariana.id, ''); const sinCel = await pide(casaBuena)
  check('Sin celular en la cuenta no se crea la cita', /Falta tu celular/.test(sinCel.error?.message ?? ''), sinCel.error?.message)
  const acepta = []; for (const x of ['123', '265-1234', '5123-4567', '6123-45678', 'seis mil', '+5072651234', '6123-4567', '61234567', '+507 6123-4567', '+573001234567']) if (!(await ponCelular(u.mariana.c, u.mariana.id, x)).error) acepta.push(x)
  check('El celular: 8 números que empiezan con 6, o de otro país con + y su código', acepta.join() === '6123-4567,61234567,+507 6123-4567,+573001234567', acepta.join())
  for (const k of ['laura', 'sofia', 'mariana']) { const { error } = await ponCelular(u[k].c, u[k].id); check(`${u[k].nombre} guarda su celular`, !error, error?.message) }
  for (const [que, d] of [['sin dirección', {}], ['con solo «Panamá»', { direccion_servicio: 'Ciudad de Panamá, Panamá' }]]) { const r = await pide(d); check(`A domicilio ${que} no se crea la cita`, /Falta la dirección/.test(r.error?.message ?? ''), r.error?.message) }
}
const t11 = new Date(`${manana}T11:${mins}:00-05:00`).toISOString()
const t15 = new Date(`${manana}T15:${mins}:00-05:00`).toISOString()

const r1 = await u.laura.c.from('citas').insert({
  salon_id: casa.id, servicio_clave: servCasa.servicio_clave, inicio: t10, modalidad: 'salon',
  metodo_preferido: 'efectivo', clienta_nombre: u.laura.nombre, precio_centavos: 1, estado: 'completada',
}).select().single()
check('Laura reserva en salón', !r1.error, r1.error?.message)
check('El servidor pone el precio real (ignora el que manda el navegador)', r1.data?.precio_centavos === servCasa.precio_centavos, `${r1.data?.precio_centavos}`)
check('La cita nace como "solicitada"', r1.data?.estado === 'solicitada')

const sinPago = await u.sofia.c.from('citas').insert({ salon_id: casa.id, servicio_clave: servCasa.servicio_clave, inicio: t11, clienta_nombre: u.sofia.nombre })
check('Una cita sin medio de pago NO se guarda', /medio de pago/.test(sinPago.error?.message ?? ''), sinPago.error?.message)
const dup = await u.sofia.c.from('citas').insert({ salon_id: casa.id, servicio_clave: servCasa.servicio_clave, inicio: t10, metodo_preferido: 'efectivo', clienta_nombre: u.sofia.nombre })
check('Sofía NO puede tomar el mismo horario (WRITE_CONFLICT)', dup.error?.code === 'WRITE_CONFLICT', dup.error?.code)
const r2 = await u.sofia.c.from('citas').insert({ salon_id: casa.id, servicio_clave: servCasa.servicio_clave, inicio: t11, metodo_preferido: 'efectivo', clienta_nombre: u.sofia.nombre }).select().single()
check('Sofía reserva otro horario', !r2.error, r2.error?.message)
const r3 = await u.mariana.c.from('citas').insert({
  salon_id: valeria.id, servicio_clave: servVal.servicio_clave, inicio: t15, modalidad: 'domicilio',
  direccion_servicio: 'Costa del Este, PH de prueba, apto 1A', destino_lat: 9.0123, destino_lng: -79.4712, metodo_preferido: 'efectivo', clienta_nombre: u.mariana.nombre,
}).select().single()
check('Mariana reserva a domicilio con dirección', !r3.error, r3.error?.message)
const puntoDe = async (c) => (await c.from('citas').select('direccion_servicio, destino_lat, destino_lng').eq('id', r3.data?.id).maybeSingle()).data
const puntoGuardado = async (c) => (await c.from('citas_direccion').select('lat, lng').eq('cita_id', r3.data?.id)).data?.[0]
{
  const antes = await puntoDe(u['duena-domicilio'].c), suyo = await puntoGuardado(u.mariana.c)
  check('Antes de aceptar, la profesional ve el barrio y no el punto', antes?.direccion_servicio === 'Costa del Este' && antes.destino_lat === null && antes.destino_lng === null, JSON.stringify(antes))
  check('La clienta sí ve su punto y la profesional no puede leerlo', suyo?.lat === 9.0123 && suyo.lng === -79.4712 && !(await puntoGuardado(u['duena-domicilio'].c)))
}

// Varios servicios: el negocio debe ofrecerlos todos en la modalidad pedida (si no, la cita no existe)
{
  const { data: ss } = await anon.from('servicios_salon').select('salon_id, servicio_clave, a_domicilio, en_salon').eq('activo', true).eq('revision', 'aprobado')
  const dom = (ss ?? []).filter((x) => x.salon_id === valeria.id && x.a_domicilio).map((x) => x.servicio_clave)
  const falta = [...new Set((ss ?? []).map((x) => x.servicio_clave))].find((c) => !ss.some((x) => x.salon_id === valeria.id && x.servicio_clave === c))
  const cita = (salon_id, servicios, modalidad) => u.mariana.c.from('citas').insert({
    salon_id, servicio_clave: servicios[0], servicios, modalidad, inicio: new Date(new Date(t15).getTime() + 6 * 86400000).toISOString(),
    direccion_servicio: modalidad === 'domicilio' ? 'Costa del Este, PH de prueba, apto 1A' : null, metodo_preferido: 'efectivo', clienta_nombre: u.mariana.nombre }).select().single()
  if (falta) check('NO se crea la cita si falta uno de los servicios elegidos', !!(await cita(valeria.id, [...dom.slice(0, 2), falta], 'domicilio')).error)
  const solo = (ss ?? []).find((x) => x.en_salon && !x.a_domicilio)
  check('NO se crea a domicilio un servicio que solo se da en el salón', !solo || !!(await cita(solo.salon_id, [solo.servicio_clave], 'domicilio')).error)
  const ok = await cita(valeria.id, dom.slice(0, 2), 'domicilio')
  check('SÍ se crea si ofrece todos los servicios elegidos', !ok.error && ok.data?.servicios?.length === Math.min(2, dom.length), ok.error?.message)
}

// Varios servicios en una misma cita: el servidor suma precios y duraciones
const tres = precios.filter((p) => p.salon_id === casa.id).slice(0, 3)
const t17 = new Date(`${manana}T17:${mins}:00-05:00`).toISOString()
const r4 = await u.mariana.c.from('citas').insert({
  salon_id: casa.id, servicio_clave: tres[0].servicio_clave, servicios: [...tres.map((p) => p.servicio_clave), tres[0].servicio_clave],
  inicio: t17, modalidad: 'salon', metodo_preferido: 'efectivo', clienta_nombre: u.mariana.nombre, precio_centavos: 1,
}).select().single()
const suma = tres.reduce((n, p) => n + p.precio_centavos, 0)
const dura = tres.reduce((n, p) => n + p.duracion_min, 0)
check('Mariana reserva 3 servicios en una sola cita', !r4.error && r4.data?.servicios?.length === 3, r4.error?.message ?? JSON.stringify(r4.data?.servicios))
check('El total es la suma de los 3 servicios', r4.data?.precio_centavos === suma, `${r4.data?.precio_centavos} vs ${suma}`)
check('La duración es la suma de los 3 servicios', r4.data && (new Date(r4.data.fin) - new Date(r4.data.inicio)) / 60000 === dura)
const r5 = await u.mariana.c.from('citas').insert({ salon_id: casa.id, servicio_clave: 'x', servicios: ['no_existe'], inicio: t17, metodo_preferido: 'efectivo', clienta_nombre: u.mariana.nombre })
check('No se puede reservar un servicio que el salón no ofrece', !!r5.error)
const trampa3 = await u.mariana.c.from('citas').update({ servicios: [tres[0].servicio_clave] }).eq('id', r4.data?.id).select()
check('Mariana NO puede cambiar los servicios después de reservar', !!trampa3.error || !trampa3.data?.length)
// En un salón cada servicio tiene su estilista: se ocupa ella, no el salón entero
const { data: tareas4 } = await u['duena-salon'].c.from('cita_tareas').select('*').eq('cita_id', r4.data?.id).order('orden')
check('Cada servicio de la cita queda con una estilista y su hora', tareas4?.length === 3 && tareas4.every((x) => x.equipo_id) && tareas4[0].inicio && new Date(tareas4[2].fin) > new Date(tareas4[0].fin), JSON.stringify(tareas4?.map((x) => [x.servicio_clave, x.equipo_id])))
const suyaDe = tareas4?.[0] ?? {}
const pedir = (quien, servicio, inicio, pro) => u[quien].c.from('citas').insert({ salon_id: casa.id, servicio_clave: servicio, inicio, profesional_id: pro ?? null, metodo_preferido: 'efectivo', clienta_nombre: u[quien].nombre }).select().single()
const cruce = await pedir('sofia', suyaDe.servicio_clave, suyaDe.inicio, suyaDe.equipo_id)
check('Sofía NO puede reservar a la estilista que ya está con Mariana', !!cruce.error, cruce.error?.message)
const { data: tomadas } = await anon.rpc('horas_tomadas', { p_salon: casa.id, p_dia: manana, p_servicios: [suyaDe.servicio_clave], p_pro: suyaDe.equipo_id })
check('Un visitante no ve libre a esa estilista a las 5 p. m.', tomadas?.some((x) => x.exacto && new Date(x.inicio).getHours() === new Date(`${manana}T17:00:00-05:00`).getHours()), `${tomadas?.length}`)
check('Las horas tomadas no dicen quién reservó ni quién atiende', tomadas?.length > 0 && Object.keys(tomadas[0]).sort().join() === 'exacto,fin,inicio,propia')
const { data: todoEquipo } = await anon.from('equipo').select('id').eq('salon_id', casa.id)
const ajeno = precios.filter((x) => x.salon_id === casa.id)
let otra = null
for (const x of ajeno) { const { data: q } = await anon.rpc('equipo_que_hace', { p_salon: casa.id, p_servicios: [x.servicio_clave] }); const no = todoEquipo.find((e) => !q.includes(e.id)); const si = q.find((id) => !tareas4.some((y) => y.equipo_id === id && y.orden === 1)); if (no && si && !otra) otra = { clave: x.servicio_clave, no: no.id, si } }
check('Hay servicios que no hace todo el equipo', !!otra)
if (otra) {
  const mal = await pedir('sofia', otra.clave, suyaDe.inicio, otra.no)
  check('NO se puede reservar con quien no hace ese servicio', /no hace ese servicio/.test(mal.error?.message ?? ''), mal.error?.message)
  const lejos = new Date(new Date(suyaDe.inicio).getTime() + 21 * 864e5).toISOString()
  const [a1, a2] = await Promise.all([pedir('sofia', otra.clave, lejos, otra.si), pedir('laura', otra.clave, lejos, otra.si)])
  check('Dos clientas a la vez por la misma estilista: solo una la consigue', [a1, a2].filter((x) => !x.error).length === 1, `${a1.error?.message ?? 'ok'} / ${a2.error?.message ?? 'ok'}`)
  const uno = a1.data ?? a2.data, otroServ = ajeno.find((x) => x.servicio_clave !== otra.clave)
  let par = null
  for (const x of ajeno) { const { data: q } = await anon.rpc('equipo_que_hace', { p_salon: casa.id, p_servicios: [x.servicio_clave] }); if (!par && q.some((id) => id !== otra.si) && !q.includes(otra.si)) par = x.servicio_clave }
  const dos = par ? await pedir('mariana', par, lejos) : null
  check('Con otra estilista libre, el salón atiende a dos clientas a la misma hora', !!dos?.data, dos?.error?.message ?? otroServ?.servicio_clave)
  const due = u['duena-salon'].c
  check('La dueña NO puede asignar a quien no hace el servicio', !!(await due.rpc('asignar_cita', { p_cita: uno.id, p_reparto: { [otra.clave]: otra.no } })).error)
  check('Otra dueña NO puede repartir citas de este salón', !!(await u['duena-domicilio'].c.rpc('asignar_cita', { p_cita: uno.id, p_reparto: { [otra.clave]: otra.si } })).error)
  const ace = await due.from('citas').update({ estado: 'aceptada' }).eq('id', uno.id).select().single()
  check('Al aceptar, la cita queda con la estilista propuesta', ace.data?.profesional_id === otra.si, ace.error?.message)
  check('Una clienta no ve el reparto interno del salón', !((await u.sofia.c.from('cita_tareas').select('*')).data ?? []).length)
  for (const [q, x] of [[a1.data ? 'sofia' : 'laura', uno], ['mariana', dos?.data]]) if (x) await u[q].c.from('citas').update({ estado: 'cancelada' }).eq('id', x.id)
}
const { data: ocup, error: eOcup } = await anon.rpc('horarios_ocupados', { p_salon: casa.id, p_dia: manana })
const bloque = (ocup ?? []).find((o) => new Date(o.inicio).getTime() === new Date(t17).getTime())
check('Un visitante ve el horario de Mariana como ocupado', !eOcup && !!bloque, eOcup?.message)
check('Lo ocupado no revela quién reservó ni qué servicio', !!bloque && Object.keys(bloque).sort().join() === 'fin,inicio,propia')
const canc = await u.mariana.c.from('citas').update({ estado: 'cancelada' }).eq('id', r4.data?.id).select().single()
check('Mariana cancela (o reprograma) su cita', canc.data?.estado === 'cancelada', canc.error?.message)

console.log('\n4 · Privacidad (RLS)')
const { data: deSofia } = await u.sofia.c.from('citas').select('id')
check('Sofía solo ve sus propias citas', deSofia?.every((c) => c.id !== r1.data.id))
const { data: deAnon, error: eAnon } = await anon.from('citas').select('id')
check('Un visitante sin cuenta no ve ninguna cita', (deAnon ?? []).length === 0 || !!eAnon)
const { data: deDuena2 } = await u['duena-domicilio'].c.from('citas').select('id, salon_id')
check('Cada salón solo ve las citas de su salón', deDuena2?.every((c) => c.salon_id === valeria.id))
const trampa = await u.laura.c.from('citas').update({ estado: 'completada' }).eq('id', r1.data.id).select()
check('Laura NO puede marcar su cita como completada', !!trampa.error || !trampa.data?.length)
const trampa2 = await u.laura.c.from('citas').update({ precio_centavos: 100 }).eq('id', r1.data.id).select()
check('Laura NO puede cambiar el precio', !!trampa2.error || !trampa2.data?.length)

console.log('\n5 · Panel del salón: aceptar, asignar, pagar, completar')
const duena = u['duena-salon'].c
const { data: solicitudes } = await duena.from('citas').select('*').eq('salon_id', casa.id).eq('estado', 'solicitada')
check('La dueña ve las solicitudes nuevas', solicitudes?.some((c) => c.id === r1.data.id) && solicitudes?.some((c) => c.id === r2.data.id))
const { data: equipo } = await anon.from('equipo').select('*').eq('salon_id', casa.id)
const { data: queHacen } = await anon.rpc('equipo_que_hace', { p_salon: casa.id, p_servicios: r1.data.servicios })
const pasos = [
  ['acepta la cita de Laura', { estado: 'aceptada' }],
  ['asigna a una profesional', { profesional_id: (queHacen?.[0] ?? equipo[0].id) }],
  ['marca pagada por Yappy', { pagada: true, metodo_pago: 'yappy' }],
  ['inicia el servicio', { estado: 'en_curso' }],
  ['completa la cita', { estado: 'completada' }],
]
for (const [n, cambios] of pasos) {
  const { error } = cambios.estado === 'en_curso' ? await duena.rpc('atender_ahora', { p_cita: r1.data.id }) : await duena.from('citas').update(cambios).eq('id', r1.data.id).select()
  check(`La dueña ${n}`, !error, error?.message)
}
const salto = await duena.from('citas').update({ estado: 'solicitada' }).eq('id', r1.data.id).select()
check('No se puede devolver una cita completada a "solicitada"', !!salto.error)
const { error: eAcepta2 } = await duena.from('citas').update({ estado: 'aceptada' }).eq('id', r2.data.id).select()
check('La dueña acepta la cita de Sofía', !eAcepta2, eAcepta2?.message)
const cancel = await u.sofia.c.from('citas').update({ estado: 'cancelada' }).eq('id', r2.data.id).select()
check('Sofía cancela su cita', !cancel.error && cancel.data?.[0]?.estado === 'cancelada', cancel.error?.message)
const pro = u['duena-domicilio'].c
const lugarDe = async (c, id) => (await c.rpc('lugar_de_cita', { p_cita: id })).data ?? null
const suDireccion = (await u.mariana.c.from('citas').select('direccion_servicio').eq('id', r3.data.id).single()).data?.direccion_servicio
const oficina = await u.mariana.c.from('direcciones').insert({ etiqueta: 'Oficina', direccion: suDireccion }).select('id').single()
check('Antes de aceptar, la profesional no sabe si es casa u oficina', !oficina.error && await lugarDe(pro, r3.data.id) === null, oficina.error?.message)
const celularDe = async (c, id) => (await c.rpc('celular_de_cita', { p_cita: id })).data ?? null
check('Antes de aceptar, la profesional no recibe el celular', await celularDe(pro, r3.data.id) === null)
check('Al cancelarse, el salón deja de ver el celular', await celularDe(duena, r2.data.id) === null)
for (const cambios of [{ estado: 'aceptada' }, { estado: 'en_curso' }, { pagada: true, metodo_pago: 'efectivo' }, { estado: 'completada' }]) {
  const { error } = cambios.estado === 'en_curso' ? await pro.rpc('atender_ahora', { p_cita: r3.data.id }) : await pro.from('citas').update(cambios).eq('id', r3.data.id).select()
  check(`La profesional a domicilio: ${JSON.stringify(cambios)}`, !error, error?.message)
  if (cambios.estado === 'aceptada') { const x = await puntoDe(pro); check('Al aceptar, la profesional recibe el punto exacto', x?.destino_lat === 9.0123 && x.destino_lng === -79.4712, JSON.stringify(x)) }
  if (cambios.estado === 'aceptada') {
    check('Al aceptar, la profesional recibe el celular de la clienta', await celularDe(pro, r3.data.id) === '6000-0000')
    check('Nadie más lo recibe: otra dueña, otra clienta ni sin sesión', await celularDe(duena, r3.data.id) === null && await celularDe(u.laura.c, r3.data.id) === null && !!(await anon.rpc('celular_de_cita', { p_cita: r3.data.id })).error)
    check('Al aceptar, la profesional ve si va a la casa o a la oficina', await lugarDe(pro, r3.data.id) === 'Oficina')
    check('Nadie más lo ve, y la lista de direcciones sigue cerrada', await lugarDe(duena, r3.data.id) === null && !!(await anon.rpc('lugar_de_cita', { p_cita: r3.data.id })).error && !(await pro.from('direcciones').select('id')).data?.length)
    check('La profesional no puede leer el perfil de la clienta', !(await pro.from('perfiles').select('telefono').eq('usuario_id', u.mariana.id)).data?.length)
  }
}
check('Terminada la cita, el celular deja de verse', await celularDe(pro, r3.data.id) === null)
check('Terminada la cita, el lugar también', await lugarDe(pro, r3.data.id) === null); await u.mariana.c.from('direcciones').delete().eq('id', oficina.data?.id ?? 0)

console.log('\n6 · Reseñas de 5 estrellas')
const res1 = await u.laura.c.from('resenas').insert({
  cita_id: r1.data.id, salon_id: casa.id, estrellas: 5, etiquetas: ['etq_puntual', 'etq_trato', 'etq_resultado'],
  comentario: 'Reseña de prueba: excelente atención y puntualidad.', autora_nombre: 'Laura (prueba)',
}).select().single()
check('Laura califica su cita completada con 5 estrellas', !res1.error, res1.error?.message)
const res1b = await u.laura.c.from('resenas').insert({ cita_id: r1.data.id, salon_id: casa.id, estrellas: 4 })
check('Laura NO puede calificar dos veces la misma cita', !!res1b.error)
const res2 = await u.sofia.c.from('resenas').insert({ cita_id: r2.data.id, salon_id: casa.id, estrellas: 1 })
check('Sofía NO puede reseñar una cita cancelada', !!res2.error)
const res3 = await u.mariana.c.from('resenas').insert({
  cita_id: r3.data.id, salon_id: valeria.id, estrellas: 5, etiquetas: ['etq_limpieza', 'etq_precio'],
  comentario: 'Reseña de prueba: llegó a tiempo a mi casa.', autora_nombre: 'Mariana (prueba)',
}).select().single()
check('Mariana califica a la profesional a domicilio con 5 estrellas', !res3.error, res3.error?.message)
const mia = (c) => u.mariana.c.from('resenas').update(c).eq('id', res3.data.id).select('estrellas, etiquetas').single()
const baja = await mia({ estrellas: 2, etiquetas: ['mej_trato', 'mej_puntual', 'etq_precio', 'inventada'] }); check('Con 2 estrellas solo se guardan temas por mejorar', baja.data?.etiquetas?.join() === 'mej_puntual,mej_trato', JSON.stringify(baja))
const sube = await mia({ estrellas: 5 }); check('Al subir a 5 estrellas no quedan temas por mejorar', sube.data?.etiquetas?.length === 0, JSON.stringify(sube)); await mia({ estrellas: 5, etiquetas: ['etq_limpieza', 'etq_precio'] })
// Nivel Asociada de un salón: solo con todos sus documentos aprobados. Se prueba en una transacción que se deshace
if (process.env.PRUEBA_BD_URL) {
  const r = consultar(`begin;
    insert into public.salones(nombre, tipo, lat, lng, ofrece_salon, verificado, activo, es_demo) values ('Prueba Asociada', 'salon', 8.9, -79.5, true, false, true, false);
    create temp table s as select id from public.salones where nombre = 'Prueba Asociada';
    insert into public.documentos_negocio(salon_id, tipo, estado) select id, t, 'aprobado' from s, unnest(array['aviso_operacion', 'ruc', 'identidad']) t;
    update public.salones set verificado = true where id = (select id from s);
    select 'completo ' || public.salon_asociado(id) from s;
    update public.documentos_negocio set estado = 'rechazado' where salon_id = (select id from s) and tipo = 'ruc';
    select 'falta uno ' || public.salon_asociado(id) from s; rollback;`, true)
  check('Un salón es Asociada solo con todos sus documentos aprobados', /completo true/.test(r) && /falta uno false/.test(r), r)
}
check('Sin sesión se puede preguntar si un salón es Asociada, y un ejemplo no lo es', (await anon.rpc('salon_asociado', { p_salon: casa.id })).data === false)
check('Nadie fuera de la administración ve los temas por negocio', !!(await duena.rpc('admin_temas')).error && !!(await anon.rpc('admin_temas')).error)
const resp = await duena.from('resenas').update({ respuesta_salon: '¡Gracias, Laura! (respuesta de prueba)' }).eq('id', res1.data.id).select()
check('La dueña responde la reseña', !resp.error && resp.data?.length === 1, resp.error?.message)
const { data: publicas } = await anon.from('resenas').select('estrellas, salon_id')
check('Las reseñas se ven en el perfil público', publicas?.some((r) => r.salon_id === casa.id && r.estrellas === 5))

console.log('\n7 · Reporte de valor del salón')
const { data: todas } = await duena.from('citas').select('*').eq('salon_id', casa.id)
const comp = todas.filter((c) => c.estado === 'completada')
console.log(`  Clientas que trajo For Her: ${new Set(comp.map((c) => c.clienta_id)).size} · Citas completadas: ${comp.length} · Ingresos: $${comp.reduce((a, c) => a + c.precio_centavos, 0) / 100}`)
check('El reporte de valor cuenta las citas completadas', comp.length >= 1)

console.log('\n8 · Panel del salón (CRM): nota de servicio, cita manual, bloqueo y eventos')
check('Ya no se califica a las clientas: nadie lee ni escribe esas notas', !!(await duena.from('calificaciones_clienta').select('*')).error && !!(await duena.from('calificaciones_clienta').insert({ cita_id: r1.data.id, salon_id: casa.id, clienta_id: u.laura.id, nivel: 'dificil', estrellas: 1 })).error && !!(await u.laura.c.from('calificaciones_clienta').select('*')).error)
const nota = (c, x, salon_id = casa.id) => c.from('notas_clienta').upsert({ salon_id, clienta_id: x, nota: 'Prefiere tonos nude (prueba)' }, { onConflict: 'salon_id,clienta_id' }).select()
const nl = await nota(duena, u.laura.id); check('La dueña guarda una nota de servicio', !nl.error && nl.data?.length === 1, nl.error?.message)
check('Laura no ve la nota en la app', !(await u.laura.c.from('notas_clienta').select('*')).data?.length)
check('Otra profesional NO escribe notas en este salón', !!(await nota(u['duena-domicilio'].c, u.laura.id)).error)
check('NO se anota sobre alguien que nunca reservó', !!(await nota(duena, u['duena-domicilio'].id)).error)
check('La dueña borra su nota', !(await duena.from('notas_clienta').delete().eq('salon_id', casa.id).eq('clienta_id', u.laura.id)).error && !(await duena.from('notas_clienta').select('*').eq('clienta_id', u.laura.id)).data?.length)
check('Sofía NO puede reportar una cita que no es suya', !!(await u.sofia.c.from('reportes').insert({ tipo: 'salon', cita_id: r1.data.id, detalle: 'Prueba' })).error)
check('Nadie fuera de la administración ve el seguimiento', !!(await duena.rpc('admin_seguimiento')).error && !!(await anon.rpc('admin_seguimiento')).error)
const t18 = new Date(`${manana}T17:${mins}:00-05:00`).getTime() + 3600000
const manual = await duena.from('citas').insert({ salon_id: casa.id, servicio_clave: servCasa.servicio_clave, inicio: new Date(t18).toISOString(), clienta_nombre: 'Walk-in (prueba)' }).select().single()
check('La dueña crea una cita manual (queda confirmada y no cuenta como For Her)', manual.data?.estado === 'aceptada' && manual.data?.origen === 'manual', manual.error?.message)
if (manual.data) await duena.from('citas').update({ estado: 'cancelada' }).eq('id', manual.data.id)
// Eventos: la clienta pide a dos negocios, los dos cotizan y ella elige uno
const fechaEv = new Date(Date.now() + (30 + Math.floor(Math.random() * 300)) * 864e5).toISOString().slice(0, 10)
const viejos = (await u.sofia.c.rpc('mis_eventos', {})).data ?? []
for (const x of viejos) if (x.estado !== 'cancelada') await u.sofia.c.rpc('cancelar_evento', { p_solicitud: x.id })
const { data: abiertos } = await u.sofia.c.from('salones').select('id, activo, verificado, ofrece_salon').eq('activo', true).eq('verificado', true).eq('ofrece_salon', true)
const servEv = precios.filter((p) => p.salon_id === casa.id)[0].servicio_clave
const otro = abiertos.find((x) => x.id !== casa.id && precios.some((p) => p.salon_id === x.id && p.servicio_clave === servEv))
const pedido = { tipo: 'boda', titulo: 'Evento (prueba)', fecha: fechaEv, hora: '16:00', lugar: 'salon', grupos: [{ rol: 'novia', cantidad: 1, servicios: [servEv] }, { rol: 'dama', cantidad: 3, servicios: [servEv] }], contacto: '6000-0000', contacto_nombre: 'Sofía (prueba)', idioma: 'es' }
const sol = await u.sofia.c.rpc('pedir_cotizaciones', { p_evento: pedido, p_negocios: [casa.id, otro.id] })
check('Lo que es solo para mayores de edad no entra en un evento', /Revisa las personas/.test((await u.sofia.c.rpc('pedir_cotizaciones', { p_evento: { ...pedido, grupos: [{ rol: 'invitada', cantidad: 1, servicios: ['depilacion_intima'] }] }, p_negocios: [casa.id] })).error?.message ?? ''))
check('Una clienta pide cotización de un evento a dos negocios', !sol.error && sol.data > 0, sol.error?.message)
check('No se puede pedir un evento para hoy', !!(await u.sofia.c.rpc('pedir_cotizaciones', { p_evento: { ...pedido, fecha: new Date().toISOString().slice(0, 10) }, p_negocios: [casa.id] })).error)
check('La clienta no lee la tabla interna de los negocios', !((await u.sofia.c.from('eventos').select('id, notas').eq('solicitud_id', sol.data)).data?.length))
const { data: evDuena } = await duena.from('eventos').select('*').eq('solicitud_id', sol.data)
check('El salón recibe solo su pedido, con las 4 personas', evDuena?.length === 1 && evDuena[0].personas === 4 && evDuena[0].estado === 'nueva')
const idEv = evDuena?.[0]?.id
check('El salón no puede confirmarlo por la clienta', !!(await duena.from('eventos').update({ estado: 'confirmada' }).eq('id', idEv).select()).error)
check('El salón no puede cambiar lo que pidió la clienta', !!(await duena.from('eventos').update({ personas: 1 }).eq('id', idEv).select()).error)
const cot = await duena.from('eventos').update({ estado: 'cotizada', total_centavos: 20000, anticipo_centavos: 6000, valida_hasta: new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10), detalle: [{ rol: 'novia', cantidad: 1, servicios: [servEv], quien: [1], precio: '200' }], notas: 'nota interna', hora_inicio: '12:00' }).eq('id', idEv).select()
check('La dueña cotiza el evento', !cot.error && cot.data?.length === 1, cot.error?.message)
// El celular válido también en negocios, equipo y eventos; el salón admite además un fijo
{
  const probar = async (guardar) => { const va = []; for (const x of ['123', '5123-4567', '225-1234', '6123-4567', '']) if (!(await guardar(x)).error) va.push(x || 'vacío'); return va.join() }
  const telDe = async (c, id) => (await c.rpc('contactos_negocio')).data?.find((x) => x.salon_id === id)?.telefono ?? null
  const { data: indep } = await pro.from('salones').select('id').eq('owner_id', (await pro.auth.getSession()).data.session.user.id).eq('tipo', 'independiente').single()
  for (const [c, id, nombre, espera] of [[duena, casa.id, 'El salón guarda un celular o un fijo', '225-1234,6123-4567,vacío'], [pro, indep.id, 'La independiente guarda solo un celular', '6123-4567,vacío']]) {
    const antes = await telDe(c, id), va = await probar((telefono) => c.from('salones').update({ telefono }).eq('id', id))
    await c.from('salones').update({ telefono: antes }).eq('id', id); check(nombre, va === espera, va)
  }
  const segundo = async (c, id) => { const va = []; for (const x of ['6123-4567', '225-1234']) if (!(await c.from('salones').update({ telefono_fijo: x }).eq('id', id)).error) va.push(x); return va.join() }
  check('El segundo número del salón solo puede ser un fijo', await segundo(duena, casa.id) === '225-1234')
  check('La dueña lee su fijo y nadie lo lee desde la tabla', (await duena.rpc('contactos_negocio')).data?.find((x) => x.salon_id === casa.id)?.telefono_fijo === '225-1234' && !!(await duena.from('salones').select('telefono_fijo').limit(1)).error && !!(await anon.from('salones').select('telefono_fijo').limit(1)).error)
  check('La independiente no lleva teléfono fijo', await segundo(pro, indep.id) === '')
  await duena.from('salones').update({ telefono_fijo: null }).eq('id', casa.id)
  const { data: [col] } = await duena.from('equipo').select('id').eq('salon_id', casa.id).limit(1), { data: pv } = await duena.from('equipo_privado').select('*').eq('equipo_id', col.id)
  const deElla = await probar((telefono) => duena.from('equipo_privado').upsert({ equipo_id: col.id, ausencias: '', ...pv?.[0], telefono }, { onConflict: 'equipo_id' }))
  if (pv?.[0]) await duena.from('equipo_privado').upsert(pv[0], { onConflict: 'equipo_id' }); check('El contacto de la colaboradora es un celular', deElla === '6123-4567,vacío', deElla)
  const man = await duena.from('eventos').insert({ salon_id: casa.id, clienta_id: null, tipo: 'boda', titulo: 'Manual (prueba)', fecha: fechaEv, lugar: 'salon', personas: 1, contacto: '123' }).select()
  check('El evento manual rechaza un WhatsApp que no es celular', /Celular no válido/.test(man.error?.message ?? ''), man.error?.message)
  const malo = await u.sofia.c.rpc('pedir_cotizaciones', { p_evento: { ...pedido, contacto: '225-1234' }, p_negocios: [casa.id] }); check('El pedido de un evento también', /Celular no válido/.test(malo.error?.message ?? ''), malo.error?.message)
}
const verEv = async () => ((await u.sofia.c.rpc('mis_eventos', {})).data ?? []).find((x) => x.id === sol.data)
const miEv = await verEv(), miCot = miEv?.cotizaciones.find((c) => c.id === idEv)
check('La clienta ve el precio, sin las notas internas del salón', miCot?.total_centavos === 20000 && !JSON.stringify(miEv).includes('nota interna') && !('quien' in (miCot?.lineas?.[0] ?? { quien: 1 })))
check('Otra clienta no puede elegir por ella', !!(await u.laura.c.rpc('elegir_cotizacion', { p_evento: idEv })).error)
const eleg = await u.sofia.c.rpc('elegir_cotizacion', { p_evento: idEv })
const tras = await verEv()
check('La clienta elige y a los demás se les cierra', !eleg.error && tras?.estado === 'elegida' && tras.cotizaciones.find((c) => c.id !== idEv)?.estado === 'no_elegida', eleg.error?.message)
check('Después de aceptado, el precio no cambia', !!(await duena.from('eventos').update({ total_centavos: 90000 }).eq('id', idEv).select()).error)
check('El salón marca el anticipo como recibido', !(await duena.from('eventos').update({ anticipo_recibido: true }).eq('id', idEv).select()).error && (await verEv())?.cotizaciones.find((c) => c.id === idEv)?.anticipo_recibido === true)
const cancEv = await u.sofia.c.rpc('cancelar_evento', { p_solicitud: sol.data })
const { data: finEv } = await duena.from('eventos').select('estado, contacto').eq('id', idEv).single()
check('La clienta cancela y el salón deja de ver su contacto', !cancEv.error && finEv?.estado === 'cancelada' && finEv.contacto === "", cancEv.error?.message)

console.log('\n9 · Promociones con código')
const tPedi = new Date(`${manana}T16:${mins}:00-05:00`).toISOString()
const v1 = await u.laura.c.rpc('validar_codigo', { p_codigo: 'liriopedi', p_salon: casa.id, p_servicios: ['pedicura'], p_inicio: tPedi, p_modalidad: 'salon' })
const pedi = precios.find((p) => p.salon_id === casa.id && p.servicio_clave === 'pedicura')
check('La oferta relámpago LIRIOPEDI da 25 % en pedicura a las 16:00', v1.data?.valido && v1.data.descuento_centavos === Math.round(pedi.precio_centavos * 0.25), JSON.stringify(v1.data ?? v1.error))
const v2 = await u.laura.c.rpc('validar_codigo', { p_codigo: 'LIRIOPEDI', p_salon: casa.id, p_servicios: ['pedicura'], p_inicio: new Date(`${manana}T10:${mins}:00-05:00`).toISOString(), p_modalidad: 'salon' })
check('LIRIOPEDI NO aplica a las 10:00', v2.data?.valido === false)
const { data: antes } = await u.laura.c.rpc('validar_codigo', { p_codigo: 'LIRIO-REGALO-50' })
const conRegalo = await u.laura.c.from('citas').insert({ salon_id: casa.id, servicio_clave: 'pedicura', servicios: ['pedicura'], inicio: new Date(Date.parse(`${manana}T12:${mins}:00-05:00`) + (3 + Math.floor(Math.random() * 40)) * 864e5).toISOString(), metodo_preferido: 'efectivo', clienta_nombre: u.laura.nombre, codigo_promocion: 'lirio-regalo-50', precio_centavos: 1 }).select().single()
const { data: despues } = await u.laura.c.rpc('validar_codigo', { p_codigo: 'LIRIO-REGALO-50' })
check('Laura paga con la tarjeta de regalo: el descuento lo pone el servidor', conRegalo.data && conRegalo.data.descuento_centavos === Math.min(antes?.saldo_centavos ?? 0, pedi.precio_centavos) && conRegalo.data.precio_centavos === pedi.precio_centavos - conRegalo.data.descuento_centavos, conRegalo.error?.message + ' ' + (conRegalo.error?.details ?? ''))
check('El saldo de la tarjeta baja', despues?.saldo_centavos === (antes?.saldo_centavos ?? 0) - (conRegalo.data?.descuento_centavos ?? 0))
if (conRegalo.data) await u.laura.c.from('citas').update({ estado: 'cancelada' }).eq('id', conRegalo.data.id)
const { data: devuelto } = await u.laura.c.rpc('validar_codigo', { p_codigo: 'LIRIO-REGALO-50' })
check('Al cancelar, el saldo de la tarjeta vuelve', devuelto?.saldo_centavos === antes?.saldo_centavos)
const malo = await u.laura.c.from('citas').insert({ metodo_preferido: 'efectivo', salon_id: casa.id, servicio_clave: 'pedicura', inicio: new Date(`${manana}T13:${mins}:00-05:00`).toISOString(), codigo_promocion: 'NOEXISTE99' })
check('Un código inválido no deja reservar', !!malo.error)
const trucho = await u.laura.c.from('promociones').insert({ salon_id: casa.id, codigo: 'TRAMPA1', tipo: 'cupon', titulo: 'x', descuento_tipo: 'monto', valor: 99999 })
check('Una clienta NO puede crear promociones', !!trucho.error)
const { data: privadas } = await u.laura.c.from('promociones').select('codigo').eq('tipo', 'tarjeta_regalo')
check('Las tarjetas de regalo no se pueden listar desde la app', (privadas ?? []).length === 0)

console.log('\n10 · Perfil de la clienta')
const lc = u.laura.c
const pf = await lc.from('perfiles').upsert({ usuario_id: u.laura.id, nombre: 'Laura', telefono: '6000-0000', perm_promociones: true }, { onConflict: 'usuario_id' }).select()
check('Laura guarda sus datos', !pf.error, pf.error?.message)
const dir = await lc.from('direcciones').insert({ etiqueta: 'Casa', direccion: 'Calle 50, prueba', principal: true }).select().single()
check('Laura guarda una dirección', !!dir.data, dir.error?.message)
await lc.from('favoritos').delete().eq('salon_id', casa.id)
const fv = await lc.from('favoritos').insert({ salon_id: casa.id }).select()
check('Laura guarda un favorito', !fv.error, fv.error?.message)
const { data: ajena } = await u.sofia.c.from('direcciones').select('id').eq('id', dir.data?.id ?? 0)
check('Sofía NO ve las direcciones de Laura', (ajena ?? []).length === 0)
const ed = await lc.from('resenas').update({ comentario: 'Reseña de prueba editada.' }).eq('id', res1.data.id).select()
check('Laura edita su reseña reciente', !ed.error && ed.data?.length === 1, ed.error?.message)
const ed2 = await duena.from('resenas').update({ estrellas: 1 }).eq('id', res1.data.id).select()
check('El salón NO puede cambiar las estrellas', !!ed2.error || !ed2.data?.length)
const rp = await lc.from('reportes').insert({ tipo: 'app', detalle: 'Reporte de prueba' }).select().single()
check('Laura envía un reporte de ayuda', rp.data?.estado === 'recibido', rp.error?.message)
if (dir.data) await lc.from('direcciones').delete().eq('id', dir.data.id)

console.log('\n11 · For Her Pro: estilista de salón con código')
const esti = nuevo()
const emailEsti = 'prueba-estilista@example.com'
let re1 = await esti.auth.signUp.email({ email: emailEsti, password: PASS, name: 'Daniela (prueba) · estilista' })
if (re1.error?.code?.startsWith('USER_ALREADY_EXISTS')) re1 = await esti.auth.signIn.email({ email: emailEsti, password: PASS })
check('Estilista: cuenta lista', !re1.error, re1.error?.message)
await esti.auth.signIn.email({ email: emailEsti, password: PASS })
const { data: sesEsti } = await esti.auth.getSession()
const idEsti = sesEsti?.session?.user?.id
// Ficha de prueba en el equipo de Casa Lirio (se reutiliza entre corridas)
let { data: ficha } = await duena.from('equipo').select('*').eq('salon_id', casa.id).eq('nombre', 'Daniela (prueba)').maybeSingle()
if (!ficha) ({ data: ficha } = await duena.from('equipo').insert({ salon_id: casa.id, nombre: 'Daniela (prueba)', especialidad: 'Estilista' }).select().single())
await duena.from('vinculos_pro').delete().eq('equipo_id', ficha.id)
const inv = await duena.from('invitaciones_pro').insert({ equipo_id: ficha.id, salon_id: casa.id }).select().single()
check('La dueña genera un código de invitación', inv.data?.codigo?.length === 8, inv.error?.message)
{ // Ataque: invitar en nombre de otro salón eligiendo el código (corregido en la v80)
  const { data: otro } = await duena.from('salones').select('id').neq('id', casa.id).limit(1)
  const x = await duena.from('invitaciones_pro').insert({ equipo_id: ficha.id, salon_id: otro[0].id })
  check('Una dueña no puede invitar en nombre de otro salón', !!x.error, 'lo aceptó')
  const y = await duena.from('invitaciones_pro').insert({ equipo_id: ficha.id, salon_id: casa.id, codigo: 'ELEGIDO1' })
  check('Nadie elige el código de una invitación', !!y.error, 'lo aceptó')
}
const ajenaInv = await u.laura.c.from('invitaciones_pro').insert({ equipo_id: ficha.id, salon_id: casa.id })
check('Una clienta NO puede generar códigos', !!ajenaInv.error)
const { data: verInv } = await esti.from('invitaciones_pro').select('codigo')
check('La estilista NO puede listar códigos', (verInv ?? []).length === 0)
const malCod = await esti.rpc('vincular_pro', { p_codigo: 'ZZZZZZ' })
check('Un código falso no vincula', !!malCod.error)
const vin = await esti.rpc('vincular_pro', { p_codigo: inv.data.codigo.toLowerCase() })
check('La estilista se vincula con el código', vin.data?.salon === 'Casa Lirio', vin.error?.message)
const reuso = await u.sofia.c.rpc('vincular_pro', { p_codigo: inv.data.codigo })
check('El código no se puede usar dos veces', !!reuso.error)
const suyo = await esti.rpc('crear_negocio', { p: { tipo: 'independiente', nombre: 'Aparte (prueba)', ofrece_domicilio: true, radio_km: 10, lat: 8.98, lng: -79.52, zona_texto: 'Bella Vista', servicios: [] } })
check('Quien está en el equipo de un salón NO abre un negocio propio con esa cuenta', /equipo de un salón/.test(suyo.error?.message ?? ''), suyo.error?.message ?? 'lo aceptó')
// Cita asignada a la estilista
const inicioP = new Date(`${manana}T15:${mins}:00-05:00`).toISOString()
let suServ = servCasa.servicio_clave
for (const x of precios.filter((y) => y.salon_id === casa.id)) if ((await anon.rpc('equipo_que_hace', { p_salon: casa.id, p_servicios: [x.servicio_clave] })).data?.includes(ficha.id)) { suServ = x.servicio_clave; break }
const citaP = await u.mariana.c.from('citas').insert({ metodo_preferido: 'efectivo', salon_id: casa.id, servicio_clave: suServ, inicio: inicioP }).select().single()
check('Clienta reserva para la prueba Pro', !!citaP.data, citaP.error?.message)
await duena.from('citas').update({ estado: 'aceptada', profesional_id: ficha.id }).eq('id', citaP.data.id)
check('El salón ve el celular de la cita aceptada y la colaboradora no', await celularDe(duena, citaP.data.id) === '6000-0000' && await celularDe(esti, citaP.data.id) === null)
const { data: citasEsti } = await esti.from('citas').select('id, salon_id, profesional_id')
check('La estilista ve solo sus citas', citasEsti?.length >= 1 && citasEsti.every((c) => c.profesional_id === ficha.id), `(${citasEsti?.length})`)
const cobro = await esti.from('citas').update({ pagada: true, metodo_pago: 'efectivo' }).eq('id', citaP.data.id).select()
check('La estilista NO puede registrar cobros', !!cobro.error || !cobro.data?.length)
const cancela = await esti.from('citas').update({ estado: 'cancelada' }).eq('id', citaP.data.id).select()
check('La estilista NO puede cancelar', !!cancela.error || !cancela.data?.length)
const e0 = (await esti.rpc('atender_ahora', { p_cita: citaP.data.id })).error, ini = { error: e0, ...(await esti.from('citas').select('estado').eq('id', citaP.data.id)) }
check('La estilista inicia su cita', ini.data?.[0]?.estado === 'en_curso', ini.error?.message)
const fin = await esti.from('citas').update({ estado: 'completada' }).eq('id', citaP.data.id).select()
check('La estilista termina su cita', fin.data?.[0]?.estado === 'completada', fin.error?.message)
{ // Avisos del equipo: a quien recibe la cita, a quien la suelta y si se cancela
  let par = null
  for (const x of precios.filter((y) => y.salon_id === casa.id)) { const { data: q } = await anon.rpc('equipo_que_hace', { p_salon: casa.id, p_servicios: [x.servicio_clave] }); const otra = q?.find((id) => id !== ficha.id); if (!par && otra && q.includes(ficha.id)) par = { clave: x.servicio_clave, otra } }
  const c = par && await u.laura.c.from('citas').insert({ salon_id: casa.id, servicio_clave: par.clave, inicio: aMediodia(600 + Math.floor(Math.random() * 60)), profesional_id: ficha.id, metodo_preferido: 'efectivo', clienta_nombre: u.laura.nombre }).select().single()
  check('Cita para probar los avisos del equipo', !!c?.data, c?.error?.message ?? 'sin servicio compartido')
  const id = c?.data?.id, pasar = (a) => duena.rpc('asignar_cita', { p_cita: id, p_reparto: { [par.clave]: a } })
  const tipos = async () => ((await esti.from('notificaciones').select('tipo').eq('cita_id', id)).data ?? []).map((n) => n.tipo).sort().join()
  await duena.from('citas').update({ estado: 'aceptada' }).eq('id', id)
  check('Al confirmar, la estilista recibe su aviso', await tipos() === 'cita_asignada', await tipos())
  const delSalon = (await duena.from('notificaciones').select('tipo, leida_en').eq('cita_id', id).eq('tipo', 'cita_agendada')).data
  check('El salón también recibe «Cita agendada»', delSalon?.length === 1 && !!delSalon[0].leida_en, JSON.stringify(delSalon))
  const p1 = await pasar(par.otra); check('Si la cita pasa a otra persona, quien la tenía recibe su aviso', !p1.error && await tipos() === 'cita_reasignada', p1.error?.message ?? await tipos())
  const p2 = await pasar(ficha.id); check('Si se la devuelven, le llega otra vez', !p2.error && await tipos() === 'cita_asignada', p2.error?.message ?? await tipos())
  await u.laura.c.from('citas').update({ estado: 'cancelada' }).eq('id', id)
  check('Si se cancela, la estilista recibe su aviso', await tipos() === 'cita_asignada,cita_cancelada', await tipos())
  check('Nadie puede pedir los avisos internos del equipo', !!(await esti.rpc('equipo_de_cita', { p_cita: id })).error && !!(await esti.rpc('avisar_equipo_quitado', { p_cita: id, p_antes: [] })).error)
}
const { data: vinDuena } = await duena.from('vinculos_pro').select('usuario_id').eq('equipo_id', ficha.id)
check('La dueña ve el vínculo en Equipo', vinDuena?.[0]?.usuario_id === idEsti)
await duena.from('vinculos_pro').delete().eq('equipo_id', ficha.id)
const { data: trasQuitar } = await esti.from('citas').select('id')
check('Al desvincularla deja de ver las citas del salón', (trasQuitar ?? []).length === 0)
{ // Una cuenta es de empleada o de negocio propio; la dueña sí entra al equipo de su salón
  const { data: otra } = await duena.from('invitaciones_pro').insert({ equipo_id: ficha.id, salon_id: casa.id }).select().single()
  const ajena = await u['duena-domicilio'].c.rpc('vincular_pro', { p_codigo: otra.codigo })
  check('Una independiente NO se vincula al equipo de otro salón', /negocio propio/.test(ajena.error?.message ?? ''), ajena.error?.message ?? 'lo aceptó')
  const propia = await duena.rpc('vincular_pro', { p_codigo: otra.codigo })
  check('La dueña sí se vincula a su propio salón, y el código rechazado seguía vigente', propia.data?.salon === 'Casa Lirio', propia.error?.message)
  await duena.from('vinculos_pro').delete().eq('equipo_id', ficha.id)
}

console.log('\n12 · Certificados: un servicio nuevo de una independiente queda en revisión')
const vc = u['duena-domicilio'].c
const { data: catal } = await anon.from('servicios').select('clave')
const { data: deVal } = await vc.from('servicios_salon').select('servicio_clave').eq('salon_id', valeria.id)
const libre = catal.find((x) => !/^depilacion_/.test(x.clave) && !deVal.some((y) => y.servicio_clave === x.clave))?.clave
const nv = await vc.from('servicios_salon').insert({ salon_id: valeria.id, servicio_clave: libre, precio_centavos: 2000, duracion_min: 45, a_domicilio: true, en_salon: false, revision: 'aprobado' }).select().single()
check('Nace "en revisión" aunque la app mande otra cosa', nv.data?.revision === 'en_revision', nv.error?.message)
const auto = await vc.from('servicios_salon').update({ revision: 'aprobado' }).eq('salon_id', valeria.id).eq('servicio_clave', libre).select()
check('La profesional NO puede aprobarse sola', auto.data?.[0]?.revision !== 'aprobado')
const { data: publico } = await anon.from('servicios_salon').select('servicio_clave').eq('salon_id', valeria.id).eq('servicio_clave', libre)
check('Las clientas no lo ven', publico?.length === 0)
const noRes = await u.laura.c.from('citas').insert({ metodo_preferido: 'efectivo', salon_id: valeria.id, servicio_clave: libre, inicio: new Date(Date.now() + 9 * 86400000).toISOString(), modalidad: 'domicilio', direccion_servicio: 'Obarrio, calle 50, casa 1' })
check('Las clientas no lo pueden reservar', !!noRes.error)
const cert = await vc.from('certificados').insert({ salon_id: valeria.id, servicio_clave: libre, nombre: 'prueba.jpg', archivo: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==' })
check('La profesional sube su certificado', !cert.error, cert.error?.message)
const { data: certAjeno } = await u.laura.c.from('certificados').select('nombre')
check('Otra usuaria NO ve el certificado', (certAjeno ?? []).length === 0)
const revAjena = await vc.rpc('revisar_servicio', { p_salon: valeria.id, p_servicio: libre, p_aprobar: true, p_nota: '' })
check('Solo For Her puede aprobar', !!revAjena.error)
await vc.from('servicios_salon').delete().eq('salon_id', valeria.id).eq('servicio_clave', libre)

const { data: idi } = await vc.from('salones').select('idiomas').eq('id', valeria.id).single()
const idOk = await vc.from('salones').update({ idiomas: ['es', 'en'] }).eq('id', valeria.id).select('idiomas').single()
check('La profesional guarda los idiomas que habla', idOk.data?.idiomas?.join() === 'es,en', idOk.error?.message)
check('Solo se aceptan los idiomas de la app', !!(await vc.from('salones').update({ idiomas: ['fr'] }).eq('id', valeria.id)).error)
await vc.from('salones').update({ idiomas: idi.idiomas }).eq('id', valeria.id)

const SITIO = process.env.SITIO_URL
if (SITIO) {
  console.log('\n13 · Correo de cita confirmada')
  // Buzón simulador de Amazon SES: acepta el envío sin que llegue a nadie
  const buzon = nuevo()
  const eb = await buzon.auth.signIn.email({ email: 'success@simulator.amazonses.com', password: PASS })
  await ponCelular(buzon, (await buzon.auth.getSession()).data?.session?.user?.id)
  check('Cuenta del buzón simulador lista', !eb.error, eb.error?.message)
  // Cierra las que dejaron corridas anteriores: el tope es de 15 solicitudes abiertas por cuenta
  if (eb.data?.user?.id) await buzon.from('citas').update({ estado: 'cancelada' }).eq('clienta_id', eb.data.user.id).eq('estado', 'solicitada')
  const cb = await buzon.from('citas').insert({ salon_id: casa.id, servicio_clave: servCasa.servicio_clave, inicio: aMediodia(20 + Math.floor(Math.random() * 300)), metodo_preferido: 'efectivo', clienta_nombre: 'Buzón (prueba)', idioma: 'pt' }).select().single()
  check('Reserva del buzón', !!cb.data, cb.error?.message)
  const avisar = async (c, id, ruta = 'cita-confirmada') => {
    const { data } = await c.auth.getSession()
    const r = await fetch(`${SITIO}/api/${ruta}`, { method: 'POST', headers: { authorization: `Bearer ${data?.session?.access_token}`, 'content-type': 'application/json' }, body: JSON.stringify({ cita_id: id }) })
    return `${r.status} ${(await r.json().catch(() => ({}))).resultado}`
  }
  const x = async (n, esperado, valor) => check(n, valor === esperado, valor)
  await x('El negocio NO dispara el correo de la solicitud', '403 no_es_tuya', await avisar(duena, cb.data.id, 'cita-solicitada'))
  await x('Al pedir la cita, el correo se envía', '200 enviado', await avisar(buzon, cb.data.id, 'cita-solicitada'))
  await x('El correo de la solicitud no se envía dos veces', '200 ya_enviado', await avisar(buzon, cb.data.id, 'cita-solicitada'))
  await x('Sin aceptar todavía no se envía', '200 no_aplica', await avisar(duena, cb.data.id))
  await duena.from('citas').update({ estado: 'aceptada' }).eq('id', cb.data.id)
  await x('La clienta NO puede disparar el correo', '403 no_es_tuya', await avisar(buzon, cb.data.id))
  await x('Otra profesional NO puede disparar el correo', '404 cita', await avisar(vc, cb.data.id))
  await x('Al aceptar, el correo se envía', '200 enviado', await avisar(duena, cb.data.id))
  await x('No se envía dos veces', '200 ya_enviado', await avisar(duena, cb.data.id))
  await x('Sin cancelar no se envía el correo de cancelación', '200 no_aplica', await avisar(duena, cb.data.id, 'cita-cancelada'))
  const cn = await duena.from('citas').update({ estado: 'cancelada', motivo_cancelacion: 'imprevisto' }).eq('id', cb.data.id).select().single()
  check('El nombre privado de la profesional no se puede leer directo', !!(await buzon.from('salones').select('nombre_profesional').limit(1)).error && !!(await anon.rpc('mis_nombres_profesionales')).error)
  check('El salón cancela con motivo', cn.data?.cancelada_por === 'negocio' && cn.data?.motivo_cancelacion === 'imprevisto', cn.error?.message)
  await x('La clienta NO puede disparar el correo de cancelación', '403 no_es_tuya', await avisar(buzon, cb.data.id, 'cita-cancelada'))
  await x('Al cancelar el negocio, el correo se envía', '200 enviado', await avisar(duena, cb.data.id, 'cita-cancelada'))
  // Todo cambio de la cita lleva correo, estuviera confirmada o no
  const otra = async (dias, mas = {}) => (await buzon.from('citas').insert({ salon_id: casa.id, servicio_clave: servCasa.servicio_clave, inicio: aMediodia(dias + Math.floor(Math.random() * 20)), metodo_preferido: 'efectivo', clienta_nombre: 'Buzón (prueba)', idioma: 'es', ...mas }).select().single()).data
  const poner = (c, id, cambios) => c.from('citas').update(cambios).eq('id', id).select().single()
  const s1 = await otra(400)
  await poner(duena, s1.id, { estado: 'rechazada', motivo_cancelacion: 'ocupada' })
  await x('La clienta NO dispara el correo del rechazo', '403 no_es_tuya', await avisar(buzon, s1.id, 'cita-cancelada'))
  await x('Rechazar una solicitud nueva envía correo', '200 enviado', await avisar(duena, s1.id, 'cita-cancelada'))
  const s2 = await otra(425); await poner(duena, s2.id, { estado: 'aceptada' })
  const s3 = await otra(450, { reprogramada_de: s2.id }); await poner(buzon, s2.id, { estado: 'cancelada' })
  check('El cambio de horario queda ligado a la cita agendada', s3?.reprogramada_de === s2.id && s3.cambio_de_agendada === true)
  await x('El negocio NO dispara el correo del cambio', '403 no_es_tuya', await avisar(duena, s3.id, 'cita-cancelada'))
  await x('Al reprogramar una cita agendada, el correo se envía', '200 enviado', await avisar(buzon, s3.id, 'cita-cancelada'))
  await x('Al reprogramar no sale además el de cancelación', '200 no_aplica', await avisar(buzon, s2.id, 'cita-cancelada'))
  const av = (await duena.from('notificaciones').select('tipo, datos, cita_id').in('cita_id', [s2.id, s3.id])).data ?? []
  check('El negocio recibe un solo aviso del cambio, con el horario anterior', !av.some((n) => n.tipo === 'cancelo_clienta') && !!av.find((n) => n.cita_id === s3.id)?.datos.antes, JSON.stringify(av.map((n) => n.tipo)))
  await poner(duena, s3.id, { estado: 'rechazada', motivo_cancelacion: 'ocupada' })
  await x('Si el negocio no acepta el cambio, el correo se envía', '200 enviado', await avisar(duena, s3.id, 'cita-cancelada'))
  const s4 = await otra(475); await poner(duena, s4.id, { estado: 'aceptada' }); await poner(buzon, s4.id, { estado: 'cancelada' })
  await x('Si la clienta cancela una cita agendada, recibe su correo', '200 enviado', await avisar(buzon, s4.id, 'cita-cancelada'))
  const s5 = await otra(500); await poner(buzon, s5.id, { estado: 'cancelada' })
  await x('Cancelar una solicitud sin confirmar envía correo', '200 enviado', await avisar(buzon, s5.id, 'cita-cancelada'))
  await x('Una cita cancelada ya no lleva correo de solicitud', '200 no_aplica', await avisar(buzon, s5.id, 'cita-solicitada'))
  const s7 = await otra(550), s8 = await otra(575, { reprogramada_de: s7.id }); await poner(buzon, s7.id, { estado: 'cancelada' })
  await x('Cambiar la hora de una solicitud sin confirmar envía correo', '200 enviado', await avisar(buzon, s8.id, 'cita-cancelada'))
  await x('El cambio de hora no manda además el de solicitud', '200 no_aplica', await avisar(buzon, s8.id, 'cita-solicitada'))
  await poner(buzon, s8.id, { estado: 'cancelada' })
  const s6 = await otra(525, { reprogramada_de: cb.data.id })
  check('No se puede ligar a una cita que ya no está abierta', s6?.reprogramada_de === null && s6.cambio_de_agendada === false)
  await poner(buzon, s6.id, { estado: 'cancelada' })
}

console.log('\n14 · Fotos y directorio')
{
  const pixel = 'data:image/webp;base64,UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA=='
  const f1 = await anon.from('fotos_salon').select('salon_id, uso').eq('salon_id', casa.id)
  check('Visitante ve el logo y la galería', f1.data?.some((f) => f.uso === 'perfil') && f1.data.filter((f) => f.uso === 'galeria').length >= 3, `(${f1.data?.length})`)
  const f2 = await duena.from('fotos_salon').insert({ salon_id: casa.id, uso: 'galeria', orden: 90, archivo: pixel }).select().single()
  check('La dueña sube una foto a su salón', !!f2.data, f2.error?.message)
  const f3 = await duena.from('fotos_salon').insert({ salon_id: valeria.id, uso: 'galeria', orden: 90, archivo: pixel }).select()
  check('NO puede subir fotos a otro negocio', !!f3.error)
  const f4 = await u.laura.c.from('fotos_salon').delete().eq('salon_id', casa.id).select()
  check('Una clienta NO puede borrar fotos', !f4.data?.length)
  const f5 = await duena.from('fotos_salon').insert({ salon_id: casa.id, uso: 'galeria', archivo: 'https://otro.sitio/foto.jpg' }).select()
  check('NO se aceptan enlaces de otros sitios', !!f5.error)
  const f6 = await duena.from('fotos_salon').insert({ salon_id: casa.id, uso: 'galeria', orden: 91, archivo: 'data:image/jpeg;base64,/9j/4AAQ' }).select()
  check('Solo se aceptan fotos en WebP', !!f6.error)
  if (f2.data) await duena.from('fotos_salon').delete().eq('id', f2.data.id)
  // Foto de la clienta: privada
  const L = u.laura, fc = (c) => c.from('fotos_clienta')
  const g1 = await fc(L.c).upsert({ usuario_id: L.id, archivo: pixel }, { onConflict: 'usuario_id' }).select()
  check('La clienta guarda su foto', g1.data?.length === 1, g1.error?.message)
  check('Ella la lee', (await fc(L.c).select('usuario_id')).data?.length === 1)
  check('El negocio NO ve la foto de la clienta', !(await fc(duena).select('*').eq('usuario_id', L.id)).data?.length)
  check('Un visitante NO la ve', !(await fc(anon).select('*')).data?.length)
  await fc(duena).update({ archivo: pixel }).eq('usuario_id', L.id); await fc(duena).delete().eq('usuario_id', L.id)
  check('Nadie más la borra', (await fc(L.c).select('usuario_id')).data?.length === 1)
  check('NO se puede poner foto a nombre de otra', !!(await fc(duena).insert({ usuario_id: L.id, archivo: pixel }).select()).error)
  check('Solo acepta imágenes, no enlaces', !!(await fc(L.c).update({ archivo: 'https://otro.sitio/foto.webp' }).eq('usuario_id', L.id).select()).error)
  await fc(L.c).delete().eq('usuario_id', L.id)
  check('La clienta quita su foto', !(await fc(L.c).select('usuario_id')).data?.length)
  const eq = await anon.from('equipo').select('relacion')
  check('Equipo separado: titulares, empleadas e independientes', ['titular', 'empleada', 'independiente'].every((r) => eq.data?.some((e) => e.relacion === r)))
  const di = await duena.rpc('directorio')
  check('El directorio es solo para la administración', !!di.error)
}

console.log('\n· Términos y contratos: la aceptación queda registrada')
{
  const V = (await import('../src/legal.js')).VERSION_LEGAL, sofia = u.sofia, laura = u.laura, duena = u['duena-salon'], pro = u['duena-domicilio']
  const poner = async (c, fila) => { const r = await c.from('aceptaciones').insert(fila); return !r.error || /unique|duplicate|CONFLICT/i.test(`${r.error.code} ${r.error.message}`) }
  for (const x of Object.values(u)) await poner(x.c, [{ documento: 'terminos', version: V }, { documento: 'privacidad', version: V }])
  const { data: mio } = await duena.c.from('salones').select('id').eq('owner_id', duena.id), { data: suyo } = await pro.c.from('salones').select('id, tipo').eq('owner_id', pro.id)
  for (const s of mio) await poner(duena.c, { documento: 'contrato-salon', version: V, salon_id: s.id })
  // El contrato de la independiente queda sin aceptar: qa-ciclo.mjs lo acepta en pantalla, con su declaración
  for (const s of suyo) if (s.tipo !== 'independiente') await poner(pro.c, { documento: 'contrato-salon', version: V, salon_id: s.id })
  const { data: a } = await sofia.c.from('aceptaciones').select('*')
  check('La clienta tiene registrada su aceptación con versión y fecha', a?.length >= 2 && a.every((x) => x.usuario_id === sofia.id && x.aceptado_en), a?.length)
  check('La dueña tiene registrado el contrato de su salón', (await duena.c.from('aceptaciones').select('*').eq('documento', 'contrato-salon')).data?.length >= 1)
  check('Una clienta NO puede aceptar el contrato de un salón ajeno', !!(await laura.c.from('aceptaciones').insert({ documento: 'contrato-salon', version: V, salon_id: mio[0].id })).error)
  check('NO se acepta a nombre de otra persona', !!(await laura.c.from('aceptaciones').insert({ documento: 'terminos', version: '0.1', usuario_id: sofia.id })).error)
  check('NO se puede cambiar la fecha', !!(await laura.c.from('aceptaciones').insert({ documento: 'terminos', version: '0.1', aceptado_en: '2020-01-01' })).error)
  const b = await sofia.c.from('aceptaciones').delete().eq('usuario_id', sofia.id).select()
  check('NO se puede borrar la prueba', !b.data?.length && (await sofia.c.from('aceptaciones').select('id')).data?.length === a?.length)
}

console.log('\nNotificaciones a los negocios')
{
  const duena = u['duena-salon'], laura = u.laura
  const c = await laura.c.from('citas').insert({ salon_id: casa.id, servicio_clave: servCasa.servicio_clave, inicio: aMediodia(330 + Math.floor(Math.random() * 30)), metodo_preferido: 'efectivo', clienta_nombre: laura.nombre }).select().single()
  const suyas = () => duena.c.from('notificaciones').select('*').eq('cita_id', c.data?.id).order('id')
  let n = (await suyas()).data
  check('Una solicitud nueva deja su aviso en la bandeja de la dueña', n?.length === 1 && n[0].tipo === 'solicitud' && n[0].datos.nombre === 'Laura', JSON.stringify(n))
  check('El aviso no lleva dirección, teléfono ni apellido', n?.[0] && !/direccion|telefono|prueba/.test(JSON.stringify(n[0].datos)))
  check('La clienta NO ve los avisos del negocio', !(await laura.c.from('notificaciones').select('id').neq('rol', 'clienta')).data?.length)
  check('Nadie puede inventar un aviso', !!(await laura.c.from('notificaciones').insert({ usuario_id: duena.id, salon_id: casa.id, rol: 'negocio', tipo: 'solicitud' })).error)
  check('La dueña no puede cambiar el texto de un aviso', !!(await duena.c.from('notificaciones').update({ datos: {} }).eq('id', n[0].id).select()).error)
  check('Solo el servidor puede tomar la bandeja', !!(await duena.c.rpc('avisos_tomar', { p_max: 1 })).error)
  check('NO se registra un dispositivo con dirección desconocida', !!(await laura.c.rpc('registrar_dispositivo', { p_endpoint: 'https://ejemplo.com/x', p_p256dh: 'x'.repeat(87), p_auth: 'y'.repeat(22), p_app: 'pro', p_equipo: '' })).error)
  if (process.env.SITIO_URL) {
    const pedir = async (ruta, cli, metodo = 'POST') => { const t = cli && (await cli.auth.getSession()).data?.session?.access_token; const r = await fetch(`${process.env.SITIO_URL}/api/avisos/${ruta}`, { method: metodo, headers: t ? { authorization: `Bearer ${t}` } : {} }); return [r.status, (await r.json().catch(() => ({}))).resultado] }
    const clave = await pedir('clave', null, 'GET')
    check('El servidor tiene lista su clave de push', clave[0] === 200 && clave[1]?.length > 80, clave.join(' '))
    check('Sin sesión NO se despacha', (await pedir('despachar'))[0] === 401)
    check('Sin la clave NO se barre', (await pedir('barrer'))[0] === 401)
    const d = await pedir('despachar', laura.c); n = (await suyas()).data
    check('El servidor entrega el aviso', d[0] === 200 && !!n?.[0]?.enviada_en, `${d.join(' ')} ${JSON.stringify(n?.[0]?.canales)}`)
    check('A las cuentas de prueba no se les escribe correo', n?.[0]?.canales?.correo === 'cuenta_de_prueba', JSON.stringify(n?.[0]?.canales))
    check('Prueba sin dispositivos: lo dice', (await pedir('prueba', duena.c))[1] === 'sin_dispositivos')
  }
  await laura.c.from('citas').update({ estado: 'cancelada' }).eq('id', c.data?.id)
  n = (await suyas()).data
  // La profesional independiente: constancia al aceptar y correo en su idioma
  const val = u['duena-domicilio'], { data: suyo } = await val.c.from('servicios_salon').select('servicio_clave').eq('salon_id', valeria.id).eq('activo', true).eq('revision', 'aprobado').limit(1).single()
  const pedir1 = async (mas = {}) => (await laura.c.from('citas').insert({ salon_id: valeria.id, servicio_clave: suyo?.servicio_clave, inicio: aMediodia(360 + Math.floor(Math.random() * 200)), modalidad: 'domicilio', direccion_servicio: 'Obarrio, calle 50, casa 1', metodo_preferido: 'efectivo', clienta_nombre: laura.nombre, ...mas }).select().single())
  const p1 = await pedir1(); check('Solicitud a la profesional', !!p1.data, p1.error?.message)
  await val.c.from('citas').update({ estado: 'aceptada' }).eq('id', p1.data?.id)
  const p2 = await pedir1({ reprogramada_de: p1.data?.id }); await laura.c.from('citas').update({ estado: 'cancelada' }).eq('id', p1.data?.id)
  await val.c.from('citas').update({ estado: 'aceptada' }).eq('id', p2.data?.id)
  const av = (await val.c.from('notificaciones').select('*').in('cita_id', [p1.data?.id, p2.data?.id])).data ?? [], ag = av.filter((x) => x.tipo === 'cita_agendada')
  check('Al aceptar, la profesional recibe «Cita agendada», ya leída y sin push', ag.length === 2 && ag.every((x) => x.leida_en && x.canales.push === 0), JSON.stringify(av.map((x) => [x.tipo, x.canales])))
  check('Al aceptar un cambio, el aviso trae la hora anterior', new Date(ag.find((x) => x.cita_id === p2.data?.id)?.datos.antes).getTime() === new Date(p1.data?.inicio).getTime())
  check('La cita agendada no lleva dirección ni teléfono', !/direccion|telefono|Obarrio/.test(JSON.stringify(ag)))
  check('Guarda el idioma de sus correos', !(await val.c.from('ajustes_avisos').upsert({ usuario_id: val.id, idioma: 'pt' }, { onConflict: 'usuario_id' })).error && !!(await val.c.from('ajustes_avisos').upsert({ usuario_id: val.id, idioma: 'fr' }, { onConflict: 'usuario_id' })).error)
  check('Nadie cambia el idioma de otra cuenta', !!(await laura.c.from('ajustes_avisos').upsert({ usuario_id: val.id, idioma: 'en' }, { onConflict: 'usuario_id' })).error)
  await val.c.from('ajustes_avisos').update({ idioma: 'es' }).eq('usuario_id', val.id); await laura.c.from('citas').update({ estado: 'cancelada' }).eq('id', p2.data?.id)
  check('Si la clienta cancela, la dueña recibe otro aviso y la solicitud queda leída', n?.length === 2 && n[1].tipo === 'cancelo_clienta' && !!n[0].leida_en, JSON.stringify(n?.map((x) => x.tipo)))
}

if (process.env.SITIO_URL) {
  const r = await fetch(`${process.env.SITIO_URL}/api/resenas`), d = await r.json().catch(() => null)
  const { data: demo } = await anon.from('salones').select('nombre').eq('es_demo', true)
  check('El sitio web solo recibe reseñas de negocios reales', r.ok && Array.isArray(d?.resenas) && !d.resenas.some((x) => demo.some((s) => s.nombre === x.negocio)), `(${r.status})`)
}

console.log('\nSillas del salón')
{
  const duenaC = u['duena-salon'].c, otraC = u['duena-domicilio'].c, salon = casa.id
  const guardar = (c, p_sillas, p_salon = salon) => c.rpc('guardar_sillas', { p_salon, p_sillas })
  const leer = async (c = duenaC) => (await c.from('sillas').select('*').eq('salon_id', salon).order('orden')).data ?? []
  const { data: gente } = await duenaC.from('equipo').select('id').eq('salon_id', salon).order('id')
  const alta = await guardar(duenaC, [{ nombre: ' Silla 1 ', equipo: [gente[0].id] }, { nombre: 'Uñas', equipo: gente.slice(0, 2).map((e) => e.id) }])
  const antes = await leer(), puestos = (await duenaC.from('sillas_equipo').select('*').eq('salon_id', salon)).data
  check('La dueña guarda sus sillas en orden y sin espacios de más', !alta.error && antes.map((s) => s.nombre).join() === 'Silla 1,Uñas', alta.error?.message)
  check('Cada persona queda en una sola silla', puestos?.length === Math.min(2, gente.length) && puestos.find((x) => x.equipo_id === gente[0].id)?.silla_id === antes[0]?.id)
  await guardar(duenaC, [{ id: antes[0].id, nombre: 'Uñas', equipo: [] }, { id: antes[1].id, nombre: 'Silla 1', equipo: [] }])
  const despues = await leer()
  check('Dos sillas pueden intercambiar su nombre y siguen siendo las mismas', despues.map((s) => `${s.id}${s.nombre}`).join() === `${antes[0].id}Uñas,${antes[1].id}Silla 1`)
  check('Dos sillas NO pueden llamarse igual', !!(await guardar(duenaC, [{ nombre: 'A' }, { nombre: 'a ' }])).error)
  check('Una silla NO puede quedar sin nombre', !!(await guardar(duenaC, [{ nombre: '  ' }])).error && (await leer()).length === 2)
  check('Otra dueña NO puede cambiar ni ver estas sillas', !!(await guardar(otraC, [])).error && !(await leer(otraC)).length && (await leer()).length === 2)
  check('Las sillas NO se escriben directo en la tabla', !!(await duenaC.from('sillas').insert({ salon_id: salon, nombre: 'X' })).error)
  check('Sin sesión NO se leen las sillas', !!(await anon.from('sillas').select('id').limit(1)).error)
  check('Quitar todas las sillas funciona', !(await guardar(duenaC, [])).error && !(await leer()).length)
}

console.log('\nVisitas por día')
{
  const total = async () => (await u['duena-salon'].c.from('visitas_perfil').select('tipo, total').eq('salon_id', casa.id)).data ?? []
  const suma = (xs) => xs.reduce((n, x) => n + x.total, 0), antes = await total()
  await Promise.all(Array.from({ length: 10 }, () => anon.rpc('registrar_visita', { p_salon: casa.id, p_tipo: 'perfil' })))
  const despues = await total()
  check('Diez visitas suman diez en el total del día', suma(despues) - suma(antes) === 10 && despues.length - antes.length <= 1, JSON.stringify(despues))
  check('Una clienta no lee las visitas de un negocio', !((await u.laura.c.from('visitas_perfil').select('tipo')).data ?? []).length)
}

console.log('\nInventario de administración')
{
  check('Una clienta NO puede leer el inventario', !!(await u.laura.c.rpc('admin_inventario', {})).error)
  check('Una dueña NO puede cambiar el inventario', !!(await u['duena-salon'].c.rpc('admin_inventario_guardar', { p_id: 'backend', p_datos: { nombre: 'x', clase: 'base', estado: 'retirado' } })).error)
  check('La tabla del inventario no se lee directo', !!(await u.laura.c.from('inventario').select('id')).error)
  if (process.env.SITIO_URL) {
    const t = (await u.laura.c.auth.getSession()).data?.session?.access_token
    check('El estado del servidor es solo para administración', (await fetch(`${process.env.SITIO_URL}/api/estado`)).status === 401 && (await fetch(`${process.env.SITIO_URL}/api/estado`, { headers: { authorization: `Bearer ${t}` } })).status === 403)
  }
}

console.log('\nDatos personales y seguridad')
for (const [t, c] of [['salones', 'telefono'], ['salones', 'yappy'], ['salones', 'direccion'], ['salones', 'lat'], ['resenas', 'autora_id']]) check(`Sin sesión no se lee ${t}.${c}`, !!(await anon.from(t).select(c).limit(1)).error)
for (const t of ['perfiles', 'direcciones', 'equipo_privado', 'citas_direccion', 'citas', 'certificados', 'documentos_negocio', 'notificaciones', 'administradoras']) { const r = await anon.from(t).select('*').limit(1); check(`Sin sesión, ${t} no entrega nada`, !!r.error || r.data.length === 0) }
for (const t of ['perfiles', 'direcciones', 'citas_direccion']) { const { data } = await duena.from(t).select('*'); check(`Una dueña no lee ${t} de sus clientas`, !(data ?? []).some((x) => (x.usuario_id ?? '') !== '' && x.usuario_id === u.mariana.id) && (t !== 'citas_direccion' || !(data ?? []).length)) }
check('El teléfono del equipo solo lo lee la dueña', !((await u.laura.c.from('equipo_privado').select('*')).data ?? []).length)
if (process.env.SITIO_URL) {
  for (const r of ['/', '/pro/', '/salon/', '/admin/', '/clave/', '/web/', '/web/negocios/']) { const h = await (await fetch(process.env.SITIO_URL + r)).text(); check(`${r} lleva política de contenido`, h.includes('Content-Security-Policy') && h.includes("object-src 'none'")) }
  const x = await fetch(`${process.env.SITIO_URL}/api/admin/dos-pasos`, { method: 'POST' })
  check('La API responde con encabezados de seguridad y exige sesión', x.status === 401 && x.headers.get('x-frame-options') === 'DENY' && x.headers.get('x-content-type-options') === 'nosniff')
}
console.log(`\nResultado: ${ok} correctas, ${fallas} fallidas`)
process.exitCode = fallas ? 1 : 0
