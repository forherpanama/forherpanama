// A domicilio, en el lugar del mapa: por dónde va la cita. Mide lo mismo que el mapa del salón y la mariposa avanza sola cuando Mis citas se actualiza.
import { Mariposa } from './Marca.jsx'
import './estado-cita.css'

const PASOS = ['solicitada', 'aceptada', 'camino', 'en_curso', 'completada'], ULTIMO = PASOS.length - 1
const pasoDe = (c) => (c.estado === 'aceptada' ? (c.llegada ? 2 : 1) : Math.max(0, PASOS.indexOf(c.estado)))

export function EstadoCita({ t, c, llega }) {
  const paso = pasoDe(c)
  const frase = paso === 2 ? t(c.llegada.tarde_min ? 'llega_tarde' : 'en_camino').replace('{h}', llega) : t(`paso_${PASOS[paso]}`)
  return (
    <div className="ec" style={{ '--paso': paso / ULTIMO }}>
      <b role="status">{frase}</b>
      <div className="ec-linea">
        <ol>
          {PASOS.map((k, i) => <li key={k} className={i < paso ? 'hecho' : i === paso ? 'ahora' : ''} aria-current={i === paso ? 'step' : undefined}>{t({ camino: 'est_camino', en_curso: 'est_curso' }[k] ?? `est_${k}`)}</li>)}
        </ol>
        {/* La clave cambia con el paso: al avanzar, aletea otra vez */}
        <span className="ec-aqui" aria-hidden="true"><Mariposa key={paso} size={24} color="#fff" aletea /></span>
      </div>
    </div>
  )
}
