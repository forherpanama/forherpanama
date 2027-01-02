// Ciclo completo con navegadores reales: clienta (/), profesional (/pro/), salón (/salon/) y administración (/admin/),
// comprobando cada paso en la base de datos. Solo en local (npm run pruebas) o en la vista previa, con las cuentas de prueba que deja prueba-e2e.mjs.
//   SITIO_URL=... AMPLIFY_BACKEND_URL=... AMPLIFY_BACKEND_PUBLISHABLE_KEY=... PRUEBA_PASSWORD=... PLAYWRIGHT=/tmp/pw/node_modules/playwright/index.mjs node scripts/qa-ciclo.mjs
import { PUBLICO } from '../src/negocio.js'
import { createClient } from '@aws-amplifygen3/backend-client-js'
import { consultar, exigirAmbienteDePrueba } from './pruebas/entorno.mjs'
import { codigoDe } from '../server/codigo.mjs'
import en from '../src/idiomaPro.en.js'
import pt from '../src/idiomaPro.pt.js'
import { X as CUENTA } from '../src/perfilTexto.js'
const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright')
const { SITIO_URL: SITIO, AMPLIFY_BACKEND_URL: URL_, AMPLIFY_BACKEND_PUBLISHABLE_KEY: KEY, PRUEBA_PASSWORD: PASS } = process.env
if (!SITIO || !URL_ || !KEY || !PASS) throw new Error('Faltan variables')
const LOCAL = await exigirAmbienteDePrueba({ backend: URL_, sitio: SITIO })

let ok = 0, mal = 0
const check = (n, c, x = '') => { if (c) { ok++; console.log(`  ✓ ${n}`) } else { mal++; console.log(`  ✗ ${n} ${String(x).slice(0, 160)}`) } }
// Si un paso se detiene, queda dicho en qué línea y, con PRUEBA_CAPTURAS=carpeta, una imagen de cada pantalla abierta
const paginas = {}
const paso = async (n, f) => {
  try { await f() } catch (e) {
    const linea = /qa-ciclo\.mjs:(\d+)/.exec(e.stack ?? '')?.[1]
    check(n, false, `se detuvo${linea ? ` (línea ${linea})` : ''}: ${e.message.split('\n').slice(0, 3).join(' ')}`)
    if (process.env.PRUEBA_CAPTURAS) for (const [quien, p] of Object.entries(paginas)) await p.screenshot({ path: `${process.env.PRUEBA_CAPTURAS}/${n.replace(/\W+/g, '-')}-${quien}.png` }).catch(() => {})
  }
}
const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Panama' })
const hhmm = (iso) => new Date(iso).toLocaleTimeString('es-PA', { timeZone: 'America/Panama', hour: '2-digit', minute: '2-digit', hour12: false })
const api = async (email) => { const c = createClient(URL_, KEY); const r = await c.auth.signIn.email({ email, password: PASS }); if (r.error) throw new Error(`${email}: ${r.error.message}`); const { data } = await c.auth.getSession(); return Object.assign(c, { uid: data.session.user.id }) }
const espera = async (f, ms = 40000) => { const t = Date.now(); for (;;) { const r = await f().catch(() => false); if (r) return Math.round((Date.now() - t) / 1000) + 1; if (Date.now() - t > ms) return 0; await new Promise((s) => setTimeout(s, 700)) } }

const CLI = 'prueba-mariana@example.com', PRO = 'prueba-duena-domicilio@example.com', DUE = 'prueba-duena-salon@example.com'
const cli = await api(CLI), pro = await api(PRO), due = await api(DUE), anon = createClient(URL_, KEY)
const { data: [val] } = await pro.from('salones').select(PUBLICO).eq('owner_id', pro.uid).eq('tipo', 'independiente')
const { data: [casa] } = await due.from('salones').select(PUBLICO).eq('owner_id', due.uid)
const NOMBRE = val.nombre
// Como una cuenta recién creada: el registro no pide el celular y la primera reserva sí
await cli.from('perfiles').upsert({ usuario_id: cli.uid, telefono: '' }, { onConflict: 'usuario_id' })
await cli.from('direcciones').delete().eq('usuario_id', cli.uid)
// Punto de partida limpio: sin citas de prueba abiertas y con la profesional disponible
for (const e of ['solicitada', 'aceptada']) await cli.from('citas').update({ estado: 'cancelada' }).eq('clienta_id', cli.uid).eq('estado', e)
for (const c of (await pro.from('citas').select('id').eq('salon_id', val.id).eq('estado', 'en_curso')).data) await pro.from('citas').update({ estado: 'completada', pagada: true, metodo_pago: 'efectivo' }).eq('id', c.id)
// El ciclo reserva para hoy: de noche ya no hay horarios, así que el cierre se extiende mientras dura la prueba y al final se devuelve
await pro.from('salones').update({ activo: true, hora_cierre: '23:45' }).eq('id', val.id)

// Los términos y contratos ya aceptados: el ciclo prueba la operación (la aceptación se prueba en prueba-e2e.mjs)
{ const { VERSION_LEGAL: version } = await import('../src/legal.js'), v = async (c, f) => { await c.from('aceptaciones').insert(f) }
  for (const c of [cli, pro, due]) for (const documento of ['terminos', 'privacidad']) await v(c, { documento, version })
  await v(due, { documento: 'contrato-salon', version, salon_id: casa.id }) }

const nav = await chromium.launch()
const errores = []
// Citas de ciclos anteriores: la hoja de calificar ya se mostró para ellas
const yaPedidas = ((await cli.from('notificaciones').select('cita_id').eq('tipo', 'cita_completada')).data ?? []).map((x) => x.cita_id)
async function pagina(quien, ancho = 390, alto = 844) {
  const c = await nav.newContext({ viewport: { width: ancho, height: alto }, locale: 'es-PA', timezoneId: 'America/Panama', deviceScaleFactor: process.env.PRUEBA_CAPTURAS ? 2 : 1, isMobile: ancho < 600, hasTouch: ancho < 600 })
  await c.addInitScript(([k, xs]) => { localStorage.setItem('fh_lang', 'es'); localStorage.getItem(k) ?? localStorage.setItem(k, JSON.stringify(xs)) }, [`fh_calif_${cli.uid}`, yaPedidas])
  const p = await c.newPage(); p.setDefaultTimeout(15000); paginas[quien] = p
  p.on('pageerror', (e) => errores.push(`${quien}: ${e.message}`))
  p.on('response', (r) => { if (r.status() >= 500) errores.push(`${quien}: ${r.status()} ${r.url().split('?')[0]}`) })
  return p
}
const entrar = async (p, correo) => { await p.locator('input[type=email]').fill(correo); await p.locator('input[type=password]').fill(PASS); await p.locator('form button.primario').click() }
const C = await pagina('clienta'), P = await pagina('profesional')

console.log('\n1 · Entrar a las dos apps')
await paso('Clienta entra', async () => {
  await C.goto(`${SITIO}/`); await C.getByRole('button', { name: 'Ya tengo cuenta' }).click(); await entrar(C, CLI)
  await C.getByRole('button', { name: 'Empezar' }).click(); await C.locator('.i2a, .i2b').first().waitFor(); check('La clienta entra a For Her', true)
})
await paso('Profesional entra', async () => {
  await P.goto(`${SITIO}/pro/`); await entrar(P, PRO)
  // Una independiente declara que no es empleada de un salón: sin las dos casillas no entra. Si ya aceptó en un ciclo anterior, no se le pide.
  const puerta = P.locator('.legal-puerta'); await puerta.or(P.getByRole('switch')).first().waitFor()
  if (await puerta.count()) {
    const casillas = puerta.locator('input[type=checkbox]'); await casillas.first().check(); await puerta.locator('.legal-si').click()
    check('Sin declarar que no es empleada de un salón, no entra', await puerta.locator('.error').isVisible() && await casillas.count() === 2)
    if (process.env.PRUEBA_CAPTURAS) await P.screenshot({ path: `${process.env.PRUEBA_CAPTURAS}/declaracion-pro.png`, fullPage: true })
    await casillas.last().check(); await puerta.locator('.legal-si').click()
  }
  await P.getByRole('switch').waitFor()
  check('Queda la fecha y la versión de la declaración', (await pro.from('aceptaciones').select('version, aceptado_en').eq('documento', 'contrato-profesional').eq('salon_id', val.id).order('id', { ascending: false }).limit(1)).data?.[0]?.aceptado_en != null)
  check('La profesional entra a For Her Pro', true)
  check('El botón refleja la base de datos: Disponible', await P.getByRole('switch').getAttribute('aria-checked') === 'true')
})

let altoTarjeta = 0
const cita = async (id) => (await pro.from('citas').select('*').eq('id', id).single()).data
const ultima = async () => (await cli.from('citas').select('*').eq('salon_id', val.id).order('id', { ascending: false }).limit(1)).data[0]
// Las solicitudes van una a la vez: se abre la de esa hora (de noche puede ser la de mañana) y se responde en el detalle
const responder = async (hora, accion) => { await P.locator('.pro-sol', { hasText: hora }).first().locator('.pro-sol-datos').dispatchEvent('click'); await P.locator('.pro-responder').getByRole('button', { name: accion, exact: true }).click() }
const menu = (p, n) => p.getByRole('button', { name: n, exact: true }).last().click()
async function buscar() {
  // Con una cita activa, Inicio pregunta salón o domicilio en «Agendar nueva cita» (Citas ya no tiene ese botón desde la v201)
  const lugar = C.locator('.i2a-opcion, .i2b-caja button'); if (!await lugar.count()) { await menu(C, 'Inicio'); await lugar.first().waitFor() }
  await lugar.nth(1).click(); await C.locator('.i3-zona').nth(2).click()
  const man = C.locator('.hoja-servicios button', { hasText: 'Manicure' }).first(); await man.waitFor()
  if (!buscar.equis) { buscar.equis = true; const x = C.locator('button.cerrar-x').first(); const fondo = () => x.evaluate((e) => getComputedStyle(e).backgroundColor); const antes = await fondo(); await x.hover(); await C.mouse.down(); await C.waitForTimeout(250); const toque = await fondo(); const cx = await x.boundingBox(); await C.mouse.move(cx.x - 40, cx.y + 10); await C.mouse.up(); check('La X de cerrar se ilumina al presionarla', antes !== toque, `${antes} ${toque}`) }
  if (await man.getAttribute('aria-pressed') !== 'true') await man.click()
  await C.locator('.hoja-pie .btn.primario').click(); await C.locator('.i4-lista').waitFor(); await C.waitForTimeout(600)
  if (!buscar.idioma) {
    buscar.idioma = true
    const lista = C.locator('.filtrar select'), filas = C.locator('.i4-lista .i4-tarjeta'), puesto = () => C.locator('.filtrar .orden > span').innerText(), todas = await filas.count(), antes = await puesto()
    await lista.selectOption('h:en'); await C.waitForTimeout(600); const enIngles = await filas.count(), con = await puesto()
    // Los idiomas ya no salen en la tarjeta ni bajo la foto: se comprueban donde quedaron, en «Info»
    const tarjeta = await filas.first().innerText(), botones = await C.locator('.i4-lista .n-reservar').evaluateAll((x) => x.map((b) => `${b.innerText.trim()}|${b.ariaLabel}`))
    // Tocar la tarjeta la amplía en su mismo sitio, sin cambiar el orden, igual que en «Dilo»; las fotos abren el perfil y otro toque la cierra
    const ultima4 = filas.nth(Math.min(enIngles, 4) - 1), enOrden = () => C.locator('.i4-lista .i4-txt > b').allInnerTexts().then((x) => x.join()), orden4 = await enOrden()
    await ultima4.locator('.i4-marcar').click(); await C.waitForTimeout(1200)
    const sube = await C.evaluate(() => { const a = document.querySelector('.i4-lista .abierta'), c = a?.getBoundingClientRect(), cabe = (x) => x.top >= 0 && x.bottom <= document.querySelector('.dock').getBoundingClientRect().top + 1; return { n: document.querySelectorAll('.abierta').length, previa: !!a?.querySelector('.fr-previa'), boton: !!a?.querySelector('.n-reservar'), cabe: !!c && cabe(c) } })
    check('Tocar un negocio lo amplía en su mismo sitio, con «Reservar» y entero a la vista', sube.n === 1 && sube.previa && sube.boton && sube.cabe && await enOrden() === orden4 && await ultima4.locator('.fr-previa').count() === 1, JSON.stringify(sube))
    if (process.env.PRUEBA_CAPTURAS) await C.screenshot({ path: `${process.env.PRUEBA_CAPTURAS}/lista-ampliada.png` })
    await ultima4.locator('.i4-marcar').click(); await C.waitForTimeout(600); check('Tocarlo otra vez lo cierra', await C.locator('.abierta').count() === 0)
    await filas.first().locator('.i4-marcar').click(); await C.locator('.fr-previa').click(); await C.locator('.filas-servicio').waitFor(); await C.waitForTimeout(600)
    const arriba = await C.locator('.perfil-salon').innerText(), servicioY = (await C.locator('.filas-servicio li').first().boundingBox()).y, barraY = (await C.locator('.barra-total').boundingBox()).y
    await C.getByRole('tab', { name: 'info' }).click(); await C.locator('.info-salon').waitFor(); const info = await C.locator('.info-salon').innerText()
    await C.locator('.volver-portada').click(); await C.locator('.i4-lista').waitFor(); await C.waitForTimeout(600)
    check('Todas las tarjetas dicen «Reservar» y no muestran idiomas', botones.length === enIngles && botones.every((x) => /^Reservar\|Reservar: ./.test(x)) && !/Habla/.test(tarjeta), JSON.stringify([botones, tarjeta]))
    check('Al abrir un negocio, los servicios se ven sin bajar y los idiomas están en Info', servicioY + 50 < barraY && !/Habla/.test(arriba) && /Habla/.test(info), JSON.stringify([servicioY, barraY, info]))
    await lista.selectOption('h:'); await C.waitForTimeout(600)
    check('Filtrar por idioma deja solo a quien lo habla, y «Todos» los devuelve', antes === 'Filtrar' && con === 'English' && enIngles > 0 && enIngles <= todas && /English/.test(info) && await puesto() === 'Filtrar' && await filas.count() === todas, JSON.stringify([antes, con, todas, enIngles, info, await filas.count()]))
  }
}
// La app escribe la hora en 12 h: «18:00» se busca como «6:00 p. m.»
const en12 = (x) => { const [h, m] = x.split(':').map(Number); return new RegExp(`(^|\\D)${(h + 11) % 12 + 1}:${String(m).padStart(2, '0')}\\s${h < 12 ? 'a' : 'p'}\\.\\sm\\.`) }
async function reservar(cual) { // cual: 0 = primer horario libre, -1 = último
  await buscar(); const fila = C.locator('.i4-lista .i4-tarjeta', { hasText: NOMBRE }).first(), proxima = await fila.locator('.i4-proxima b').innerText({ timeout: 9000 }).then((x) => x.replace(/\u00a0/g, ' '), () => '')
  if (!reservar.vista) {
    check('A domicilio, la lista sale sin mapa ni distancia y con la próxima hora de cada una', await C.locator('.i4-mapa').count() === 0 && !/\d km/.test(await C.locator('.i4-lista').innerText()) && proxima !== '', proxima)
    if (process.env.PRUEBA_CAPTURAS) await C.screenshot({ path: `${process.env.PRUEBA_CAPTURAS}/lista-domicilio.png` })
  }
  await fila.locator('.n-reservar').click()
  await C.locator('.linea-pista').waitFor()
  if (!reservar.vista) check('Sin hora elegida, la barra sale resaltada y con la guía', await C.locator('.elige-hora.espera .linea-guia').count() === 1 && await C.locator('.linea-turno').count() === 0)
  if (!reservar.vista && process.env.PRUEBA_CAPTURAS) { await C.waitForTimeout(500); await C.screenshot({ path: `${process.env.PRUEBA_CAPTURAS}/elegir-hora.png` }) }
  // 0 = la primera libre (el botón + la propone); -1 = la última: se toca el final de la barra
  if (cual) { const r = await C.locator('.linea-pista').boundingBox(); await C.locator('.linea-pista').click({ position: { x: r.width - 3, y: 20 } }) } else await C.locator('.linea-mando button').last().click()
  const hora = await C.locator('.cierre .cuando').getAttribute('data-hora')
  if (!cual && proxima.startsWith('Hoy')) { const [h, m] = hora.split(':').map(Number); check('La próxima hora de la lista es la primera libre de la agenda', proxima === `Hoy ${(h + 11) % 12 + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'a' : 'p'}. m.`, `${proxima} / ${hora}`) }
  if (!reservar.vista) { reservar.vista = true; check('Al elegir la hora se quita el resaltado', !!hora && await C.locator('.elige-hora.espera, .linea-guia').count() === 0 && await C.locator('.linea-turno').count() === 1) }
  const otra = C.locator('.lugar-otra')
  if (!reservar.dirs && cual) { // con una guardada no hay que escribir ni mover el mapa: viene elegida la principal
    reservar.dirs = true; await C.locator('.lugar-elegido').waitFor()
    check('Al reservar sale su dirección principal en una línea, sin más botones', /Costa del Este/.test(await C.locator('.lugar-elegido').innerText()) && await C.locator('.lugar-barrio, .lugar-dirs, .lugar-aqui, .detalles-cita').count() === 0)
    const antes = C.viewportSize(); await C.setViewportSize({ width: 390, height: 844 })
    await C.waitForTimeout(400); const alto = await C.evaluate(() => [document.scrollingElement.scrollHeight, innerHeight])
    if (process.env.PRUEBA_CAPTURAS) await C.screenshot({ path: `${process.env.PRUEBA_CAPTURAS}/agenda-entera.png` })
    check('«Elige fecha y hora» cabe completa en un teléfono, sin barra', alto[0] <= alto[1], alto.join('/')); await C.setViewportSize(antes)
    await C.locator('.lugar-elegido button').click()
    check('«Cambiar» muestra primero la ubicación actual, luego las guardadas y otra dirección', await C.locator('.lugar-dirs button').first().evaluate((x) => x.className === 'lugar-aqui-lista') && await C.locator('.lugar-dirs [role=radio]').first().getAttribute('aria-checked') === 'true' && await otra.count() === 1)
    await C.locator('.lugar-dirs [role=radio]').first().click(); check('Al elegir una, vuelve a quedar en una línea', await C.locator('.lugar-elegido').count() === 1 && await C.locator('.lugar-dirs').count() === 0)
    if (process.env.PRUEBA_CAPTURAS) await C.screenshot({ path: `${process.env.PRUEBA_CAPTURAS}/mis-direcciones.png`, fullPage: true })
  }
  // La primera vez se escribe y queda guardada como Casa; la segunda se reserva con esa
  if (!cual) { if (await C.locator('.lugar-elegido').count()) { await C.locator('.lugar-elegido button').click(); await otra.click() } await C.locator('.lugar-barrio').fill('Costa del Este'); await C.locator('.lugar-casa').fill('PH de prueba, apto 4B') }
  const campo = C.locator('.celular-cita input')
  if (!reservar.celular) {
    reservar.celular = true
    const arriba = async (x) => (await C.locator(x).first().boundingBox()).y
    check('«Usar mi ubicación actual» va antes de los campos de la dirección', await arriba('.lugar-aqui') < await arriba('.lugar-barrio'))
    await campo.waitFor(); check('El resumen no tapa el celular', await arriba('.cierre') >= await campo.evaluate((x) => x.getBoundingClientRect().bottom)); await C.locator('.confirma').click(); await C.locator('.cierre .error').waitFor()
    check('Sin celular en la cuenta se pide ahí mismo y no deja seguir', /celular/.test(await C.locator('.cierre .error').innerText()) && await C.locator('.medios').count() === 0)
    if (process.env.PRUEBA_CAPTURAS) await C.screenshot({ path: `${process.env.PRUEBA_CAPTURAS}/datos-para-reservar.png`, fullPage: true })
    await campo.pressSequentially('a5b12c34x567'); await C.locator('.confirma').click(); await C.locator('.cierre .error').waitFor()
    check('El celular no acepta letras, pone el guion y avisa si no empieza con 6', await campo.inputValue() === '5123-4567' && /empezar con 6/.test(await C.locator('.cierre .error').innerText()) && await C.locator('.medios').count() === 0, await campo.inputValue())
    await campo.fill(''); await campo.fill('+507 6000 0000'); check('Un número pegado con +507 queda como los de Panamá', await campo.inputValue() === '6000-0000', await campo.inputValue())
    await C.locator('.confirma').click(); await C.locator('.medios').waitFor()
    const { data } = await cli.from('perfiles').select('telefono').eq('usuario_id', cli.uid).single()
    check('El celular queda guardado en su cuenta', data?.telefono === '6000-0000')
  } else { check('La segunda vez ya no pide el celular: sale en una línea', await campo.count() === 0 && /6000-0001/.test(await C.locator('.celular-guardado').innerText())); await C.locator('.confirma').click() }
  await C.locator('.medios').waitFor(); await C.waitForTimeout(500)
  if (!cual) { // sin medio de pago no hay cita, y salir por la barra de abajo avisa
    const antes = (await ultima())?.id
    check('Sin elegir el pago no se puede confirmar', await C.locator('.confirma').isDisabled())
    check('De la hora a confirmar no hay barra de abajo ni Dilo', await C.locator('.dock:visible, .dock-accion:visible').count() === 0)
    const pagoAbajo = await C.evaluate(() => innerHeight - document.querySelector('.cierre').getBoundingClientRect().bottom); check('El resumen del pago queda abajo, a la vista', pagoAbajo >= 0 && pagoAbajo < 40, pagoAbajo)
    await C.locator('.cabecera .icon-btn').first().click(); await C.locator('.linea-pista').waitFor()
    check('La flecha vuelve a la hora sin perder lo elegido ni reservar', await C.locator('.cierre .cuando').getAttribute('data-hora') === hora && (await ultima())?.id === antes)
    await C.locator('.celular-guardado button').click(); check('Al volver, su celular sigue a la vista y «Cambiar» deja corregirlo', await campo.inputValue() === '6000-0000')
    await campo.fill('60000001'); await C.waitForTimeout(500); await C.locator('.confirma').click(); await C.locator('.medios').waitFor()
    check('El celular corregido queda en su cuenta', (await cli.from('perfiles').select('telefono').eq('usuario_id', cli.uid).single()).data?.telefono === '6000-0001')
  }
  await C.locator('.medios button').last().click(); await C.locator('.confirma').click(); await C.locator('.celebracion b').waitFor()
  const fiesta = await C.evaluate(() => { const b = document.querySelector('.celebracion b'), r = b.getBoundingClientRect(); return { alto: Math.round(r.height / parseFloat(getComputedStyle(b).fontSize) * 10) / 10, cabe: r.left >= 0 && r.right <= innerWidth, logo: document.querySelector('.celebracion .wordmark')?.textContent, detalles: document.querySelectorAll('.celebracion small').length } })
  check('La pantalla de la mariposa lleva el logo completo, la frase en una línea y dos detalles', fiesta.alto < 1.9 && fiesta.cabe && fiesta.logo === 'for her' && fiesta.detalles === 2, JSON.stringify(fiesta))
  await C.locator('.exito').waitFor()
  // El resaltado dura 6 segundos: se espera desde ya, para que una consulta lenta no lo deje pasar
  const resaltada = C.locator('.c1-cita.nueva').waitFor({ timeout: 25000 }).then(() => true, () => false)
  const c = await ultima(); check('La cita nace con su medio de pago', !!c.metodo_preferido)
  check('La confirmación no pide otro toque', await C.locator('.cita-lista .pie-paso').count() === 0)
  check('Pasa sola a Citas y resalta la nueva', await resaltada)
  if (process.env.PRUEBA_CAPTURAS) await C.screenshot({ path: `${process.env.PRUEBA_CAPTURAS}/mis-citas.png` })
  if (c.modalidad === 'domicilio') check('A domicilio, los pasos de la cita ocupan el lugar del mapa y marcan el actual', await C.locator('.c1-cita.nueva .ec [aria-current=step], .c1-cita .ec [aria-current=step]').first().innerText() !== '' && Math.round((await C.locator('.ec').first().boundingBox()).height) === 120)
  const tj = (await C.locator('.c1-cita.nueva, .c1-cita').first().innerText()).split('\n').map((x) => x.trim()).filter(Boolean)
  check('La tarjeta dice dónde es, el estado, la hora, el negocio y la dirección, en ese orden', tj[0] === (c.modalidad === 'domicilio' ? 'A domicilio' : 'En salón') && /Solicitada|Confirmada/.test(tj[1]) && /\d:\d{2}\s[ap]\./.test(tj[2]) && tj.length > 5, tj.slice(0, 5).join(' | '))
  return { hora, c }
}

let a, b
console.log('\n2 · La clienta reserva y la solicitud llega sola a la profesional')
await paso('Reserva', async () => {
  a = await reservar(0)
  check(`La clienta reserva manicura a domicilio hoy a las ${a.hora}`, a.c.estado === 'solicitada' && hhmm(a.c.inicio) === a.hora, JSON.stringify([a.c.estado, a.c.inicio]))
  const { data: pr } = await anon.from('servicios_salon').select('precio_centavos').eq('salon_id', val.id).eq('servicio_clave', 'manicura').single()
  check('Precio, dirección y origen quedan guardados', a.c.precio_centavos === pr.precio_centavos && a.c.direccion_servicio === 'Costa del Este' && a.c.origen === 'app')
  const exacta = async (x) => (await x.from('citas_direccion').select('direccion').eq('cita_id', a.c.id)).data?.[0]?.direccion ?? ''
  check('La dirección exacta la lee la clienta y no el negocio', /4B/.test(await exacta(cli)) && !(await exacta(pro)))
  check('Nadie lee el teléfono ni el Yappy desde la tabla de negocios', !!(await cli.from('salones').select('telefono, yappy').limit(1)).error && !!(await anon.from('salones').select('telefono, yappy').limit(1)).error)
  const s = await espera(async () => await P.locator('.pro-sol', { hasText: a.hora }).count() > 0)
  check(`La solicitud aparece en For Her Pro sin recargar (${s} s)`, s > 0)
})
console.log('\n3 · Aceptar y rechazar')
await paso('Aceptar', async () => {
  await responder(a.hora, 'Aceptar')
  check('Aceptar guarda «aceptada»', await espera(async () => (await cita(a.c.id)).estado === 'aceptada', 9000) > 0)
  const suyo = (await cli.from('notificaciones').select('tipo, rol, datos').eq('cita_id', a.c.id)).data ?? []
  check('A la clienta le queda su aviso de cita confirmada', suyo.length === 1 && suyo[0].tipo === 'cita_confirmada' && suyo[0].rol === 'clienta', JSON.stringify(suyo))
  check('El negocio no ve la bandeja de la clienta', !(await pro.from('notificaciones').select('id').eq('rol', 'clienta')).data?.length)
  check('Nadie puede inventar un aviso a una clienta', !!(await pro.from('notificaciones').insert({ usuario_id: a.c.clienta_id, salon_id: val.id, rol: 'clienta', tipo: 'cita_confirmada' })).error)
  const enCampana = await espera(async () => await C.locator('.cta-campana em').count() > 0, 45000)
  await C.locator('.cta-campana').click(); await C.locator('.av-clienta li').first().waitFor(); const nuevas = await C.locator('.av-clienta li.nueva').count(); check('La campanita de la clienta muestra el aviso sin recargar', enCampana > 0 && nuevas > 0, `${enCampana} ${nuevas}`); await C.keyboard.press('Escape'); await C.locator('.av-clienta').waitFor({ state: 'detached' })
  check('Al aceptar, el negocio recibe la dirección exacta', /4B/.test((await cita(a.c.id)).direccion_servicio))
  check('Al aceptar, la clienta recibe el contacto', (await cli.rpc('contactos_negocio')).data?.some((x) => x.salon_id === val.id))
  await menu(C, 'Citas'); const escribe = C.locator(`[data-vt="cita-${a.c.id}|tarjeta"] .c1-contacto a`)
  check('Confirmada, la tarjeta de la clienta trae el botón de WhatsApp con su mensaje', await espera(async () => await escribe.count() === 1, 30000) > 0 && /^https:\/\/wa\.me\/507\d{8}\?text=Hola/.test(await escribe.getAttribute('href')))
  check('Pasa a «Tu próxima cita»', await espera(async () => (await P.locator('.pro-proxima').innerText()).includes(a.hora), 9000) > 0, await P.locator('.pro-proxima').innerText().catch(() => 'no hay tarjeta'))
  altoTarjeta = await P.locator('.pro-proxima').evaluate((e) => e.getBoundingClientRect().height)
  check('«Tu próxima cita» trae el WhatsApp de la clienta sin cambiar de altura', await espera(async () => await P.locator('.pro-proxima .pro-wa').getAttribute('href', { timeout: 2000 }).catch(() => '') === 'https://wa.me/50760000001', 9000) > 0 && await P.locator('.pro-proxima').evaluate((e) => e.getBoundingClientRect().height) === altoTarjeta)
  await P.locator('.pro-proxima').getByText(a.hora).first().click(); const wa = P.locator('.contacto-clienta'); await wa.waitFor()
  check('La cita aceptada muestra el celular con enlace a WhatsApp', await wa.getAttribute('href') === 'https://wa.me/50760000001')
  if (process.env.PRUEBA_CAPTURAS) { await P.waitForTimeout(700); await P.screenshot({ path: `${process.env.PRUEBA_CAPTURAS}/celular-pro.png` }) }
  // Todo lo de apoyo en una fila, y su cita al calendario que ella elija
  const fila = P.locator('.pro-acciones > *'), cajas = await fila.evaluateAll((xs) => xs.map((x) => Math.round(x.getBoundingClientRect().top)))
  check('Cómo llegar y calendario van en una sola fila', cajas.length === 2 && new Set(cajas).size === 1, cajas.join())
  await P.locator('.pro-acciones').getByRole('button', { name: 'Calendario' }).click()
  const g = new URL(await P.getByRole('link', { name: 'Google Calendar' }).getAttribute('href')).searchParams
  check('La profesional agrega la cita a su calendario, con la dirección', /4B/.test(g.get('location')) && g.get('dates').startsWith(new Date(a.c.inicio).toISOString().replace(/[-:]|\.\d{3}/g, '')), g.toString().slice(0, 160))
  await P.getByRole('dialog', { name: 'Agregar a mi calendario' }).getByRole('button', { name: 'Cerrar', exact: true }).click()
  await P.keyboard.press('Escape'); await wa.waitFor({ state: 'detached' })
  await menu(C, 'Citas')
  const s = await espera(async () => await C.locator('.c1-cita', { hasText: en12(a.hora) }).locator('.e-aceptada').count() > 0)
  check(`La clienta la ve confirmada sin recargar (${s} s)`, s > 0)
})
await paso('Rechazar', async () => {
  b = await reservar(-1)
  check('La hora aceptada ya no se ofrece a otra clienta', b.c.inicio !== a.c.inicio, JSON.stringify([a.c.inicio, b.c?.inicio]))
  await espera(async () => await P.locator('.pro-sol', { hasText: b.hora }).count() > 0)
  await responder(b.hora, 'Rechazar')
  check('No deja rechazar sin elegir un motivo', await P.getByRole('button', { name: 'Rechazar la solicitud', exact: true }).isDisabled())
  const sin = await pro.from('citas').update({ estado: 'rechazada' }).eq('id', b.c.id); check('La base de datos tampoco acepta un rechazo sin motivo', !!sin.error && (await cita(b.c.id)).estado === 'solicitada')
  await P.getByText('Volver sin rechazar').click(); await P.locator('.hoja .cerrar, .hoja [aria-label="Cerrar"]').first().click().catch(() => {})
  await P.locator('.pro-sol', { hasText: b.hora }).first().locator('.pro-sol-no').dispatchEvent('click'); await P.getByText('No llego a esa zona').click(); await P.getByRole('button', { name: 'Rechazar la solicitud', exact: true }).click()
  check('Rechazar guarda «rechazada»', await espera(async () => (await cita(b.c.id)).estado === 'rechazada', 9000) > 0)
  check('Y guarda el motivo', (await cita(b.c.id)).motivo_cancelacion === 'zona')
  const { data: oc } = await anon.rpc('horarios_ocupados', { p_salon: val.id, p_dia: hoy })
  check('El horario rechazado queda libre otra vez', !oc.some((o) => new Date(o.inicio).getTime() === new Date(b.c.inicio).getTime()))
  await menu(C, 'Citas')
  check('La clienta la ve rechazada y con el motivo, en Próximas', await espera(async () => await C.locator('.c1-cita', { hasText: en12(b.hora) }).filter({ hasText: 'no llega a esa zona' }).locator('.e-rechazada').count() > 0) > 0)
})

console.log('\n4 · Apagar y prender')
await paso('Apagar', async () => {
  await P.locator('.pro-placa').click(); await P.waitForTimeout(1500); check('Tocar el texto «Disponible» no cambia nada: solo informa', await P.getByRole('switch').getAttribute('aria-checked') === 'true')
  await P.getByRole('switch').click()
  check('Apagar guarda «ocupada»', await espera(async () => (await pro.from('salones').select('activo').eq('id', val.id).single()).data.activo === false, 9000) > 0)
  check('La placa dice «Ocupada»', await espera(async () => (await P.locator('.pro-placa').innerText()).includes('Ocupada'), 6000) > 0)
  const { data: v } = await anon.from('salones').select('id').eq('id', val.id)
  check('Una clienta nueva ya no la encuentra', v.length === 0)
  const r = await cli.from('citas').insert({ metodo_preferido: 'efectivo', salon_id: val.id, servicio_clave: 'manicura', inicio: `${new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10)}T12:00:00-05:00`, modalidad: 'domicilio', direccion_servicio: 'Obarrio, calle 50, casa 1' }).select()
  check('La base de datos rechaza una reserva mientras está apagada', !!r.error, 'la aceptó')
  if (r.data?.[0]) await cli.from('citas').update({ estado: 'cancelada' }).eq('id', r.data[0].id)
  await C.reload(); await C.locator('.i2a, .i2b').first().waitFor({ timeout: 20000 }); await menu(C, 'Citas')
  const t = C.locator('.c1-cita', { hasText: en12(a.hora) }).first(); await t.waitFor()
  check('La clienta con cita confirmada sigue viendo con quién es', (await t.innerText()).includes(NOMBRE), (await t.innerText()).replace(/\n/g, ' / '))
  await P.reload(); await P.getByRole('switch').waitFor()
  check('Al reabrir la app sigue apagado', await P.getByRole('switch').getAttribute('aria-checked') === 'false')
  check('La cita confirmada sigue en su pantalla', (await P.locator('.pro-proxima').innerText()).includes(a.hora))
})
await paso('Prender', async () => {
  await P.getByRole('switch').click()
  check('Prender guarda «disponible»', await espera(async () => (await pro.from('salones').select('activo').eq('id', val.id).single()).data.activo === true, 9000) > 0)
  await C.reload(); await C.locator('.i2a, .i2b').first().waitFor({ timeout: 20000 }); await buscar()
  check('Vuelve a aparecer en la búsqueda', await C.locator('.i4-lista button', { hasText: NOMBRE }).count() > 0)
})

console.log('\n5 · Iniciar, terminar y cobrar')
await paso('Cobrar', async () => {
  // Las comprobaciones que siguen miran lo de hoy: de noche la cita cae mañana, así que esta parte se corre de día.
  if (new Date(a.c.inicio).toLocaleDateString('en-CA', { timeZone: 'America/Panama' }) !== hoy) throw new Error('la cita quedó para mañana; repetir la prueba antes de las 10 p. m.')
  const desliza = P.locator('.pro-desliza'), estadoAhora = async () => (await cita(a.c.id)).estado
  await desliza.scrollIntoViewIfNeeded(); const caja = await desliza.boundingBox(), mitad = caja.y + caja.height / 2
  const arrastrar = async (hasta) => { await P.mouse.move(caja.x + 24, mitad); await P.mouse.down(); await P.mouse.move(caja.x + hasta, mitad, { steps: 8 }); await P.mouse.up(); await P.waitForTimeout(700) }
  await arrastrar(caja.width * .4); check('Deslizar a medias no inicia la cita', await estadoAhora() === 'aceptada')
  await arrastrar(caja.width - 6)
  // La app pregunta desde 30 minutos antes: se mira si preguntó, porque justo en el límite el reloj de la prueba no coincide
  const pregunta = P.getByRole('dialog', { name: '¿La atiendes ahora?' }), falta = (new Date(a.c.inicio) - Date.now()) / 6e4
  const pregunto = await pregunta.waitFor({ timeout: 3000 }).then(() => true, () => false)
  if (Math.abs(falta - 30) > 1) check('Pregunta solo si faltan más de 30 minutos', pregunto === falta > 30, falta)
  if (pregunto) {
    check('Antes de su hora, pregunta y todavía no inicia', /Esta cita es hoy a las \d\d:\d\d/.test(await pregunta.innerText()) && await estadoAhora() === 'aceptada', await pregunta.innerText())
    await pregunta.getByRole('button', { name: 'Atender ahora' }).click()
  }
  check('Iniciar guarda «en curso»', await espera(async () => (await cita(a.c.id)).estado === 'en_curso', 9000) > 0)
  a.c = await cita(a.c.id)   // si se atendió antes, su hora ya es la de ahora
  const fin = P.locator('.pro-proxima').getByRole('button', { name: 'Finalizar servicio' }); await fin.waitFor()
  { const m = await P.locator('.pro-proxima').evaluate((e) => [e.getBoundingClientRect().height, e.scrollHeight - e.clientHeight, e.querySelector('.pro-principal .boton').getBoundingClientRect().height]); check('En curso la tarjeta mide lo mismo que «Tu próxima cita» y su botón, lo mismo que el deslizador', m[0] === altoTarjeta && m[1] <= 0 && m[2] === 70, `${altoTarjeta} · ${m}`) }
  const col = await fin.evaluate((e) => [getComputedStyle(e).backgroundColor, getComputedStyle(e).color].join('|')); check('«Finalizar servicio» se lee justo después de iniciar', col === 'rgb(255, 255, 255)|rgb(55, 23, 89)', col)
  const curso = await P.locator('.pro-curso').innerText(); check('En curso muestra servicios, total y hora de fin', /Termina \d\d:\d\d/.test(curso) && /\$\d/.test(curso) && await P.locator('.pro-curso-lista > span').count() > 0, curso)
  const ancho0 = (await fin.boundingBox()).width; const letra0 = (await fin.locator('.pro-fin').boundingBox()).width; await fin.hover(); await P.waitForTimeout(450); check('Al señalarlo el botón no cambia de tamaño y sigue blanco', Math.abs((await fin.boundingBox()).width - ancho0) < .5 && await fin.evaluate((e) => getComputedStyle(e).backgroundColor) === 'rgb(255, 255, 255)'); const cursor = await P.evaluate(() => matchMedia('(hover: hover) and (pointer: fine)').matches); check(cursor ? 'Al señalarlo crecen el ícono y el texto' : 'En el teléfono, sin cursor, el texto no se mueve', cursor ? (await fin.locator('.pro-fin').boundingBox()).width > letra0 * 1.05 : Math.abs((await fin.locator('.pro-fin').boundingBox()).width - letra0) < 1)
  const sigue = async (n) => check(n, await P.getByRole('switch').getAttribute('aria-checked') === 'true' && (await pro.from('salones').select('activo').eq('id', val.id).single()).data.activo)
  await sigue('Iniciar no cambia la disponibilidad')
  await P.locator('.pro-cita-cuerpo').filter({ has: P.locator('.punto-curso') }).or(P.locator('.pro-cita:has(.punto-curso) .pro-cita-cuerpo')).first().click(); const hoja = P.locator('[role="dialog"]').last(); await hoja.waitFor()
  check('Desde la agenda, la cita en curso es solo informativa', await hoja.locator('.pro-cobro').count() === 0 && await hoja.getByRole('button', { name: /Finalizar|Cobrar/ }).count() === 0 && /En curso/.test(await hoja.innerText()), await hoja.innerText()); await P.keyboard.press('Escape'); await hoja.waitFor({ state: 'detached', timeout: 5000 })
  await fin.click(); await P.locator('.pro-cobro').getByRole('radio', { name: 'Efectivo' }).click(); check('El método de pago se elige con un toque', await P.locator('.pro-cobro').getByRole('radio', { name: 'Efectivo' }).getAttribute('aria-checked') === 'true'); check('Al finalizar ya no sale «Cómo llegar»', await P.locator('.hoja, [role="dialog"]').getByText('Cómo llegar').count() === 0); check('«Cobrar» va sin ícono y con el total del mismo alto', await P.locator('.pro-cobrar svg').count() === 0 && await P.evaluate(() => { const [t, b] = ['.pro-cierre-total', '.pro-cobrar'].map((q) => document.querySelector(q).getBoundingClientRect()); return Math.abs(t.top - b.top) < 1 && Math.abs(t.bottom - b.bottom) < 1 }))
  check('Al cobrar no se califica a la clienta', await P.locator('.pro-cobro').getByRole('radiogroup').count() === 1 && !/califica|estrella/i.test(await P.locator('[role="dialog"]').last().innerText()))
  await P.locator('.pro-cobro').getByRole('button', { name: /^Cobrar/ }).click()
  await espera(async () => (await cita(a.c.id)).estado === 'completada', 9000); const c = await cita(a.c.id)
  check('Queda completada, pagada y con el método', c.estado === 'completada' && c.pagada && c.metodo_pago === 'efectivo', JSON.stringify([c.estado, c.pagada, c.metodo_pago]))
  check('Nadie lee calificaciones de clientas', !!(await cli.from('calificaciones_clienta').select('*')).error && !!(await pro.from('calificaciones_clienta').select('*')).error)
  check('Queda la hora exacta del cobro', !!c.pagada_en && Date.now() - new Date(c.pagada_en) < 120000, 'no se guarda')
  await P.waitForTimeout(1200)
  await sigue('Al terminar y cobrar sigue disponible')
  const { data: h } = await pro.from('citas').select('*').eq('salon_id', val.id).eq('pagada', true)
  const cob = h.filter((x) => x.pagada_en && new Date(x.pagada_en).toLocaleDateString('en-CA', { timeZone: 'America/Panama' }) === hoy).reduce((n, x) => n + x.precio_centavos, 0)
  // Reportar un problema desde la cita ya atendida
  await menu(P, 'Inicio'); await P.locator('.pro-cita.es-completada', { hasText: hhmm(a.c.inicio) }).first().locator('.pro-cita-cuerpo').click(); const det = P.locator('[role="dialog"]').last(); await det.getByRole('button', { name: 'Reportar un problema' }).click()
  const rep = P.locator('.reporte'); await rep.waitFor(); check('No se envía un reporte sin elegir qué pasó', await rep.getByRole('button', { name: 'Enviar a For Her' }).isDisabled())
  await rep.getByText('Me sentí insegura').click(); check('Si se sintió insegura, el 911 queda a la vista', await rep.locator('a[href="tel:911"]').count() === 1)
  await rep.locator('textarea').fill('Reporte del ciclo de prueba'); await rep.getByRole('button', { name: 'Enviar a For Her' }).click(); await rep.waitFor({ state: 'detached' })
  const { data: rps } = await pro.from('reportes').select('*').eq('cita_id', a.c.id); check('El reporte de la profesional llega como seguridad y ligado a la cita', rps?.length === 1 && rps[0].tipo === 'seguridad' && rps[0].detalle === 'Me sentí insegura. Reporte del ciclo de prueba', JSON.stringify(rps))
  check('La clienta no ve el reporte ni recibe aviso', !(await cli.from('reportes').select('id').eq('cita_id', a.c.id)).data?.length && !(await cli.from('notificaciones').select('tipo').eq('cita_id', a.c.id)).data.some((x) => /report/.test(x.tipo)))
  await menu(P, 'Negocio'); await P.locator('.pro-periodo').getByRole('button', { name: 'Hoy', exact: true }).click(); await P.waitForTimeout(1500)
  const k = (await P.locator('.pro-kpis').innerText()).replace(/\n/g, ' ')
  check(`El resumen muestra lo cobrado hoy y coincide con la base de datos ($${cob / 100})`, /cobrado hoy/i.test(k) && k.replace(/,/g, '').includes(String(cob / 100)), k)
  await P.locator('.pro-periodo').getByRole('button', { name: 'Mes' }).click(); await P.getByText(/servicios? completados?/i).first().waitFor({ timeout: 8000 }).catch(() => {}); check('Mi negocio suma el servicio', /servicios? completados?/i.test(await P.locator('.pro-kpis').innerText())); await menu(P, 'Inicio')
})

console.log('\n6 · Reseña de la clienta')
await paso('Reseña', async () => {
  const hoja = C.locator('.cal-centro'); check(`Al terminar, la app de la clienta pregunta sola cómo le fue`, await espera(async () => await hoja.count() > 0, 60000) > 0)
  check('La hoja no exige comentario', await hoja.locator('textarea').count() === 0 && await hoja.getByRole('button', { name: 'Enviar' }).isDisabled()); await hoja.getByRole('button', { name: 'Cerrar' }).click(); await hoja.waitFor({ state: 'detached' })
  await menu(C, 'Citas')
  const t = C.locator(`[data-vt="cita-${a.c.id}|tarjeta"]`).filter({ hasText: /pagad/i }).filter({ has: C.getByRole('button', { name: 'Calificar' }) })
  check('La clienta la ve finalizada y pagada en Próximas, para calificar', await espera(async () => await t.count() > 0) > 0 && /Finalizada/.test(await t.innerText()))
  if (a.c.modalidad === 'domicilio') check('Los pasos de la cita llegan al final', /Finalizada/.test(await t.locator('.ec [aria-current=step]').innerText()))
  await t.getByRole('button', { name: 'Calificar' }).click(); await C.getByRole('radio', { name: '2' }).click()
  const temas = C.locator('.cal-etiquetas button'), enTemas = async () => (await temas.allInnerTexts()).join(' '), seis = 'Puntualidad Trato Limpieza Resultado Precio Ambiente'
  check('Con 2 estrellas pregunta qué mejorar, con los seis temas de una palabra', await C.getByText('¿Qué podemos mejorar?').count() === 1 && await enTemas() === seis, await enTemas()); await temas.nth(1).click()
  await C.getByRole('radio', { name: '5' }).click(); check('Con 5 estrellas pregunta qué estuvo bien y empieza sin marcar', await C.getByText('¿Qué estuvo bien?').count() === 1 && await enTemas() === seis && await C.locator('.cal-etiquetas [aria-pressed="true"]').count() === 0); await temas.nth(0).click(); await temas.nth(3).click()
  const txt = `Ciclo de prueba ${a.c.id}`; await C.getByRole('button', { name: 'Agregar un comentario' }).click(); await C.locator('.hoja textarea').fill(txt); await C.getByRole('button', { name: 'Enviar' }).click()
  const { data: r } = await (await espera(async () => (await anon.from('resenas').select('id').eq('cita_id', a.c.id)).data.length > 0, 9000), anon.from('resenas').select('id, estrellas, salon_id, cita_id, etiquetas').eq('cita_id', a.c.id))
  check('Ya calificada, pasa a Anteriores', await espera(async () => await C.locator(`[data-vt="cita-${a.c.id}|tarjeta"]`).count() === 0) > 0)
  check('La reseña queda ligada a esa cita, con 5 estrellas', r?.length === 1 && r[0].estrellas === 5 && r[0].salon_id === val.id)
  check('Se guardan los temas marcados', r?.[0]?.etiquetas?.join() === 'etq_puntual,etq_resultado', JSON.stringify(r?.[0]?.etiquetas))
  await menu(P, 'Negocio'); const s = await espera(async () => (await P.locator('.pro-main').innerText()).includes(txt)); check(`La profesional la recibe sin recargar (${s} s)`, s > 0)
})

console.log('\n6b · No puedo atender')
await paso('No puedo atender', async () => {
  const man = new Date(Date.now() + 864e5).toLocaleDateString('en-CA', { timeZone: 'America/Panama' })
  const ini = new Date(`${man}T00:${String(Math.floor(Math.random() * 12) * 5).padStart(2, '0')}:00-05:00`)
  const { data: x, error } = await cli.from('citas').insert({ metodo_preferido: 'efectivo', salon_id: val.id, servicio_clave: 'manicura', inicio: ini.toISOString(), modalidad: 'domicilio', direccion_servicio: 'Obarrio, calle 50, casa 1', clienta_nombre: 'Mariana (ciclo)' }).select().single(); if (error) throw error
  await pro.from('citas').update({ estado: 'aceptada' }).eq('id', x.id)
  await menu(P, 'Inicio'); const tarjeta = P.locator('.pro-proxima', { hasText: hhmm(x.inicio) }); await tarjeta.waitFor({ timeout: 40000 })
  await tarjeta.getByRole('button', { name: 'No puedo atender' }).click(); await P.getByText('No llego a tiempo').click(); await P.getByRole('button', { name: 'Cancelar la cita' }).click()
  await espera(async () => (await cita(x.id)).estado === 'cancelada', 9000); const c = await cita(x.id)
  check('Queda cancelada por el negocio y con su motivo', c.estado === 'cancelada' && c.cancelada_por === 'negocio' && c.motivo_cancelacion === 'no_llego', JSON.stringify([c.estado, c.cancelada_por, c.motivo_cancelacion]))
  await menu(C, 'Inicio'); check('«Citas» muestra que hay una novedad', await espera(async () => await C.locator('.dock em').count() > 0, 60000) > 0)
  await menu(C, 'Citas'); await C.getByRole('button', { name: 'Próximas' }).click()
  const t = C.locator('.c1-cita', { hasText: en12(hhmm(x.inicio)) }).filter({ hasText: 'no llegaba a tiempo' }).first()
  check('La clienta ve el aviso y el motivo en Próximas', await espera(async () => await t.count() > 0) > 0)
  check('Puede buscar otra opción desde ahí', await t.getByRole('button', { name: 'Buscar otra opción' }).count() === 1)
  const { data: v } = await cli.rpc('horarios_ocupados', { p_salon: val.id }).then((r) => r, () => ({ data: null }))
  if (v) check('El horario queda libre', !v.some((o) => new Date(o.inicio).getTime() === ini.getTime()))
})

console.log('\n6c · Reprogramar y cancelar una cita agendada')
await paso('Reprogramar y cancelar', async () => {
  const dia = new Date(Date.now() + 3 * 864e5).toLocaleDateString('en-CA', { timeZone: 'America/Panama' })
  const ini = new Date(`${dia}T11:00:00-05:00`)
  const { data: x, error } = await cli.from('citas').insert({ metodo_preferido: 'efectivo', salon_id: val.id, servicio_clave: 'manicura', inicio: ini.toISOString(), modalidad: 'domicilio', direccion_servicio: 'PH de prueba, Costa del Este, apto 4B', clienta_nombre: 'Mariana (ciclo)' }).select().single(); if (error) throw error
  await pro.from('citas').update({ estado: 'aceptada' }).eq('id', x.id)
  const tarjeta = (id) => C.locator(`[data-vt="cita-${id}|tarjeta"]`)
  await C.reload(); await C.locator('.i2b-caja').waitFor({ timeout: 20000 })
  // El rosado llena cada mitad: esquinas rectas y pegadas al marco y a la línea del centro (en la versión construida, no solo en desarrollo)
  const huecos = await C.evaluate(() => { const c = document.querySelector('.i2b-caja'), m = c.getBoundingClientRect(), g = parseFloat(getComputedStyle(c).borderLeftWidth), l = c.querySelector('.i2b-sep').getBoundingClientRect(); const cerca = (a, b) => Math.abs(a - b) < .6
    return [...c.querySelectorAll('button')].map((b, i) => { const r = b.getBoundingClientRect(); return getComputedStyle(b).borderRadius === '0px' && getComputedStyle(c).overflow === 'hidden' && cerca(r.top, m.top + g) && cerca(r.bottom, m.bottom - g) && (i ? cerca(r.left, l.right) && cerca(r.right, m.right - g) : cerca(r.left, m.left + g) && cerca(r.right, l.left)) }).filter((x) => !x).length })
  check('El fondo de «En salón» y «A domicilio» llena todo el botón', huecos === 0, `${huecos} con espacios`)
  await menu(C, 'Citas'); await tarjeta(x.id).waitFor()
  // La cita se guarda en el calendario de la clienta, con su hora y su dirección
  await tarjeta(x.id).getByRole('button', { name: 'Agregar a mi calendario' }).click(); await C.locator('.hoja-mapa').waitFor()
  const google = new URL(await C.getByRole('link', { name: 'Google Calendar' }).getAttribute('href')).searchParams, outlook = new URL(await C.getByRole('link', { name: 'Outlook' }).getAttribute('href')).searchParams
  const enZ = (f) => new Date(f).toISOString().replace(/\.\d{3}/, ''), junta = (f) => enZ(f).replace(/[-:]/g, '')
  check('Google Calendar y Outlook reciben la hora exacta de la cita', google.get('dates') === `${junta(x.inicio)}/${junta(x.fin)}` && outlook.get('startdt') === enZ(x.inicio) && outlook.get('enddt') === enZ(x.fin), `${google.get('dates')} ${outlook.get('startdt')}`)
  const [archivo] = await Promise.all([C.waitForEvent('download'), C.getByRole('button', { name: /Otro calendario|Calendario de Apple/ }).click()])
  const ics = (await (await archivo.createReadStream()).toArray()).join('').replace(/\r\n /g, '')
  check('El archivo para otros calendarios trae la cita', archivo.suggestedFilename().endsWith('.ics') && ics.includes(`DTSTART:${junta(x.inicio)}`) && ics.includes(NOMBRE), ics.slice(0, 160))
  await C.locator('.hoja-mapa').waitFor({ state: 'detached' })
  await tarjeta(x.id).getByRole('button', { name: 'Reprogramar', exact: true }).click(); await C.locator('.cita-actual').waitFor(); await C.locator('.linea-pista').waitFor()
  check('Reprogramar abre la agenda y recuerda la cita actual', /11:00/.test(await C.locator('.cita-actual').innerText()), await C.locator('.cita-actual').innerText())
  const r = await C.locator('.linea-pista').boundingBox(); await C.locator('.linea-pista').click({ position: { x: r.width - 3, y: 20 } })
  const hora = await C.locator('.cierre .cuando').getAttribute('data-hora')
  await C.locator('.confirma').click(); await C.locator('.medios').waitFor(); await C.waitForTimeout(500)
  check('Hasta confirmar, la cita anterior sigue igual', (await cita(x.id)).estado === 'aceptada')
  await C.locator('.confirma').click(); await C.locator('.exito').waitFor()
  await C.getByRole('button', { name: 'Agregar a mi calendario' }).click(); await C.waitForTimeout(11500)
  check('«Tu cita está lista» espera mientras la clienta elige su calendario', await C.locator('.cita-lista').count() === 1 && await C.locator('.hoja-mapa').count() === 1)
  await C.locator('.hoja-mapa').getByRole('button', { name: 'Cerrar' }).click()
  const y = await ultima()
  check(`La cita nueva queda el mismo día a las ${hora}, con el mismo servicio y pago`, y.id !== x.id && hhmm(y.inicio) === hora && hora !== '11:00' && new Date(y.inicio).toLocaleDateString('en-CA', { timeZone: 'America/Panama' }) === dia && y.servicio_clave === x.servicio_clave && y.metodo_preferido === 'efectivo', JSON.stringify([y.inicio, hora]))
  check('La anterior queda cancelada por la clienta y ligada a la nueva', y.reprogramada_de === x.id && y.cambio_de_agendada === true && (await cita(x.id)).estado === 'cancelada')
  await tarjeta(y.id).waitFor({ timeout: 25000 })
  check('En Próximas sale la nueva y ya no la anterior', await espera(async () => await tarjeta(y.id).count() === 1 && await tarjeta(x.id).count() === 0) > 0)
  await menu(P, 'Inicio'); check('La profesional recibe el cambio de hora', await espera(async () => await P.locator('.pro-sol', { hasText: hora }).count() > 0) > 0)
  check('La solicitud de cambio dice qué hora tenía antes', /Cambia su cita del .*11:00/.test(await P.locator('.pro-sol', { hasText: hora }).first().locator('.pro-sol-nota').innerText().catch(() => '')))
  await pro.from('citas').update({ estado: 'aceptada' }).eq('id', y.id)
  // Cancelar pregunta primero
  await tarjeta(y.id).getByRole('button', { name: 'Cancelar cita', exact: true }).click(); await C.locator('.caja-aviso').waitFor()
  await C.getByRole('button', { name: 'No, conservar mi cita' }).click(); await C.locator('.caja-aviso').waitFor({ state: 'detached' })
  check('Responder «No» conserva la cita', (await cita(y.id)).estado === 'aceptada')
  await tarjeta(y.id).getByRole('button', { name: 'Cancelar cita', exact: true }).click(); await C.getByRole('button', { name: 'Sí, cancelar' }).click()
  check('Responder «Sí» la cancela', await espera(async () => (await cita(y.id)).estado === 'cancelada', 9000) > 0 && (await cita(y.id)).cancelada_por === 'clienta')
  check('Y sale de Próximas', await espera(async () => await tarjeta(y.id).count() === 0) > 0)
})

console.log('\n6d · Subir el certificado de un servicio nuevo')
await paso('Certificado', async () => {
  const { data: cat } = await pro.from('servicios').select('clave'), { data: mios } = await pro.from('servicios_salon').select('servicio_clave').eq('salon_id', val.id)
  const clave = cat.find((x) => !/^depilacion_/.test(x.clave) && !mios.some((y) => y.servicio_clave === x.clave)).clave
  await pro.from('servicios_salon').insert({ salon_id: val.id, servicio_clave: clave, precio_centavos: 2000, duracion_min: 45, a_domicilio: true, en_salon: false })
  await P.goto(`${SITIO}/pro/`); await P.getByRole('switch').waitFor(); await menu(P, 'Servicios')
  const falta = P.locator('.pro-filas li', { has: P.locator('.pro-revision.subir') }); await falta.first().waitFor()
  check('Un servicio sin certificado dice «Subir certificado», no «En revisión»', await falta.count() === 1 && /Subir\s+certificado/.test(await falta.innerText()))
  await P.evaluate(() => document.fonts.ready.then(() => {}))   // recién recargada: sin su letra las líneas miden más
  { const alto = await falta.first().evaluate((li) => [li.querySelector('.pro-precio').getBoundingClientRect().height, li.querySelector('.pro-fila-cuerpo > span').getBoundingClientRect().height]); check('El precio se ve grande junto a las tres líneas', alto[0] >= alto[1] * .6 && alto[1] < 62, `${alto.join()} · ${await falta.first().innerText()} · ${await falta.first().evaluate((li) => [...li.querySelector('.pro-fila-cuerpo > span').children].map((e) => e.getBoundingClientRect().height).join())}`) }
  if (process.env.PRUEBA_CAPTURAS) { await falta.first().scrollIntoViewIfNeeded(); await P.screenshot({ path: `${process.env.PRUEBA_CAPTURAS}/certificado-lista.png` }) }
  await falta.first().locator('.pro-fila-cuerpo').click()
  const hoja = P.locator('.pro-form-hoja'); await hoja.waitFor()
  check('Al abrirlo, lo primero es subir el certificado', await hoja.evaluate((e) => e.firstElementChild.classList.contains('pro-cert')))
  await hoja.locator('input[type=file]').setInputFiles({ name: 'certificado.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF') })
  if (process.env.PRUEBA_CAPTURAS) { await P.waitForTimeout(400); await P.screenshot({ path: `${process.env.PRUEBA_CAPTURAS}/certificado-hoja.png` }) }
  await hoja.getByRole('button', { name: 'Enviar a revisión' }).click(); await hoja.waitFor({ state: 'detached' })
  check('El certificado llega a For Her y la lista pasa a «En revisión»', await espera(async () => (await pro.from('certificados').select('servicio_clave').eq('salon_id', val.id).eq('servicio_clave', clave)).data.length === 1 && await falta.count() === 0) > 0)
  // Los cuatro escudos: en gris hasta que se aprueba el certificado de ese servicio; entonces se enciende solo Asociada
  const conEscudos = P.locator('.pro-servicios li').filter({ has: P.locator('.pro-revision') }).first()
  check('En revisión, los cuatro escudos siguen en gris', await conEscudos.locator('.niveles i').count() === 4 && await conEscudos.locator('.niveles i.si').count() === 0)
  consultar(`update public.servicios_salon set revision = 'aprobado' where salon_id = ${val.id} and servicio_clave = '${clave}'`, true)
  await P.goto(`${SITIO}/pro/`); await P.getByRole('switch').first().waitFor(); await menu(P, 'Servicios'); await P.locator('.niveles').first().waitFor()
  check('Con el certificado aprobado se enciende solo el escudo de Asociada', await P.locator('.niveles[aria-label="Nivel Asociada: 1 de 4"]').count() === 1 && await P.locator('.niveles i.si').count() === 1)
  // Tocar un escudo lo explica sin abrir el servicio; tocar el precio abre la edición directo en el precio
  const conNivel = P.locator('.pro-servicios li', { has: P.locator('.niveles i.si') }).first()
  await conNivel.locator('.niveles button').first().click(); await P.locator('.pro-nivel').waitFor()
  check('Tocar el escudo encendido dice «Ya lo tienes» y no abre el servicio', /Ya lo tienes/.test(await P.locator('.pro-nivel').innerText()) && await P.locator('.pro-hoja input').count() === 0)
  await P.keyboard.press('Escape'); await P.locator('.pro-nivel').waitFor({ state: 'detached' })
  await conNivel.locator('.niveles button').nth(2).click(); await P.locator('.pro-nivel').waitFor()
  check('Tocar uno en gris dice qué falta para alcanzarlo', /Por alcanzar[\s\S]*30 reseñas/.test(await P.locator('.pro-nivel').innerText()))
  await P.keyboard.press('Escape'); await P.locator('.pro-nivel').waitFor({ state: 'detached' })
  await conNivel.locator('.pro-precio').click(); await P.locator('.pro-form-hoja').waitFor()
  check('Tocar el precio abre la edición directo en el precio', await espera(async () => await P.evaluate(() => document.activeElement.inputMode) === 'decimal') > 0)
  await P.keyboard.press('Escape'); await P.locator('.pro-form-hoja').waitFor({ state: 'detached' })
  consultar(`update public.servicios_salon set revision = 'en_revision' where salon_id = ${val.id} and servicio_clave = '${clave}'`, true)
  // Mechas se separó de Tinte: llega aprobado, apagado y sin precio, y se activa al ponerle el suyo
  consultar(`delete from public.servicios_salon where salon_id = ${val.id} and servicio_clave = 'mechas'; insert into public.servicios_salon (salon_id, servicio_clave, precio_centavos, duracion_min, activo, revision) values (${val.id}, 'mechas', 0, 180, false, 'aprobado')`, true)
  check('Un servicio sin precio no se puede mostrar a las clientas', !!(await pro.from('servicios_salon').update({ activo: true }).eq('salon_id', val.id).eq('servicio_clave', 'mechas')).error)
  await P.goto(`${SITIO}/pro/`); await P.getByRole('switch').first().waitFor(); await menu(P, 'Servicios')
  const mechas = P.locator('.pro-servicios li', { hasText: 'Mechas' }); await mechas.waitFor()
  check('Sin precio, la fila dice «Poner precio» y no tiene interruptor', /Poner\s+precio/.test(await mechas.innerText()) && await mechas.getByRole('switch').count() === 0)
  await mechas.locator('.pro-fila-cuerpo').click(); const conPrecio = P.locator('.pro-form-hoja'); await conPrecio.getByLabel('Precio ($)').pressSequentially('125,55')
  check('El precio acepta un solo decimal', await conPrecio.getByLabel('Precio ($)').inputValue() === '125.5')
  await conPrecio.getByRole('button', { name: 'Guardar' }).click(); await conPrecio.waitFor({ state: 'detached' })
  const puesto = (await pro.from('servicios_salon').select('precio_centavos, activo').eq('salon_id', val.id).eq('servicio_clave', 'mechas').single()).data
  check('Al poner el precio se activa y se ve con un decimal', puesto?.precio_centavos === 12550 && puesto.activo && (await mechas.locator('.pro-precio').innerText()) === '$125.5' && await mechas.getByRole('switch').count() === 1, JSON.stringify(puesto))
  consultar(`delete from public.servicios_salon where salon_id = ${val.id} and servicio_clave = 'mechas'`, true)
  // El mismo certificado desde Perfil › Verificación y certificados: una fila por servicio, con estado como los documentos
  await pro.from('certificados').delete().eq('salon_id', val.id).eq('servicio_clave', clave)
  await P.goto(`${SITIO}/pro/`); await P.getByRole('switch').waitFor(); await menu(P, 'Cuenta'); await P.getByRole('button', { name: /Verificación y certificados/ }).click()
  const fila = P.locator('.docs li', { hasText: 'Falta su certificado' }); await fila.waitFor()
  check('Perfil dice qué servicio espera su certificado', await fila.count() === 1)
  const foto = async (n) => { if (process.env.PRUEBA_CAPTURAS) { await P.locator('.docs').last().scrollIntoViewIfNeeded(); await P.waitForTimeout(400); await P.screenshot({ path: `${process.env.PRUEBA_CAPTURAS}/${n}.png` }) } }
  await foto('perfil-antes')
  await fila.locator('input[type=file]').setInputFiles({ name: 'certificado.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF') })
  await fila.waitFor({ state: 'detached' })
  check('Al subirlo desde Perfil queda «En revisión»', await P.locator('.docs').last().getByText('En revisión').count() === 1 && (await pro.from('certificados').select('servicio_clave').eq('salon_id', val.id).eq('servicio_clave', clave)).data.length === 1)
  await foto('perfil-despues')
  await pro.from('certificados').delete().eq('salon_id', val.id).eq('servicio_clave', clave)
  await pro.from('servicios_salon').delete().eq('salon_id', val.id).eq('servicio_clave', clave)
})

console.log('\n6b · El celular del negocio, igual que el de la clienta')
await paso('Celular del negocio', async () => {
  const telDe = async () => (await pro.rpc('contactos_negocio')).data.find((x) => x.salon_id === val.id)?.telefono ?? null
  const antes = await telDe(), { data: pf } = await pro.from('perfiles').select('telefono').eq('usuario_id', pro.uid).maybeSingle()
  for (const [donde, aviso, lee] of [[/Cómo me pagan/, '.pro-form-hoja .error', telDe], [/Nombre, celular y correo/, null, async () => (await pro.from('perfiles').select('telefono').eq('usuario_id', pro.uid).single()).data.telefono]]) {
    await P.goto(`${SITIO}/pro/`); await P.getByRole('switch').waitFor(); await menu(P, 'Cuenta'); await P.getByRole('button', { name: donde }).click()
    const hoja = P.locator('.pro-form-hoja'), campo = hoja.locator('input[type=tel]'), guardar = hoja.getByRole('button', { name: 'Guardar' }); await campo.waitFor()
    if (!aviso && !await hoja.locator('input').first().inputValue()) await hoja.locator('input').first().fill('Prueba')
    await campo.fill(''); await campo.pressSequentially('ab51234567'); const mal = await campo.inputValue(); await guardar.click()
    const dice = aviso ? P.locator(aviso) : P.getByText(/empezar con 6/).first(); await dice.waitFor()
    if (process.env.PRUEBA_CAPTURAS) await P.screenshot({ path: `${process.env.PRUEBA_CAPTURAS}/celular-negocio-${aviso ? 'cobros' : 'datos'}.png` })
    await campo.fill(''); await campo.pressSequentially('61234567'); const bien = await campo.inputValue(); await guardar.click()
    check(`${aviso ? 'WhatsApp del negocio' : 'Celular personal'}: sin letras, guion solo, avisa y guarda`, mal === '5123-4567' && bien === '6123-4567' && await espera(async () => await lee() === '6123-4567', 9000) > 0, `${mal} ${bien}`)
  }
  await pro.from('salones').update({ telefono: antes }).eq('id', val.id); if (pf) await pro.from('perfiles').update({ telefono: pf.telefono }).eq('usuario_id', pro.uid)
})

console.log('\n7 · Salón: la solicitud llega al panel web')
await paso('Salón', async () => {
  const S = await pagina('salon', 1360, 850); const ini = new Date(Date.now() + 6 * 864e5); ini.setUTCHours(16, Math.floor(Math.random() * 12) * 5, 0, 0)
  const { data: x, error } = await cli.from('citas').insert({ metodo_preferido: 'efectivo', salon_id: casa.id, servicio_clave: 'manicura', inicio: ini.toISOString(), clienta_nombre: 'Mariana (ciclo)' }).select().single(); if (error) throw error
  await S.goto(`${SITIO}/salon/`); await S.locator('input[type=email]').waitFor({ timeout: 20000 }); await entrar(S, DUE)
  // El panel del salón pide activar los 2 pasos y no deja saltarlos
  const clave = S.locator('code.clave'); await clave.waitFor()
  check('El salón no puede saltar los 2 pasos', await S.getByRole('button', { name: /Ahora no/ }).count() === 0 && await S.locator('.lateral').count() === 0)
  await S.reload(); await S.locator('.pasos-2fa').waitFor({ timeout: 20000 }); check('Al recargar los sigue pidiendo', await S.locator('.lateral').count() === 0)
  await S.locator('input[type=password]').fill(PASS); await S.locator('form button.primario').click(); await clave.waitFor()
  await S.locator('.qr-paso input').first().focus(); await S.keyboard.type(codigoDe((await clave.innerText()).replace(/\s/g, ''), Math.floor(Date.now() / 30000)))
  const [baja] = await Promise.all([S.waitForEvent('download'), S.getByRole('button', { name: /Descargar/ }).click()]); await baja.delete()
  await S.getByRole('button', { name: 'Entrar a mi panel' }).click(); await S.locator('.lateral').waitFor(); check('Con los 2 pasos activos entra a su panel', true)
  await S.goto(`${SITIO}/salon/#solicitudes`); await S.locator('.lateral').getByText('Solicitudes').first().click()
  const fs = S.locator('.lista-bandeja button', { hasText: hhmm(x.inicio) }); await fs.first().waitFor(); check('El salón ve la solicitud', true)
  // Puede haber otra cita de prueba a la misma hora, ya cancelada: se abre la que todavía se puede aceptar
  for (let i = 0; i < await fs.count(); i++) { await fs.nth(i).click(); await S.waitForTimeout(400); if (await S.locator('.detalle-bandeja').getByRole('button', { name: /Aceptar|Confirmar/ }).count()) break }
  await S.locator('.detalle-bandeja').getByRole('button', { name: /Aceptar|Confirmar/ }).first().click()
  await S.locator('.contacto-clienta').waitFor().then(() => check('El panel muestra el celular al aceptar', true), () => check('El panel muestra el celular al aceptar', false)); if (process.env.PRUEBA_CAPTURAS) await S.screenshot({ path: `${process.env.PRUEBA_CAPTURAS}/celular-panel.png` })
  check('Aceptar en el panel guarda «aceptada»', await espera(async () => (await due.from('citas').select('estado').eq('id', x.id).single()).data.estado === 'aceptada', 9000) > 0)
  const { data: aj } = await pro.from('citas').select('id').eq('id', x.id); check('La profesional independiente no ve citas del salón', aj.length === 0)
  await cli.from('citas').update({ estado: 'cancelada' }).eq('id', x.id)
  await S.goto(`${SITIO}/salon/#ajustes`); await S.reload(); const tel = S.locator('.formulario input[type=tel]').first(), fijo = S.locator('.formulario input[type=tel]').nth(1), guarda = () => S.locator('.formulario').first().getByRole('button', { name: /Guardar/ }).click()
  await tel.waitFor(); const antes = await tel.inputValue(); await tel.fill(''); await tel.pressSequentially('612345'); await guarda()
  await S.getByText(/El celular debe tener 8/).first().waitFor(); check('El salón no guarda un celular incompleto', true)
  await tel.fill(antes || '6000-0009'); await fijo.fill(''); await fijo.pressSequentially('2251234'); const escrito = await fijo.inputValue(); await guarda(); await S.getByText('Perfil actualizado').first().waitFor()
  await S.reload(); await fijo.waitFor(); check('El salón guarda su WhatsApp y su teléfono fijo', escrito === '225-1234' && await fijo.inputValue() === '225-1234', escrito)
  await fijo.fill(''); await guarda(); await S.waitForTimeout(800)
  if (process.env.PRUEBA_CAPTURAS) await S.screenshot({ path: `${process.env.PRUEBA_CAPTURAS}/celular-negocio-salon.png` })
  await due.auth.twoFactor.disable({ password: PASS })   // deja la cuenta de prueba como estaba
  check('Si la clienta cancela, el salón lo recibe', (await due.from('citas').select('estado').eq('id', x.id).single()).data.estado === 'cancelada')
})

console.log('\n8 · Administración de For Her')
await paso('Administración', async () => {
  const FN = ['admin_inicio', 'admin_citas', 'admin_cuentas', 'admin_reportes', 'admin_resenas', 'admin_seguimiento', 'admin_promociones', 'admin_ver_actividad']
  const pasan = (await Promise.all([cli, pro, due].flatMap((u) => FN.map(async (f) => !!(await u.rpc(f, {})).data)))).filter(Boolean).length
  check('Clienta, profesional y dueña no pueden consultar la administración', pasan === 0, pasan)
  const ac = await due.rpc('admin_accion', { p_accion: 'suspender_negocio', p_id: String(val.id), p_datos: { motivo: 'prueba de permisos' } }); check('Una dueña no puede suspender a otra', !!ac.error)
  const { data: rp, error: re } = await cli.from('reportes').insert({ tipo: 'cita', cita_id: a.c.id, detalle: 'Reporte del ciclo de prueba' }).select().single(); if (re) throw re
  // Permiso de administradora solo dentro de una transacción que se deshace: no queda ninguna cuenta con ese permiso.
  const como = (sql) => consultar(`begin; insert into public.administradoras(usuario_id) values ('${cli.uid}'); select set_config('request.jwt.claims', '{"sub":"${cli.uid}"}', true); ${sql} rollback;`, LOCAL)
  const lit = (v) => (v === null || v === undefined ? 'null' : typeof v === 'number' ? v : `'${(typeof v === 'object' ? JSON.stringify(v) : String(v)).replace(/'/g, "''")}'`)
  const llamar = (fn, args = {}, antes = '') => { const l = como(`${antes} select 'JSON:' || coalesce(to_jsonb(public.${fn}(${Object.entries(args).map(([k, v]) => `${k} => ${lit(v)}`).join(', ')}))::text, 'null');`).split('\n').map((x) => x.trim()).find((x) => x.startsWith('JSON:')); return JSON.parse(l.slice(5)) }
  const f = llamar('admin_citas', { p_buscar: String(a.c.id) })[0]
  check('La administración recibe la cita de este ciclo, cobrada y con su método', f?.id === a.c.id && f.estado === 'completada' && f.pagada && f.metodo_pago === 'efectivo', JSON.stringify(f))
  check('Recibe el recorrido completo: solicitada, aceptada, en curso, completada', f?.pasos?.map((x) => x.estado).join() === 'solicitada,aceptada,en_curso,completada', JSON.stringify(f?.pasos))
  check('No recibe la dirección ni el nombre de la clienta', f && !('direccion_servicio' in f) && !('clienta_nombre' in f))
  const n = llamar('admin_negocio', { p_id: val.id })
  check('La ficha de la profesional cuenta su cita atendida y lo cobrado', n.cifras.atendidas > 0 && n.cifras.cobrado >= f.precio_centavos && n.duena.correo === PRO)
  check('El reporte de la clienta llega a la bandeja', llamar('admin_reportes').some((x) => x.id === rp.id && x.estado === 'recibido' && x.negocio === NOMBRE))
  { const x = llamar('admin_reportes').find((y) => y.cita_id === a.c.id && y.tipo === 'seguridad'); check('La administración recibe el reporte de la profesional y sabe de qué clienta se trata', x?.correo === PRO && x.clienta_correo === CLI, JSON.stringify(x)) }
  check('Marcar resuelto cambia el reporte', como(`select public.atender_reporte(${rp.id}, 'resuelto'); select 'QUEDA:' || estado from public.reportes where id = ${rp.id};`).includes('QUEDA:resuelto'))
  const su = como(`select public.admin_accion('suspender_negocio', '${val.id}', '{"motivo":"Prueba del ciclo"}'); select 'QUEDA:' || verificado || ':' || (select count(*) from public.admin_actividad where accion = 'suspender_negocio') from public.salones where id = ${val.id};`)
  check('Suspender saca al negocio de la app y queda en Actividad', /QUEDA:false:[1-9]/.test(su))
  check('La prueba no dejó nada suspendido', (await anon.from('salones').select('id').eq('id', val.id)).data.length === 1)
  // La plataforma publicada: cada consulta va a la base real, dentro de esa misma transacción
  const A = await pagina('admin', 1280, 860); const cab = { 'access-control-allow-origin': '*' }
  await A.route(/administradoras/, (r) => r.request().method() === 'OPTIONS' ? r.continue() : r.fulfill({ json: [{ usuario_id: cli.uid }], headers: cab }))
  await A.route(/rpc\/admin_/, (r) => { if (r.request().method() === 'OPTIONS') return r.continue(); const fn = /rpc\/(admin_\w+)/.exec(r.request().url())[1]; return r.fulfill({ json: llamar(fn, r.request().postDataJSON() ?? {}), headers: cab }) })
  await A.goto(`${SITIO}/admin/`); await entrar(A, CLI); await A.locator('.adm .kpis').waitFor({ timeout: 40000 }); check('Inicio muestra los números y lo que hay por atender', await A.getByText('Por atender').count() === 1)
  for (const [h, sel, txt] of [['citas', '.tabla tbody tr', 'Citas'], ['salones', '.tabla tbody tr', 'Salones'], ['profesionales', '.tabla tbody tr', 'Profesionales'], [`negocio/${val.id}`, '.kpis', 'Ficha del negocio'], ['cuentas', '.tabla tbody tr', 'Cuentas'], ['promociones', '.tabla tbody tr', 'Promociones'], ['resenas', '.adm-resenas li', 'Reseñas'], ['reportes', '.adm-reporte', 'Reportes'], ['actividad', '.principal h1', 'Actividad']]) {
    await A.evaluate((x) => { location.hash = x }, h); check(`Pantalla ${txt} con datos reales`, await A.locator(`.principal ${sel}`.replace('.principal .principal', '.principal')).first().waitFor({ timeout: 40000 }).then(() => true, () => false))
  }
  // Los tres idiomas con la sesión abierta: el selector del menú recarga la pantalla y la cuenta sigue dentro
  for (const [l, dice] of [['en', en['Por atender']], ['pt', pt['Por atender']], ['es', 'Por atender']]) {
    await A.evaluate(() => { location.hash = '' }); await A.locator('.pie-lateral select').selectOption(l)
    check(`Administración abre en idioma ${l}`, await A.locator('.principal').getByText(dice, { exact: true }).first().waitFor({ timeout: 40000 }).then(() => true, () => false))
  }
  // Negocio por aprobar: documentos y certificados juntos, con el mismo estado y el mismo botón
  const antes = `update public.salones set alta = 'en_revision', es_demo = false where id = ${val.id}; update public.servicios_salon set revision = 'en_revision' where salon_id = ${val.id};
    delete from public.certificados where salon_id = ${val.id}; insert into public.certificados(salon_id, servicio_clave, nombre, archivo) select salon_id, servicio_clave, 'c.pdf', 'data:application/pdf;base64,JVBERi0=' from public.servicios_salon where salon_id = ${val.id} order by servicio_clave limit 1;`
  await A.route(/rpc\/admin_(altas|documentos)$/, (r) => r.request().method() === 'OPTIONS' ? r.continue() : r.fulfill({ json: llamar(/rpc\/(\w+)/.exec(r.request().url())[1], {}, antes), headers: cab }))
  await A.evaluate(() => { location.hash = 'altas' }); await A.reload()
  const ficha = A.locator('.adm article.tarjeta', { hasText: NOMBRE }).first(); await ficha.waitFor({ timeout: 40000 })
  check('Por aprobar: documentos y certificados en la misma ficha', (await ficha.locator('h3').allTextContents()).join() === 'Documentos,Certificados')
  check('El certificado subido se revisa ahí mismo', await ficha.locator('.adm-docs').last().getByRole('button', { name: 'Revisar' }).count() === 1)
  if (process.env.PRUEBA_CAPTURAS) await ficha.screenshot({ path: `${process.env.PRUEBA_CAPTURAS}/admin-por-aprobar.png` })
})

console.log('\n9 · Capturas de la app en el sitio web')
await paso('Capturas', async () => { const { revisarCapturas } = await import('./revisar-capturas.mjs'); const { n, mal: m } = await revisarCapturas(nav, SITIO); check(`Las ${n} capturas se ven completas y en su proporción`, n > 0 && !m.length, m.slice(0, 3).join(' · ')) })

console.log('\n10 · La sesión se cierra en otra pestaña')
await paso('Sesión en otra pestaña', async () => {
  await C.goto(`${SITIO}/`); const empezar = C.getByRole('button', { name: 'Empezar' }); await empezar.or(C.locator('.dock')).first().waitFor(); if (await empezar.count()) await empezar.click()
  await buscar(); await C.locator('.i4-lista .i4-tarjeta', { hasText: NOMBRE }).first().locator('.n-reservar').click(); await C.locator('.linea-pista').waitFor()
  const antes = (await ultima())?.id
  // La otra pestaña cierra la sesión de verdad (For Her Pro usa la misma del navegador)
  const p = await C.context().newPage(); p.setDefaultTimeout(15000); await p.goto(`${SITIO}/pro/`); await p.getByRole('button', { name: /Cerrar sesión|Salir/ }).first().click()
  check('La reserva abierta pide entrar de nuevo y explica por qué', await C.getByText('Tu sesión se cerró en este navegador').waitFor().then(() => true, () => false))
  if (process.env.PRUEBA_CAPTURAS) await C.screenshot({ path: `${process.env.PRUEBA_CAPTURAS}/sesion-cerrada.png` })
  await entrar(C, CLI); await empezar.click(); check('Al entrar vuelve a la profesional que eligió', await C.locator('.linea-pista').waitFor().then(() => true, () => false))
  check('No se creó ninguna cita', (await ultima())?.id === antes)
  await p.close()
})

console.log('\n11 · Cuenta de la clienta en portugués e inglés')
await paso('Cuenta en otros idiomas', async () => {
  await C.goto(`${SITIO}/`); await C.getByRole('button', { name: 'Cuenta', exact: true }).first().click(); await C.locator('.u1-lista').waitFor()
  for (const [idioma, n, volver] of [['Português', 1, 'Voltar'], ['English', 0, 'Back']]) {
    if (!await C.locator('.lista-idiomas').count()) await C.locator('.u1-lista > li').nth(7).locator('button').first().click()
    await C.locator('.lista-idiomas button', { hasText: idioma }).click(); await C.waitForTimeout(500)
    const quedan = [], vacias = []
    for (const fila of [0, 1, 2, 3, 4, 5, 6, 8, 9]) {
      await C.locator('.u1-lista > li').nth(fila).locator('button').first().click(); const atras = C.getByRole('button', { name: volver, exact: true }).first()
      await atras.waitFor().catch(() => vacias.push(fila)); await C.waitForTimeout(700)
      const lineas = (await C.locator('body').innerText()).split('\n').map((x) => x.trim())
      quedan.push(...lineas.filter((x) => CUENTA[x] && CUENTA[x][n] !== x))
      await atras.click(); await C.locator('.u1-lista').waitFor()
    }
    check(`Las secciones de Cuenta abren en ${idioma}, sin textos en español`, !quedan.length && !vacias.length, JSON.stringify([quedan.slice(0, 5), vacias]))
  }
})

check('Ninguna pantalla tuvo errores', errores.length === 0, errores.slice(0, 3).join(' · '))
await pro.from('salones').update({ hora_cierre: val.hora_cierre }).eq('id', val.id)
await nav.close()
console.log(`\nResultado del ciclo: ${ok} correctas, ${mal} fallidas`)
process.exitCode = mal ? 1 : 0
