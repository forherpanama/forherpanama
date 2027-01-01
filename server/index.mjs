// Servidor de For Her (/api): correos de las citas y reseñas para el sitio web.
//   GET /api/resenas   Reseñas públicas de negocios reales (nunca de los salones de ejemplo).
//   POST /api/cita-solicitada, /api/cita-confirmada, /api/cita-cancelada, /api/cita-adelantada y /api/cita-tarde  { cita_id }   Authorization: Bearer <sesión>
// Los llama la app de quien hizo el cambio. El servidor vuelve a revisar todo:
// que le toque a quien llama, cómo quedó la cita y que no se haya enviado antes.
import { createServer } from 'node:http'
import nodemailer from 'nodemailer'
import { createClient } from '@aws-amplifygen3/backend-client-js'
import { createServerAdmin } from '@aws-amplifygen3/auth-js/server'
import { fromNodeProviderChain } from '@aws-sdk/credential-providers'
import { correoCita, SITIO } from './correo.mjs'
import { correoQueToca } from './correoQueToca.mjs'
import { crearAvisos } from './avisos.mjs'
import { plantilla, escapar } from './plantilla.mjs'
import { crearCodigo } from './codigo.mjs'
import { PUBLICO, contactos, conContacto } from '../src/negocio.js'
import { VERSION } from '../src/version.js'
import { anotar, revisar } from './guardia.mjs'

const URL_BD = process.env.AMPLIFY_BACKEND_URL
const CLAVE = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY
let smtp
const correo = () => (smtp ??= nodemailer.createTransport({
  host: process.env.CITAS_SMTP_HOST, port: 465, secure: true,
  auth: { user: process.env.CITAS_SMTP_USUARIO, pass: process.env.CITAS_SMTP_CLAVE },
  connectionTimeout: 8000, socketTimeout: 10000,
}))

async function leer(req) {
  let t = ''
  for await (const x of req) { t += x; if (t.length > 2000) throw new Error('grande') }
  return JSON.parse(t || '{}')
}

// Correo de una cuenta. Las de prueba (example.com) devuelven null: a esas no se les escribe.
async function correoDe(id) {
  const { data, error } = await createServerAdmin({ baseUrl: `${URL_BD}/auth` }).getUser({ id })
  const para = (data?.user ?? data)?.email
  if (error || !para) throw new Error('cuenta')
  return /@(example\.(com|org|net)|.*\.(test|invalid|example))$/i.test(para) ? null : para
}
const servicio = () => createClient(URL_BD, { awsCredentialsProvider: fromNodeProviderChain() })
const conSesion = (jwt, headers) => createClient(URL_BD, CLAVE, { webTokenProvider: () => jwt, ...(headers && { global: { headers } }) })
const codigoAdmin = crearCodigo({ servicio, conSesion, leer })
const avisos = crearAvisos({
  servicio, conSesion,
  enviarCorreo: (m) => correo().sendMail({ from: process.env.CITAS_DE, replyTo: process.env.CITAS_RESPONDER || undefined, ...m }),
  correoDe, SITIO,
  // La cita ya viene apartada y con su aviso en la app; aquí solo falta el correo. Si falla, se libera para el próximo intento.
  escribirClienta: async (bd, cita, tipo) => {
    const { data: perfil } = await bd.from('perfiles').select('avisos').eq('usuario_id', cita.clienta_id).maybeSingle()
    if (perfil?.avisos?.correo === false) return
    try {
      const para = await correoDe(cita.clienta_id)
      if (!para) return
      const { data: salon, error } = await bd.from('salones').select('nombre, direccion, zona_texto, lat, lng').eq('id', cita.salon_id).single()
      if (error) throw error
      const { data: anterior } = cita.reprogramada_de ? await bd.from('citas').select('inicio').eq('id', cita.reprogramada_de).maybeSingle() : {}
      await correo().sendMail({ from: process.env.CITAS_DE, replyTo: process.env.CITAS_RESPONDER || undefined, to: para, ...correoCita(cita, salon, tipo, anterior?.inicio) })
    } catch (e) { await bd.from('correos_cita').delete().eq('cita_id', cita.id).eq('tipo', tipo); throw e }
  },
})

// Estado del servidor para el inventario de administración. Dice si algo está configurado, nunca su valor.
async function estado(req) {
  const jwt = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1]
  if (!jwt) return [401, 'sin_sesion']
  const { data, error } = await conSesion(jwt).from('administradoras').select('usuario_id').limit(1)
  if (error || !data?.length) return [403, 'solo_administracion']
  const e = process.env
  return [200, { version: VERSION, entorno: e.AMPLIFY_ENVIRONMENT_NAME ?? '', despliegue: e.AMPLIFY_DEPLOYMENT_ID ?? '', node: process.version, desde: new Date(Date.now() - process.uptime() * 1000).toISOString(),
    correos: Boolean(e.CITAS_SMTP_HOST && e.CITAS_SMTP_CLAVE), push: Boolean(e.AVISOS_PUBLICA && e.AVISOS_PRIVADA) }]
}

// Administración: anota que la cuenta tiene la verificación en 2 pasos, preguntándole al servicio de cuentas (nunca al navegador).
// Si la apagó, se borra la fecha y la base de datos le cierra la administración.
async function dosPasos(req) {
  const jwt = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1]
  if (!jwt) return [401, 'sin_sesion']
  const { data: a, error } = await createClient(URL_BD, CLAVE, { webTokenProvider: () => jwt }).from('administradoras').select('usuario_id, dos_pasos_en').limit(1)
  if (error || !a?.length) return [403, 'solo_administracion']
  const { data, error: e2 } = await createServerAdmin({ baseUrl: `${URL_BD}/auth` }).getUser({ id: a[0].usuario_id })
  const u = data?.user ?? data
  if (e2 || !u) return [502, 'cuenta']
  const activa = u.twoFactorEnabled === true
  if (activa !== Boolean(a[0].dos_pasos_en)) {
    const { error: e3 } = await createClient(URL_BD, { awsCredentialsProvider: fromNodeProviderChain() }).from('administradoras').update({ dos_pasos_en: activa ? new Date().toISOString() : null }).eq('usuario_id', a[0].usuario_id)
    if (e3) return [502, 'registro']
  }
  return [200, activa ? 'activa' : 'inactiva']
}

// Avisa al equipo de For Her que hay un negocio o un certificado por revisar. Un correo por negocio, motivo y día.
async function revision(req) {
  const jwt = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1]
  if (!jwt) return [401, 'sin_sesion']
  let id, motivo
  try { ({ salon_id: id, motivo } = await leer(req)) } catch { return [400, 'datos'] }
  if (!Number.isSafeInteger(id) || id < 1 || !['negocio', 'certificado', 'documentos'].includes(motivo)) return [400, 'datos']
  const { data: s, error } = await createClient(URL_BD, CLAVE, { webTokenProvider: () => jwt }).from('salones').select('nombre, tipo, zona_texto, owner_id, alta').eq('id', id).maybeSingle()
  if (error) return [error.status === 401 ? 401 : 502, 'lectura']
  if (!s || s.owner_id !== JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString()).sub) return [403, 'no_es_tuyo']
  if (motivo === 'negocio' && s.alta !== 'en_revision') return [200, 'no_aplica']
  if (!await correoDe(s.owner_id)) return [200, 'cuenta_de_prueba']
  const servicio = createClient(URL_BD, { awsCredentialsProvider: fromNodeProviderChain() })
  const { error: ya } = await servicio.from('avisos_equipo').insert({ salon_id: id, motivo })
  if (ya) return [200, 'ya_enviado']
  const asunto = `${motivo === 'negocio' ? (s.tipo === 'salon' ? 'Salón nuevo' : 'Profesional nueva') : motivo === 'documentos' ? 'Documentos por revisar' : 'Certificado por revisar'}: ${s.nombre}`.replace(/[\r\n]+/g, ' ')
  const url = `${SITIO}/admin/#${motivo === 'certificado' ? 'certificados' : 'altas'}`
  try {
    await correo().sendMail({ from: process.env.CITAS_DE, to: process.env.CITAS_RESPONDER || 'info@forherpanama.com', subject: asunto,
      text: [asunto, s.zona_texto, '', `Revísalo aquí: ${url}`].join('\n'),
      html: plantilla({ sitio: SITIO, destinatario: 'Administración', estado: ['espera', 'Por revisar'], titulo: escapar(asunto), texto: 'Espera tu revisión para seguir adelante.', filas: [['Nombre', s.nombre], ['Zona', s.zona_texto]].filter(([, v]) => v).map(([k, v]) => [k, escapar(v)]), boton: ['Revisar', url], porque: 'Recibes este correo porque administras For Her.' }) })
    return [200, 'enviado']
  } catch (e) { console.error('revision', id, e.code); await servicio.from('avisos_equipo').delete().eq('salon_id', id).eq('motivo', motivo); return [502, 'envio'] }
}

async function correoDeCita(req, ruta) {
  const jwt = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1]
  if (!jwt) return [401, 'sin_sesion']
  let id
  try { id = Number((await leer(req)).cita_id) } catch { return [400, 'datos'] }
  if (!Number.isSafeInteger(id) || id < 1) return [400, 'datos']

  // Con la sesión de quien llama: las reglas de la base deciden si puede ver la cita.
  const suya = createClient(URL_BD, CLAVE, { webTokenProvider: () => jwt })
  const { data: cita, error } = await suya.from('citas').select('*').eq('id', id).maybeSingle()
  if (error) return [error.status === 401 ? 401 : 502, 'lectura']
  if (!cita) return [404, 'cita']
  const { data: publico } = await suya.from('salones').select(`${PUBLICO}, owner_id`).eq('id', cita.salon_id).maybeSingle()
  const salon = publico && conContacto([publico], await contactos(suya))[0]
  // La base ya validó la firma del token en las dos lecturas de arriba.
  const yo = JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString()).sub
  if (!salon || !yo) return [403, 'no_es_tuya']
  const { data: llegada } = ruta === 'tarde' ? await suya.from('citas_llegada').select('tarde_min, llega_en').eq('cita_id', id).maybeSingle() : {}
  const tipo = ruta === 'tarde' ? (cita.estado === 'aceptada' && llegada?.tarde_min > 0 ? 'tarde' : null) : ruta === 'solicitada' ? (cita.estado === 'solicitada' && !cita.reprogramada_de ? 'solicitada' : null) : ruta === 'cancelada' ? correoQueToca(cita) : ruta === 'adelantada' ? (cita.inicio_agendado ? 'adelantada' : null) : cita.estado === 'aceptada' ? 'confirmada' : null
  // Lo que hace el negocio lo avisa el negocio; lo que hace la clienta, la clienta
  // Quien atiende antes de la hora puede ser una colaboradora: basta con que la base le deje ver la cita
  if (tipo !== 'adelantada' && (['solicitada', 'cancelada_clienta', 'reprogramada'].includes(tipo) ? cita.clienta_id : salon.owner_id) !== yo) return tipo || ![cita.clienta_id, salon.owner_id].includes(yo) ? [403, 'no_es_tuya'] : [200, 'no_aplica']
  if (tipo === 'tarde') cita.llega_en = llegada.llega_en
  let antes = tipo === 'adelantada' ? cita.inicio_agendado : null
  if (cita.reprogramada_de && tipo !== 'adelantada') {
    const { data: anterior } = await suya.from('citas').select('inicio, estado').eq('id', cita.reprogramada_de).maybeSingle()
    antes = anterior?.inicio ?? null
    if (['reprogramada', 'cambio_rechazado'].includes(tipo) && anterior?.estado !== 'cancelada') return [200, 'no_aplica']
  }
  // Si la canceló para cambiar el horario, el correo que sale es el del cambio
  if (tipo === 'cancelada_clienta' && (await suya.from('citas').select('id').eq('reprogramada_de', id).limit(1)).data?.length) return [200, 'no_aplica']
  if (!tipo || cita.origen === 'manual' || (!['adelantada', 'tarde'].includes(tipo) && new Date(cita.inicio) < new Date())) return [200, 'no_aplica']

  const servicio = createClient(URL_BD, { awsCredentialsProvider: fromNodeProviderChain() })
  const { data: perfil } = await servicio.from('perfiles').select('avisos').eq('usuario_id', cita.clienta_id).maybeSingle()
  if (perfil?.avisos?.correo === false) return [200, 'sin_avisos']
  let para
  try { para = await correoDe(cita.clienta_id) } catch { return [502, 'cuenta'] }
  if (!para) return [200, 'cuenta_de_prueba']

  // La fila se aparta antes de enviar: dos toques seguidos no mandan dos correos.
  const { error: repetida } = await servicio.from('correos_cita').insert({ cita_id: id, tipo })
  if (repetida) return repetida.code === 'WRITE_CONFLICT' || repetida.code === '23505' ? [200, 'ya_enviado'] : [502, 'registro']
  try {
    await correo().sendMail({ from: process.env.CITAS_DE, replyTo: process.env.CITAS_RESPONDER || undefined, to: para, ...correoCita(cita, salon, tipo, antes) })
    return [200, 'enviado']
  } catch (e) {
    console.error('correo cita', id, e.code, e.responseCode)
    await servicio.from('correos_cita').delete().eq('cita_id', id).eq('tipo', tipo)
    return [502, 'envio']
  }
}

// Para el carrusel del sitio: las más recientes, sin escoger por estrellas. De la clienta sale solo el nombre y una inicial.
async function resenas() {
  const bd = createClient(URL_BD, CLAVE)
  const [r, s, f] = await Promise.all([
    bd.from('resenas').select('salon_id, estrellas, comentario, autora_nombre, created_at').eq('visible', true).order('created_at', { ascending: false }).limit(500),
    bd.from('salones').select('id, nombre, tipo, zona_texto').eq('es_demo', false),
    bd.from('fotos_salon').select('salon_id, archivo').eq('uso', 'perfil'),
  ])
  if (r.error || s.error || f.error) throw new Error('lectura de reseñas')
  const salon = new Map(s.data.map((x) => [x.id, x])), foto = new Map(f.data.map((x) => [x.salon_id, x.archivo]))
  const reales = r.data.filter((x) => salon.has(x.salon_id))
  const corto = (n) => { const [a = '', b = ''] = n.trim().split(/\s+/); return a ? a + (b ? ` ${b[0]}.` : '') : 'Clienta de For Her' }
  return {
    total: reales.length,
    promedio: reales.length ? reales.reduce((a, x) => a + x.estrellas, 0) / reales.length : null,
    resenas: reales.filter((x) => x.comentario.trim().length > 14).slice(0, 12).map((x) => {
      const n = salon.get(x.salon_id)
      return { estrellas: x.estrellas, texto: x.comentario.trim().slice(0, 220), autora: corto(x.autora_nombre), negocio: n.nombre, tipo: n.tipo, zona: n.zona_texto, foto: foto.get(n.id)?.startsWith('/fotos/') ? foto.get(n.id) : null }
    }),
  }
}

// Sitios que pueden enviar a /api: el nuestro (la dirección por la que entró la llamada o la configurada) y nadie más.
const propio = new Set([SITIO, process.env.SITIO_URL, process.env.AMPLIFY_ENVIRONMENT_NAME === 'production' && 'https://forherpanama.amplify.app'].filter(Boolean).map((x) => new URL(x).origin))
const sitios = (o, req) => propio.has(o) || o === `https://${req.headers['x-forwarded-host'] ?? req.headers.host}`
const guardarSeguridad = (xs) => createClient(URL_BD, { awsCredentialsProvider: fromNodeProviderChain() }).from('eventos_seguridad').insert(xs)
let redVista = false

const servidor = createServer(async (req, res) => {
  if (!redVista) { redVista = true; console.info('red', JSON.stringify({ saltos: String(req.headers['x-forwarded-for'] ?? '').split(',').filter(Boolean).length, directa: Boolean(req.headers['cloudfront-viewer-address']), anfitrion: req.headers['x-forwarded-host'] ? 'x-forwarded-host' : 'host' })) }
  for (const [k, v] of Object.entries({ 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'content-security-policy': "default-src 'none'; frame-ancestors 'none'", 'cross-origin-resource-policy': 'same-origin', 'permissions-policy': 'camera=(), microphone=(), geolocation=()', 'x-robots-tag': 'noindex' })) res.setHeader(k, v)
  let r = [404, 'no_existe']
  const alto = revisar(req, sitios)
  if (alto) {
    anotar(req, alto[0], alto[1], guardarSeguridad); req.resume()
    res.writeHead(alto[0], { 'content-type': 'application/json', 'cache-control': 'no-store', ...alto[2] }); res.end(JSON.stringify({ resultado: alto[1] })); return
  }
  try {
    const ruta = req.url.split('?')[0]
    if (ruta === '/api/cita-solicitada') r = req.method === 'POST' ? await correoDeCita(req, 'solicitada') : [405, 'metodo']
    if (ruta === '/api/cita-confirmada') r = req.method === 'POST' ? await correoDeCita(req, 'confirmada') : [405, 'metodo']
    if (ruta === '/api/cita-cancelada') r = req.method === 'POST' ? await correoDeCita(req, 'cancelada') : [405, 'metodo']
    if (ruta === '/api/cita-tarde') r = req.method === 'POST' ? await correoDeCita(req, 'tarde') : [405, 'metodo']
    if (ruta === '/api/cita-adelantada') r = req.method === 'POST' ? await correoDeCita(req, 'adelantada') : [405, 'metodo']
    if (ruta === '/api/revision') r = req.method === 'POST' ? await revision(req) : [405, 'metodo']
    if (ruta === '/api/admin/dos-pasos') r = req.method === 'POST' ? await dosPasos(req) : [405, 'metodo']
    if (ruta === '/api/admin/codigo') r = req.method === 'POST' ? await codigoAdmin(req) : [405, 'metodo']
    if (ruta === '/api/estado' && req.method === 'GET') r = await estado(req)
    if (ruta.startsWith('/api/avisos/')) r = await avisos(ruta, req)
    if (ruta === '/api/resenas' && req.method === 'GET') {
      const datos = await resenas()
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'public, max-age=300' })
      res.end(JSON.stringify(datos)); return
    }
  } catch (e) { console.error('api', e.message); r = [500, 'error'] }
  if (r[0] === 401 || r[0] === 403) anotar(req, r[0], r[1], guardarSeguridad)
  res.writeHead(r[0], { 'content-type': 'application/json', 'cache-control': 'no-store' })
  res.end(JSON.stringify({ resultado: r[1], ...r[2] }))
})
// Quien abre conexiones y no termina de hablar se queda afuera
servidor.headersTimeout = 10000; servidor.requestTimeout = 15000; servidor.keepAliveTimeout = 65000; servidor.maxHeadersCount = 60
servidor.listen(Number(process.env.PORT) || 3000, process.env.HOST || '127.0.0.1')
