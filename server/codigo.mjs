// Código propio de administración (TOTP, RFC 6238). El secreto vive solo en la base de datos y lo compara el servidor.
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

const ALFABETO = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567', PASO = 30000

const aBase32 = (b) => [...b].map((x) => x.toString(2).padStart(8, '0')).join('').match(/.{5}/g).map((x) => ALFABETO[parseInt(x, 2)]).join('')
const deBase32 = (s) => Buffer.from([...s].map((x) => ALFABETO.indexOf(x).toString(2).padStart(5, '0')).join('').match(/.{8}/g).map((x) => parseInt(x, 2)))

export const nuevoSecreto = () => aBase32(randomBytes(20))
// Producción y pruebas tienen claves distintas: el nombre las distingue en la app autenticadora
const NOMBRE = `For Her Administración${process.env.AMPLIFY_ENVIRONMENT_NAME === 'production' ? '' : ' (pruebas)'}`
export const enlace = (secreto) => `otpauth://totp/${encodeURIComponent(NOMBRE)}?secret=${secreto}&issuer=${encodeURIComponent(NOMBRE)}`

export function codigoDe(secreto, paso) {
  const n = Buffer.alloc(8); n.writeBigUInt64BE(BigInt(paso))
  const h = createHmac('sha1', deBase32(secreto)).update(n).digest(), o = h[19] & 15
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0')
}
// El momento al que corresponde el código, o null. Admite el anterior y el siguiente por si el reloj del celular está algo corrido.
export function pasoDe(secreto, codigo, ahora = Date.now()) {
  if (!/^\d{6}$/.test(codigo)) return null
  const actual = Math.floor(ahora / PASO)
  return [actual, actual - 1, actual + 1].find((p) => timingSafeEqual(Buffer.from(codigoDe(secreto, p)), Buffer.from(codigo))) ?? null
}

// POST /api/admin/codigo  { accion: 'estado' | 'crear' | 'confirmar' | 'cerrar', codigo, pase }   Authorization: Bearer <sesión>
const huella = (pase) => createHash('sha256').update(String(pase)).digest('hex')
export const crearCodigo = ({ conSesion, servicio, leer }) => async (req) => {
  const jwt = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1]
  if (!jwt) return [401, 'sin_sesion']
  let b
  try { b = await leer(req) } catch { return [400, 'datos'] }
  // La base de datos comprueba la firma de la sesión
  const { data: a, error } = await conSesion(jwt).from('administradoras').select('usuario_id, dos_pasos_en').limit(1)
  if (error || !a?.length) return [403, 'solo_administracion']
  if (!a[0].dos_pasos_en) return [403, 'sin_dos_pasos']
  const usuario = a[0].usuario_id
  const bd = servicio()
  const { data: c, error: e2 } = await bd.from('admin_codigos').select('confirmado_en, bloqueado_hasta').eq('usuario_id', usuario).maybeSingle()
  if (e2) return [502, 'registro']

  if (b.accion === 'estado') return [200, c?.confirmado_en ? 'pide' : 'nuevo']
  if (b.accion === 'cerrar') {
    const { error: e } = await bd.from('admin_sesiones').delete().eq('usuario_id', usuario).eq('huella', huella(b.pase))
    return e ? [502, 'registro'] : [200, 'cerrada']
  }
  if (b.accion === 'crear') {
    if (c?.confirmado_en) return [409, 'ya_existe']   // se cambia solo desde la base de datos
    const secreto = nuevoSecreto()
    const { error: e } = c ? await bd.from('admin_codigos').update({ secreto }).eq('usuario_id', usuario).is('confirmado_en', null)
      : await bd.from('admin_codigos').insert({ usuario_id: usuario, secreto })
    return e ? [502, 'registro'] : [200, 'creado', { secreto, enlace: enlace(secreto), nombre: NOMBRE }]
  }
  if (b.accion === 'confirmar') {
    const { data: secreto, error: e } = await bd.rpc('admin_codigo_intento', { p_usuario: usuario })
    if (e) return [502, 'registro']
    if (!secreto) return c ? [429, 'espera'] : [409, 'nuevo']
    const paso = pasoDe(secreto, String(b.codigo ?? ''))
    if (paso === null) return [400, 'codigo']
    const pase = randomBytes(32).toString('hex')
    const { data: ok, error: e3 } = await bd.rpc('admin_codigo_correcto', { p_usuario: usuario, p_paso: paso, p_huella: huella(pase) })
    if (e3) return [502, 'registro']
    if (!ok) return [400, 'codigo']
    // Si el pase no llega hasta la base, nadie podría entrar: entonces se abre por cuenta y queda anotado
    const { data: llega, error: e4 } = await conSesion(jwt, { 'x-admin-pase': pase }).rpc('admin_sesion_abierta')
    if (e4) return [502, 'registro']
    if (!llega) { console.error('codigo: el pase no llega a la base'); const { error: e5 } = await bd.from('admin_sesiones').update({ sin_pase: true }).eq('huella', huella(pase)); if (e5) return [502, 'registro'] }
    return [200, 'abierta', { pase }]
  }
  return [400, 'datos']
}
