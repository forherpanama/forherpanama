// «Califica tu experiencia» de punta a punta, con navegadores reales y solo en la vista previa:
// seis clientas califican a dos salones y a dos profesionales, y se comprueba lo que recibe cada negocio en su panel o en For Her Pro.
//   Mismas variables que qa-ciclo.mjs · node scripts/qa-calificaciones.mjs
import { PUBLICO } from '../src/negocio.js'
import { createClient } from '@aws-amplifygen3/backend-client-js'
const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright')
const { SITIO_URL: SITIO, AMPLIFY_BACKEND_URL: URL_, AMPLIFY_BACKEND_PUBLISHABLE_KEY: KEY, PRUEBA_PASSWORD: PASS } = process.env
if (!SITIO || !URL_ || !KEY || !PASS) throw new Error('Faltan variables')
if (!/preview/.test(SITIO)) throw new Error('Solo para la vista previa')

let ok = 0, mal = 0
const check = (n, c, x = '') => { if (c) { ok++; console.log(`  ✓ ${n}`) } else { mal++; console.log(`  ✗ ${n} ${String(x).slice(0, 200)}`) } }
const paso = async (n, f) => { try { await f() } catch (e) { check(n, false, `se detuvo: ${e.message.split('\n')[0]}`) } }
const espera = async (f, ms = 20000) => { const t = Date.now(); for (;;) { const r = await f().catch(() => false); if (r) return true; if (Date.now() - t > ms) return false; await new Promise((s) => setTimeout(s, 500)) } }
const api = async (email) => { const c = createClient(URL_, KEY); const r = await c.auth.signIn.email({ email, password: PASS }); if (r.error) throw new Error(`${email}: ${r.error.message}`); return Object.assign(c, { uid: (await c.auth.getSession()).data.session.user.id, email }) }
const TEMAS = { Puntualidad: 'puntual', Trato: 'trato', Limpieza: 'limpieza', Resultado: 'resultado', Precio: 'precio', Ambiente: 'ambiente' }

const NEG = { luna: 'salon-luna-condado', brillo: 'salon-brillo-salon-spa', lucia: 'salon-lucia-cejas-y-pestanas', paola: 'salon-paola-masajes-y-bienestar' }
const PLAN = [
  ['adriana', 'luna', 5, ['Puntualidad', 'Trato'], ''], ['adriana', 'paola', 5, ['Trato'], 'Prueba: muy atenta.'],
  ['beatriz', 'luna', 2, ['Puntualidad', 'Precio'], 'Prueba: esperé 40 minutos.'], ['beatriz', 'paola', 5, ['Trato', 'Limpieza'], ''],
  ['carolina', 'luna', 4, ['Limpieza'], ''], ['carolina', 'paola', 2, ['Puntualidad'], ''],
  ['diana', 'brillo', 5, ['Resultado', 'Ambiente'], 'Prueba: me encantó.'], ['diana', 'lucia', 5, ['Puntualidad', 'Resultado'], ''],
  ['elena', 'brillo', 1, ['Trato'], 'Prueba: no me gustó el trato.'], ['elena', 'lucia', 3, ['Puntualidad'], ''],
  ['fernanda', 'brillo', 3, ['Limpieza'], ''], ['fernanda', 'lucia', 4, [], ''],
].map(([clienta, negocio, estrellas, temas, comentario]) => ({ clienta, negocio, estrellas, temas, comentario }))

const { VERSION_LEGAL: version } = await import('../src/legal.js')
const acepta = async (c, docs) => { for (const d of docs) await c.from('aceptaciones').insert({ version, ...d }) }
const n = {}, cl = {}, anon = createClient(URL_, KEY)
for (const [k, correo] of Object.entries(NEG)) {
  const c = await api(`${correo}@example.com`); const { data: [s] } = await c.from('salones').select(PUBLICO).eq('owner_id', c.uid)
  await acepta(c, [{ documento: 'terminos' }, { documento: 'privacidad' }, { documento: s.tipo === 'salon' ? 'contrato-salon' : 'contrato-profesional', salon_id: s.id }]); n[k] = { c, s }
}
for (const k of new Set(PLAN.map((x) => x.clienta))) { cl[k] = await api(`clienta-${k}@example.com`); await acepta(cl[k], [{ documento: 'terminos' }, { documento: 'privacidad' }]); await cl[k].from('perfiles').upsert({ usuario_id: cl[k].uid, telefono: '6000-0000' }, { onConflict: 'usuario_id' }) }

console.log('\n1 · Doce citas atendidas: seis clientas, dos salones y dos profesionales')
for (const x of PLAN) await paso(`${x.clienta} con ${x.negocio}`, async () => {
  const { c, s } = n[x.negocio], casa = s.tipo === 'independiente'
  const { data: sv } = await anon.from('servicios_salon').select('*').eq('salon_id', s.id).eq('activo', true).eq('revision', 'aprobado'); const serv = sv.find((y) => (casa ? y.a_domicilio : y.en_salon))
  let r; for (let i = 0; i < 12 && !r?.data; i++) { const d = new Date(Date.now() + (4 + Math.floor(Math.random() * 20)) * 864e5); d.setUTCHours(15 + Math.floor(Math.random() * 5), Math.floor(Math.random() * 12) * 5, 0, 0); if (d.getUTCDay() === 0) continue
    r = await cl[x.clienta].from('citas').insert({ salon_id: s.id, servicio_clave: serv.servicio_clave, inicio: d.toISOString(), modalidad: casa ? 'domicilio' : 'salon', direccion_servicio: casa ? 'PH de prueba, Costa del Este' : null, metodo_preferido: 'efectivo', clienta_nombre: `${x.clienta[0].toUpperCase()}${x.clienta.slice(1)}` }).select().single() }
  if (!r?.data) throw new Error(r?.error?.message ?? 'sin horario'); x.cita = r.data.id
  for (const cambio of [{ estado: 'aceptada' }, { estado: 'en_curso' }, { pagada: true, metodo_pago: 'efectivo' }, { estado: 'completada' }]) { const { error } = cambio.estado === 'en_curso' ? await c.rpc('atender_ahora', { p_cita: x.cita }) : await c.from('citas').update(cambio).eq('id', x.cita); if (error) throw error }
})
check('Las 12 citas quedan atendidas', PLAN.every((x) => x.cita), JSON.stringify(PLAN.filter((x) => !x.cita).map((x) => [x.clienta, x.negocio])))

const nav = await chromium.launch(), errores = []
async function pagina(quien, ancho, alto, guion) {
  const c = await nav.newContext({ viewport: { width: ancho, height: alto }, locale: 'es-PA', timezoneId: 'America/Panama', isMobile: ancho < 600, hasTouch: ancho < 600 })
  await c.addInitScript(([k, v]) => { localStorage.setItem('fh_lang', 'es'); if (k) localStorage.getItem(k) ?? localStorage.setItem(k, v) }, guion ?? [])
  const p = await c.newPage(); p.setDefaultTimeout(20000); p.on('pageerror', (e) => errores.push(`${quien}: ${e.message}`)); p.on('response', (r) => { if (r.status() >= 500) errores.push(`${quien}: ${r.status()} ${r.url().split('?')[0]}`) })
  return p
}
const entrar = async (p, correo) => { await p.locator('input[type=email]').fill(correo); await p.locator('input[type=password]').fill(PASS); await p.locator('form button.primario').click() }

console.log('\n2 · Cada clienta califica desde su teléfono')
for (const k of Object.keys(cl)) await paso(`${k} califica`, async () => {
  const mias = PLAN.filter((x) => x.clienta === k && x.cita), { data: viejas } = await cl[k].from('citas').select('id').eq('estado', 'completada')
  const C = await pagina(k, 390, 844, [`fh_calif_${cl[k].uid}`, JSON.stringify(viejas.map((v) => v.id).filter((id) => !mias.some((x) => x.cita === id)))])
  await C.goto(`${SITIO}/`); await C.getByRole('button', { name: 'Ya tengo cuenta' }).click(); await entrar(C, cl[k].email); const emp = C.getByRole('button', { name: 'Empezar' }); await emp.click({ timeout: 12000 }).catch(() => {})
  const hoja = C.locator('.cal-centro')
  for (let i = 0; i < mias.length; i++) {
    // Al enviar la primera, la hoja de la otra cita recién terminada se abre sola
    let x, donde; await espera(async () => { donde = await hoja.locator('.cal-negocio').innerText({ timeout: 800 }); x = mias.find((y) => n[y.negocio].s.nombre === donde && !y.lista); return x }, 45000)
    if (!x) throw new Error(`la hoja pregunta por ${donde}`); x.lista = true
    const estrella = (v) => hoja.getByRole('radio', { name: String(v) }).click(), temas = hoja.locator('.cal-etiquetas button')
    // Se arrepiente: toca primero el otro extremo con un tema marcado; al cambiar de lado no debe quedar nada marcado
    await estrella(x.estrellas >= 4 ? 1 : 5); await temas.first().click(); await estrella(x.estrellas)
    const bien = await hoja.getByText(x.estrellas >= 4 ? '¿Qué estuvo bien?' : '¿Qué podemos mejorar?').count() === 1 && await hoja.locator('[aria-pressed="true"]').count() === 0 && (await temas.allInnerTexts()).join() === Object.keys(TEMAS).join()
    for (const t of x.temas) await temas.getByText(t, { exact: true }).click()
    if (x.comentario) { await hoja.getByRole('button', { name: 'Agregar un comentario' }).click(); await hoja.locator('textarea').fill(x.comentario) }
    await hoja.getByRole('button', { name: 'Enviar' }).click(); await espera(async () => (await anon.from('resenas').select('id').eq('cita_id', x.cita)).data.length > 0)
    const { data: [r] } = await anon.from('resenas').select('estrellas, etiquetas, comentario, salon_id').eq('cita_id', x.cita), pre = x.estrellas >= 4 ? 'etq_' : 'mej_'
    check(`${k} → ${donde}: ${x.estrellas} ★ ${x.temas.join(', ') || 'sin temas'}`, bien && r?.estrellas === x.estrellas && r.salon_id === n[x.negocio].s.id && r.comentario === x.comentario && r.etiquetas.join() === x.temas.map((t) => pre + TEMAS[t]).join(), JSON.stringify([bien, r]))
  }
  await C.context().close()
})
check('Las 12 calificaciones se hicieron desde la hoja que se abre sola', PLAN.every((x) => x.lista))

console.log('\n3 · Lo que recibe cada negocio')
const esperado = (rs) => Object.entries(TEMAS).map(([t, k]) => [t, rs.filter((r) => r.etiquetas.includes(`etq_${k}`)).length, rs.filter((r) => r.etiquetas.includes(`mej_${k}`)).length]).filter(([, a, b]) => a + b).map(([t, a, b]) => `${t}: ${a} a favor, ${b} por mejorar`).join(' | ')
for (const [k, { c, s }] of Object.entries(n)) await paso(`${s.nombre} ve sus calificaciones`, async () => {
  const { data: rs } = await c.from('resenas').select('*').eq('salon_id', s.id), nuevas = PLAN.filter((x) => x.negocio === k), salon = s.tipo === 'salon', prom = rs.reduce((a, r) => a + r.estrellas, 0) / rs.length
  const S = await pagina(s.nombre, salon ? 1360 : 390, 850)
  if (salon) { await S.goto(`${SITIO}/salon/`); await S.locator('input[type=email]').waitFor(); await entrar(S, c.email); const luego = S.getByRole('button', { name: /Ahora no/ }); await Promise.race([luego.waitFor(), S.locator('.lateral').waitFor()]); if (await luego.count()) await luego.click(); await S.locator('.lateral').waitFor(); await S.locator('.lateral').getByText('Reseñas').first().click(); await S.locator('.lista-resenas li').first().waitFor() }
  else { await S.goto(`${SITIO}/pro/`); await entrar(S, c.email); const luego = S.getByRole('button', { name: /Ahora no/ }); await Promise.race([luego.waitFor(), S.getByRole('switch').waitFor()]); if (await luego.count()) await luego.click(); await S.getByRole('switch').waitFor(); await S.getByRole('button', { name: 'Negocio', exact: true }).last().click(); await S.locator('.pro-resena').first().waitFor() }
  const filas = S.locator(salon ? '.lista-resenas li' : '.pro-resena'), txt = await S.locator(salon ? '.vista' : '.pro-main').innerText()
  check(`${s.nombre}: están todas sus calificaciones (${rs.length})`, await filas.count() === rs.length, await filas.count())
  check(`${s.nombre}: el resumen por tema coincide con la base de datos`, (await S.locator('.temas li').evaluateAll((e) => e.map((x) => x.getAttribute('aria-label')))).join(' | ') === esperado(rs), await S.locator('.temas li').evaluateAll((e) => e.map((x) => x.getAttribute('aria-label')).join(' | ')))
  check(`${s.nombre}: muestra el promedio ${prom.toFixed(1)}`, txt.includes(prom.toFixed(1)) || txt.includes(prom.toFixed(1).replace('.', ',')), txt.slice(0, 200))
  check(`${s.nombre}: lee los comentarios`, nuevas.every((x) => !x.comentario || txt.includes(x.comentario)))
  const { data: av } = await c.from('notificaciones').select('cita_id, tipo').in('cita_id', nuevas.map((x) => x.cita)); check(`${s.nombre}: recibe un aviso por cada reseña`, nuevas.every((x) => av.some((a) => a.cita_id === x.cita && /resena/.test(a.tipo))), JSON.stringify(av?.map((a) => a.tipo)))
  console.log(`    ${prom.toFixed(1)} ★ · ${esperado(rs)}`); await S.context().close()
})

console.log('\n4 · Privacidad de las clientas')
for (const k of ['beatriz', 'elena']) check(`${k} no puede leer notas sobre clientas`, !!(await cl[k].from('calificaciones_clienta').select('*')).error && !((await cl[k].from('notas_clienta').select('*')).data ?? []).length)
check('Una clienta no puede cambiar la reseña de otra', !((await cl.adriana.from('resenas').update({ estrellas: 1 }).eq('cita_id', PLAN[2].cita).select()).data ?? []).length)
check('Un negocio no puede cambiar las estrellas que recibió', !!(await n.luna.c.from('resenas').update({ estrellas: 5 }).eq('cita_id', PLAN[2].cita).select()).error)
check('Sin errores en las pantallas', !errores.length, errores.join(' · '))
await nav.close(); console.log(`\nResultado de calificaciones: ${ok} correctas, ${mal} fallidas`); process.exitCode = mal ? 1 : 0
