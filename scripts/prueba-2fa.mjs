// Prueba de la verificación en 2 pasos con una cuenta desechable (no toca las cuentas de prueba).
import { createHmac, randomBytes } from 'node:crypto'
import { createClient } from '@aws-amplifygen3/backend-client-js'

const URL_ = process.env.AMPLIFY_BACKEND_URL, KEY = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY
let ok = 0, fallas = 0
const check = (n, c, x = '') => { c ? ok++ : fallas++; console.log(`${c ? '✓' : '✗'} ${n}${c ? '' : ' ' + x}`) }
function base32(s) { const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = ''; for (const ch of s.replace(/=+$/, '').toUpperCase()) bits += A.indexOf(ch).toString(2).padStart(5, '0'); const out = []; for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2)); return Buffer.from(out) }
function totp(secret, t = Date.now()) {
  const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(Math.floor(t / 30000)))
  const h = createHmac('sha1', base32(secret)).update(c).digest(); const o = h[h.length - 1] & 15
  return String(((h.readUInt32BE(o) & 0x7fffffff) % 1e6)).padStart(6, '0')
}
const correo = `prueba-2fa-${randomBytes(3).toString('hex')}@forher.test`
const pass = `Prueba-${randomBytes(6).toString('hex')}`
const a = createClient(URL_, KEY, { auth: { sessionStore: 'memory' } })
const r1 = await a.auth.signUp.email({ email: correo, password: pass, name: 'Prueba 2FA' })
if (!r1.data?.session) await a.auth.signIn.email({ email: correo, password: pass })
const met = await a.auth.getMethods?.()
check('El servidor ofrece la app autenticadora (TOTP)', met?.data?.twoFactor?.totp === true, JSON.stringify(met?.data?.twoFactor ?? met?.error))
const en = await a.auth.twoFactor.enable({ password: pass, issuer: 'For Her Panamá' })
check('Activar devuelve el QR y 10 códigos de respaldo', en.data?.totpURI?.startsWith('otpauth://') && en.data.backupCodes?.length >= 8, JSON.stringify(en.error))
const secreto = new URL(en.data.totpURI.replace('otpauth://', 'https://x/')).searchParams.get('secret')
const mal = await a.auth.twoFactor.verifyTotp({ code: '000000' })
check('Un código equivocado se rechaza', !!mal.error || totp(secreto) === '000000')
const v = await a.auth.twoFactor.verifyTotp({ code: totp(secreto) })
check('El código de la app activa la verificación', !v.error, JSON.stringify(v.error))
await a.auth.signOut()
const b = createClient(URL_, KEY, { auth: { sessionStore: 'memory' } })
const s1 = await b.auth.signIn.email({ email: correo, password: pass })
check('Al volver a entrar, la contraseña sola no basta (pide el 2.º paso)', s1.data?.twoFactorRedirect === true && !s1.data?.session, JSON.stringify(s1.data ?? s1.error))
check('El segundo paso ofrece también el código por correo', s1.data?.twoFactorMethods?.includes('otp'), JSON.stringify(s1.data?.twoFactorMethods))
const s2 = await b.auth.twoFactor.verifyTotp({ code: totp(secreto, Date.now() + 30000) })
check('Con el código de la app entra', !s2.error, JSON.stringify(s2.error))
const { data: ses } = await b.auth.getSession()
check('La sesión queda activa y marca la verificación encendida', !!ses?.session && ses.session.user?.twoFactorEnabled === true)
await b.auth.signOut()
const c = createClient(URL_, KEY, { auth: { sessionStore: 'memory' } })
await c.auth.signIn.email({ email: correo, password: pass })
const s3 = await c.auth.twoFactor.verifyBackupCode({ code: en.data.backupCodes[0] })
check('Un código de respaldo también permite entrar', !s3.error, JSON.stringify(s3.error))
const off = await c.auth.twoFactor.disable({ password: pass })
check('La dueña puede desactivarla con su contraseña', !off.error, JSON.stringify(off.error))
console.log(`Resultado 2FA: ${ok} correctas, ${fallas} fallidas`)
