// Aviso para la dueña cuando For Her suspende su negocio
import { useEffect, useState } from 'react'
import { tx } from '../idiomaPro.js'
import { useDocumentos } from '../Documentos.jsx'

export function Suspendido({ api, salon }) {
  const [motivo, setMotivo] = useState('')
  useEffect(() => { if (salon.verificado === false) api.from('negocios_suspendidos').select('*').eq('salon_id', salon.id).maybeSingle().then(({ data }) => setMotivo(data?.motivo ?? '')) }, [api, salon.id, salon.verificado])
  const { filas, faltan } = useDocumentos(api, salon)
  const entregar = filas && faltan.length > 0 && !salon.es_demo && salon.tipo === 'salon'
  if (salon.verificado !== false) return entregar ? <div className="aviso-suspendido" role="status"><b>{tx('Completa tu verificación')}</b><p>{tx('Tu salón sigue activo. Nos faltan documentos tuyos.')} <a href="#ajustes">{tx('Entregar documentos')}</a></p></div> : null
  if (entregar && salon.alta === 'en_revision') return <div className="aviso-suspendido" role="status"><b>{tx('Entrega tus documentos para activar tu salón')}</b><p>{tx('Todavía no apareces en la app. For Her los revisa y activa tu cuenta.')} <a href="#ajustes">{tx('Entregar documentos')}</a></p></div>
  if (salon.alta === 'en_revision') return salon.tipo === 'independiente' ? null : <div className="aviso-suspendido" role="status"><b>{tx('For Her está revisando tu salón')}</b><p>{tx('Todavía no apareces en la app. Te avisamos por correo al publicarlo. Mientras tanto, agrega fotos, equipo y precios.')}</p></div>
  return <div className="aviso-suspendido" role="status"><b>{tx('Tu negocio está suspendido')}</b><p>{motivo && tx('Motivo: {0}. ', motivo).replace('.. ', '. ')}{tx('No apareces en la app ni recibes reservas nuevas. Tus citas confirmadas siguen en pie. Escríbenos a ')}<a href="mailto:info@forherpanama.com">info@forherpanama.com</a>.</p></div>
}
