// Tiempo de traslado entre citas a domicilio: qué horas se ofrecen, qué acepta la base, qué ve cada quien y los avisos del camino.
// La corre `npm run pruebas` después de prueba-e2e, solo en el ambiente local: mueve fechas directo en la base.
import { createClient } from '@aws-amplifygen3/backend-client-js'
import { consultar, exigirAmbienteDePrueba } from './pruebas/entorno.mjs'

const URL_ = process.env.AMPLIFY_BACKEND_URL, KEY = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY, pass = process.env.PRUEBA_PASSWORD
if (!await exigirAmbienteDePrueba({ backend: URL_ })) throw new Error('Solo para el ambiente local')
let ok = 0, fallas = 0
const check = (n, c, x = '') => { c ? ok++ : fallas++; console.log(`${c ? '✓' : '✗'} ${n}${c ? '' : ' ' + JSON.stringify(x)}`) }
const entrar = async (email) => { const c = createClient(URL_, KEY, { auth: { sessionStore: 'memory' } }); await c.auth.signIn.email({ email, password: pass }); return c }
const sql = (q) => consultar(q, true).trim()
const mant = (q) => sql(`begin; select set_config('forher.mantenimiento', 'si', true); ${q}; commit;`)
const [ana, bea, pro] = await Promise.all(['prueba-laura@example.com', 'prueba-sofia@example.com', 'prueba-duena-domicilio@example.com'].map(entrar))
const anon = createClient(URL_, KEY, { auth: { sessionStore: 'memory' } })
const uidDe = async (c) => (await c.auth.getSession()).data.session.user.id
const [uAna, uBea, uPro] = await Promise.all([ana, bea, pro].map(uidDe))
for (const [c, u] of [[ana, uAna], [bea, uBea]]) await c.from('perfiles').upsert({ usuario_id: u, telefono: '6000-1234' }, { onConflict: 'usuario_id' })

// Un negocio propio de esta prueba: 8 a. m. a 8 p. m., servicio de 60 minutos
const id = Number(sql(`insert into public.salones (nombre, tipo, tipo_salon, descripcion, direccion, zona_texto, lat, lng, ofrece_salon, ofrece_domicilio, radio_km, hora_apertura, hora_cierre, color, es_demo, verificado, activo, owner_id)
  select 'Traslado (prueba)', 'independiente', tipo_salon, '', '', 'Obarrio', 8.985, -79.52, false, true, 40, '08:00', '20:00', color, true, true, true, null from public.salones where tipo = 'independiente' limit 1 returning id`).split('\n')[0])
sql(`insert into public.servicios_salon (salon_id, servicio_clave, precio_centavos, duracion_min, preparacion_min, activo, en_salon, a_domicilio, revision) values (${id}, 'manicura', 2000, 60, 0, true, false, true, 'aprobado') on conflict do nothing`)
const dias = Array.from({ length: 30 }, (_, i) => new Date(Date.now() + (25 + i) * 864e5)).filter((d) => d.getUTCDay() === 3).map((d) => d.toISOString().slice(0, 10)) // miércoles
const OBARRIO = [8.985, -79.52], CERCA = [8.995, -79.515], COSTA = [9.015, -79.465], ARRAIJAN = [8.95, -79.66]
const a = (dia, h) => new Date(`${dia}T${h}:00-05:00`).toISOString()
const pedir = (c, dia, h, p, mas = {}) => c.from('citas').insert({ salon_id: id, servicio_clave: 'manicura', servicios: ['manicura'], inicio: a(dia, h), modalidad: 'domicilio', direccion_servicio: 'Obarrio, Calle 58, PH Prueba 4B', metodo_preferido: 'efectivo', clienta_nombre: 'Prueba', idioma: 'es', ...(p ? { destino_lat: p[0], destino_lng: p[1] } : {}), ...mas }).select('id').maybeSingle()
const tomadas = async (c, dia, p, mas = {}) => { const { data, error } = await c.rpc('horas_tomadas', { p_salon: id, p_dia: dia, p_servicios: ['manicura'], ...(p ? { p_lat: p[0], p_lng: p[1] } : {}), ...mas }); if (error) throw new Error(error.message); return data.filter((x) => x.exacto).map((x) => new Date(x.inicio).toLocaleTimeString('en-GB', { timeZone: 'America/Panama', hour: '2-digit', minute: '2-digit' })).sort() }
const transporte = (t, extra = 0) => sql(`update public.salones set transporte = '${t}', traslado_extra_min = ${extra} where id = ${id}`)

try {
  const d = dias[0], una = await pedir(ana, d, '12:00', OBARRIO)
  check('Primera cita del día: se crea', !una.error, una.error?.message)
  const cerca = await tomadas(bea, d, CERCA), lejos = await tomadas(bea, d, ARRAIJAN), sinPunto = await tomadas(anon, d)
  check('Cerca: 11:00 y 13:00 ya no se ofrecen; 10:30 y 13:30 sí', ['11:00', '13:00'].every((h) => cerca.includes(h)) && !cerca.includes('10:30') && !cerca.includes('13:30'), cerca)
  check('Lejos: se apartan más horas que cerca', lejos.length > cerca.length && lejos.includes('13:30') && lejos.includes('10:30'), lejos)
  check('Sin punto se cuenta un traslado corriente', sinPunto.includes('13:00'), sinPunto)
  check('Sin sesión el punto no cambia la respuesta', String(await tomadas(anon, d, ARRAIJAN)) === String(sinPunto))
  transporte('moto'); const moto = await tomadas(bea, d, ARRAIJAN); transporte('transporte'); const bus = await tomadas(bea, d, ARRAIJAN); transporte('carro', 30); const extra = await tomadas(bea, d, CERCA); transporte('carro')
  check('En moto no se apartan más horas que en carro; en transporte público, sí', moto.length <= lejos.length && bus.length > lejos.length, [moto.length, lejos.length, bus.length])
  check('El tiempo extra que pide la profesional se respeta', extra.length > cerca.length, extra)
  const mal = await pedir(bea, d, '13:00', CERCA)
  check('La base rechaza la hora a la que no llegaría', mal.error?.code === 'WRITE_CONFLICT', mal)
  const bien = await pedir(bea, d, '13:30', CERCA)
  check('Y acepta la primera a la que sí llega', !bien.error, bien.error?.message)
  const junta = await pedir(ana, dias[1], '10:00', OBARRIO), junta2 = await pedir(ana, dias[1], '11:00', OBARRIO)
  check('Dos citas seguidas de la misma clienta en el mismo lugar no piden camino', !junta.error && !junta2.error, [junta.error?.message, junta2.error?.message])
  const pegada = await pedir(bea, dias[1], '12:00', OBARRIO)
  check('Otra clienta en la misma zona sí deja un margen', !!pegada.error, pegada.data)
  // Reprogramar no choca con la cita que se está cambiando
  const mueve = await pedir(ana, d, '12:30', OBARRIO, { reprogramada_de: una.data.id })
  check('Cambiar de hora respeta el camino a la cita que sigue', !!mueve.error, mueve.data)
  const mueve2 = await pedir(ana, d, '11:30', OBARRIO, { reprogramada_de: una.data.id })
  check('Cambiar a una hora que sí alcanza funciona', !mueve2.error, mueve2.error?.message)
  check('El que mira no ve puntos ni nombres', Object.keys((await bea.rpc('horas_tomadas', { p_salon: id, p_dia: d, p_servicios: ['manicura'] })).data[0]).sort().join() === 'exacto,fin,inicio,propia')

  // Lo que ve la profesional
  sql(`update public.salones set owner_id = null where id = ${id}`)
  check('Quien no es dueña no ve los traslados', !(await pro.rpc('mis_traslados', { p_salon: id })).data?.length)
  const suyo = Number(sql(`select id from public.salones where owner_id = '${uPro}' and tipo = 'independiente' limit 1`))
  sql(`update public.salones set owner_id = null where id = ${suyo}; update public.salones set owner_id = '${uPro}' where id = ${id}`)
  try {
    const t = (await pro.rpc('mis_traslados', { p_salon: id })).data ?? [], tb = t.find((x) => x.cita_id === bien.data.id)
    check('La dueña ve cuánto tarda y a qué hora sale', tb?.minutos >= 15 && new Date(a(d, '13:30')) - new Date(tb?.salir) === tb.minutos * 6e4 && tb.alcanza, tb)
    mant(`update public.citas set inicio = inicio - interval '60 minutes', fin = fin - interval '60 minutes' where id = ${bien.data.id}`)
    check('Si dos citas quedan pegadas, se lo dice', (await pro.rpc('mis_traslados', { p_salon: id })).data.find((x) => x.cita_id === bien.data.id)?.alcanza === false)
    // Avisos del camino
    await pro.from('citas').update({ estado: 'aceptada' }).eq('id', bien.data.id)
    const pronto = await pro.rpc('avisar_llegada', { p_cita: bien.data.id, p_tarde: 0 })
    check('No se avisa el camino de una cita de otro día', !!pronto.error)
    mant(`update public.citas set inicio = now() + interval '20 minutes', fin = now() + interval '80 minutes' where id = ${bien.data.id}`)
    check('A la hora de salir, un solo aviso a la profesional', (sql('select public.salidas_avisar()'), sql('select public.salidas_avisar()'), sql(`select count(*) from public.notificaciones where cita_id = ${bien.data.id} and tipo = 'cita_salir'`)) === '1')
    check('La clienta no puede avisar por la profesional', !!(await bea.rpc('avisar_llegada', { p_cita: bien.data.id, p_tarde: 0 })).error)
    const camino = await pro.rpc('avisar_llegada', { p_cita: bien.data.id, p_tarde: 0 }), av = async () => (await bea.from('notificaciones').select('tipo, datos').eq('cita_id', bien.data.id).in('tipo', ['cita_en_camino', 'cita_tarde'])).data
    check('«Voy en camino» le llega a la clienta', !camino.error && (await av()).map((x) => x.tipo).join() === 'cita_en_camino', [camino.error?.message, await av()])
    await pro.rpc('avisar_llegada', { p_cita: bien.data.id, p_tarde: 20 }); await pro.rpc('avisar_llegada', { p_cita: bien.data.id, p_tarde: 20 })
    const tarde = await av(); check('«Llego tarde» lo reemplaza y no se repite', tarde.length === 1 && tarde[0].tipo === 'cita_tarde' && !!tarde[0].datos.llega, tarde)
    check('La clienta ve la hora nueva y otra persona no', (await bea.from('citas_llegada').select('*').eq('cita_id', bien.data.id)).data?.[0]?.tarde_min === 20 && !(await ana.from('citas_llegada').select('*').eq('cita_id', bien.data.id)).data?.length)
    check('Nadie escribe esa hora a mano', !!(await pro.from('citas_llegada').update({ tarde_min: 5 }).eq('cita_id', bien.data.id).select()).error)
    check('La dueña elige cómo se mueve; otra cuenta no', !(await pro.from('salones').update({ transporte: 'moto' }).eq('id', id)).error && (await ana.from('salones').update({ transporte: 'carro' }).eq('id', id), sql(`select transporte from public.salones where id = ${id}`)) === 'moto')
  } finally { sql(`update public.salones set owner_id = null where id = ${id}; update public.salones set owner_id = '${uPro}' where id = ${suyo}`) }
} finally { mant(`delete from public.notificaciones where salon_id = ${id}; delete from public.citas where salon_id = ${id}; delete from public.salones where id = ${id}`) }
console.log(`\nResultado: ${ok} correctas, ${fallas} fallidas`)
process.exitCode = fallas ? 1 : 0
