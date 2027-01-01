// Celular de la clienta con enlace a WhatsApp. La base lo entrega solo a la dueña del negocio y mientras la cita está aceptada o en curso.
import { useEffect, useState } from 'react'
import { paraWhatsApp } from './eventos.js'
import { tx } from './idiomaPro.js'

export function ContactoClienta({ api, cita }) {
  const [celular, setCelular] = useState('')
  const toca = cita.origen !== 'manual' && ['aceptada', 'en_curso'].includes(cita.estado)
  useEffect(() => {
    setCelular('')
    if (!toca) return
    let vivo = true
    api.rpc('celular_de_cita', { p_cita: cita.id }).then(({ data }) => { if (vivo && data) setCelular(data) })
    return () => { vivo = false }
  }, [api, cita.id, toca])
  if (!toca || !celular) return null
  return <a className="boton contacto-clienta" href={`https://wa.me/${paraWhatsApp(celular)}`} target="_blank" rel="noreferrer" aria-label={tx('Escribir a la clienta por WhatsApp: {0}', celular)}>WhatsApp {celular}</a>
}
