// Prueba, solo en la vista previa, que Administración exige los 2 pasos y que activarlos deja entrar.
// Usa una cuenta desechable, que se borra al final, y devuelve el ajuste a como estaba.
import { createHmac, randomBytes } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { createClient } from '@aws-amplifygen3/backend-client-js'

const URL_ = process.env.AMPLIFY_BACKEND_URL, KEY = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY
const SITIO = 'https://preview-he5c--forherpanama.amplify.app'
let ok = 0, fallas = 0
const check = (n, c, x = '') => { c ? ok++ : fallas++; console.log(`${c ? '✓' : '✗'} ${n}${c ? '' : ' ' + x}`) }
const sql = (q) => execFileSync('aws', ['amplifygen3', 'db', 'query', q, '--env', 'preview', '--psql', '/usr/bin/psql'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
const base32 = (s) => { const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let b = ''; for (const ch of s.replace(/=+$/, '').toUpperCase()) b += A.indexOf(ch).toString(2).padStart(5, '0'); return Buffer.from(b.match(/.{8}/g).map((x) => parseInt(x, 2))) }
const totp = (secreto, t = Date.now()) => { const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(Math.floor(t / 30000))); const h = createHmac('sha1', base32(secreto)).update(c).digest(); const o = h[19] & 15; return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0') }
const correo = `prueba-admin-${randomBytes(4).toString('hex')}@example.com`, pass = `Prueba-${randomBytes(8).toString('hex')}`
const cliente = () => createClient(URL_, KEY, { auth: { sessionStore: 'memory' } })
const estado = async (c) => { const t = (await c.auth.getSession()).data?.session?.access_token; const r = await fetch(`${SITIO}/api/admin/dos-pasos`, { method: 'POST', headers: { authorization: `Bearer ${t}` } }); return `${r.status} ${(await r.json()).resultado}` }
const entra = async (c) => { const r = await c.rpc('admin_cuentas', {}); return !r.error }

const antes = /\bt\b/.test(sql("select valor from ajustes_plataforma where clave='admin_dos_pasos'"))
try {
  const a = cliente()
  const alta = await a.auth.signUp.email({ email: correo, password: pass, name: 'Prueba administración' })
  check('Se crea la cuenta desechable', !alta.error, JSON.stringify(alta.error))
  sql(`update auth."user" set "emailVerified"=true where email='${correo}'`)
  await a.auth.signIn.email({ email: correo, password: pass })
  check('Una cuenta común no es administradora', (await estado(a)) === '403 solo_administracion', await estado(a))
  sql(`insert into administradoras (usuario_id) select id from auth."user" where email='${correo}'`)
  sql("update ajustes_plataforma set valor=true where clave='admin_dos_pasos'")
  check('Administradora sin 2 pasos: el servidor dice inactiva', (await estado(a)) === '200 inactiva', await estado(a))
  check('Administradora sin 2 pasos: la base no le entrega datos', !(await entra(a)))
  const en = await a.auth.twoFactor.enable({ password: pass, issuer: 'For Her Panamá' })
  const secreto = new URL(en.data.totpURI.replace('otpauth://', 'https://x/')).searchParams.get('secret')
  const v = await a.auth.twoFactor.verifyTotp({ code: totp(secreto) })
  check('Activa los 2 pasos con el código', !v.error, JSON.stringify(v.error))
  check('Con 2 pasos: el servidor dice activa', (await estado(a)) === '200 activa', await estado(a))
  check('Con 2 pasos: entra a los datos de administración', await entra(a))
  await a.auth.signOut()
  const b = cliente(); const s = await b.auth.signIn.email({ email: correo, password: pass })
  check('Al volver, la contraseña sola no basta', s.data?.twoFactorRedirect === true, JSON.stringify(s.error))
  const w = await b.auth.twoFactor.verifyBackupCode({ code: en.data.backupCodes[0] })
  check('Con el segundo paso vuelve a entrar', !w.error && (await estado(b)) === '200 activa' && await entra(b), JSON.stringify(w.error))
  await b.auth.twoFactor.disable({ password: pass })
  check('Si apaga los 2 pasos, pierde el acceso', (await estado(b)) === '200 inactiva' && !(await entra(b)))
} catch (e) { check('Sin errores inesperados', false, e.message.slice(0, 300)) } finally {
  sql(`update ajustes_plataforma set valor=${antes} where clave='admin_dos_pasos'`)
  sql(`delete from administradoras where usuario_id in (select id from auth."user" where email='${correo}')`)
  sql(`delete from auth."user" where email='${correo}'`)
}
console.log(`Resultado admin 2FA: ${ok} correctas, ${fallas} fallidas`)
process.exitCode = fallas ? 1 : 0
