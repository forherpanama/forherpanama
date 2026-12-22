import { DEMO } from './demo.js'

// Franja que recuerda que es una demostración e invita a unirse
export function BarraDemo({ unirme, texto }) {
  if (!DEMO) return null
  return <div className="barra-demo" role="note"><span>Demostración con datos de ejemplo. Prueba lo que quieras: nada se guarda.</span><a href={unirme}>{texto}</a></div>
}
