// «Dilo» en un navegador real: lo que pide la clienta llega igual hasta el salón, también con las opciones rápidas.
// Solo en local (npm run pruebas) o en la vista previa. Con la cuenta de prueba que deja prueba-e2e.mjs también reserva y revisa la nota;
// con PRUEBA_SIN_CUENTA=si solo mira, sin entrar ni reservar.
import { AsyncLocalStorage } from 'node:async_hooks'
import { createClient } from '@aws-amplifygen3/backend-client-js'
import { exigirAmbienteDePrueba } from './pruebas/entorno.mjs'
const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright')
const { SITIO_URL: SITIO, AMPLIFY_BACKEND_URL: URL_, AMPLIFY_BACKEND_PUBLISHABLE_KEY: KEY, PRUEBA_PASSWORD: PASS, PRUEBA_CAPTURAS: CAPTURAS } = process.env
const SIN_CUENTA = process.env.PRUEBA_SIN_CUENTA === 'si'
if (!SITIO) throw new Error('Falta SITIO_URL')
if (!SIN_CUENTA) await exigirAmbienteDePrueba({ backend: URL_, sitio: SITIO })

let ok = 0, mal = 0
// Los recorridos van a la vez, cada uno en su pestaña; lo que dice cada paso sale junto
const lineas = new AsyncLocalStorage(), decir = (x) => { const l = lineas.getStore(); if (l) l.push(x); else console.log(x) }
const check = (n, c, x = '') => { if (c) { ok++; decir(`  ✓ ${n}`) } else { mal++; decir(`  ✗ ${n} ${String(x).slice(0, 220)}`) } }
const nav = await chromium.launch(), errores = []
async function abrir(lang = 'es', guardado = {}) {
  const c = await nav.newContext({ viewport: { width: 390, height: 844 }, locale: 'es-PA', timezoneId: 'America/Panama', isMobile: true, hasTouch: true, deviceScaleFactor: CAPTURAS ? 2 : 1 })
  await c.addInitScript((x) => { for (const [k, v] of Object.entries(x)) localStorage.getItem(k) ?? localStorage.setItem(k, v) }, { fh_lang: lang, fh_dilo: '1', fh_dilo_escribe: '1', ...guardado })
  const p = await c.newPage(); p.setDefaultTimeout(8000)
  p.on('pageerror', (e) => errores.push(e.message))
  await p.goto(`${SITIO}/`)
  return p
}
const foto = async (p, n) => { if (CAPTURAS) { await p.waitForTimeout(700); await p.screenshot({ path: `${CAPTURAS}/dilo-${n}.png` }) } }
const dilo = async (p) => { if (await p.locator('.reservando').count()) { await p.locator('.reservando .cabecera .icon-btn').first().click(); await p.locator('.reservando').waitFor({ state: 'detached' }) } /* reservando no hay barra: se sale con la flecha */ await p.locator('.dock button').first().waitFor(); if (await p.locator('.fr-inicio').count()) return; if (!await p.locator('.dock-accion').count()) await p.locator('.fr-pedido button').click(); await p.locator('.dock-accion').click(); await p.locator('.fr-linea textarea').waitFor() }
const LISTA = '.fr-lista li, .fr-nada, .fr-preguntas, .fr-evento'
const quieto = async (p) => { await p.waitForTimeout(250); await p.locator(LISTA).first().waitFor(); await p.waitForTimeout(350) }
const di = async (p, frase) => { await escribir(p); await p.locator('.fr-linea textarea').fill(frase); await p.keyboard.press('Enter'); await quieto(p) }
// Antes de buscar son botones; con opciones a la vista, están en la caja de filtrar
const rapida = async (p, n) => { await verOpciones(p); if (await p.locator('.fr-rapidas').count()) await p.locator('.fr-rapidas button', { hasText: n }).click(); else await p.locator('.fr .filtrar select').selectOption({ label: n }); await quieto(p) }
const pide = (p) => p.evaluate(() => [...document.querySelectorAll('.fr-preguntas fieldset')].map((x) => x.dataset.pide).join())
const responde = async (p, x) => { await p.locator('.fr-preguntas').getByRole('button', { name: x, exact: true }).click(); await quieto(p) }
const verOpciones = async (p) => { if (await pide(p)) await responde(p, 'Ver opciones') }
// Lo que entendió: una sola línea de texto, separada por comas
const entendido = (p) => p.evaluate(() => document.querySelector('.fr-pedido span')?.lastChild.textContent.split(', ').map((x) => x[0].toUpperCase() + x.slice(1)) ?? [])
// Lo que ya está marcado en las preguntas
const marcado = (p) => p.evaluate(() => [...document.querySelectorAll('.fr-preguntas .sel')].map((x) => x.firstChild.textContent))
// Escribir otra cosa: desde los resultados se toca «Cambiar»
const escribir = async (p) => { await p.waitForTimeout(100); if (!await p.locator('.fr-linea textarea').count()) { await p.locator('.fr-pedido button').click(); await p.locator('.fr-linea textarea').waitFor() } }
// El servicio de cada opción, sin el precio
const servicios = (p) => p.evaluate(() => [...document.querySelectorAll('.fr-lista .fr-serv')].map((x) => x.textContent.split(' · ')[0]))
// Cada opción se reserva con un solo botón, y la información ocupa al menos el 70 % de la tarjeta
const tarjetas = (p) => p.evaluate(() => [...document.querySelectorAll('.fr-lista .i4-tarjeta')].map((x) => ({ reservar: x.querySelectorAll('.n-reservar').length, botones: x.querySelectorAll('button').length, info: x.querySelector('.i4-marcar').offsetWidth / x.offsetWidth })))
const nombres = (p) => p.evaluate(() => [...document.querySelectorAll('.fr-lista .i4-txt > b')].map((x) => x.textContent).join())
const cabe = (p) => p.evaluate(() => { scrollTo(0, 0); const d = document.querySelector('.dock')?.getBoundingClientRect().top ?? innerHeight, b = document.querySelector('.fr-preguntas > .btn').getBoundingClientRect().bottom; return Math.round(d - b) })
const todas = (xs, k) => xs.length > 0 && xs.every((x) => x === k)
const paso = (n, f) => lineas.run([`\n${n}`], async () => { try { await f() } catch (e) { check(n, false, `se detuvo: ${e.message.split('\n').slice(0, 3).join(' ')} ${/qa-dilo\.mjs:\d+/.exec(e.stack)?.[0] ?? ''}`) }; console.log(lineas.getStore().join('\n')) })

const visita = async () => { const p = await abrir(); await p.getByRole('button', { name: /Explorar/ }).click(); await dilo(p); return p }

await Promise.all([(async () => { const A = await visita()
await paso('1 · Las opciones rápidas respetan lo que ya pidió', async () => {
  for (const [frase, nombre] of [['quiero un corte de cabello', 'Corte'], ['quiero pintarme el pelo', 'Tinte'], ['cortarme las puntas', 'Corte']]) for (const boton of ['Sorpréndeme', 'Mejor oferta', 'Lo más pronto']) {
    await di(A, frase); await rapida(A, boton)
    await verOpciones(A)
    const s = await servicios(A); check(`«${frase}» + ${boton}: solo ${nombre}`, todas(s, nombre) && (await entendido(A)).includes(nombre), s.join(' | '))
  }
  // Tocar la rápida sin haber buscado todavía
  await escribir(A); await A.locator('.fr-linea textarea').fill('balayage'); await A.keyboard.press('Enter'); await quieto(A); await rapida(A, 'Sorpréndeme'); await verOpciones(A)
  check('También con una palabra suelta', todas(await servicios(A), 'Mechas'))
  for (let i = 0; i < 3; i++) { await A.getByRole('button', { name: 'Otra sorpresa' }).click(); await quieto(A) }
  check('«Otra sorpresa» sigue con el mismo servicio', todas(await servicios(A), 'Mechas'))
})
await paso('2 · Sin servicio, las rápidas no repiten siempre pedicure', async () => {
  await dilo(A); await A.locator('.dock button').first().click(); await A.locator('.fr-inicio').waitFor({ state: 'detached' }); await dilo(A)
  await rapida(A, 'Mejor oferta'); await verOpciones(A)
  const s = await servicios(A); check('Mejor oferta muestra servicios distintos', new Set(s).size > 1, s.join(' | '))
  await rapida(A, 'Sorpréndeme'); await verOpciones(A)
  const vistas = new Set(await servicios(A)); for (let i = 0; i < 3; i++) { await A.getByRole('button', { name: 'Otra sorpresa' }).click(); await quieto(A); (await servicios(A)).forEach((x) => vistas.add(x)) }
  check('Cuatro sorpresas, al menos tres servicios', vistas.size >= 3, [...vistas].join(' | '))
})
})(), (async () => { const A = await visita()
await paso('3 · Un pedido vago: todas las preguntas en una sola pantalla', async () => {
  await di(A, 'quiero arreglarme el pelo'); check('Servicio, lugar, día y hora a la vez', await pide(A) === 'servicio,lugar,dia,hora', await pide(A))
  check('Sugiere lo más parecido', /parece más/.test(await A.locator('.fr-preguntas').innerText())); check('Sin servicio no deja seguir', await A.locator('.fr-preguntas > .btn').isDisabled()); await foto(A, '1-vago')
  check('Todavía no muestra salones', await A.locator('.fr-lista li').count() === 0)
  await A.locator('[data-pide=servicio] select').selectOption({ label: 'Tinte' }).catch(() => responde(A, 'Tinte')); await quieto(A)
  check('Al elegir el servicio no pregunta detalles', await pide(A) === 'servicio,lugar,dia,hora', await pide(A)); await foto(A, '2-completo')
  check('Cada pregunta ocupa una sola línea', await A.evaluate(() => [...document.querySelectorAll('.fr-preguntas fieldset')].every((x) => new Set([...x.querySelectorAll('button, label')].map((y) => Math.round(y.getBoundingClientRect().top))).size === 1 && x.querySelectorAll('button, label').length <= 4)))
  check('Ningún texto se sale de su botón', await A.evaluate(() => [...document.querySelectorAll('.fr-preguntas button, .fr-preguntas label')].every((x) => x.scrollWidth <= x.clientWidth + 1 && x.scrollHeight <= x.clientHeight + 1)))
  check('«Ver opciones» se ve sin desplazarse', await cabe(A) >= 0, await cabe(A))
  await responde(A, 'Salón'); await A.locator('[data-pide=dia] button', { hasText: 'Mañana' }).click(); await A.locator('[data-pide=hora] button', { hasText: 'tarde' }).click(); await quieto(A)
  const s = await servicios(A); check('Muestra solo tinte, en salón', todas(s, 'Tinte') && !(await A.locator('.fr-lista').innerText()).includes('A domicilio'), s.join(' | '))
})
await paso('4 · La frase de la prueba: pintarme el pelo', async () => {
  await di(A, 'Quiero pintarme el pelo mañana a las 5:00 de la tarde en un salón cerca de casa')
  const c = await entendido(A); check('Entiende servicio, lugar, día y hora', ['Tinte', 'En salón', 'Mañana'].every((x) => c.includes(x)) && c.some((x) => /^5:00/.test(x)), c.join(' | '))
  check('Con todo dicho, muestra quién puede sin preguntar nada', await pide(A) === '' && todas(await servicios(A), 'Tinte'), await pide(A))
  await di(A, 'quiero corte de cabello para el lunes a las 5 de la tarde'); check('Si solo falta el lugar, solo pregunta eso', await pide(A) === 'lugar', await pide(A)); await foto(A, '3-lugar')
  await responde(A, 'Salón'); check('Y con un toque salen las opciones', todas(await servicios(A), 'Corte'))
})
await paso('4b · Un botón que reserva, y volver a la lista', async () => {
  await di(A, 'un corte mañana en la tarde en un salón'); await verOpciones(A); await foto(A, '4-opciones')
  const t = await tarjetas(A), antes = await nombres(A); check('Un solo botón «Reservar» por tarjeta', t.length > 0 && t.every((x) => x.reservar === 1 && x.botones === 2), JSON.stringify(t[0]))
  check('La información ocupa 70 % o más', t.every((x) => x.info >= 0.68), t[0]?.info)
  check('Cada tarjeta dice «Reservar» y el lector de pantalla dice dónde', await A.evaluate(() => [...document.querySelectorAll('.n-reservar')].every((x) => x.innerText.trim() === 'Reservar' && /^Reservar: ./.test(x.ariaLabel))))
  check('Con opciones a la vista, la barra muestra las 4 opciones', await A.locator('.dock-accion').count() === 1 && await A.locator('.dock button').count() === 3)
  const igual = async (n) => { await A.locator('.fr-lista li').first().waitFor(); check(n, (await nombres(A)).split(',').sort().join() === antes.split(',').sort().join() && !(await A.locator('.filas-servicio').count()), await nombres(A)) }
  await A.locator('.fr-lista .n-reservar').first().click(); await A.locator('.dias').waitFor(); check('«Reservar» abre directo la fecha y la hora', await A.locator('.filas-servicio').count() === 0); check('Con la hora de la tarde ya puesta', /(12|[1-6]):\d\d\s*p/.test(await A.locator('.cuando').innerText()), await A.locator('.cuando').innerText()); await foto(A, '5-agenda')
  await A.locator('main button[aria-label=Volver], button[aria-label=Volver]').first().click(); await igual('La flecha regresa a la misma lista de salones')
  await A.locator('.fr-lista .n-reservar').first().click(); await A.locator('.dias').waitFor(); await A.goBack(); await igual('El botón atrás del teléfono, también')
  await A.locator('.fr-lista .i4-marcar').nth(1).click(); await A.locator('.fr-previa img').first().waitFor(); await A.waitForTimeout(600); await foto(A, '7-ampliado')
  const amp = await A.evaluate(() => { const t = document.querySelector('.abierta').getBoundingClientRect(); return { fotos: document.querySelectorAll('.fr-previa img').length, abiertas: document.querySelectorAll('.abierta').length, sitio: [...document.querySelectorAll('.fr-lista .i4-tarjeta')].findIndex((x) => x.matches('.abierta')), bajo: Math.round(document.querySelector('.dock').getBoundingClientRect().top - t.bottom) } })
  check('Tocar la información amplía el salón en su mismo sitio, con 2 a 4 fotos', amp.fotos >= 2 && amp.fotos <= 4 && amp.abiertas === 1 && amp.sitio === 1 && await nombres(A) === antes, JSON.stringify(amp)); check('Ampliado no lleva enlaces que compitan con la casilla', !(await A.locator('.fr-previa').innerText()).trim()); check('«Reservar» mide 48 de alto, cabe entero y resalta en la ampliada', await A.evaluate(() => { const b = [...document.querySelectorAll('.n-reservar > span')], c = (x) => getComputedStyle(x).backgroundColor; return b.every((x) => x.offsetHeight >= 48 && x.scrollWidth <= x.clientWidth) && c(b[0]) !== c(b[1]) && c(b[0]) === c(b[2]) })); check('Ampliado se ve completo', amp.bajo >= 0, amp.bajo)
  await A.locator('.fr-lista .i4-marcar').nth(2).click(); await A.waitForTimeout(500); check('Al tocar otro, se amplía ahí y se cierra el anterior', await A.locator('.abierta').count() === 1 && await A.locator('.fr-lista li').nth(2).locator('.abierta').count() === 1 && await nombres(A) === antes)
  await A.locator('.fr-lista .i4-marcar').nth(2).click(); await A.waitForTimeout(500); check('Tocarlo otra vez lo cierra', await A.locator('.abierta').count() === 0)
  await A.locator('.fr-lista .i4-marcar').first().click(); await A.locator('.fr-previa').click(); await A.locator('.filas-servicio').waitFor(); check('Las fotos llevan al perfil', true)
  await A.locator('main button[aria-label=Volver], button[aria-label=Volver]').first().click(); await igual('Y del perfil también se vuelve a la lista')
})
await paso('4c · Resultados: una caja de texto, el filtro y el mapa arriba', async () => {
  if (await A.locator('.abierta').count()) { await A.locator('.abierta .i4-marcar').click(); await A.waitForTimeout(500) } // el que quedó ampliado al volver
  const u = await A.evaluate(() => { scrollTo(0, 0); const q = (x) => document.querySelector(x); return { mapa: Math.round(q('.fr-mapa').getBoundingClientRect().top - q('.cabecera, header').getBoundingClientRect().top), rapidas: document.querySelectorAll('.fr-rapidas, .fr-linea, .fr-entendi').length, botones: q('.fr-pedido').querySelectorAll('button').length, tarjeta: Math.round(q('.fr-lista li').getBoundingClientRect().bottom - q('.dock').getBoundingClientRect().top) } })
  check('El mapa queda arriba (a 260 puntos o menos)', u.mapa <= 260, u.mapa); check('Sin botones de más antes del mapa', u.rapidas === 0 && u.botones === 1, JSON.stringify(u)); check('La primera opción se ve sin desplazarse', u.tarjeta <= 0, u.tarjeta)
  check('Lo que entendió va en una línea con comas', (await entendido(A)).slice(0, 4).join() === 'Corte,En salón,Mañana,En la tarde', (await entendido(A)).join())
  await rapida(A, 'Lo más pronto'); check('«Lo más pronto» quita el horario y conserva el servicio', (await entendido(A)).join() === 'Corte,En salón', (await entendido(A)).join())
  await A.locator('.fr .filtrar select').selectOption('precio'); await quieto(A); check('Volver a un orden normal devuelve el horario', (await entendido(A)).includes('En la tarde'), (await entendido(A)).join())
  await A.locator('.fr-pedido button').click(); await A.locator('.fr-preguntas').waitFor(); await foto(A, '6-cambiar')
  check('«Cambiar» abre todo en una pantalla, con lo suyo marcado', await pide(A) === 'servicio,lugar,dia,hora' && await A.locator('.fr-preguntas .sel').count() === 4, `${await pide(A)} ${await A.locator('.fr-preguntas .sel').count()}`)
  check('Y «Ver opciones» se ve sin desplazarse', await cabe(A) >= 0, await cabe(A))
  await A.locator('[data-pide=lugar] button', { hasText: 'Domicilio' }).or(A.locator('[data-pide=lugar] button').nth(1)).first().click(); await responde(A, 'Ver opciones')
  check('El cambio se aplica', (await entendido(A)).includes('A domicilio') && !(await entendido(A)).includes('En salón'), (await entendido(A)).join())
  check('A domicilio no hay mapa ni distancia: la profesional va hasta ella', await A.locator('.fr-mapa').count() === 0 && !/\d km/.test(await A.locator('.fr-lista').innerText()) && await A.locator('.fr .filtrar option[value=distancia]').count() === 0)
  await di(A, 'masaje mañana a las 5 pm con 60 dólares'); await verOpciones(A); await A.locator('.fr-pedido button').click(); await A.locator('.fr-preguntas').waitFor()
  check('La hora exacta y el presupuesto también se pueden cambiar', /5:00/.test(await A.locator('[data-pide=hora] .sel').innerText()) && await A.locator('[data-pide=otros] button').count() === 1)
})
})(), (async () => { const A = await visita()
await paso('5 · Contestar escribiendo, y el servicio marcado en la ficha', async () => {
  await di(A, 'un corte de cabello en un salón'); check('Pregunta lo que falta', await pide(A) === 'dia,hora', await pide(A))
  await di(A, 'mañana'); const c = [...await entendido(A), ...await marcado(A)]
  check('La respuesta se suma al pedido', ['Corte', 'En salón', 'Mañana'].every((x) => c.includes(x)) && await marcado(A).then((x) => x.length) === 1, `${c.join(' | ')} → ${await pide(A)}`)
  await di(A, 'me da igual'); check('«Me da igual», escrito, también contesta', await pide(A) === '', await pide(A))
  await di(A, 'quiero algo para el pelo mañana en un salón'); await di(A, 'tinte'); const d = [...await entendido(A), ...await marcado(A)]
  check('Decir el servicio conserva el día y el lugar', ['Tinte', 'En salón', 'Mañana'].every((x) => d.includes(x)), d.join(' | '))
  await verOpciones(A); await A.getByRole('button', { name: 'Ver más opciones' }).click(); await A.locator('.n-reservar').first().click(); await A.locator('.dias [aria-selected=true] b').waitFor()
  const manana = Number(new Date(Date.now() + 864e5).toLocaleDateString('en-CA', { timeZone: 'America/Panama' }).slice(8))
  check('«Ver más opciones» conserva el día y el servicio', Number(await A.locator('.dias [aria-selected=true] b').innerText()) === manana && /Tinte/.test(await A.locator('.resumen').innerText()))
  await dilo(A); await di(A, 'solo cortarme las puntas mañana en la mañana en un salón'); await verOpciones(A); await A.locator('.fr-lista .i4-marcar').first().click(); await A.locator('.fr-previa').click(); await A.locator('.filas-servicio').waitFor()
  const marcados = await A.evaluate(() => [...document.querySelectorAll('.filas-servicio li')].filter((x) => x.querySelector('[aria-pressed=true]')).map((x) => x.querySelector('b').textContent))
  check('En la ficha queda marcado solo lo que pidió', marcados.join() === 'Corte', marcados.join()); await foto(A, '7-ficha')
  check('Y es el primero de la lista', await A.locator('.filas-servicio li b').first().innerText() === 'Corte')
})
await paso('6 · Sin decir la hora, la elige ella', async () => {
  await dilo(A); await di(A, 'masaje'); await verOpciones(A)
  await A.locator('.fr-lista .n-reservar').first().click(); await A.locator('.elige-hora').waitFor()
  check('La agenda abre sin hora puesta', await A.locator('.cuando.falta').count() === 1)
})
await paso('7 · Inglés y portugués', async () => {
  for (const [lang, entrar, frase, servicio, lugar] of [['en', /Explore|Browse|Look/i, 'I want to dye my hair', 'Hair color', 'Where?'], ['pt', /Explorar/i, 'quero pintar o cabelo', 'Coloração', 'Onde?']]) {
    const p = await abrir(lang); await p.getByRole('button', { name: entrar }).click(); await dilo(p); await di(p, frase)
    check(`«${frase}»`, (await entendido(p)).includes(servicio) && (await p.locator('.fr-preguntas').innerText()).includes(lugar), `${await entendido(p)}`); await p.context().close()
  }
})
})()])
// Un micrófono de mentira que oye siempre la misma frase, y el permiso en el estado que toque
const conMicro = async (estado, frase = 'un corte mañana en un salón') => {
  const c = await nav.newContext({ viewport: { width: 390, height: 844 }, locale: 'es-PA', timezoneId: 'America/Panama' })
  await c.addInitScript(([e, x]) => {
    localStorage.setItem('fh_lang', 'es'); localStorage.setItem('fh_dilo', '1'); window.permiso = Object.assign(new EventTarget(), { state: e })
    navigator.permissions.query = async () => window.permiso
    window.SpeechRecognition = window.webkitSpeechRecognition = class { start() { setTimeout(() => { if (window.permiso.state === 'denied') { this.onerror?.({ error: 'not-allowed' }); this.onend?.(); return } window.permiso.state = 'granted'; window.permiso.onchange?.(); this.onstart?.(); if (x) setTimeout(() => this.onresult?.({ results: [Object.assign([{ transcript: x }], { isFinal: true })] }), 900) }, 150) } stop() {} abort() {} }
  }, [estado, frase])
  const p = await c.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', (e) => errores.push(e.message)); await p.goto(`${SITIO}/`); await p.getByRole('button', { name: /Explorar/ }).click(); await p.locator('.dock-accion').click(); await p.locator('.fr-gran').waitFor(); return p
}
const enUnaLinea = (p, x) => p.locator(x).evaluate((e) => { const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(); return b.height < 22 && b.left >= 0 && b.right <= innerWidth })
await paso('7b · La primera pantalla: micrófono, tres opciones y el permiso', async () => {
  const [M, N, S] = await Promise.all([conMicro('prompt'), conMicro('denied'), conMicro('granted', '')])
  await M.getByText('Activa tu micrófono').waitFor(); check('Sin permiso, primero explica cómo activar el micrófono y ofrece escribir', await M.getByRole('button', { name: 'Prefiero escribir' }).count() === 1 && await M.locator('textarea').count() === 0 && await M.locator('.fr-rapidas').count() === 0); await foto(M, '9-permiso')
  await M.getByRole('button', { name: 'Activar micrófono' }).click(); await M.getByText('Te escucho').waitFor(); const g = M.locator('.fr-gran'), habla = await g.innerText(); await M.waitForTimeout(1000); await g.click(); const fin = await g.getAttribute('aria-busy'), late = await g.evaluate((e) => getComputedStyle(e).animationName); await foto(M, '9-procesa')
  check('El botón grande dice «Parar» mientras oye y pasa a procesar al tocarlo', habla.trim() === 'Parar' && fin === 'true' && late === 'none', [habla, fin, late].join()); await quieto(M); check('Al aceptar, oye la frase y la muestra escrita en la pantalla siguiente', [...await entendido(M), ...await marcado(M)].includes('Corte'))
  await N.getByText('Tu micrófono está bloqueado', { exact: false }).waitFor(); await N.getByRole('button', { name: 'Ya lo activé' }).click(); await N.waitForTimeout(500); check('Con el micrófono bloqueado dice qué hacer', await N.getByRole('button', { name: 'Ya lo activé' }).count() === 1)
  await N.getByRole('button', { name: 'Prefiero escribir' }).click(); await N.locator('.fr-linea textarea').waitFor(); await foto(N, '9-escribir'); await N.locator('.fr-linea textarea').fill('un corte mañana en un salón'); await N.keyboard.press('Enter'); await quieto(N); check('Quien prefiere escribir también busca', [...await entendido(N), ...await marcado(N)].includes('Corte'))
  await S.getByText('Te escucho').waitFor(); check('Con permiso, entra escuchando, sin campo de texto ni eventos, y sin repetir «Dilo» abajo', await S.locator('textarea').count() === 0 && await S.locator('.dock-accion').count() === 0 && (await S.locator('.fr-gran').innerText()).trim() === 'Parar' && (await S.locator('.fr-rapidas button').allInnerTexts()).join() === 'Sorpréndeme,Lo más pronto,Mejor oferta'); await foto(S, '9-inicio')
  const una = []; for (const w of [390, 360, 320]) { await S.setViewportSize({ width: w, height: 700 }); una.push(await enUnaLinea(S, '.fr-privada')) } check('El aviso de la voz cabe en una sola línea', una.every(Boolean), una.join())
  const choca = await S.evaluate(() => document.querySelector('.dock').getBoundingClientRect().top - document.querySelector('.fr-privada').getBoundingClientRect().bottom); check('Todo se ve sin bajar en un teléfono pequeño', choca >= 0, Math.round(choca))
  await S.locator('.fr-rapidas button', { hasText: 'Sorpréndeme' }).click(); await quieto(S); check('Un toque en «Sorpréndeme» ya responde', true)
  await verOpciones(S); await S.locator('.fr-lista .n-reservar').first().waitFor(); await S.locator('.dock-accion').click(); await S.getByText('Te escucho').waitFor(); check('«Dilo» desde los resultados vuelve al micrófono grande y escucha', await S.locator('.fr-inicio .fr-gran[aria-pressed=true]').count() === 1 && await S.locator('.dock-accion').count() === 0)
  for (const p of [M, N, S]) await p.context().close()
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
  await dilo(p); await di(p, 'tapar las canas pasado mañana en la tarde en un salón')
  const suya = p.locator('.fr-lista li', { hasText: casa.nombre }); check('El salón de prueba sale entre las opciones', await suya.count() === 1)
  await suya.locator('.n-reservar').click(); await p.locator('.detalles-cita').waitFor()
  check('La agenda muestra el detalle que dijo', /Cubrir canas/.test(await p.locator('.detalles-cita').innerText())); await p.locator('.detalles-cita input').fill('Sin amoníaco, por favor'); await foto(p, '8-agenda')
  await p.locator('.confirma').click(); await p.locator('.medios').waitFor(); await p.locator('.medios button').first().click(); await p.locator('.confirma').click(); await p.locator('.cita-lista').waitFor()
  const { data: [c] } = await due.from('citas').select('servicios, modalidad, nota').eq('salon_id', casa.id).eq('clienta_id', cli.uid).eq('estado', 'solicitada').order('id', { ascending: false }).limit(1)
  check('La cita guarda el servicio pedido', c?.servicios.join() === 'tinte' && c.modalidad === 'salon', JSON.stringify(c))
  check('El salón lee los detalles', c?.nota === 'Cubrir canas · Sin amoníaco, por favor', c?.nota)
  for (const e of ['solicitada', 'aceptada']) await cli.from('citas').update({ estado: 'cancelada' }).eq('clienta_id', cli.uid).eq('estado', e)
})
check('Sin errores en pantalla', !errores.length, errores.join(' | '))
await nav.close()
console.log(`\n${ok} bien, ${mal} mal`)
process.exit(mal ? 1 : 0)
