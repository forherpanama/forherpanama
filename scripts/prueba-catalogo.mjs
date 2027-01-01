// Catálogo de servicios: un certificado de depilación vale para todas las zonas y la clienta ve solo lo prendido. Todo se deshace al final.
//   Uso SOLO local: la corre npm run pruebas
import { createClient } from '@aws-amplifygen3/backend-client-js'
import { consultar, exigirAmbienteDePrueba } from './pruebas/entorno.mjs'

const URL_ = process.env.AMPLIFY_BACKEND_URL
if (!await exigirAmbienteDePrueba({ backend: URL_ })) throw new Error('Solo para el ambiente local')
const cliente = () => createClient(URL_, process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY, { auth: { sessionStore: 'memory' } })
const entrar = async (email) => { const c = cliente(); await c.auth.signIn.email({ email, password: process.env.PRUEBA_PASSWORD }); return [c, (await c.auth.getSession()).data.session.user.id] }
const [pro, PRO] = await entrar('prueba-laura@example.com'), [admin, ADMIN] = await entrar('prueba-mariana@example.com'), anonima = cliente()
const sql = (x) => consultar(x, true).trim()

const JPG = 'data:image/jpeg;base64,/9j/4AAQSkZJRg=='
let bien = 0
const fallos = []
const check = (que, ok, detalle = '') => { if (ok) { bien++; console.log(`  ✓ ${que}`) } else { fallos.push(que); console.log(`  ✗ ${que} ${detalle}`) } }
const S = 990001
const sinError = ({ data, error }) => { if (error) throw new Error(error.message); return data }
const nuevo = () => { limpiar(); sql(`insert into public.salones(id, nombre, tipo, lat, lng, ofrece_salon, ofrece_domicilio, radio_km, verificado, activo, es_demo, alta, owner_id) overriding system value values (${S}, 'Catálogo (prueba)', 'independiente', 8.98, -79.5, false, true, 10, true, true, false, 'aprobada', '${PRO}')`) }
const limpiar = () => sql(['notificaciones', 'certificados', 'servicios_salon'].map((t) => `delete from public.${t} where salon_id = ${S};`).join('') + `delete from public.salones where id = ${S};`)
const agrega = async (...claves) => sinError(await pro.from('servicios_salon').insert(claves.map((k) => ({ salon_id: S, servicio_clave: k, precio_centavos: 2000, duracion_min: 30, activo: true, a_domicilio: true, en_salon: false }))))
const certificado = async (k) => sinError(await pro.from('certificados').insert({ salon_id: S, servicio_clave: k, nombre: 'c', archivo: JPG }))
const revisa = async (k, aprobar, nota) => sinError(await admin.rpc('revisar_servicio', { p_salon: S, p_servicio: k, p_aprobar: aprobar, ...(nota && { p_nota: nota }) }))
const estado = () => sql(`select coalesce(string_agg(servicio_clave || ':' || revision, ',' order by servicio_clave), '') from public.servicios_salon where salon_id = ${S}`)
const visto = async () => sinError(await anonima.from('servicios_salon').select('servicio_clave').eq('salon_id', S)).map((x) => x.servicio_clave).sort().join()
const avisos = () => sql(`select coalesce(string_agg(tipo || ':' || (datos ->> 'servicios'), '|' order by id), '') from public.notificaciones where salon_id = ${S}`)

console.log('\nCatálogo y certificados')
check('Hay 32 servicios y 3 son solo para mayores de edad', consultar(`select count(*) || '/' || count(*) filter (where solo_adultas) from public.servicios`, true).trim() === '32/3')
check('Ningún orden se repite en su zona', consultar('select count(*) from (select 1 from public.servicios group by zona, orden having count(*) > 1) x', true).trim() === '0')
check('Ningún negocio real recibió servicios que no pidió', consultar(`select count(*) from public.servicios_salon v join public.salones s on s.id = v.salon_id where not s.es_demo and v.servicio_clave in ('depilacion_bozo','depilacion_completa','bronceado')`, true).trim() === '0')

const eraAdmin = sql(`select count(*) from public.administradoras where usuario_id = '${ADMIN}'`) !== '0', dosPasos = sql(`select valor from public.ajustes_plataforma where clave = 'admin_dos_pasos'`) === 't'
try {
  sql(`insert into public.administradoras(usuario_id) values ('${ADMIN}') on conflict do nothing; update public.ajustes_plataforma set valor = false where clave = 'admin_dos_pasos'`)
  nuevo()
  await agrega('depilacion_piernas', 'depilacion_intima', 'masaje'); await certificado('depilacion_piernas')
  check('Sin certificado aprobado, la clienta no ve nada', await visto() === '', await visto())
  await revisa('depilacion_piernas', true)
  check('Un certificado de depilación aprueba todas sus zonas y nada más', estado() === 'depilacion_intima:aprobado,depilacion_piernas:aprobado,masaje:en_revision', estado())
  check('La profesional recibe un solo aviso con las dos zonas', avisos() === 'servicio_aprobado:["depilacion_intima", "depilacion_piernas"]', avisos())
  await agrega('depilacion_bozo', 'bronceado')
  check('Otra zona entra aprobada; un servicio distinto, no', /depilacion_bozo:aprobado/.test(estado()) && /bronceado:en_revision/.test(estado()), estado())
  check('La clienta ve las tres zonas prendidas', await visto() === 'depilacion_bozo,depilacion_intima,depilacion_piernas', await visto())
  sinError(await pro.from('servicios_salon').update({ activo: false }).eq('salon_id', S).eq('servicio_clave', 'depilacion_intima'))
  check('Lo que la profesional apaga deja de verse', await visto() === 'depilacion_bozo,depilacion_piernas', await visto())

  nuevo()
  await agrega('depilacion_piernas', 'depilacion_axilas'); await certificado('depilacion_piernas')
  await revisa('depilacion_piernas', false, 'No se lee')
  check('Un certificado devuelto no aprueba ni rechaza a las demás zonas', estado() === 'depilacion_axilas:en_revision,depilacion_piernas:rechazado', estado())
  check('El aviso dice cuál corregir', avisos() === 'servicio_rechazado:["depilacion_piernas"]', avisos())
  await pro.from('servicios_salon').update({ revision: 'aprobado' }).eq('salon_id', S); await agrega('depilacion_brazos')
  check('La profesional no puede aprobarse sola', !/:aprobado/.test(estado()), estado())
} finally {
  limpiar()
  sql(`update public.ajustes_plataforma set valor = ${dosPasos} where clave = 'admin_dos_pasos'; ${eraAdmin ? '' : `delete from public.administradoras where usuario_id = '${ADMIN}'`}`)
}

console.log(`\nCatálogo: ${bien} bien, ${fallos.length} mal`)
if (fallos.length) process.exitCode = 1
