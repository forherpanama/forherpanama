// Llena la agenda de HOY de tres profesionales con los cinco estados y comprueba cada paso, de punta a punta. Solo vista previa, con cuentas de prueba.
//   node scripts/agenda-completa.mjs          crea el día · VER=1 node scripts/agenda-completa.mjs   revisa las pantallas
import { createClient } from '@aws-amplifygen3/backend-client-js'
import { PUBLICO } from '../src/negocio.js'
const { SITIO_URL: SITIO, AMPLIFY_BACKEND_URL: URL_, AMPLIFY_BACKEND_PUBLISHABLE_KEY: KEY, PRUEBA_PASSWORD: PASS, VER } = process.env
if (!URL_ || !KEY || !PASS || /production|prod--/i.test(URL_)) throw new Error('Faltan variables, o no es la vista previa')
let ok = 0, mal = 0
const check = (n, c, x = '') => { c ? ok++ : mal++; console.log(`  ${c ? '✓' : '✗'} ${n}${c ? '' : ' ' + String(x).slice(0, 170)}`) }
const entra = async (email) => { const c = createClient(URL_, KEY); const r = await c.auth.signIn.email({ email, password: PASS }); if (r.error) throw new Error(`${email}: ${r.error.message}`); return Object.assign(c, { uid: (await c.auth.getSession()).data.session.user.id, email }) }
const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Panama' })
const h = (i) => new Date(i).toLocaleTimeString('en-GB', { timeZone: 'America/Panama', hour: '2-digit', minute: '2-digit' })
const esHoy = (i) => new Date(i).toLocaleDateString('en-CA', { timeZone: 'America/Panama' }) === hoy
const PROS = [['Ana', 'salon-ana-rios-maquillaje@example.com'], ['Isabella', 'salon-isabella-unas-spa-movil@example.com'], ['Andrea', 'salon-andrea-peinados-y-maquillaje@example.com']]
const CLIS = ['beatriz', 'carolina', 'diana', 'elena']
const pros = []; for (const [n, e] of PROS) { const c = await entra(e); const { data } = await c.from('salones').select(PUBLICO).eq('owner_id', c.uid).eq('tipo', 'independiente'); pros.push({ n, c, s: data[0] }) }

// La dueña de Sofía usa su cuenta personal: aquí no se entra con ella. Sus pasos corren en la base de la vista previa, con su identidad
if (!VER) {
  const { execFileSync } = await import('node:child_process')
  const sql = (q) => execFileSync('aws', ['amplifygen3', 'db', 'query', q, '--env', 'preview', '--psql', '/usr/bin/psql'], { cwd: process.env.PROYECTO, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  const { data: [sofia] } = await pros[0].c.from('salones').select(PUBLICO).like('nombre', 'Sofía Peinados%')
  const como = (q) => { try { const o = sql(`do $x$ begin perform set_config('request.jwt.claims', json_build_object('sub', (select owner_id from public.salones where id = ${sofia.id}), 'role', 'authenticated')::text, true); ${q}; if not found then raise exception 'sin permiso'; end if; end $x$;`); return { ok: /DO/.test(o), error: { message: o } } } catch (e) { return { ok: false, error: { message: String(e.stderr || e.message).slice(-300) } } } }
  pros.unshift({ n: 'Sofía', c: null, s: sofia, como })
  const clis = []; for (const n of CLIS) { const c = await entra(`clienta-${n}@example.com`); await c.from('perfiles').upsert({ usuario_id: c.uid, telefono: '6000-0000' }, { onConflict: 'usuario_id' }); clis.push(Object.assign(c, { nombre: n[0].toUpperCase() + n.slice(1) })) }
  for (const { n, c, s, como } of pros) {
    console.log(`\n${n} · ${s.nombre} (cierra ${s.hora_cierre})`)
    // Bloqueos repetidos de hoy: queda uno (los de Sofía los quita su dueña desde la app)
    const { data: viejos } = !c ? { data: [] } : await c.from('bloqueos').select('*').eq('salon_id', s.id).order('id'); const vistos = new Set()
    for (const b of viejos.filter((x) => esHoy(x.inicio))) { const k = b.inicio + b.fin; if (vistos.has(k)) await c.from('bloqueos').delete().eq('id', b.id); vistos.add(k) }
    const { data: sv } = await clis[0].from('servicios_salon').select('*').eq('salon_id', s.id).eq('activo', true).eq('revision', 'aprobado').eq('a_domicilio', true).order('duracion_min')
    let t = Math.ceil((Date.now() + 5 * 60000) / 900000) * 900000
    const reservar = async (i) => { // la primera hora libre que el servidor acepte
      const cl = clis[i], v = sv[i % Math.min(sv.length, 4)]
      for (let k = 0; k < 24; k++, t += 900000) {
        const { data, error } = await cl.from('citas').insert({ salon_id: s.id, servicio_clave: v.servicio_clave, servicios: [v.servicio_clave], inicio: new Date(t).toISOString(), modalidad: 'domicilio', direccion_servicio: 'Obarrio, PH de prueba, apto 5B', metodo_preferido: 'efectivo', clienta_nombre: cl.nombre }).select().single()
        if (!error) { t = new Date(data.fin).getTime(); return { ...data, cl } }
        if (error.code !== 'WRITE_CONFLICT') { check(`${cl.nombre} pide`, false, error.message); return null }
      }
    }
    const pon = async (id, x) => { if (c) return c.from('citas').update(x).eq('id', id).select().single(); const q = como(`update public.citas set ${Object.entries(x).map(([k, v]) => `${k} = '${v}'`).join(', ')} where id = ${id}`); return { data: q.ok ? { ...x } : null, error: q.error } }
    const empieza = (id) => c ? c.rpc('atender_ahora', { p_cita: id }) : como(`select public.atender_ahora(${id})`)   // aunque falte para su hora
    const ve = async (r) => (await r.cl.from('citas').select('estado').eq('id', r.id).single()).data?.estado
    const a = await reservar(0), b = await reservar(1)
    const bi = new Date(t).toISOString(), bf = new Date(t + 1800000).toISOString()
    let bl; if (c) bl = await c.from('bloqueos').insert({ salon_id: s.id, inicio: bi, fin: bf, motivo: 'Merienda' }).select().single(); else { const q = como(`insert into public.bloqueos (salon_id, inicio, fin, motivo) values (${s.id}, '${bi}', '${bf}', 'Merienda')`); bl = { error: q.ok ? null : q.error } } t += 1800000
    check(`Bloqueado: ${h(bi)}–${h(bf)} Merienda`, !bl.error, bl.error?.message)
    const cc = await reservar(2), dd = await reservar(3)
    for (const r of [a, b, cc, dd]) check(`${r?.cl.nombre} pide ${r?.servicio_clave} a las ${r && h(r.inicio)}: por confirmar`, r?.estado === 'solicitada')
    const choca = await clis[3].from('citas').insert({ salon_id: s.id, servicio_clave: sv[0].servicio_clave, servicios: [sv[0].servicio_clave], inicio: bi, modalidad: 'domicilio', direccion_servicio: 'Obarrio, PH de prueba', metodo_preferido: 'efectivo', clienta_nombre: 'Elena' }).select()
    check('Nadie puede reservar en las horas bloqueadas', !!choca.error)
    for (const r of [a, b, cc]) { const q = await pon(r.id, { estado: 'aceptada' }); check(`${n} acepta a ${r.cl.nombre}: pendiente`, q.data?.estado === 'aceptada' && await ve(r) === 'aceptada', q.error?.message) }
    await empieza(a.id); let q = await pon(a.id, { estado: 'completada', pagada: true, metodo_pago: 'efectivo' }); check(`${n} atiende y cobra a ${a.cl.nombre}: atendida`, q.data?.estado === 'completada' && q.data.pagada && await ve(a) === 'completada', q.error?.message)
    q = await empieza(b.id); check(`${n} inicia a ${b.cl.nombre}: en curso`, await ve(b) === 'en_curso', q.error?.message)
    check(`${dd.cl.nombre} sigue por confirmar`, await ve(dd) === 'solicitada')
    const av = await a.cl.from('notificaciones').select('tipo').eq('cita_id', a.id); check(`${a.cl.nombre} recibe sus avisos en la campana`, ['cita_confirmada', 'cita_completada'].every((x) => av.data?.some((y) => y.tipo === x)), JSON.stringify(av.data ?? av.error))
  }
} else {
  const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright'); const nav = await chromium.launch()
  for (const { n, c, s } of pros) {
    console.log(`\nPantalla de ${n}`)
    const x = await nav.newContext({ viewport: { width: 390, height: 844 }, locale: 'es-PA', timezoneId: 'America/Panama', isMobile: true, hasTouch: true }); await x.addInitScript(() => localStorage.setItem('fh_lang', 'es'))
    const p = await x.newPage(), errores = []; p.on('pageerror', (e) => errores.push(e.message)); p.setDefaultTimeout(20000)
    await p.goto(`${SITIO}/pro/`); await p.locator('input[type=email]').fill(c.email); await p.locator('input[type=password]').fill(PASS); await p.locator('form button.primario').click()
    const acepta = p.locator('.legal-puerta'); await p.locator('.pro-semana, .legal-puerta').first().waitFor()
    if (await acepta.count()) { for (const k of await acepta.locator('input[type=checkbox]').all()) await k.check(); await acepta.locator('button').first().click(); await p.locator('.pro-semana').waitFor() }
    await p.waitForTimeout(2500)
    const filas = await p.locator('.pro-semana .pro-cita, .pro-semana .pro-bloqueo').evaluateAll((e) => e.map((k) => ({ h: k.querySelector('.pro-hora').innerText.slice(0, 5), t: k.innerText.replace(/\n+/g, ' '), color: getComputedStyle(k).backgroundColor })))
    for (const f of filas) console.log('    ', f.t, f.color)
    const horas = filas.map((f) => f.h); check('Todo sale en orden de hora', horas.length > 4 && horas.join() === [...horas].sort().join(), horas)
    for (const e of ['Por confirmar', 'Pendiente', 'En curso', 'Atendida', 'Bloqueado']) check(`Se ve «${e}»`, filas.some((f) => f.t.includes(e)))
    const { data: cs } = await c.from('citas').select('estado, inicio').eq('salon_id', s.id); const faltan = cs.filter((k) => esHoy(k.inicio) && ['aceptada', 'en_curso'].includes(k.estado)).length
    const arriba = await p.locator('.pro-quien p').innerText(); check(`Arriba dice lo mismo que la lista: ${arriba}`, arriba.startsWith(`${faltan} `), faltan)
    if (n === 'Isabella') { // Bloquear, comprobar que nadie reserva, quitar el bloqueo con el dedo y reservar
      const cl = await entra('clienta-fernanda@example.com'), pt = (x) => new Date(`${hoy}T${x}:00-05:00`).toISOString()
      const { data: sv } = await c.from('servicios_salon').select('*').eq('salon_id', s.id).eq('activo', true).eq('revision', 'aprobado').eq('a_domicilio', true).order('duracion_min')
      const pide = () => cl.from('citas').insert({ salon_id: s.id, servicio_clave: sv[0].servicio_clave, servicios: [sv[0].servicio_clave], inicio: pt('19:15'), modalidad: 'domicilio', direccion_servicio: 'Obarrio, PH de prueba', metodo_preferido: 'efectivo', clienta_nombre: 'Fernanda' }).select().single()
      const bloquear = async () => { await p.locator('.pro-bloquear').click(); const t = p.locator('.pro-hoja input[type=time]'); await t.nth(0).fill('19:15'); await t.nth(1).fill('19:45'); await p.locator('.pro-hoja input:not([type])').fill('Diligencia'); await p.locator('.pro-hoja button.primario').click(); await p.waitForTimeout(1800) }
      const tarjeta = p.locator('.pro-bloqueo', { hasText: 'Diligencia' })
      await bloquear(); check('La profesional bloquea 19:15–19:45 y aparece en su agenda', await tarjeta.count() === 1)
      check('Con el bloqueo, la clienta NO puede reservar esa hora', !!(await pide()).error)
      await bloquear(); check('Avisa que esas horas ya están bloqueadas y no las repite', await p.getByText('Esas horas ya están bloqueadas').count() === 1); await p.locator('.pro-hoja [aria-label="Cerrar"]').click(); await p.waitForTimeout(700)
      await tarjeta.click(); await p.getByRole('button', { name: 'Volver', exact: true }).click(); await p.waitForTimeout(700); check('«Volver» deja el bloqueo como estaba', await tarjeta.count() === 1); await tarjeta.click(); await p.getByRole('button', { name: 'Desbloquear', exact: true }).click(); await p.waitForTimeout(2000)
      const { data: q } = await c.from('bloqueos').select('id').eq('salon_id', s.id).eq('motivo', 'Diligencia'); check('Al tocar el bloqueo y «Desbloquear», desaparece de la agenda y de la base de datos', await tarjeta.count() === 0 && q?.length === 0)
      const r = await pide(); check('Sin el bloqueo, la clienta SÍ puede reservar esa hora', r.data?.estado === 'solicitada', r.error?.message)
      if (r.data) await cl.from('citas').update({ estado: 'cancelada' }).eq('id', r.data.id)
    }
    check('Sin errores en la pantalla', !errores.length, errores.join()); await x.close()
  }
  await nav.close()
}
console.log(`\nResultado de la agenda: ${ok} correctas, ${mal} fallidas`)
