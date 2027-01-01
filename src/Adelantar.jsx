// Atender una cita antes de su hora. Hasta 30 minutos antes se inicia sin preguntar; con más anticipación, una sola confirmación.
// La base cuida la misma regla: migrations/20270214090000_atender_antes.sql
import { diaDe, hoyISO, sumarDias, fechaLarga, horaDe } from './salon/comun.jsx'
import { tx } from './idiomaPro.js'

// La colaboradora ve la hora de su parte (inicio); la regla va por la hora de la cita completa
const inicioDe = (c) => c.inicio_cita ?? c.inicio
export const esTemprano = (c, ahora = Date.now()) => c.estado === 'aceptada' && +new Date(inicioDe(c)) > ahora + 30 * 60000
// La primera cita suya con la que se cruzaría si empieza ahora
export const seCruza = (c, otras, ahora = Date.now()) => {
  const fin = ahora + (+new Date(c.fin ?? c.inicio) - +new Date(c.inicio) || 30 * 60000)
  return otras.filter((x) => x.id !== c.id && ['solicitada', 'aceptada', 'en_curso'].includes(x.estado) && +new Date(x.inicio) < fin && +new Date(x.fin ?? x.inicio) > ahora)
    .sort((a, b) => a.inicio.localeCompare(b.inicio))[0] ?? null
}
const cuando = (iso) => {
  const dia = diaDe(iso), hora = horaDe(iso)
  return dia === hoyISO() ? tx('Esta cita es hoy a las {0}.', hora) : dia === sumarDias(hoyISO(), 1) ? tx('Esta cita es mañana a las {0}.', hora) : tx('Esta cita es el {0} a las {1}.', fechaLarga(dia), hora)
}
export const atenderAhora = (api, c) => api.rpc('atender_ahora', { p_cita: c.id })

export function PreguntaAdelantar({ c, cruce, ocupado, onSi, onNo, clase }) {
  return <div className="adelantar">
    <p><b>{cuando(inicioDe(c))}</b></p>
    <p>{c.origen === 'manual' ? tx('Si empiezas ya, ese espacio queda libre.') : tx('Si empiezas ya, ese espacio queda libre y le avisamos a la clienta.')}</p>
    {cruce && <p className="adelantar-cruce" role="alert">{tx('Se cruza con la cita de las {0} de {1}.', horaDe(cruce.inicio), cruce.clienta_nombre || tx('otra clienta'))}</p>}
    <div className={clase}>
      <button type="button" className="boton" disabled={ocupado} onClick={onNo}>{tx('Todavía no')}</button>
      <button type="button" className="boton primario" disabled={ocupado} onClick={onSi}>{tx('Atender ahora')}</button>
    </div>
  </div>
}
