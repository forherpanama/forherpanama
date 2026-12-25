// Aviso para la dueña cuando For Her suspende su negocio
import { useEffect, useState } from 'react'
import { tx } from '../idiomaPro.js'

export function Suspendido({ api, salon }) {
  const [motivo, setMotivo] = useState('')
  useEffect(() => { if (salon.verificado === false) api.from('negocios_suspendidos').select('*').eq('salon_id', salon.id).maybeSingle().then(({ data }) => setMotivo(data?.motivo ?? '')) }, [api, salon.id, salon.verificado])
  if (salon.verificado !== false) return null
  if (salon.alta === 'en_revision') return salon.tipo === 'independiente' ? null : <div className="aviso-suspendido" role="status"><b>{tx('For Her está revisando tu salón')}</b><p>{tx('Todavía no apareces en la app. Te avisamos por correo al publicarlo. Mientras tanto, agrega fotos, equipo y precios.')}</p></div>
  return <div className="aviso-suspendido" role="status"><b>{tx('Tu negocio está suspendido')}</b><p>{motivo && tx('Motivo: {0}. ', motivo).replace('.. ', '. ')}{tx('No apareces en la app ni recibes reservas nuevas. Tus citas confirmadas siguen en pie. Escríbenos a ')}<a href="mailto:info@forherpanama.com">info@forherpanama.com</a>.</p></div>
}
