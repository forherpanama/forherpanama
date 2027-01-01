// Las citas cuya hora ya pasó se cierran solas: estado, avisos, correo a la clienta y quién puede hacer qué.
// La corre `npm run pruebas` después de prueba-e2e, solo en el ambiente local: mueve las fechas directo en la base.
import { createClient } from '@aws-amplifygen3/backend-client-js'
import { consultar, exigirAmbienteDePrueba } from './pruebas/entorno.mjs'

const URL_ = process.env.AMPLIFY_BACKEND_URL, KEY = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY, SITIO = process.env.SITIO_URL, pass = process.env.PRUEBA_PASSWORD
if (!await exigirAmbienteDePrueba({ backend: URL_ })) throw new Error('Solo para el ambiente local')
let ok = 0, fallas = 0
const check = (n, c, x = '') => { c ? ok++ : fallas++; console.log(`${c ? '✓' : '✗'} ${n}${c ? '' : ' ' + JSON.stringify(x)}`) }
const entrar = async (email) => { const c = createClient(URL_, KEY, { auth: { sessionStore: 'memory' } }); await c.auth.signIn.email({ email, password: pass }); return c }
const cli = await entrar('success@simulator.amazonses.com'), duena = await entrar('prueba-duena-salon@example.com')
const uid = (await cli.auth.getSession()).data.session.user.id
const { data: [casa] } = await duena.from('salones').select('id, nombre').eq('nombre', 'Casa Lirio')
const despachar = async () => { const t = (await cli.auth.getSession()).data.session.access_token; return (await fetch(`${SITIO}/api/avisos/despachar`, { method: 'POST', headers: { authorization: `Bearer ${t}` } })).status }
const sql = (q) => consultar(q, true).trim()
const lee = async (id) => (await cli.from('citas').select('*').eq('id', id).single()).data
const avisosDe = (id) => sql(`select coalesce(string_agg(rol || ':' || tipo, ',' order by rol, tipo), '') from public.notificaciones where cita_id = ${id} and tipo in ('cita_por_cerrar', 'cita_sin_respuesta', 'cita_sin_cierre', 'cita_cancelada', 'cita_completada')`)
const correosDe = (id) => sql(`select coalesce(string_agg(tipo, ','), '') from public.correos_cita where cita_id = ${id}`)
let turno = 0
// Crea una cita real y la corre en el tiempo: empezó hace «horas» y dura una
async function cita(horas, estado, mas = {}) {
  const dia = new Date(Date.now() + (40 + turno++) * 864e5).toLocaleDateString('en-CA', { timeZone: 'America/Panama' })
  const { data, error } = await cli.from('citas').insert({ salon_id: casa.id, servicio_clave: 'manicura', inicio: new Date(`${dia}T12:00:00-05:00`).toISOString(), metodo_preferido: 'efectivo', clienta_nombre: 'Vencida (prueba)', idioma: 'es' }).select().single()
  if (error) throw new Error(`No se creó la cita: ${error.message}`)
  if (estado !== 'solicitada') await duena.from('citas').update({ estado: 'aceptada' }).eq('id', data.id)
  if (estado === 'en_curso') await duena.from('citas').update({ estado }).eq('id', data.id)
  if (mas.pagada) await duena.from('citas').update({ pagada: true, metodo_pago: 'efectivo' }).eq('id', data.id)
  sql(`begin; select set_config('forher.mantenimiento', 'si', true); update public.citas set inicio = now() - interval '${horas} hours', fin = now() - interval '${horas - 1} hours' where id = ${data.id}; commit;`)
  return data.id
}

const a = await cita(0.1, 'solicitada'), vieja = await cita(120, 'solicitada'), b = await cita(2, 'aceptada'), c = await cita(26, 'aceptada'), d = await cita(26, 'en_curso'), e = await cita(26, 'aceptada', { pagada: true }), f = await cita(3, 'en_curso'), g = await cita(-5, 'aceptada')
const tarde = await duena.from('citas').update({ estado: 'aceptada' }).eq('id', a).select()
check('El negocio NO puede aceptar una solicitud después de su hora', !!tarde.error || !tarde.data?.length, tarde)
const falso = await duena.from('citas').update({ estado: 'cancelada', motivo_cancelacion: 'sin_cierre' }).eq('id', g).select()
check('El negocio NO puede usar un motivo del sistema', !!falso.error, falso.data)
const suya = await cli.from('citas').update({ estado: 'cancelada' }).eq('id', b).select()
check('La clienta NO puede cancelar una cita que ya terminó', !!suya.error || !suya.data?.length, suya.data)
check('Nadie con sesión puede llamar el cierre', !!(await duena.rpc('citas_vencer', {})).error && !!(await cli.rpc('citas_vencer', {})).error)

check('El servidor corre el cierre', await despachar() === 200)
const r = Object.fromEntries(await Promise.all(Object.entries({ a, vieja, b, c, d, e, f, g }).map(async ([k, id]) => [k, await lee(id)])))
const es = (x, estado, por = null, motivo = null) => x.estado === estado && x.cancelada_por === por && x.motivo_cancelacion === motivo
check('Solicitud sin respuesta: cancelada por el sistema', es(r.a, 'cancelada', 'sistema', 'sin_respuesta'), r.a)
check('También la de hace 5 días', es(r.vieja, 'cancelada', 'sistema', 'sin_respuesta'), r.vieja)
check('Confirmada que terminó hace 1 hora: sigue abierta para que el negocio la cierre', es(r.b, 'aceptada'), r.b)
check('Confirmada sin cerrar en 24 horas: cancelada por el sistema', es(r.c, 'cancelada', 'sistema', 'sin_cierre'), r.c)
check('En curso sin terminar en 24 horas: atendida', es(r.d, 'completada'), r.d)
check('Pagada y sin cerrar en 24 horas: atendida', es(r.e, 'completada'), r.e)
check('En curso de hoy: no se toca', es(r.f, 'en_curso'), r.f)
check('Una cita futura no se toca', es(r.g, 'aceptada'), r.g)

check('Sin respuesta: aviso a la clienta y al negocio', avisosDe(a) === 'clienta:cita_sin_respuesta,negocio:cita_sin_respuesta', avisosDe(a))
check('Sin respuesta: la clienta recibe su correo', correosDe(a) === 'rechazada', correosDe(a))
check('La vieja se cierra sin avisos ni correos', avisosDe(vieja) === '' && correosDe(vieja) === '', [avisosDe(vieja), correosDe(vieja)])
check('Por cerrar: el negocio recibe la pregunta', avisosDe(b) === 'negocio:cita_por_cerrar', avisosDe(b))
check('Sin cerrar: aviso a las dos partes, sin correo a la clienta', avisosDe(c) === 'clienta:cita_sin_cierre,negocio:cita_sin_cierre' && correosDe(c) === '', [avisosDe(c), correosDe(c)])
check('Atendida sola: la clienta puede calificar', avisosDe(d) === 'clienta:cita_completada', avisosDe(d))
const antes = sql('select count(*) from public.notificaciones'); await despachar()
check('Repetir el cierre no manda nada dos veces', sql('select count(*) from public.notificaciones') === antes && correosDe(a) === 'rechazada')

const cierra = await duena.from('citas').update({ estado: 'completada' }).eq('id', b).select().single()
check('El negocio cierra a tiempo la que sí atendió', cierra.data?.estado === 'completada', cierra.error?.message)
check('Al cerrarla, la pregunta deja de estar pendiente', sql(`select count(*) from public.notificaciones where cita_id = ${b} and tipo = 'cita_por_cerrar' and leida_en is null`) === '0')
const resena = await cli.from('resenas').insert({ cita_id: d, salon_id: casa.id, estrellas: 5, autora_nombre: 'Vencida (prueba)' }).select()
check('La clienta califica la que se cerró como atendida', !resena.error, resena.error?.message)
await duena.from('citas').update({ estado: 'completada' }).eq('id', f); await cli.from('citas').update({ estado: 'cancelada' }).eq('id', g)
// A los 7 días, de una cita a domicilio solo queda el barrio
const profe = await entrar('prueba-duena-domicilio@example.com'), { data: [val] } = await profe.from('salones').select('id').like('nombre', 'Valeria Nails%')
const aCasa = (await cli.from('citas').insert({ salon_id: val.id, servicio_clave: 'manicura', modalidad: 'domicilio', direccion_servicio: 'San Francisco, Calle 74, PH Prueba 4B', inicio: new Date(Date.now() + 80 * 864e5).toISOString(), metodo_preferido: 'efectivo', clienta_nombre: 'Vencida (prueba)', idioma: 'es' }).select().single()).data
await profe.from('citas').update({ estado: 'aceptada' }).eq('id', aCasa.id)
const completa = (await lee(aCasa.id)).direccion_servicio
sql(`begin; select set_config('forher.mantenimiento', 'si', true); update public.citas set inicio = now() - interval '8 days', fin = now() - interval '191 hours' where id = ${aCasa.id}; commit;`)
await despachar(); const corta = await lee(aCasa.id)
check('A domicilio, pasada una semana: cancelada y solo con el barrio', completa.includes('Calle 74') && corta.estado === 'cancelada' && !corta.direccion_servicio.includes('Calle 74') && sql(`select count(*) from public.citas_direccion where cita_id = ${aCasa.id}`) === '0', [completa, corta.estado, corta.direccion_servicio])
const cuentas = sql(`begin; insert into public.administradoras (usuario_id) values ('${uid}') on conflict do nothing; update public.ajustes_plataforma set valor = false where clave = 'admin_dos_pasos'; select set_config('request.jwt.claims', '{"sub":"${uid}"}', true); select (public.cifras_negocio(${casa.id}, now() - interval '7 days') ->> 'sin_respuesta')::int >= 2; rollback;`).split('\n').pop()
check('Administración sigue contando las solicitudes sin respuesta', cuentas === 't', cuentas)
console.log(`\nResultado: ${ok} correctas, ${fallas} fallidas`)
process.exitCode = fallas ? 1 : 0
