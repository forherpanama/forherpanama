import { DEMO } from './demo.js'
import './alta/alta.css'

// La vista previa usa otra base de datos: lo que se pide aquí nunca llega a la app real.
const PRUEBA = typeof window !== 'undefined' && window.location.hostname.startsWith('preview-')
export function FranjaPrueba() {
  if (!PRUEBA || DEMO) return null
  return <div className="franja-prueba" role="note"><b>Versión de prueba.</b> Tus citas de aquí no llegan a la app real. <a href={`https://forherpanama.amplify.app${window.location.pathname}`}>Abrir For Her</a></div>
}

// Franja que recuerda que es una demostración e invita a unirse
export function BarraDemo({ unirme, texto }) {
  if (!DEMO) return null
  return <div className="barra-demo" role="note"><span>Demostración con datos de ejemplo. Prueba lo que quieras: nada se guarda.</span><a href={unirme}>{texto}</a></div>
}
