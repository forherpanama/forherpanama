// «Dilo» en un navegador real: cada opción que ofrece se toca y se compara con lo que se pidió. Salones e independientes por separado.
// Solo mira: no entra con ninguna cuenta ni reserva. Sirve en local (npm run pruebas) y en el sitio de pruebas:
//   SITIO_URL=https://… node scripts/qa-filtros.mjs      SOLO='Hora|Rango' corre esos escenarios, para repartirlos en varias ventanas
//   CORRIDAS=5 repite cada escenario 5 veces (2 si no se dice)
// Cada corrida cambia el servicio, el día y la hora. En cada opción se toca «Reservar» y se lee la fecha y la hora que abre la agenda.
import { hoyPanamaISO, partesDia } from '../src/util.js'
import { entender } from '../src/entender.js'
const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright')
const SITIO = process.env.SITIO_URL, N = Number(process.env.CORRIDAS ?? 2), CAPTURAS = process.env.PRUEBA_CAPTURAS
if (!SITIO) throw new Error('Falta SITIO_URL')
const CERCA = { latitude: 8.985, longitude: -79.52 }, LEJOS = { latitude: 9.07, longitude: -79.39 } // centro y hacia Tocumen
const nav = await chromium.launch(), errores = [], mal = [], tabla = new Map()
let bien = 0
const anota = (esc, lugar, fallos, que) => { const k = `${esc} · ${lugar}`, x = tabla.get(k) ?? { si: 0, no: 0, avisos: 0 }; if (fallos.length) { x.no++; mal.push(`${k}: «${que}» ${fallos.slice(0, 2).join('; ')}`) } else { x.si++; bien++ } tabla.set(k, x); return x }

// `tarda`: la ubicación llega segundos después de mostrar la lista, como pasa en un teléfono
async function abrir({ punto = CERCA, tarda = 0 } = {}) {
  const c = await nav.newContext({ viewport: { width: 390, height: 844 }, locale: 'es-PA', timezoneId: 'America/Panama', isMobile: true, hasTouch: true, geolocation: punto, permissions: ['geolocation'] })
  await c.addInitScript((ms) => { for (const [k, v] of Object.entries({ fh_lang: 'es', fh_dilo: '1', fh_dilo_escribe: '1' })) localStorage.setItem(k, v); if (ms) { const g = navigator.geolocation, real = g.getCurrentPosition.bind(g); g.getCurrentPosition = (a, b, o) => setTimeout(() => real(a, b, o), ms) } }, tarda)
  const p = await c.newPage(); p.setDefaultTimeout(12000); p.on('pageerror', (e) => errores.push(e.message))
  await p.goto(`${SITIO}/`); await p.getByRole('button', { name: /Explorar/ }).click(); await p.locator('.dock-accion').click(); await p.locator('.fr-linea textarea').waitFor()
  return p
}
const quieto = async (p) => { await p.waitForTimeout(250); await p.locator('.fr-lista li, .fr-nada, .fr-preguntas').first().waitFor(); await p.waitForTimeout(400) }
const di = async (p, frase) => { if (!await p.locator('.fr-linea textarea').count()) { await p.locator('.fr-pedido button').click(); await p.locator('.fr-linea textarea').waitFor() } await p.locator('.fr-linea textarea').fill(frase); await p.keyboard.press('Enter'); await quieto(p); if (await p.locator('.fr-preguntas').count()) { await p.locator('.fr-preguntas > .btn').click(); await quieto(p) } }
// El orden nuevo ya llegó: la lista deja de estar atenuada
const listo = async (p) => { await p.waitForTimeout(200); await p.locator('.fr-lista[aria-busy=false], .fr-nada').first().waitFor({ timeout: 30000 }); await p.waitForTimeout(600) }
const ordena = async (p, k) => { await p.locator('.fr .filtrar select').selectOption(k); await listo(p) }
const lista = (p) => p.evaluate(() => [...document.querySelectorAll('.fr-lista .i4-tarjeta')].map((x) => { const t = x.querySelector('.i4-txt').innerText; return { nombre: x.querySelector('.i4-txt > b').firstChild.textContent, texto: t.replace(/\u00a0/g, ' '), km: Number(/([\d.]+) km/.exec(t)?.[1] ?? NaN), precio: Number(/\$([\d.,]+)/.exec(t)[1].replace(',', '')), prom: Number(/([\d.]+) ★/.exec(t)?.[1] ?? 0) } }))
const aviso = (p) => p.locator('.fr-hallados').allInnerTexts().then((x) => x.join(' ').replace(/\u00a0/g, ' '))
const volver = async (p) => { await p.locator('button[aria-label=Volver]').first().click(); await p.locator('.fr-lista li').first().waitFor(); await p.waitForTimeout(350) }
// Toca «Reservar» en la opción y lee lo que quedó puesto en la agenda
const agenda = async (p, i) => { await p.locator('.fr-lista .n-reservar').nth(i).click(); await p.locator('.cuando').waitFor(); await p.waitForTimeout(500); const x = await p.evaluate(() => ({ hora: document.querySelector('.cuando').dataset.hora, dia: document.querySelector('.cuando').textContent.split(' · ')[0] })); await volver(p); return x }
const h12 = (h) => `${(Number(h.slice(0, 2)) + 11) % 12 + 1}:${h.slice(3)} ${Number(h.slice(0, 2)) < 12 ? 'a' : 'p'}. m.`
const FRANJA = { manana: ['05:00', '12:00'], mediodia: ['11:00', '14:00'], tarde: ['12:00', '18:30'], noche: ['18:00', '23:30'] }
const sube = (xs) => xs.every((x, i) => !i || xs[i - 1] <= x)

const SERV = ['corte', 'manicure', 'blower', 'pedicure', 'maquillaje'], DIAS = ['mañana', 'pasado mañana', 'el lunes', 'el martes', 'el jueves'], HORAS = ['8 de la mañana', '9 de la mañana', '11 de la mañana', '2 de la tarde', '4:30 de la tarde']
const de = (xs, i) => xs[i % xs.length]
const ESCENARIOS = [
  ['Hora exacta', (i) => `${de(SERV, i)} ${de(DIAS, i)} a las ${de(HORAS, i)}`],
  ['Muy temprano (negocios cerrados)', (i) => `${de(SERV, i)} ${de(DIAS, i + 3)} a las ${de(['8 de la mañana', '7 de la mañana', '6 de la mañana', '8 de la mañana', '7:30 de la mañana'], i)}`],
  ['Muy tarde (negocios cerrados)', (i) => `${de(SERV, i)} ${de(DIAS, i)} a las ${de(['9 de la noche', '8 de la noche', '10 de la noche', '8:30 de la noche', '9:30 de la noche'], i)}`],
  ['Rango de horas', (i) => `${de(SERV, i)} ${de(DIAS, i)} ${de(['entre las 2 y las 4', 'después de las 3', 'antes de las 11 de la mañana', 'de 10 a 12', 'después del mediodía'], i)}`],
  ['Parte del día', (i) => `${de(SERV, i)} ${de(DIAS, i)} ${de(['en la mañana', 'al mediodía', 'en la tarde', 'en la noche', 'temprano'], i)}`],
  ['Varios días', (i) => `${de(SERV, i)} ${de(['lunes o martes', 'el fin de semana', 'la próxima semana', 'de lunes a viernes', 'mañana o pasado mañana'], i)} a las ${de(HORAS, i)}`],
  ['Distancia', (i) => `${de(SERV, i)} ${de(DIAS, i)} en la tarde`, 'distancia'],
  ['Precio', (i) => `${de(SERV, i)} ${de(DIAS, i)} en la tarde`, 'precio'],
  ['Calificación', (i) => `${de(SERV, i)} ${de(DIAS, i)} en la tarde`, 'estrellas'],
  ['Disponibilidad', (i) => `${de(SERV, i)} ${de(DIAS, i)} en la tarde`, 'disponibilidad'],
  ['Lo más pronto', (i) => `${de(SERV, i)} ${de(DIAS, i)}`, 'r:pronto'],
  ['Mejor oferta', (i) => `${de(SERV, i)} ${de(DIAS, i)} en la tarde`, 'r:oferta'],
  ['Presupuesto', (i) => `${de(SERV, i)} ${de(DIAS, i)} en la tarde por menos de $${de([30, 35, 40, 45, 60], i)}`],
  ['Combinado: hora, presupuesto y precio', (i) => `${de(SERV, i)} ${de(DIAS, i)} a las ${de(HORAS, i)} por menos de $60`, 'precio'],
]
async function corrida(p, [esc, frase, orden], lugar, i) {
  const f = `${frase(i)} ${lugar === 'salones' ? 'en un salón' : 'a domicilio'}`, mal1 = [], r = entender(f, { hoy: hoyPanamaISO(), ahora: new Date().toLocaleTimeString('en-GB', { timeZone: 'America/Panama', hour: '2-digit', minute: '2-digit' }) })
  await di(p, f)
  const nada = await p.locator('.fr-nada').count()
  if (orden && !nada) { if (await p.locator(`.fr .filtrar option[value="${orden}"]`).count()) await ordena(p, orden); else if (orden !== 'distancia') mal1.push(`no está el orden ${orden}`) }
  const xs = nada ? [] : await lista(p), dijo = await aviso(p), pronto = orden === 'r:pronto'
  if (r.hora && nada) mal1.push(`no ofrece nada ni dice la hora más cercana: ${await p.locator('.fr-nada').innerText()}`)
  const cerca = dijo.includes('La hora más cercana es')
  if (cerca && !dijo.includes(h12(r.hora))) mal1.push(`el aviso no dice la hora pedida: ${dijo}`)
  for (const [k, c] of xs.entries()) {
    if (lugar === 'salones' ? !(c.km >= 0) : !Number.isNaN(c.km)) mal1.push(`${c.nombre}: la distancia va solo en salones`)
    if (/^·|· ·/m.test(c.texto)) mal1.push(`${c.nombre}: sobra un punto: ${c.texto}`)
    if (r.presupuesto && c.precio > r.presupuesto / 100) mal1.push(`${c.nombre} cuesta ${c.precio}`)
    if (k > 2) continue // se abren las tres primeras
    const a = await agenda(p, k), dias = pronto ? null : r.dias.map((d) => partesDia(d, 'es').join(' '))
    c.hora = a.hora
    if (dias && !dias.includes(a.dia)) mal1.push(`${c.nombre} abre ${a.dia}, pidió ${dias}`)
    if (!a.hora) mal1.push(`${c.nombre} abre sin hora`)
    else if (!c.texto.includes(h12(a.hora)) && (cerca || lugar !== 'salones' || !r.hora)) mal1.push(`${c.nombre}: la tarjeta no dice ${a.hora}`)
    if (!pronto && !cerca && (r.hora ? a.hora !== r.hora : r.desde || r.hasta ? a.hora < (r.desde || '00') || a.hora >= (r.hasta || '24') : a.hora < FRANJA[r.franja][0] || a.hora >= FRANJA[r.franja][1])) mal1.push(`${c.nombre} abre a las ${a.hora} sin avisar`)
    if (cerca && a.hora === r.hora) mal1.push(`${c.nombre} sí tenía ${r.hora}`)
  }
  if ((!orden || orden === 'distancia') && !cerca && lugar === 'salones' && !sube(xs.map((c) => c.km))) mal1.push(`distancias ${xs.map((c) => c.km)}`)
  if ((orden === 'precio' || orden === 'r:oferta') && !sube(xs.map((c) => c.precio))) mal1.push(`precios ${xs.map((c) => c.precio)}`)
  if (orden === 'estrellas' && !sube(xs.map((c) => -c.prom))) mal1.push(`calificaciones ${xs.map((c) => c.prom)}`)
  if (orden === 'disponibilidad' && !sube(xs.slice(0, 3).map((c) => c.hora))) mal1.push(`horas ${xs.map((c) => c.hora)}`)
  const t = anota(esc, lugar, mal1, f); if (cerca) t.avisos++; if (!xs.length) t.vacias = (t.vacias ?? 0) + 1
  if (CAPTURAS && cerca && i === 0) await p.screenshot({ path: `${CAPTURAS}/filtros-${lugar}-cerca.png` })
}
const SOLO = new RegExp(process.env.SOLO ?? '.')
const cola = ESCENARIOS.filter(([x]) => SOLO.test(x)).flatMap((e) => ['salones', 'independientes'].map((l) => [e, l]))
const seguro = async (esc, lugar, f) => { try { await f() } catch (e) { anota(esc, lugar, [`se detuvo: ${e.message.split('\n')[0]} ${/qa-filtros\.mjs:\d+/g.exec(e.stack)?.[0] ?? ''}`], ''); return false } return true }
await Promise.all([...Array.from({ length: 3 }, async () => {
  let p = await abrir()
  while (cola.length) { const [e, l] = cola.shift(); for (let i = 0; i < N; i++) if (!await seguro(e[0], l, () => corrida(p, e, l, i))) { await p.context().close(); p = await abrir() } }
}), (async () => {
  // La misma distancia en la lista y en el perfil, también si la ubicación llega tarde; y la tarjeta tocada se amplía sin cambiar el orden
  if (SOLO.test('Distancia igual')) for (let i = 0; i < N; i++) await seguro('Distancia igual en lista y perfil', 'salones', async () => {
    const p = await abrir({ punto: i % 2 ? CERCA : LEJOS, tarda: i < 3 ? 4000 : 0 }), f = `${de(SERV, i)} ${de(DIAS, i)} en la tarde en un salón`, fallos = []
    await di(p, f); await p.locator('.fr-lista .i4-marcar').nth(1).click(); await p.waitForTimeout(i < 3 ? 5000 : 900); await listo(p)
    const xs = await lista(p); if (!sube(xs.map((c) => c.km))) fallos.push(`orden ${xs.map((c) => c.km)}`)
    if (await p.locator('.abierta').count() !== 1) fallos.push('no quedó una tarjeta ampliada')
    const k = await p.evaluate(() => [...document.querySelectorAll('.fr-lista .i4-tarjeta')].findIndex((x) => x.matches('.abierta')))
    await p.locator('.fr-previa').click(); await p.locator('.filas-servicio').waitFor(); await p.waitForTimeout(600)
    const km = Number(/([\d.]+) km/.exec(await p.locator('.perfil-salon').innerText())?.[1]); if (km !== xs[k]?.km) fallos.push(`lista ${xs[k]?.km}, perfil ${km}`)
    anota('Distancia igual en lista y perfil', 'salones', fallos, f); await p.context().close()
  })
})()])
await nav.close()
for (const [k, x] of [...tabla].sort()) console.log(`  ${x.no ? '✗' : '✓'} ${k}: ${x.si} de ${x.si + x.no}${x.avisos ? ` (${x.avisos} con aviso de la hora más cercana)` : ''}${x.vacias ? ` (${x.vacias} sin opciones)` : ''}`)
if (errores.length) mal.push(`errores de la página: ${[...new Set(errores)].slice(0, 3).join(' | ')}`)
if (mal.length) console.log(`\n${mal.slice(0, 25).join('\n')}`)
console.log(`\nFiltros: ${bien} corridas bien, ${mal.length} con falla`)
process.exit(mal.length ? 1 : 0)
