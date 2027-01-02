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
  const dice = yaDijo ? tx('Le avisaste que llegas a las {0}', horaDe(c.llegada.llega_en)) : c.llegada ? tx('En camino · {0} min aprox.', t.minutos)
    : !t.alcanza ? tx('Vas justa: son unos {0} min de camino', t.minutos)
      : ahora > salir ? tx('Sal ya · {0} min de camino', t.minutos) : tx('Sal a las {0} · {1} min de camino', horaDe(t.salir), t.minutos)
  return (
    <div className="pro-camino" role="status">
      <span>{sigue && <b>{tx('Sigue a las {0}', horaDe(c.inicio))}</b>}{dice}</span>
      {conClienta && toca && (tarde > yaDijo ? <button type="button" className="boton" disabled={ocupado} onClick={() => avisar(tarde)}>{tx('Avisar: {0} min tarde', tarde)}</button>
        : !c.llegada && !sigue && <button type="button" className="boton" disabled={ocupado} onClick={() => avisar(0)}>{tx('Voy en camino')}</button>)}
    </div>
  )
}

// En una solicitud: solo se dice si no alcanza. Ella decide
export const noAlcanza = (t) => (t && !t.alcanza ? tx('No alcanzas: terminas a las {0} y son unos {1} min de camino.', horaDe(t.antes_fin), t.minutos) : '')
export const MEDIOS_TRASLADO = [['carro', tx('Carro')], ['moto', tx('Moto')], ['transporte', tx('Bus, metro o taxi')]]
