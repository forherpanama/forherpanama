// Lo que cualquiera puede leer de un negocio. Teléfono, Yappy y ubicación exacta no están aquí: la base solo los entrega
// con contactos_negocio() a la dueña, a su equipo y a la clienta con cita aceptada.
import { tx } from './idiomaPro.js'
export const PUBLICO = 'id, nombre, tipo, tipo_salon, descripcion, direccion:direccion_publica, zona_texto, lat:lat_publica, lng:lng_publica, ofrece_salon, ofrece_domicilio, radio_km, acepta_yappy, hora_apertura, hora_cierre, color, verificado, activo, es_demo, created_at, idiomas, alta, alta_en, medios_pago'
export async function contactos(api) {
  const { data } = await api.rpc('contactos_negocio')
  return new Map((Array.isArray(data) ? data : []).map(({ salon_id, ...x }) => [salon_id, x]))
}
export const conContacto = (salones, m) => (m.size ? salones.map((s) => (m.has(s.id) ? { ...s, ...m.get(s.id) } : s)) : salones)

// Medios de pago. Yappy se ofrece cuando el negocio tiene su número o su link; los demás los marca en Ajustes o Cobros
export const METODOS = { yappy: tx('Yappy'), efectivo: tx('Efectivo'), tarjeta_local: tx('Tarjeta'), transferencia: tx('Transferencia'), ach_xpress: tx('ACH Xpress') }
export const mediosDe = (s) => {
  const m = Object.keys(METODOS).filter((k) => (k === 'yappy' ? s?.acepta_yappy ?? !!(s?.yappy || s?.yappy_link) : (s?.medios_pago ?? ['efectivo', 'tarjeta_local']).includes(k)))
  return m.length ? m : ['efectivo']
}

// Una dirección guardada, en una línea: «calle · apartamento · indicaciones». El mapa usa solo la primera parte
export const direccionCompleta = (d) => [d.direccion, d.detalle, d.indicaciones].map((x) => (x ?? '').trim()).filter(Boolean).join(' · ').slice(0, 300)
// Una dirección sirve para llegar si, sin contar «Panamá», «ciudad» y artículos, quedan al menos tres datos: barrio, calle, casa…
const VACIAS = new Set(['panama', 'ciudad', 'city', 'cidade', 'provincia', 'distrito', 'republica', 'de', 'del', 'la', 'el', 'las', 'los', 'en', 'y'])
const datosDir = (x) => (x ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter((p) => p && !VACIAS.has(p)).length
export const direccionClara = (dir) => datosDir(dir) >= 3
export const barrioYCasa = (barrio, casa) => datosDir(barrio) >= 1 && datosDir(casa) >= 2
// Celular tal como se escribe: solo números. El de Panamá lleva 8 y su guion se pone solo (6123-4567); uno de otro país empieza con + y su código
// Con «fijo» acepta también un teléfono fijo de Panamá, de 7 números (225-1234): solo para el teléfono de un salón
export const formatoCelular = (x, fijo = false) => {
  const v = (x ?? '').trim(), n = v.replace(/\D/g, ''), panama = (fijo ? /^507(?=[2-9])/ : /^507(?=6)/).test(n) && (v[0] === '+' || n.length > 8)
  if (v[0] === '+' && !panama) return `+${n.slice(0, 15)}`
  const d = (panama ? n.slice(3) : n).slice(0, 8)
  if (fijo && d[0] !== '6') return d.length > 3 ? `${d.slice(0, 3)}-${d.slice(3, 7)}` : d
  return d.length > 4 ? `${d.slice(0, 4)}-${d.slice(4)}` : d
}
// La base exige lo mismo: celular_valido, en migrations/20270214090000_celular_de_panama.sql
export const celularValido = (x) => { const v = formatoCelular(x); return v[0] === '+' ? /^\+[1-9]\d{8,14}$/.test(v) && !v.startsWith('+507') : /^6\d{3}-\d{4}$/.test(v) }
const fijoValido = (x) => /^[2-57-9]\d{2}-\d{4}$/.test(formatoCelular(x, true))
// Al guardar solo se revisa lo que cambió: un número viejo no impide guardar lo demás
export const celularMal = (x, antes = '', fijo = false) => { const v = (x ?? '').trim(); return !!v && v !== (antes ?? '').trim() && !celularValido(v) && !(fijo && fijoValido(v)) }
// Un fijo no tiene WhatsApp: se llama
export const esFijo = (x) => !celularValido(x) && fijoValido(x)
export const enlaceTelefono = (x, texto = '') => { const n = String(x ?? '').replace(/\D/g, '').replace(/^(?=\d{7,8}$)/, '507'); return esFijo(x) ? `tel:+${n}` : `https://wa.me/${n}${texto && `?text=${encodeURIComponent(texto)}`}` }
export const paraMapa = (dir) => (dir ?? '').split(' · ')[0]

// Link de pago de Yappy: solo se acepta el dominio de Yappy (la base de datos exige lo mismo)
export const linkYappy = (x) => { const v = (x ?? '').trim(); return v && !/^https?:/i.test(v) ? `https://${v}` : v.replace(/^http:/i, 'https:') }
export const linkYappyValido = (x) => /^https:\/\/([a-z0-9-]+\.)*yappy\.com\.pa\/[A-Za-z0-9._~/?&=%#+-]{1,300}$/.test(x ?? '')
