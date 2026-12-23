// Lo que cualquiera puede leer de un negocio. Teléfono, Yappy y ubicación exacta no están aquí: la base solo los entrega
// con contactos_negocio() a la dueña, a su equipo y a la clienta con cita aceptada.
export const PUBLICO = 'id, nombre, tipo, tipo_salon, descripcion, direccion:direccion_publica, zona_texto, lat:lat_publica, lng:lng_publica, ofrece_salon, ofrece_domicilio, radio_km, acepta_yappy, hora_apertura, hora_cierre, color, verificado, activo, es_demo, owner_id, created_at, idiomas, alta, alta_en'
export async function contactos(api) {
  const { data } = await api.rpc('contactos_negocio')
  return new Map((Array.isArray(data) ? data : []).map(({ salon_id, ...x }) => [salon_id, x]))
}
export const conContacto = (salones, m) => (m.size ? salones.map((s) => (m.has(s.id) ? { ...s, ...m.get(s.id) } : s)) : salones)
