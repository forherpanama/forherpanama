// Guardia de /api: límite de llamadas, envíos desde otros sitios y registro de lo sospechoso.
// Los contadores viven en memoria: si hay varias copias del servidor, cada una lleva el suyo.
const MINUTO = 60000
// Por minuto y por copia del servidor: sin sesión, con sesión, envíos (POST), intentos negados, página pública y total
const TOPE = { sin: 30, con: 240, envios: 60, negados: 15, publica: 240, todo: 3000 }
const cuentas = new Map()
let limpieza = 0

export function ipDe(req) {
  const directa = req.headers['cloudfront-viewer-address']
  if (directa) return String(directa).replace(/:\d+$/, '')
  // La última dirección la agrega la red de Amazon; las anteriores las puede inventar quien llama.
  const xs = String(req.headers['x-forwarded-for'] ?? '').split(',').map((x) => x.trim()).filter(Boolean)
  return xs.at(-1) || req.socket?.remoteAddress || 'desconocida'
}
// Red recortada para el registro: alcanza para ver un patrón y no identifica a una persona.
export const red = (ip) => (ip.includes('.') ? ip.split('.').slice(0, 3).join('.') + '.x' : ip.split(':').slice(0, 3).join(':') + '::').slice(0, 60)

function sumar(clave, tope, ahora) {
  let c = cuentas.get(clave)
  if (!c || c.hasta <= ahora) cuentas.set(clave, c = { n: 0, hasta: ahora + MINUTO })
  return ++c.n > tope ? Math.max(1, Math.ceil((c.hasta - ahora) / 1000)) : 0
}

/** Devuelve null si la llamada puede seguir, o [estado, motivo, cabeceras]. */
export function revisar(req, sitios, ahora = Date.now()) {
  if (ahora > limpieza) { for (const [k, c] of cuentas) if (c.hasta <= ahora) cuentas.delete(k); limpieza = ahora + MINUTO }
  const ip = ipDe(req), sesion = /^Bearer ./.test(req.headers.authorization ?? ''), publica = req.method === 'GET' && /^\/api\/(resenas|avisos\/clave)(\?|$)/.test(req.url)
  const negados = cuentas.get(`n:${ip}`)
  if (!publica && negados?.hasta > ahora && negados.n >= TOPE.negados) return [429, 'espera', { 'retry-after': String(Math.max(1, Math.ceil((negados.hasta - ahora) / 1000))) }]
  const espera = sumar('*', TOPE.todo, ahora) || sumar(`${publica ? 'p' : sesion ? 'c' : 's'}:${ip}`, publica ? TOPE.publica : sesion ? TOPE.con : TOPE.sin, ahora) || (req.method !== 'GET' && sumar(`e:${ip}`, TOPE.envios, ahora))
  if (espera) return [429, 'espera', { 'retry-after': String(espera) }]
  if (!['GET', 'POST'].includes(req.method)) return [405, 'metodo']
  if (req.method === 'POST') {
    const { origin, 'sec-fetch-site': desde } = req.headers
    if ((origin && !sitios(origin, req)) || desde === 'cross-site') return [403, 'otro_sitio']
    const largo = Number(req.headers['content-length'] ?? 0), hayCuerpo = largo > 0 || req.headers['transfer-encoding']
    if (largo > 2000) return [413, 'grande']
    if (hayCuerpo && !/^application\/json\b/i.test(req.headers['content-type'] ?? '')) return [415, 'solo_json']
  }
  return null
}

// Junta lo repetido y lo guarda cada tanto: un ataque no debe llenar la base.
const TIPO = { 429: 'limite', 403: 'sin_permiso', 401: 'sin_permiso' }
const pendientes = new Map()
let reloj = null
export function anotar(req, estado, motivo, guardar) {
  const tipo = motivo === 'otro_sitio' ? 'otro_sitio' : motivo === 'clave' ? 'clave_interna' : TIPO[estado]
  if (!tipo) return
  if (estado === 401 || estado === 403) sumar(`n:${ipDe(req)}`, 0, Date.now())
  const ruta = req.url.split('?')[0].replace(/[^\w/.-]/g, '').slice(0, 80), origen = red(ipDe(req)), k = `${tipo}|${ruta}|${origen}`
  const p = pendientes.get(k)
  if (p) p.veces++; else if (pendientes.size < 200) pendientes.set(k, { tipo, ruta, origen, veces: 1 })
  if (!reloj) reloj = setTimeout(async () => {
    reloj = null; const xs = [...pendientes.values()].filter((x) => x.tipo !== 'sin_permiso' || x.veces >= 5); pendientes.clear()   // un 401 suelto es una sesión vencida
    if (!xs.length) return
    console.warn('seguridad', JSON.stringify(xs.slice(0, 20)))
    try { await guardar(xs) } catch (e) { console.error('seguridad', e.message) }
  }, 5000)
}
