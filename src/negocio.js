// Lo que cualquiera puede leer de un negocio. Teléfono, Yappy y ubicación exacta no están aquí: la base solo los entrega
// con contactos_negocio() a la dueña, a su equipo y a la clienta con cita aceptada.
export const PUBLICO = 'id, nombre, tipo, tipo_salon, descripcion, direccion:direccion_publica, zona_texto, lat:lat_publica, lng:lng_publica, ofrece_salon, ofrece_domicilio, radio_km, acepta_yappy, hora_apertura, hora_cierre, color, verificado, activo, es_demo, created_at, idiomas, alta, alta_en, medios_pago'
export async function contactos(api) {
  const { data } = await api.rpc('contactos_negocio')
  return new Map((Array.isArray(data) ? data : []).map(({ salon_id, ...x }) => [salon_id, x]))
}
export const conContacto = (salones, m) => (m.size ? salones.map((s) => (m.has(s.id) ? { ...s, ...m.get(s.id) } : s)) : salones)

// Medios de pago. Yappy se ofrece cuando el negocio tiene su Yappy escrito; los demás los marca en Ajustes o Cobros
export const METODOS = { yappy: 'Yappy', efectivo: 'Efectivo', tarjeta_local: 'Tarjeta', transferencia: 'Transferencia', ach_xpress: 'ACH Xpress' }
export const mediosDe = (s) => {
  const m = Object.keys(METODOS).filter((k) => (k === 'yappy' ? s?.acepta_yappy ?? !!s?.yappy : (s?.medios_pago ?? ['efectivo', 'tarjeta_local']).includes(k)))
  return m.length ? m : ['efectivo']
}

// Una dirección guardada, en una línea: «calle · apartamento · indicaciones». El mapa usa solo la primera parte
export const direccionCompleta = (d) => [d.direccion, d.detalle, d.indicaciones].map((x) => (x ?? '').trim()).filter(Boolean).join(' · ').slice(0, 300)
export const paraMapa = (dir) => (dir ?? '').split(' · ')[0]
