// Catálogo de servicios: un certificado de depilación vale para todas las zonas y la clienta ve solo lo prendido. Todo se deshace al final.
//   Uso SOLO local: la corre npm run pruebas
import { createClient } from '@aws-amplifygen3/backend-client-js'
import { consultar, exigirAmbienteDePrueba } from './pruebas/entorno.mjs'

const URL_ = process.env.AMPLIFY_BACKEND_URL
if (!await exigirAmbienteDePrueba({ backend: URL_ })) throw new Error('Solo para el ambiente local')
const idDe = async (email) => { const c = createClient(URL_, process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY, { auth: { sessionStore: 'memory' } }); await c.auth.signIn.email({ email, password: process.env.PRUEBA_PASSWORD }); return (await c.auth.getSession()).data.session.user.id }
const PRO = await idDe('prueba-laura@example.com'), ADMIN = await idDe('prueba-mariana@example.com')

const JPG = 'data:image/jpeg;base64,/9j/4AAQSkZJRg=='
let bien = 0
const fallos = []
const check = (que, ok, detalle = '') => { if (ok) { bien++; console.log(`  ✓ ${que}`) } else { fallos.push(que); console.log(`  ✗ ${que} ${detalle}`) } }
// Cada paso dice como quién se hace; al final imprime el estado de los servicios del negocio de prueba
function escena(pasos) {
  const como = (rol, id) => `set local role ${rol}; select set_config('request.jwt.claims', '${id ? JSON.stringify({ sub: id, role: rol }) : ''}', true);`
  const sql = `begin;
    insert into public.administradoras(usuario_id, dos_pasos_en) values ('${ADMIN}', now()) on conflict (usuario_id) do update set dos_pasos_en = now();
    update public.ajustes_plataforma set valor = false where clave = 'admin_dos_pasos';
    insert into public.salones(id, nombre, tipo, lat, lng, ofrece_salon, ofrece_domicilio, radio_km, verificado, activo, es_demo, alta, owner_id) overriding system value
      values (990001, 'Catálogo (prueba)', 'independiente', 8.98, -79.5, false, true, 10, true, true, false, 'aprobada', '${PRO}');
    ${pasos.map(([quien, x]) => `${{ pro: como('authenticated', PRO), admin: como('authenticated', ADMIN), anonima: como('anon'), base: 'reset role;' }[quien]} ${x}`).join('\n')}
    rollback;`
  return consultar(sql, true).split('\n').filter((l) => l.startsWith('>')).map((l) => l.slice(1))
}
const agrega = (...claves) => `insert into public.servicios_salon(salon_id, servicio_clave, precio_centavos, duracion_min, activo, a_domicilio, en_salon) values ${claves.map((k) => `(990001, '${k}', 2000, 30, true, true, false)`).join()};`
const certificado = (k) => `insert into public.certificados(salon_id, servicio_clave, nombre, archivo) values (990001, '${k}', 'c', '${JPG}');`
const estado = `select '>' || coalesce(string_agg(servicio_clave || ':' || revision, ',' order by servicio_clave), '') from public.servicios_salon where salon_id = 990001;`
const avisos = `select '>' || coalesce(string_agg(tipo || ':' || (datos ->> 'servicios'), '|' order by id), '') from public.notificaciones where salon_id = 990001;`

console.log('\nCatálogo y certificados')
check('Hay 32 servicios y 3 son solo para mayores de edad', consultar(`select count(*) || '/' || count(*) filter (where solo_adultas) from public.servicios`, true).trim() === '32/3')
check('Ningún orden se repite en su zona', consultar('select count(*) from (select 1 from public.servicios group by zona, orden having count(*) > 1) x', true).trim() === '0')
check('Ningún negocio real recibió servicios que no pidió', consultar(`select count(*) from public.servicios_salon v join public.salones s on s.id = v.salon_id where not s.es_demo and v.servicio_clave in ('depilacion_bozo','depilacion_completa','bronceado')`, true).trim() === '0')

let r = escena([['pro', agrega('depilacion_piernas', 'depilacion_intima', 'masaje') + certificado('depilacion_piernas')], ['anonima', estado], ['admin', `select public.revisar_servicio(990001, 'depilacion_piernas', true);`],
  ['base', estado], ['base', avisos], ['pro', agrega('depilacion_bozo', 'bronceado')], ['base', estado], ['anonima', estado],
  ['pro', `update public.servicios_salon set activo = false where salon_id = 990001 and servicio_clave = 'depilacion_intima';`], ['anonima', estado]])
check('Sin certificado aprobado, la clienta no ve nada', r[0] === '', r[0])
check('Un certificado de depilación aprueba todas sus zonas y nada más', r[1] === 'depilacion_intima:aprobado,depilacion_piernas:aprobado,masaje:en_revision', r[1])
check('La profesional recibe un solo aviso con las dos zonas', r[2] === 'servicio_aprobado:["depilacion_intima", "depilacion_piernas"]', r[2])
check('Otra zona entra aprobada; un servicio distinto, no', /depilacion_bozo:aprobado/.test(r[3]) && /bronceado:en_revision/.test(r[3]), r[3])
check('La clienta ve las tres zonas prendidas', r[4] === 'depilacion_bozo:aprobado,depilacion_intima:aprobado,depilacion_piernas:aprobado', r[4])
check('Lo que la profesional apaga deja de verse', r[5] === 'depilacion_bozo:aprobado,depilacion_piernas:aprobado', r[5])

r = escena([['pro', agrega('depilacion_piernas', 'depilacion_axilas') + certificado('depilacion_piernas')], ['admin', `select public.revisar_servicio(990001, 'depilacion_piernas', false, 'No se lee');`], ['base', estado], ['base', avisos],
  ['pro', `update public.servicios_salon set revision = 'aprobado' where salon_id = 990001; ` + agrega('depilacion_brazos')], ['base', estado]])
check('Un certificado devuelto no aprueba ni rechaza a las demás zonas', r[0] === 'depilacion_axilas:en_revision,depilacion_piernas:rechazado', r[0])
check('El aviso dice cuál corregir', r[1] === 'servicio_rechazado:["depilacion_piernas"]', r[1])
check('La profesional no puede aprobarse sola', !/:aprobado/.test(r[2]), r[2])

console.log(`\nCatálogo: ${bien} bien, ${fallos.length} mal`)
if (fallos.length) process.exitCode = 1
