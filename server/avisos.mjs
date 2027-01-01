// Entrega de avisos a salones, independientes y estilistas: push al teléfono o computadora y correo por Amazon SES.
//   GET  /api/avisos/clave      Clave pública para aceptar push.
//   POST /api/avisos/despachar  Con sesión: entrega lo que está en la bandeja. No recibe datos: la base decide qué y a quién.
//   POST /api/avisos/prueba     Con sesión: manda un aviso de prueba a los dispositivos de quien llama.
//   Los recordatorios de citas a la clienta salen en cada entrega, una sola vez por cita (recordatorios_tomar).
//   POST /api/avisos/barrer     Para Amazon EventBridge (encabezado x-avisos-clave): lo mismo que despachar, sin sesión.
import { timingSafeEqual } from 'node:crypto'
import { sendNotification, setVapidDetails } from 'web-push'
import { textoAviso, datosAviso, porqueAviso, enlaceAviso, llevaCorreo, URGENTES } from '../src/avisosTexto.js'
import { registrarTextos } from '../src/idiomaPro.js'
import en from '../src/idiomaPro.en.js'
import pt from '../src/idiomaPro.pt.js'

registrarTextos('en', en); registrarTextos('pt', pt)

const PUBLICA = process.env.AVISOS_PUBLICA, PRIVADA = process.env.AVISOS_PRIVADA, CLAVE = process.env.AVISOS_CLAVE
const hayPush = Boolean(PUBLICA && PRIVADA)
if (hayPush) setVapidDetails(`mailto:${process.env.CITAS_RESPONDER || 'info@forherpanama.com'}`, PUBLICA, PRIVADA)
const PERMITIDOS = /^https:\/\/(fcm\.googleapis\.com|web\.push\.apple\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)\//
const escapar = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

// For Her Pro va en morado y el panel del salón en fucsia, cada uno con su logo
const MARCA = { pro: { color: '#4C2478', fondo: '#F1EAF7', logo: 'logo-pro.png', nombre: 'For Her Pro' }, salon: { color: '#D9047F', fondo: '#FCE6F1', logo: 'logo-2.png', nombre: 'For Her' } }

export function correoAviso(n, salon, app, SITIO, { lang = 'es', total = '' } = {}) {
  const m = MARCA[app] ?? MARCA.salon
  const { titulo, texto, boton } = textoAviso(n, lang), url = SITIO + enlaceAviso(n, app), filas = datosAviso(n, lang, total), porque = porqueAviso(lang)
  const cuerpo = filas.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px">${filas.map(([k, v]) => `<tr><td style="padding:9px 12px 9px 0;border-top:1px solid #EADFEF;font-size:14px;color:#6E5E6B;vertical-align:top">${escapar(k)}</td><td style="padding:9px 0;border-top:1px solid #EADFEF;font-size:16px;font-weight:700">${escapar(v)}</td></tr>`).join('')}</table>`
    : `<p style="margin:0 0 24px;font-size:16px;line-height:1.5">${escapar(texto)}</p>`
  return {
    subject: `${titulo} · ${salon}`.replace(/[\r\n]+/g, ' '),
    text: [titulo, ...(filas.length ? filas.map(([k, v]) => `${k}: ${v}`) : [texto]), '', `${boton}: ${url}`, '', porque].join('\n'),
    html: `<!doctype html><html lang="${lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><body style="margin:0;background:${m.fondo};font-family:Ubuntu,Arial,sans-serif;color:#2B1B2E">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="max-width:520px;border-radius:20px"><tr><td style="padding:32px">
<img src="${SITIO}/web/img/correo/${m.logo}" width="120" alt="${m.nombre}" style="display:block;margin-bottom:24px;padding:12px 18px;border-radius:14px;background:${m.color};color:#ffffff"><p style="margin:0 0 6px;font-size:14px;color:#6E5E6B">${escapar(salon)}</p>
<h1 style="margin:0 0 18px;font-size:24px;line-height:1.25">${escapar(titulo)}</h1>${cuerpo}
<a href="${escapar(url)}" style="display:inline-block;padding:14px 26px;border-radius:999px;background:${m.color};color:#ffffff;font-weight:700;text-decoration:none">${escapar(boton)}</a>
<p style="margin:28px 0 0;font-size:13px;color:#6E5E6B">${escapar(porque)}</p></td></tr></table></td></tr></table></body></html>`,
  }
}

export function crearAvisos({ servicio, conSesion, enviarCorreo, correoDe, SITIO, recordar }) {
  async function empujar(bd, usuario, carga, opciones) {
    if (!hayPush) return { enviados: 0, reintentar: false, dispositivos: 0 }
    const { data } = await bd.from('dispositivos_push').select('*').eq('usuario_id', usuario)
    let enviados = 0, reintentar = false
    await Promise.all((data ?? []).filter((d) => PERMITIDOS.test(d.endpoint)).map(async (d) => {
      try {
        await sendNotification({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, JSON.stringify(carga(d.app)), { TTL: 3600, urgency: 'high', timeout: 8000, ...opciones })
        enviados++
      } catch (e) {
        // 404 y 410: ese teléfono quitó el permiso o desinstaló la app
        if (e.statusCode === 404 || e.statusCode === 410) await bd.from('dispositivos_push').delete().eq('id', d.id)
        else { console.error('push', d.id, e.statusCode ?? e.code); if (!e.statusCode || e.statusCode >= 500 || e.statusCode === 429) reintentar = true }
      }
    }))
    return { enviados, reintentar, dispositivos: data?.length ?? 0 }
  }

  async function entregar(bd, n) {
    const canales = { ...(n.canales ?? {}) }; let pendiente = false
    const [{ data: aj }, { data: salon }] = await Promise.all([
      bd.from('ajustes_avisos').select('push, correo, idioma').eq('usuario_id', n.usuario_id).maybeSingle(),
      bd.from('salones').select('nombre, tipo').eq('id', n.salon_id).maybeSingle(),
    ])
    const { titulo, texto, boton } = textoAviso(n, aj?.idioma)
    const app = n.rol === 'estilista' || salon?.tipo === 'independiente' ? 'pro' : 'salon'
    if (canales.push === undefined && aj?.push !== false) {
      const r = await empujar(bd, n.usuario_id, (app) => ({ titulo, texto, boton, enlace: enlaceAviso(n, app), etiqueta: `fh-${n.evento_id ? 'e' + n.evento_id : n.cita_id ? 'c' + n.cita_id : n.tipo}`, urgente: URGENTES.includes(n.tipo) }))
      if (r.reintentar && !r.enviados) pendiente = true; else canales.push = r.enviados
    }
    if (!canales.correo && aj?.correo !== false && llevaCorreo(n, app)) {
      try {
        const para = await correoDe(n.usuario_id)
        if (!para) canales.correo = 'cuenta_de_prueba'
        else {
          // El total es asunto del negocio: a la estilista del salón no se le manda
          const { data: cita } = n.cita_id && n.rol === 'negocio' ? await bd.from('citas').select('precio_centavos').eq('id', n.cita_id).maybeSingle() : {}
          const total = cita?.precio_centavos != null ? `$${(cita.precio_centavos / 100).toFixed(2)}` : ''
          await enviarCorreo({ to: para, ...correoAviso(n, salon?.nombre ?? 'For Her', app, SITIO, { lang: aj?.idioma, total }) }); canales.correo = 'enviado'
        }
      } catch (e) { console.error('correo aviso', n.id, e.code, e.responseCode); pendiente = true }
    }
    const listo = !pendiente || n.intentos >= 4
    await bd.from('notificaciones').update({ canales, ...(listo ? { enviada_en: new Date().toISOString() } : {}) }).eq('id', n.id)
    return listo
  }

  async function despachar() {
    const bd = servicio()
    // Quien estaba «Ocupada» y terminó un bloqueo vuelve a «Disponible»
    const { error: eB } = await bd.rpc('bloqueos_terminados'); if (eB) console.error('bloqueos', eB.code, eB.message)
    // Antes de repartir: quien sigue «Ocupada» sin citas recibe un recordatorio al día
    const { error: eO } = await bd.rpc('ocupadas_recordar'); if (eO) console.error('ocupadas', eO.code, eO.message)
    // Vacía la bandeja por tandas: con una sola de 20, en un pico el aviso más nuevo esperaba a la siguiente persona
    let entregados = 0
    for (let tanda = 0; tanda < 5; tanda++) {
      const { data, error } = await bd.rpc('avisos_tomar', { p_max: 20 })
      if (error) { console.error('avisos', error.code, error.message); if (!tanda) return [502, 'bandeja']; break }
      const r = await Promise.allSettled((data ?? []).map((n) => entregar(bd, n)))
      r.filter((x) => x.status === 'rejected').forEach((x) => console.error('aviso', x.reason?.message))
      entregados += r.filter((x) => x.value).length
      if ((data?.length ?? 0) < 20) break
    }
    // Recordatorio del día antes. Va también en cada uso normal de la app: el programador solo asegura que salga si nadie la abre
    const { data: porRecordar, error: eR } = await bd.rpc('recordatorios_tomar', { p_max: 20 })
    if (eR) console.error('recordatorios', eR.code, eR.message)
    const rec = await Promise.allSettled((porRecordar ?? []).map((c) => recordar(bd, c)))
    rec.filter((x) => x.status === 'rejected').forEach((x) => console.error('recordatorio', x.reason?.message))
    await bd.rpc('limpiar_seguridad'); await bd.rpc('vencer_direcciones')   // borra direcciones de citas con más de 7 días
    const { error: eD } = await bd.rpc('vencer_documentos'); if (eD) console.error('documentos', eD.code, eD.message)   // y copias de documentos ya revisados
    return [200, `entregados_${entregados}${porRecordar?.length ? `_recordadas_${porRecordar.length}` : ''}`]
  }

  // Devuelve el id de la cuenta solo si la base aceptó la firma del token
  async function quien(req) {
    const jwt = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1]
    if (!jwt) return null
    const { error } = await conSesion(jwt).from('ajustes_avisos').select('push').limit(1)
    if (error) return null
    try { return JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString()).sub ?? null } catch { return null }
  }

  return async function atender(ruta, req) {
    if (ruta === '/api/avisos/clave' && req.method === 'GET') return [200, hayPush ? PUBLICA : '']
    if (req.method !== 'POST') return [405, 'metodo']
    if (ruta === '/api/avisos/barrer') {
      const x = Buffer.from(String(req.headers['x-avisos-clave'] ?? '')), y = Buffer.from(CLAVE ?? '')
      return CLAVE && x.length === y.length && timingSafeEqual(x, y) ? despachar() : [401, 'clave']
    }
    const yo = await quien(req)
    if (!yo) return [401, 'sin_sesion']
    if (ruta === '/api/avisos/despachar') return despachar()
    if (ruta === '/api/avisos/prueba') {
      const r = await empujar(servicio(), yo, (app) => ({ titulo: 'Prueba de For Her', texto: 'Así te avisaremos cuando llegue una solicitud.', enlace: app === 'salon' ? '/salon/#avisos' : '/pro/', etiqueta: 'fh-prueba' }))
      return [200, !hayPush ? 'sin_push' : r.enviados ? 'enviado' : r.dispositivos ? 'fallo' : 'sin_dispositivos']
    }
    return [404, 'no_existe']
  }
}
