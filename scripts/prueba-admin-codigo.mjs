// Administración exige su propio código: ni la contraseña ni el código por correo bastan para ver datos.
// La corre `npm run pruebas`, solo en el ambiente local, con una cuenta de prueba. Al final deja la cuenta y el ajuste como estaban.
import { createClient } from '@aws-amplifygen3/backend-client-js'
import { codigoDe } from '../server/codigo.mjs'
import { consultar, exigirAmbienteDePrueba } from './pruebas/entorno.mjs'

const URL_ = process.env.AMPLIFY_BACKEND_URL, KEY = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY, SITIO = process.env.SITIO_URL, pass = process.env.PRUEBA_PASSWORD
if (!await exigirAmbienteDePrueba({ backend: URL_ })) throw new Error('Solo para el ambiente local')
let ok = 0, fallas = 0
const check = (n, c, x = '') => { c ? ok++ : fallas++; console.log(`${c ? '✓' : '✗'} ${n}${c ? '' : ' ' + JSON.stringify(x)}`) }
const correo = 'prueba-estilista@example.com', yo = `(select id from auth."user" where email='${correo}')`
// Como el navegador: manda el pase que recibió al escribir el código
const cliente = () => {
  const c = createClient(URL_, KEY, { auth: { sessionStore: 'memory' }, global: { fetch: (u, o = {}) => { const headers = new Headers(o.headers ?? u.headers); if (c.pase) headers.set('x-admin-pase', c.pase); return fetch(u, { ...o, headers }) } } })
  return c
}
const api = async (c, ruta, cuerpo) => { const t = (await c.auth.getSession()).data?.session?.access_token; const r = await fetch(`${SITIO}/api/admin/${ruta}`, { method: 'POST', headers: { authorization: `Bearer ${t}`, 'content-type': 'application/json' }, body: JSON.stringify(cuerpo ?? {}) }); return { estado: r.status, ...await r.json() } }
const codigo = async (c, accion, n) => { const r = await api(c, 'codigo', { accion, codigo: n, pase: c.pase }); if (r.pase) c.pase = r.pase; return r }
const ve = async (c) => !(await c.rpc('admin_cuentas', {})).error
const paso = () => Math.floor(Date.now() / 30000)
const secretoDe = (uri) => new URL(uri.replace('otpauth://', 'https://x/')).searchParams.get('secret')

const a = cliente()
try {
  consultar(`insert into administradoras (usuario_id) select id from auth."user" where email='${correo}' on conflict do nothing; update ajustes_plataforma set valor=true where clave='admin_dos_pasos'`, true)
  await a.auth.signIn.email({ email: correo, password: pass })
  check('Sin 2 pasos no se crea el código', (await codigo(a, 'crear')).resultado === 'sin_dos_pasos')
  const en = await a.auth.twoFactor.enable({ password: pass })
  const cuenta = secretoDe(en.data.totpURI)
  await a.auth.twoFactor.verifyTotp({ code: codigoDe(cuenta, paso()) })
  check('La cuenta queda con 2 pasos', (await api(a, 'dos-pasos')).resultado === 'activa')
  check('Con 2 pasos y sin el código no se ve administración', !(await ve(a)))
  check('La primera vez pide crearlo', (await codigo(a, 'estado')).resultado === 'nuevo')
  const n = await codigo(a, 'crear')
  check('Se crea con su propio enlace', n.resultado === 'creado' && secretoDe(n.enlace) === n.secreto && n.secreto !== cuenta, n.resultado)
  check('El código de la cuenta no sirve', (await codigo(a, 'confirmar', codigoDe(cuenta, paso()))).resultado === 'codigo')
  const usado = codigoDe(n.secreto, paso())
  check('El código propio abre administración', (await codigo(a, 'confirmar', usado)).resultado === 'abierta' && await ve(a))
  check('No se puede crear otro encima', (await codigo(a, 'crear')).resultado === 'ya_existe')
  for (const t of ['admin_codigos', 'admin_sesiones']) check(`Ni la administradora lee ${t}`, !!(await a.from(t).select('*')).error)
  check('Ni llama a las funciones del servidor', !!(await a.rpc('admin_codigo_correcto', { p_usuario: 'x', p_paso: 1, p_huella: 'x' })).error && !!(await a.rpc('admin_codigo_intento', { p_usuario: 'x' })).error)

  const b = cliente(); await b.auth.signIn.email({ email: correo, password: pass })
  await b.auth.twoFactor.verifyBackupCode({ code: en.data.backupCodes[0] })
  check('El pase llega hasta la base', consultar('select count(*) from admin_sesiones where sin_pase', true).trim() === '0')
  b.pase = 'inventado'
  check('Otra sesión de la misma cuenta empieza cerrada', (await codigo(b, 'estado')).resultado === 'pide' && !(await ve(b)))
  check('El pase de una cuenta no le sirve a otra', await (async () => { const o = cliente(); await o.auth.signIn.email({ email: 'prueba-laura@example.com', password: pass }); o.pase = a.pase; return !(await ve(o)) })())
  check('Un código ya usado no sirve otra vez', (await codigo(b, 'confirmar', usado)).resultado === 'codigo' && !(await ve(b)))
  await b.auth.twoFactor.disable({ password: pass })
  const otra = await b.auth.twoFactor.enable({ password: pass }); await b.auth.twoFactor.verifyTotp({ code: codigoDe(secretoDe(otra.data.totpURI), paso()) })
  await api(b, 'dos-pasos')
  check('Cambiar la app de la cuenta no abre administración', (await codigo(b, 'estado')).resultado === 'pide' && !(await ve(b)))
  for (let i = 0; i < 5; i++) await codigo(b, 'confirmar', '000000')
  check('Tras varios fallos se bloquea, aun con el código correcto', (await codigo(b, 'confirmar', codigoDe(n.secreto, paso() + 1))).resultado === 'espera' && !(await ve(b)))
  consultar(`update admin_codigos set bloqueado_hasta = now() - interval '1 minute' where usuario_id=${yo}`, true)
  check('Al pasar el bloqueo, el código correcto entra', (await codigo(b, 'confirmar', codigoDe(n.secreto, paso() + 1))).resultado === 'abierta' && await ve(b))
  await b.auth.twoFactor.disable({ password: pass }); await api(b, 'dos-pasos')
  check('Si apaga los 2 pasos, pierde el acceso', !(await ve(b)))
  { const e = await b.auth.twoFactor.enable({ password: pass }); await b.auth.twoFactor.verifyTotp({ code: codigoDe(secretoDe(e.data.totpURI), paso()) }); await api(b, 'dos-pasos') }
  consultar(`update admin_sesiones set creada_en = now() - interval '13 hours' where usuario_id=${yo}`, true)
  check('A las 12 horas se vuelve a pedir', (await codigo(b, 'estado')).resultado === 'pide' && !(await ve(b)))
  consultar(`update admin_sesiones set creada_en = now() where usuario_id=${yo}`, true); const abierta = await ve(a)
  await codigo(a, 'cerrar'); check('Al cerrar sesión, el pase deja de servir', abierta && !(await ve(a)))
  await b.auth.twoFactor.disable({ password: pass })
} catch (e) { check('Sin errores inesperados', false, e.message.slice(0, 300)) } finally {
  consultar(`update ajustes_plataforma set valor=false where clave='admin_dos_pasos'; delete from administradoras where usuario_id=${yo}`, true)
}
console.log(`\nResultado: ${ok} correctas, ${fallas} fallidas`)
process.exitCode = fallas ? 1 : 0
