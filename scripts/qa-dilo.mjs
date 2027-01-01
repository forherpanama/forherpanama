// «Dilo» en un navegador real: lo que pide la clienta llega igual hasta el salón, también con las opciones rápidas.
// Solo en local (npm run pruebas) o en la vista previa. Con la cuenta de prueba que deja prueba-e2e.mjs también reserva y revisa la nota;
// con PRUEBA_SIN_CUENTA=si solo mira, sin entrar ni reservar.
import { createClient } from '@aws-amplifygen3/backend-client-js'
import { exigirAmbienteDePrueba } from './pruebas/entorno.mjs'
const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright')
const { SITIO_URL: SITIO, AMPLIFY_BACKEND_URL: URL_, AMPLIFY_BACKEND_PUBLISHABLE_KEY: KEY, PRUEBA_PASSWORD: PASS, PRUEBA_CAPTURAS: CAPTURAS } = process.env
const SIN_CUENTA = process.env.PRUEBA_SIN_CUENTA === 'si'
if (!SITIO) throw new Error('Falta SITIO_URL')
if (!SIN_CUENTA) await exigirAmbienteDePrueba({ backend: URL_, sitio: SITIO })

let ok = 0, mal = 0
const check = (n, c, x = '') => { if (c) { ok++; console.log(`  ✓ ${n}`) } else { mal++; console.log(`  ✗ ${n} ${String(x).slice(0, 220)}`) } }
const nav = await chromium.launch(), errores = []
async function abrir(lang = 'es', guardado = {}) {
  const c = await nav.newContext({ viewport: { width: 390, height: 844 }, locale: 'es-PA', timezoneId: 'America/Panama', isMobile: true, hasTouch: true, deviceScaleFactor: CAPTURAS ? 2 : 1 })
  await c.addInitScript((x) => { for (const [k, v] of Object.entries(x)) localStorage.getItem(k) ?? localStorage.setItem(k, v) }, { fh_lang: lang, fh_dilo: '1', ...guardado })
  const p = await c.newPage(); p.setDefaultTimeout(15000)
  p.on('pageerror', (e) => errores.push(e.message))
  await p.goto(`${SITIO}/`)
  return p
}
const foto = async (p, n) => { if (CAPTURAS) { await p.waitForTimeout(700); await p.screenshot({ path: `${CAPTURAS}/dilo-${n}.png` }) } }
const dilo = async (p) => { await p.locator('.dock-accion').click(); await p.locator('.fr-linea textarea').waitFor() }
const LISTA = '.fr-lista li, .fr-nada, .fr-pregunta, .fr-evento'
const quieto = async (p) => { await p.waitForTimeout(250); await p.locator(LISTA).first().waitFor(); await p.waitForTimeout(350) }
const di = async (p, frase) => { await p.locator('.fr-linea textarea').fill(frase); await p.keyboard.press('Enter'); await quieto(p) }
const rapida = async (p, n) => { await p.locator('.fr-rapidas button', { hasText: n }).click(); await quieto(p) }
const pide = (p) => p.evaluate(() => document.querySelector('.fr-pregunta')?.dataset.pide ?? '')
const responde = async (p, x) => { await p.locator('.fr-pregunta').getByRole('button', { name: x, exact: true }).click(); await quieto(p) }
const chips = (p) => p.evaluate(() => [...document.querySelectorAll('.fr-entendi button')].map((x) => x.firstChild.textContent))
// El servicio de cada opción: la segunda línea pequeña de su tarjeta
const servicios = (p) => p.evaluate(() => [...document.querySelectorAll('.fr-lista li .fr-quien small:nth-of-type(2)')].map((x) => x.textContent))
const todas = (xs, k) => xs.length > 0 && xs.every((x) => x === k)
const YA = 'Ver opciones ya'
const paso = async (n, f) => { console.log(`\n${n}`); try { await f() } catch (e) { check(n, false, `se detuvo: ${e.message.split('\n').slice(0, 3).join(' ')} ${/qa-dilo\.mjs:\d+/.exec(e.stack)?.[0] ?? ''}`) } }

const A = await abrir()
await A.getByRole('button', { name: /Explorar/ }).click(); await dilo(A)

await paso('1 · Las opciones rápidas respetan lo que ya pidió', async () => {
  for (const [frase, nombre] of [['quiero un corte de cabello', 'Corte'], ['quiero pintarme el pelo', 'Tinte y mechas'], ['cortarme las puntas', 'Corte']]) for (const boton of ['Sorpréndeme', 'Mejor oferta', 'Lo más pronto']) {
    await di(A, frase); await rapida(A, boton)
    if (await pide(A)) await responde(A, YA)
    const s = await servicios(A); check(`«${frase}» + ${boton}: solo ${nombre}`, todas(s, nombre) && (await chips(A)).includes(nombre), s.join(' | '))
  }
  // Tocar la rápida sin haber buscado todavía
  await A.locator('.fr-linea textarea').fill('balayage'); await rapida(A, 'Sorpréndeme'); if (await pide(A)) await responde(A, YA)
  check('Sin buscar antes, también cuenta la frase', todas(await servicios(A), 'Tinte y mechas'))
  for (let i = 0; i < 3; i++) { await A.getByRole('button', { name: 'Otra sorpresa' }).click(); await quieto(A) }
  check('«Otra sorpresa» sigue con el mismo servicio', todas(await servicios(A), 'Tinte y mechas'))
})
await paso('2 · Sin servicio, las rápidas no repiten siempre pedicure', async () => {
  await dilo(A); await A.locator('.dock button').first().click(); await dilo(A)
  await rapida(A, 'Mejor oferta'); await responde(A, YA)
  const s = await servicios(A); check('Mejor oferta muestra servicios distintos', new Set(s).size > 1, s.join(' | '))
  await rapida(A, 'Sorpréndeme'); if (await pide(A)) await responde(A, YA)
  const vistas = new Set(await servicios(A)); for (let i = 0; i < 3; i++) { await A.getByRole('button', { name: 'Otra sorpresa' }).click(); await quieto(A); (await servicios(A)).forEach((x) => vistas.add(x)) }
  check('Cuatro sorpresas, al menos tres servicios', vistas.size >= 3, [...vistas].join(' | '))
})
await paso('3 · Un pedido vago: pregunta una cosa a la vez', async () => {
  await di(A, 'quiero arreglarme el pelo'); check('Sugiere lo más parecido', await pide(A) === 'servicio' && /parece más/.test(await A.locator('.fr-pregunta').innerText())); await foto(A, '1-servicio')
  await responde(A, 'Tinte y mechas'); check('Pregunta dónde', await pide(A) === 'lugar', await pide(A)); await foto(A, '2-lugar')
  await responde(A, 'En salón'); check('Pregunta el día', await pide(A) === 'dia', await pide(A)); await foto(A, '3-dia')
  check('Todavía no muestra salones', await A.locator('.fr-lista li').count() === 0)
  await responde(A, 'Mañana'); check('Pregunta la hora', await pide(A) === 'hora', await pide(A)); await foto(A, '4-hora')
  await responde(A, 'En la tarde'); check('Pregunta el detalle del servicio', await pide(A) === 'tinte.tipo', await pide(A)); await foto(A, '5-detalle')
  await responde(A, 'Mechas o balayage'); check('Pregunta el largo', await pide(A) === 'largo', await pide(A))
  await responde(A, 'Cabello largo'); const s = await servicios(A)
  check('Muestra solo tinte, en salón', todas(s, 'Tinte y mechas') && !(await A.locator('.fr-lista').innerText()).includes('A domicilio'), s.join(' | ')); await foto(A, '6-opciones')
  check('La hora propuesta es de la tarde', /(12|[1-6]):\d\d p/.test(await A.locator('.fr-accion .primario').first().innerText()))
  await A.locator('.fr-entendi button', { hasText: 'Mañana' }).click(); await quieto(A); check('Quitar el día no lo vuelve a preguntar', await pide(A) === '', await pide(A))
})
await paso('4 · La frase de la prueba: pintarme el pelo', async () => {
  await di(A, 'Quiero pintarme el pelo mañana a las 5:00 de la tarde en un salón cerca de casa')
  const c = await chips(A); check('Entiende servicio, lugar, día y hora', ['Tinte y mechas', 'En salón', 'Mañana'].every((x) => c.includes(x)) && c.some((x) => /^5:00/.test(x)), c.join(' | '))
  check('Solo pregunta los detalles', await pide(A) === 'tinte.tipo', await pide(A))
  await responde(A, 'Me da igual'); await responde(A, 'Cabello medio'); check('Y muestra quién puede', todas(await servicios(A), 'Tinte y mechas'))
})
await paso('5 · Contestar escribiendo, y el servicio marcado en la ficha', async () => {
  await di(A, 'un corte de cabello en un salón'); check('Pregunta el día', await pide(A) === 'dia', await pide(A))
  await di(A, 'mañana en la mañana'); const c = await chips(A)
  check('La respuesta se suma al pedido', ['Corte', 'En salón', 'Mañana'].every((x) => c.includes(x)) && await pide(A) === 'corte.tipo', `${c.join(' | ')} → ${await pide(A)}`)
  await di(A, 'me da igual'); check('«Me da igual», escrito, también contesta', await pide(A) === '', await pide(A))
  await di(A, 'quiero algo para el pelo mañana en un salón'); await di(A, 'tinte'); const d = await chips(A)
  check('Decir el servicio conserva el día y el lugar', ['Tinte y mechas', 'En salón', 'Mañana'].every((x) => d.includes(x)), d.join(' | '))
  await responde(A, YA); await A.getByRole('button', { name: 'Ver más opciones' }).click(); await A.locator('.i4-ver').first().click(); await A.locator('.filas-servicio').waitFor()
  await A.getByRole('button', { name: 'Elegir fecha y hora' }).click(); await A.locator('.dias [aria-selected=true] b').waitFor()
  const manana = Number(new Date(Date.now() + 864e5).toLocaleDateString('en-CA', { timeZone: 'America/Panama' }).slice(8))
  check('«Ver más opciones» conserva el día y el servicio', Number(await A.locator('.dias [aria-selected=true] b').innerText()) === manana && /Tinte y mechas/.test(await A.locator('.resumen').innerText()))
  await dilo(A); await di(A, 'solo cortarme las puntas mañana en la mañana en un salón'); await A.getByRole('button', { name: 'Ver perfil' }).first().click(); await A.locator('.filas-servicio').waitFor()
  const marcados = await A.evaluate(() => [...document.querySelectorAll('.filas-servicio li')].filter((x) => x.querySelector('[aria-pressed=true]')).map((x) => x.querySelector('b').textContent))
  check('En la ficha queda marcado solo lo que pidió', marcados.join() === 'Corte', marcados.join()); await foto(A, '7-ficha')
  check('Y es el primero de la lista', await A.locator('.filas-servicio li b').first().innerText() === 'Corte')
})
await paso('6 · Sin decir la hora, la elige ella', async () => {
  await dilo(A); await di(A, 'masaje'); await responde(A, YA); check('El botón lo dice', /Elige tu hora/.test(await A.locator('.fr-accion .primario').first().innerText()))
  await A.locator('.fr-accion .primario').first().click(); await A.locator('.elige-hora').waitFor()
  check('La agenda abre sin hora puesta', await A.locator('.cuando.falta').count() === 1)
})
await paso('7 · Inglés y portugués', async () => {
  for (const [lang, entrar, frase, servicio, lugar] of [['en', /Explore|Browse|Look/i, 'I want to dye my hair', 'Color and highlights', 'Where would you like it?'], ['pt', /Explorar/i, 'quero pintar o cabelo', 'Coloração e mechas', 'Onde você prefere?']]) {
    const p = await abrir(lang); await p.getByRole('button', { name: entrar }).click(); await dilo(p); await di(p, frase)
    check(`«${frase}»`, (await chips(p)).includes(servicio) && (await p.locator('.fr-pregunta').innerText()).includes(lugar), `${await chips(p)}`); await p.context().close()
  }
})
if (!SIN_CUENTA) await paso('8 · Reservar: los detalles llegan al negocio', async () => {
  const entrar = async (email) => { const c = createClient(URL_, KEY), r = await c.auth.signIn.email({ email, password: PASS }); if (r.error) throw new Error(r.error.message); return Object.assign(c, { uid: (await c.auth.getSession()).data.session.user.id }) }
  const cli = await entrar('prueba-mariana@example.com'), due = await entrar('prueba-duena-salon@example.com')
  const { VERSION_LEGAL: version } = await import('../src/legal.js')
  for (const documento of ['terminos', 'privacidad']) await cli.from('aceptaciones').insert({ documento, version })
  for (const e of ['solicitada', 'aceptada']) await cli.from('citas').update({ estado: 'cancelada' }).eq('clienta_id', cli.uid).eq('estado', e)
  const { data: [casa] } = await due.from('salones').select('id, nombre').eq('owner_id', due.uid)
  // La hoja de calificar citas de pruebas anteriores ya se mostró
  const vistas = ((await cli.from('notificaciones').select('cita_id').eq('tipo', 'cita_completada')).data ?? []).map((x) => x.cita_id)
  const p = await abrir('es', { [`fh_calif_${cli.uid}`]: JSON.stringify(vistas) }); await p.getByRole('button', { name: 'Ya tengo cuenta' }).click()
  await p.locator('input[type=email]').fill('prueba-mariana@example.com'); await p.locator('input[type=password]').fill(PASS); await p.locator('form button.primario').click()
  await p.getByRole('button', { name: 'Empezar' }).click(); await p.locator('.i2a, .i2b').first().waitFor()
  await dilo(p); await di(p, 'pintarme el pelo pasado mañana en la tarde en un salón'); await responde(p, 'Cubrir canas'); await responde(p, 'Cabello corto')
  const suya = p.locator('.fr-lista li', { hasText: casa.nombre }); check('El salón de prueba sale entre las opciones', await suya.count() === 1)
  await suya.locator('.primario').click(); await p.locator('.detalles-cita').waitFor()
  check('La agenda muestra los detalles', /Cubrir canas · Cabello corto/.test(await p.locator('.detalles-cita').innerText())); await p.locator('.detalles-cita input').fill('Sin amoníaco, por favor'); await foto(p, '8-agenda')
  await p.locator('.confirma').click(); await p.locator('.medios').waitFor(); await p.locator('.medios button').first().click(); await p.locator('.confirma').click(); await p.locator('.cita-lista').waitFor()
  const { data: [c] } = await due.from('citas').select('servicios, modalidad, nota').eq('salon_id', casa.id).eq('clienta_id', cli.uid).eq('estado', 'solicitada').order('id', { ascending: false }).limit(1)
  check('La cita guarda el servicio pedido', c?.servicios.join() === 'tinte' && c.modalidad === 'salon', JSON.stringify(c))
  check('El salón lee los detalles', c?.nota === 'Cubrir canas · Cabello corto · Sin amoníaco, por favor', c?.nota)
  for (const e of ['solicitada', 'aceptada']) await cli.from('citas').update({ estado: 'cancelada' }).eq('clienta_id', cli.uid).eq('estado', e)
})
check('Sin errores en pantalla', !errores.length, errores.join(' | '))
await nav.close()
console.log(`\n${ok} bien, ${mal} mal`)
process.exit(mal ? 1 : 0)
