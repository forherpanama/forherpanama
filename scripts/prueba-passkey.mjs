// Passkeys con un autenticador virtual de Chrome contra la vista previa: crear, salir, entrar sin contraseña, quitar y comprobar que ya no sirve.
// También: sin huella ni PIN no entra, y una copia de la página en otra dirección no puede usarla. Solo con cuentas de prueba.
import { createClient } from '@aws-amplifygen3/backend-client-js'
const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright')
const { SITIO_URL: SITIO, AMPLIFY_BACKEND_URL: URL_, AMPLIFY_BACKEND_PUBLISHABLE_KEY: KEY, PRUEBA_PASSWORD: PASS } = process.env
if (!/preview/.test(SITIO ?? '') || !PASS) throw new Error('Solo para la vista previa, con las variables de prueba')
let ok = 0, mal = 0
const check = (n, c, x = '') => { if (c) { ok++; console.log(`  ✓ ${n}`) } else { mal++; console.log(`  ✗ ${n} ${String(x).slice(0, 200)}`) } }
const m = (await createClient(URL_, KEY).auth.getMethods()).data
check('El ambiente tiene passkeys encendidas solo para su dirección', m?.passkey && m.passkeyRelyingParty?.origins?.join() === SITIO.replace(/\/$/, ''), JSON.stringify(m?.passkeyRelyingParty))
check('Sigue disponible la app autenticadora', m?.twoFactor?.totp)
const nav = await chromium.launch()
const APPS = [
  { n: 'Clienta', ruta: '/', correo: 'prueba-mariana@example.com', antes: (p) => p.getByRole('button', { name: 'Ya tengo cuenta' }).click(),
    dentro: async (p) => { await p.getByRole('button', { name: 'Empezar' }).click(); await p.locator('.i2a, .i2b').first().waitFor() },
    seguridad: async (p) => { await p.locator('nav button').nth(3).click(); await p.locator('.u1-lista button', { hasText: 'Passkeys' }).click() } },
  { n: 'Profesional', ruta: '/pro/', correo: 'prueba-duena-domicilio@example.com', dentro: (p) => p.getByRole('switch').waitFor(),
    seguridad: async (p) => { await p.getByRole('button', { name: /cuenta/i }).first().click(); await p.getByRole('button', { name: /Passkeys|2 pasos/ }).first().click() } },
  { n: 'Salón', ruta: '/salon/', ancho: 1280, correo: 'prueba-duena-salon@example.com', dentro: async (p) => { const luego = p.getByRole('button', { name: /Ahora no/ }); await Promise.race([luego.waitFor(), p.locator('.lateral').waitFor()]); if (await luego.count()) await luego.click(); await p.locator('.lateral').waitFor() },
    seguridad: (p) => p.locator('.lateral').getByText('Ajustes').click() },
]
for (const a of APPS) {
  console.log(`\n${a.n}`)
  try {
    const c = await nav.newContext({ viewport: { width: a.ancho ?? 390, height: 844 }, locale: 'es-PA', timezoneId: 'America/Panama' })
    await c.addInitScript(() => localStorage.setItem('fh_lang', 'es'))
    const p = await c.newPage(); p.setDefaultTimeout(15000)
    const cdp = await c.newCDPSession(p); await cdp.send('WebAuthn.enable')
    const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } })
    const guardadas = async () => (await cdp.send('WebAuthn.getCredentials', { authenticatorId })).credentials
    const abrir = async () => { await p.goto(SITIO + a.ruta); await a.antes?.(p); await p.locator('.entra-passkey').waitFor() }
    await abrir()
    await p.locator('input[type=email]').fill(a.correo); await p.locator('input[type=password]').fill(PASS); await p.locator('form button.primario').first().click()
    await a.dentro(p); await a.seguridad(p); await p.locator('.mis-passkeys').waitFor()
    while (await p.locator('.pk-quitar').count()) { const n = await p.locator('.mis-passkeys li').count(); await p.locator('.pk-quitar').first().click(); await p.locator('.pk-seguro button').first().click(); await p.waitForFunction((x) => document.querySelectorAll('.mis-passkeys li').length < x, n) }
    await p.locator('.mis-passkeys > button').click(); await p.locator('.mis-passkeys li').waitFor()
    const [cred] = await guardadas()
    check('Crea la passkey desde el menú de seguridad', !!cred && cred.rpId === new URL(SITIO).host, cred?.rpId)
    await p.evaluate(() => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('fh_lang', 'es') }); await c.clearCookies()
    await abrir(); await p.locator('.entra-passkey').click(); await a.dentro(p)
    check('Entra con la passkey, sin contraseña', true)
    // Otra pestaña sin sesión, con un dispositivo que no confirma huella ni PIN
    const limpiar = async () => { await p.evaluate(() => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('fh_lang', 'es') }); await c.clearCookies(); await abrir() }
    await limpiar(); await cdp.send('WebAuthn.setUserVerified', { authenticatorId, isUserVerified: false })
    await p.locator('.entra-passkey').click(); await p.locator('[role=alert]').first().waitFor({ timeout: 70000 })
    check('Sin huella, rostro ni PIN no entra', await p.locator('.entra-passkey').count() === 1); await cdp.send('WebAuthn.setUserVerified', { authenticatorId, isUserVerified: true })
    await p.reload(); await a.antes?.(p); await p.locator('.entra-passkey').click(); await a.dentro(p); await a.seguridad(p)
    await p.locator('.pk-quitar').first().click(); await p.locator('.pk-seguro button').first().click(); await p.waitForFunction(() => !document.querySelector('.mis-passkeys li'))
    await limpiar(); await p.locator('.entra-passkey').click(); await p.locator('[role=alert]').first().waitFor({ timeout: 70000 })
    check('Al quitarla, esa passkey ya no abre la cuenta', await p.locator('.entra-passkey').count() === 1)
    if (a.n === 'Clienta') {   // la misma passkey pedida desde otro sitio: el navegador se niega
      const f = await p.context().newPage(); await f.goto('https://example.com/')
      const r = await f.evaluate((id) => navigator.credentials.get({ publicKey: { challenge: new Uint8Array(32), rpId: id, timeout: 4000 } }).then(() => 'entregada', (e) => e.name), new URL(SITIO).host)
      check('Una página en otra dirección no puede pedir la passkey', r === 'SecurityError', r); await f.close()
    }
    await c.close()
  } catch (e) { check(a.n, false, `se detuvo: ${e.message.split('\n')[0]}`) }
}
await nav.close()
console.log(`\nResultado passkeys: ${ok} correctas, ${mal} fallidas`); process.exitCode = mal ? 1 : 0
