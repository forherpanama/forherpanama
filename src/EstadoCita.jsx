// A domicilio, en el lugar del mapa: por dónde va la cita. Mide lo mismo que el mapa del salón y avanza sola cuando Mis citas se actualiza.
import './estado-cita.css'

const PASOS = ['solicitada', 'aceptada', 'camino', 'en_curso']
const pasoDe = (c) => (c.estado === 'en_curso' ? 3 : c.estado !== 'aceptada' ? 0 : c.llegada ? 2 : 1)

export function EstadoCita({ t, c, llega }) {
  const paso = pasoDe(c)
  const frase = paso === 2 ? t(c.llegada.tarde_min ? 'llega_tarde' : 'en_camino').replace('{h}', llega) : t(`paso_${PASOS[paso]}`)
  return (
    <div className="ec">
      <b role="status">{frase}</b>
      <ol style={{ '--paso': paso / 3 }}>
        {PASOS.map((k, i) => <li key={k} className={i < paso ? 'hecho' : i === paso ? 'ahora' : ''} aria-current={i === paso ? 'step' : undefined}>{t({ camino: 'est_camino', en_curso: 'est_curso' }[k] ?? `est_${k}`)}</li>)}
      </ol>
    </div>
  )
}
