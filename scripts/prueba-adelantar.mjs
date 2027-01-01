// Atender una cita antes de su hora: quién puede, qué hora queda, el espacio que se libera y el aviso a la clienta.
// La corre `npm run pruebas` después de prueba-e2e, solo en el ambiente local.
import { createClient } from '@aws-amplifygen3/backend-client-js'
import { consultar, exigirAmbienteDePrueba } from './pruebas/entorno.mjs'

const URL_ = process.env.AMPLIFY_BACKEND_URL, KEY = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY, SITIO = process.env.SITIO_URL, pass = process.env.PRUEBA_PASSWORD
if (!await exigirAmbienteDePrueba({ backend: URL_ })) throw new Error('Solo para el ambiente local')
let ok = 0, fallas = 0
const check = (n, c, x = '') => { c ? ok++ : fallas++; console.log(`${c ? '✓' : '✗'} ${n}${c ? '' : ' ' + JSON.stringify(x)}`) }
const entrar = async (email) => { const c = createClient(URL_, KEY, { auth: { sessionStore: 'memory' } }); await c.auth.signIn.email({ email, password: pass }); return c }
const [cli, otra, duena, profe] = await Promise.all(['success@simulator.amazonses.com', 'prueba-laura@example.com', 'prueba-duena-salon@example.com', 'prueba-duena-domicilio@example.com'].map(entrar))
const { data: [casa] } = await duena.from('salones').select('id').eq('nombre', 'Casa Lirio'), { data: [val] } = await profe.from('salones').select('id').like('nombre', 'Valeria Nails%')
const sql = (q) => consultar(q, true).trim()
const lee = async (id) => (await cli.from('citas').select('*').eq('id', id).single()).data
const tareas = (id) => JSON.parse(sql(`select coalesce(json_agg(t order by orden), '[]') from public.cita_tareas t where cita_id = ${id}`))
const ya = (c, x) => c.rpc('atender_ahora', { p_cita: x })
const a = (dias, hora = '10:00') => new Date(`${new Date(Date.now() + dias * 864e5).toLocaleDateString('en-CA', { timeZone: 'America/Panama' })}T${hora}:00-05:00`).toISOString()
async function pide(quien, salon, inicio, mas = {}) {
  const dom = salon === val.id
  return quien.from('citas').insert({ salon_id: salon, servicio_clave: 'manicura', modalidad: dom ? 'domicilio' : 'salon', direccion_servicio: dom ? 'San Francisco, Calle 74, PH Prueba 4B' : null, inicio, metodo_preferido: 'efectivo', clienta_nombre: 'Adelanto (prueba)', idioma: 'es', ...mas }).select().single()
}
const correo = async (c, id) => { const t = (await c.auth.getSession()).data.session.access_token; return (await (await fetch(`${SITIO}/api/cita-adelantada`, { method: 'POST', headers: { authorization: `Bearer ${t}`, 'content-type': 'application/json' }, body: JSON.stringify({ cita_id: id }) })).json()).resultado }

for (const [nombre, negocio, salon, dia] of [['Salón', duena, casa.id, 95], ['Independiente', profe, val.id, 96]]) {
  const inicio = a(dia), r = await pide(cli, salon, inicio, { inicio_agendado: a(1) }), id = r.data?.id
  if (!id) { check(`${nombre}: se pide la cita`, false, r.error?.message); continue }
  check(`${nombre}: la app no puede inventar la hora pactada`, r.data.inicio_agendado === null)
  check(`${nombre}: sin aceptar no se inicia`, !!(await ya(negocio, id)).error && (await lee(id)).estado === 'solicitada')
  await negocio.from('citas').update({ estado: 'aceptada' }).eq('id', id)
  const directo = [await negocio.from('citas').update({ estado: 'en_curso' }).eq('id', id).select(), await negocio.from('citas').update({ estado: 'completada' }).eq('id', id).select()]
  check(`${nombre}: sin confirmar, la base no deja iniciarla ni terminarla antes`, directo.every((x) => x.error) && (await lee(id)).estado === 'aceptada', directo.map((x) => x.error?.message))
  check(`${nombre}: ni la clienta ni otra cuenta pueden`, !!(await ya(cli, id)).error && !!(await ya(otra, id)).error && !!(await ya(negocio === duena ? profe : duena, id)).error)
  check(`${nombre}: mientras tanto, esa hora sigue ocupada`, !!(await pide(otra, salon, inicio, negocio === duena ? { profesional_id: tareas(id)[0]?.equipo_id } : {})).error)
  const antes = tareas(id), { error } = await ya(negocio, id), c = await lee(id), t = tareas(id), dura = +new Date(r.data.fin) - +new Date(r.data.inicio)
  check(`${nombre}: confirmada, empieza ahora y guarda la hora pactada`, !error && c.estado === 'en_curso' && Math.abs(new Date(c.inicio) - Date.now()) < 15000 && +new Date(c.inicio_agendado) === +new Date(inicio) && Math.abs(new Date(c.fin) - new Date(c.inicio) - dura) < 5, [error?.message, c])
  if (negocio === duena) check('Salón: la agenda de la colaboradora se mueve igual', t.length === antes.length && t.length > 0 && t[0].equipo_id === antes[0].equipo_id && +new Date(t[0].inicio) === +new Date(c.inicio), t)
  const nueva = await pide(otra, salon, inicio, negocio === duena ? { profesional_id: antes[0]?.equipo_id } : {})
  check(`${nombre}: el espacio anterior queda libre para otra clienta`, !nueva.error, nueva.error?.message)
  if (nueva.data) await otra.from('citas').update({ estado: 'cancelada' }).eq('id', nueva.data.id)
  check(`${nombre}: la clienta recibe su aviso, una vez`, sql(`select count(*) from public.notificaciones where cita_id = ${id} and tipo = 'cita_adelantada' and rol = 'clienta'`) === '1' && !!(await ya(negocio, id)).error)
  const e = [await correo(negocio, id), await correo(negocio, id)]
  check(`${nombre}: y un solo correo`, e.join() === 'enviado,ya_enviado', e)
  const fin = await negocio.from('citas').update({ estado: 'completada', pagada: true, metodo_pago: 'efectivo' }).eq('id', id).select().single()
  check(`${nombre}: se termina y se cobra como siempre`, fin.data?.estado === 'completada' && fin.data.pagada, fin.error?.message)
  const res = await cli.from('resenas').insert({ cita_id: id, salon_id: salon, estrellas: 5, autora_nombre: 'Adelanto (prueba)' }).select()
  check(`${nombre}: la clienta puede calificarla`, !res.error, res.error?.message)
}
{ // A menos de 30 minutos no cambia nada
  const r = await pide(cli, casa.id, a(97)); await duena.from('citas').update({ estado: 'aceptada' }).eq('id', r.data.id)
  sql(`begin; select set_config('forher.mantenimiento', 'si', true); update public.citas set inicio = now() + interval '20 minutes', fin = now() + interval '80 minutes' where id = ${r.data.id}; commit;`)
  const x = await duena.from('citas').update({ estado: 'en_curso' }).eq('id', r.data.id).select().single(), c = await lee(r.data.id)
  check('A 20 minutos se inicia sin preguntar y conserva su hora', !x.error && c.estado === 'en_curso' && c.inicio_agendado === null && new Date(c.inicio) > Date.now(), x.error?.message)
  await duena.from('citas').update({ estado: 'completada' }).eq('id', r.data.id)
}
console.log(`\nResultado: ${ok} correctas, ${fallas} fallidas`)
process.exitCode = fallas ? 1 : 0
