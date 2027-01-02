// Celular de la clienta y su botón de WhatsApp. La base lo entrega solo a la dueña del negocio y mientras la cita está aceptada o en curso.
import { useEffect, useState } from 'react'
import { GlifoWhatsApp } from './BotonesContacto.jsx'
import { paraWhatsApp } from './eventos.js'
import { tx } from './idiomaPro.js'

export function useCelular(api, cita) {
  const [dato, setDato] = useState({})
  const id = cita?.id, toca = !!cita && cita.origen !== 'manual' && ['aceptada', 'en_curso'].includes(cita.estado)
  useEffect(() => {
    if (!toca) return
    let vivo = true
    api.rpc('celular_de_cita', { p_cita: id }).then(({ data }) => { if (vivo) setDato({ id, celular: data }) })
    return () => { vivo = false }
  }, [api, id, toca])
  return toca && dato.id === id ? dato.celular : null
}

// «clase»: el cuadro blanco de siempre o, en la tarjeta de Inicio, el pequeño que va junto a «Cómo llegar»
export function ContactoClienta({ celular, clase = 'contacto-clienta' }) {
  if (!celular) return null
  return <a className={clase} href={`https://wa.me/${paraWhatsApp(celular)}`} target="_blank" rel="noreferrer" aria-label={tx('Escribir a la clienta por WhatsApp: {0}', celular)}><svg viewBox="0 0 24 24" aria-hidden="true"><GlifoWhatsApp /></svg></a>
}
