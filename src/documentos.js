// Documentos que activan una cuenta nueva: los mismos del Anexo C de cada contrato y de la migración documentos_alta.
import { tx } from './idiomaPro.js'

export const DOCUMENTOS = {
  aviso_operacion: tx('Aviso de operación'),
  ruc: tx('RUC'),
  identidad: tx('Cédula o pasaporte'),
  ruc_aviso: tx('RUC y aviso de operación'),
  permiso: tx('Permiso sanitario o municipal'),
  poliza: tx('Póliza de responsabilidad civil'),
}
const LISTA = {
  salon: [['aviso_operacion', true], ['ruc', true], ['identidad', true], ['permiso', false], ['poliza', false]],
  independiente: [['identidad', true], ['ruc_aviso', true], ['poliza', false]],
}
/** [[tipo, obligatorio], …] según el negocio */
export const documentosDe = (tipoNegocio) => LISTA[tipoNegocio === 'salon' ? 'salon' : 'independiente']
/** Los obligatorios que la dueña todavía debe entregar o corregir */
export const porEntregar = (tipoNegocio, filas) => documentosDe(tipoNegocio).filter(([k, obligatorio]) => obligatorio && !filas.some((d) => d.tipo === k && d.estado !== 'rechazado')).map(([k]) => k)

// Un solo certificado de depilación vale para todas las zonas. Misma regla que certificado_de, en la base de datos
export const certificadoDe = (servicio) => (servicio.startsWith('depilacion_') ? 'depilacion' : servicio)
/** ¿Ya hay un certificado entregado que cubra ese servicio? El que For Her devolvió solo cuenta para el suyo */
export const conCertificado = (certificados, servicio, servicios = []) => certificados.some((c) => c.servicio_clave === servicio
  || (certificadoDe(c.servicio_clave) === certificadoDe(servicio) && servicios.find((s) => s.servicio_clave === c.servicio_clave)?.revision !== 'rechazado'))

// La foto se reduce en el celular antes de subirla; un PDF va tal cual si es pequeño.
export async function leerArchivo(archivo) {
  if (archivo.type === 'application/pdf') {
    if (archivo.size > 1500000) throw new Error(tx('El PDF pesa más de 1.5 MB. Sube una foto.'))
    return new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => mal(new Error(tx('No se pudo leer el archivo.'))); r.readAsDataURL(archivo) })
  }
  const img = await createImageBitmap(archivo).catch(() => { throw new Error(tx('No se pudo abrir esa foto. Usa una imagen JPG o PNG, o un PDF.')) })
  const k = Math.min(1, 1600 / Math.max(img.width, img.height))
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) })
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', 0.8)
}
