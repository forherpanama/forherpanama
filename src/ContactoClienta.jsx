// Celular de la clienta y su botón de WhatsApp. La base lo entrega solo a la dueña del negocio y mientras la cita está aceptada o en curso.
import { useEffect, useState } from 'react'
import { GlifoWhatsApp } from './BotonContacto.jsx'
import { paraWhatsApp } from './eventos.js'
import { tx } from './idiomaPro.js'

// { celular, lugar }: «lugar» es Casa u Oficina, si la cita a domicilio va a una dirección guardada por la clienta
export function useContacto(api, cita) {
  const [dato, setDato] = useState({})
  const id = cita?.id, toca = !!cita && cita.origen !== 'manual' && ['aceptada', 'en_curso'].includes(cita.estado), aCasa = cita?.modalidad === 'domicilio'
  useEffect(() => {
    if (!toca) return
    let vivo = true
    Promise.all([api.rpc('celular_de_cita', { p_cita: id }), aCasa && api.rpc('lugar_de_cita', { p_cita: id })])
      .then(([c, l]) => { if (vivo) setDato({ id, celular: c.data, lugar: l?.data }) })
    return () => { vivo = false }
  }, [api, id, toca, aCasa])
  return toca && dato.id === id ? dato : {}
}

export function ContactoClienta({ celular }) {
  if (!celular) return null
  return <a className="contacto-clienta" href={`https://wa.me/${paraWhatsApp(celular)}`} target="_blank" rel="noreferrer" aria-label={tx('Escribir a la clienta por WhatsApp: {0}', celular)}><svg viewBox="0 0 24 24" aria-hidden="true"><GlifoWhatsApp /></svg></a>
}
