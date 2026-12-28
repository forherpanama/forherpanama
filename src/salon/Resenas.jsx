// Lo que dicen las clientas: resumen por tema y respuesta a cada reseña
import { useState } from 'react'
import { Kpi, Estrellas, nombresCita, fechaCorta, inicioMes } from './comun.jsx'
import { ChipsTema, ResumenTemas } from '../temas.jsx'
import { tx } from '../idiomaPro.js'

export default function Resenas({ api, d, recargar, setAviso }) {
  const [resp, setResp] = useState({})
  const [reportadas, setReportadas] = useState([])
  async function reportar(r) {
    if (!window.confirm(tx('¿Reportar esta reseña? For Her la revisa. Una mala calificación por sí sola no es motivo para quitarla.'))) return
    const { error } = await api.from('reportes').insert({ tipo: 'resena', cita_id: r.cita_id, detalle: 'El negocio pide revisar esta reseña.' })
    if (error) { setAviso(tx('No se pudo reportar')); return }
    setReportadas((xs) => [...xs, r.id]); setAviso(tx('Reseña reportada. Te respondemos por correo.'))
  }
  const mes = d.resenas.filter((r) => r.created_at.slice(0, 7) === inicioMes(0))
  const prom = d.resenas.length ? d.resenas.reduce((n, r) => n + r.estrellas, 0) / d.resenas.length : null
  const proDe = (c) => d.equipo.find((e) => e.id === c.profesional_id)?.nombre ?? '—'

  async function responder(r) {
    const { error } = await api.from('resenas').update({ respuesta_salon: resp[r.id] }).eq('id', r.id)
    if (error) { setAviso(tx('No se pudo responder')); return }
    setAviso(tx('Respuesta publicada')); recargar()
  }

  return (
    <section className="vista">
      <header className="vista-cab">
        <div><h1>{tx('Reseñas')}</h1><p className="nota">{tx('Lo que dicen tus clientas después de cada cita. Responde siempre: lo leen las próximas.')}</p></div>
      </header>
      <div className="kpis">
        <Kpi valor={prom ? prom.toFixed(1) : '—'} txt={tx('Promedio del salón (sobre 5)')} />
        <Kpi valor={mes.length} txt={tx('Reseñas este mes')} />
        <Kpi valor={d.resenas.filter((r) => !r.respuesta_salon).length} txt={tx('Sin responder')} />
      </div>
      <div className="tarjeta">
        <h2>{tx('Reseñas que recibiste')}</h2>
        <ResumenTemas resenas={d.resenas} />
        <ul className="lista-resenas">
          {d.resenas.map((r) => { const c = d.citas.find((x) => x.id === r.cita_id); return (
            <li key={r.id}>
              <div className="fila-entre"><span><Estrellas v={r.estrellas} /> <b>{r.autora_nombre || tx('Clienta')}</b>{c && <small> · {nombresCita(c)} · {proDe(c)}</small>}</span><small className="nota">{fechaCorta(r.created_at)}</small></div>
              <ChipsTema etiquetas={r.etiquetas} />
              {r.comentario && <p>«{r.comentario}»</p>}
              {!reportadas.includes(r.id) && <button type="button" className="cal-comentar" onClick={() => reportar(r)}>{tx('Reportar esta reseña')}</button>}
              {r.respuesta_salon ? <p className="respuesta"><b>{tx('Tu respuesta:')}</b> {r.respuesta_salon}</p> : (
                <div className="fila"><input value={resp[r.id] ?? ''} maxLength={800} onChange={(e) => setResp({ ...resp, [r.id]: e.target.value })} placeholder={tx('Gracias por tu visita…')} /><button className="boton chico primario" disabled={!resp[r.id]} onClick={() => responder(r)}>{tx('Responder')}</button></div>
              )}
            </li>) })}
          {!d.resenas.length && <li className="nota">{tx('Todavía no tienes reseñas.')}</li>}
        </ul>
      </div>
    </section>
  )
}
