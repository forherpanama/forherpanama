// El camino a una cita a domicilio: a qué hora salir, si alcanza y un solo botón para avisarle a la clienta.
// Los minutos los estima la base: migrations/20270216090000_traslado_entre_citas.sql
import { useEffect, useState } from 'react'
import { horaDe, diaDe, hoyISO } from '../salon/comun.jsx'
import { avisarRetraso } from '../backend.js'
import { vibrar } from '../movimiento.jsx'
import { tx } from '../idiomaPro.js'

const MIN = 60000
// Minutos de retraso si sale ahora, de 10 en 10. Si ya va en camino se cuenta desde que avisó
export function retraso(c, t, ahora = Date.now()) {
  const llega = c.llegada ? Math.max(+new Date(c.llegada.avisada_en) + t.minutos * MIN, ahora + 5 * MIN) : ahora + t.minutos * MIN
  const tarde = (llega - +new Date(c.inicio)) / MIN
  return tarde < 5 ? 0 : Math.min(120, Math.ceil(tarde / 10) * 10)
}

// Una sola acción a la vez: «Voy en camino» cuando toca salir o, si ya no llega a tiempo, avisar cuánto tarda
export function Camino({ api, c, t, cargar, setAviso, sigue = false }) {
  const [ocupado, setOcupado] = useState(false), [, latir] = useState(0)
  useEffect(() => { const id = setInterval(() => latir((n) => n + 1), 30000); return () => clearInterval(id) }, [])
  if (sigue && (!c || diaDe(c.inicio) !== hoyISO())) return <p className="pro-camino">{tx('Sin más citas hoy')}</p>
  if (sigue && !t) return <p className="pro-camino">{tx('Sigue a las {0}', horaDe(c.inicio))}</p>
  if (!t || c.estado !== 'aceptada' || diaDe(c.inicio) !== hoyISO()) return null
  const ahora = Date.now(), salir = +new Date(t.salir), conClienta = c.origen !== 'manual', yaDijo = c.llegada?.tarde_min ?? 0
  const tarde = retraso(c, t, ahora), toca = ahora >= salir - 30 * MIN
  async function avisar(min) {
    setOcupado(true); vibrar(10)
    const { error } = await api.rpc('avisar_llegada', { p_cita: c.id, p_tarde: min })
    setOcupado(false)
    if (error) { setAviso(tx('No se pudo avisar. Intenta de nuevo.')); return }
    if (min) avisarRetraso(api, c.id)
    setAviso(min ? tx('Le avisamos que llegas {0} min tarde', min) : tx('Le avisamos que vas en camino')); cargar()
  }
  const avisa = conClienta && toca && tarde > yaDijo, sale = conClienta && toca && !avisa && !c.llegada && !sigue
  const corto = avisa || sale, hora = horaDe(c.inicio)   // con botón al lado, el texto cabe en una sola línea
  const dice = sigue
    ? yaDijo ? tx('Sigue {0} · llegas {1}', hora, horaDe(c.llegada.llega_en)) : avisa || !t.alcanza || ahora > salir ? <>{tx('Sigue {0}', hora)}<i> · {tx('a {0} min', t.minutos)}</i></> : tx('Sigue {0} · sal a las {1}', hora, horaDe(t.salir))
    : yaDijo ? (corto ? tx('Llegas {0}', horaDe(c.llegada.llega_en)) : tx('Le avisaste que llegas a las {0}', horaDe(c.llegada.llega_en)))
      : c.llegada ? (corto ? tx('En camino') : tx('En camino · {0} min aprox.', t.minutos))
        : !t.alcanza ? tx('Vas justa · a {0} min', t.minutos)
          : ahora > salir ? tx('Sal ya · a {0} min', t.minutos) : corto ? tx('Sal {0} · a {1} min', horaDe(t.salir), t.minutos) : tx('Sal a las {0} · {1} min de camino', horaDe(t.salir), t.minutos)
  return (
    <div className="pro-camino" role="status">
      <span>{dice}</span>
      {avisa ? <button type="button" className="boton" disabled={ocupado} onClick={() => avisar(tarde)}>{tx('Avisar: {0} min tarde', tarde)}</button>
        : sale && <button type="button" className="boton" disabled={ocupado} onClick={() => avisar(0)}>{tx('Voy en camino')}</button>}
    </div>
  )
}

// En una solicitud: solo se dice si no alcanza. Ella decide
export const noAlcanza = (t) => (t && !t.alcanza ? tx('No alcanzas: terminas a las {0} y son unos {1} min de camino.', horaDe(t.antes_fin), t.minutos) : '')
export const MEDIOS_TRASLADO = [['carro', tx('Carro')], ['moto', tx('Moto')], ['transporte', tx('Bus, metro o taxi')]]
