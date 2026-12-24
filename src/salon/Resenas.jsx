// Califica a tus clientas (interno, 3 niveles) y responde las reseñas que recibes
import { useState } from 'react'
import { Kpi, Modal, Estado, Estrellas, nombresCita, horaDe, diaDe, fechaCorta, hoyISO, inicioMes, ETIQUETAS_INTERNAS } from './comun.jsx'
import { ChipsTema, ResumenTemas } from '../temas.jsx'
import { ComentarioOpcional, EstrellasTocar, PALABRAS_CLIENTA, PedirRevision, guardarCalificacion } from '../Calificacion.jsx'

export function Calificar({ api, cita, onCerrar, onListo }) {
  const [estrellas, setEstrellas] = useState(0)
  const [revisar, setRevisar] = useState(false)
  const [etq, setEtq] = useState(cita.llego_tarde_min ? ['Llegó tarde'] : [])
  const [nota, setNota] = useState('')
  const [error, setError] = useState('')
  async function guardar() {
    const e = await guardarCalificacion(api, cita, { estrellas, etiquetas: etq, nota, revisar })
    if (e) { setError('No se pudo guardar: ' + (e.message ?? '')); return }
    onListo()
  }
  return (
    <Modal titulo={`Calificar a ${cita.clienta_nombre || 'la clienta'}`} onCerrar={onCerrar}>
      <p className="nota">{nombresCita(cita)} · {fechaCorta(cita.inicio)} {horaDe(cita.inicio)}</p>
      <EstrellasTocar valor={estrellas} onCambio={setEstrellas} nombre="Cómo fue la clienta" palabras={PALABRAS_CLIENTA} />
      {estrellas > 0 && <><div className="chips">{ETIQUETAS_INTERNAS.map((t) => { const on = etq.includes(t); return <button key={t} className={`chip ${on ? 'sel' : ''}`} aria-pressed={on} onClick={() => setEtq(on ? etq.filter((x) => x !== t) : [...etq, t])}>{t}</button> })}</div>
      <ComentarioOpcional valor={nota} onCambio={setNota} abrir="Agregar un comentario" ph="Qué debe recordar tu salón (opcional)" />
      {estrellas <= 2 && <PedirRevision valor={revisar} onCambio={setRevisar} texto="Quiero que For Her lo revise" />}</>}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="acciones"><button className="boton primario" disabled={!estrellas} onClick={guardar}>Guardar</button><button className="boton" onClick={onCerrar}>Calificar después</button></div>
      <p className="nota">Es interna: la clienta no la ve en la app, pero puede pedirla. For Her la usa, junto a la de otros salones, para pedir anticipo a clientas con varios no shows o atrasos.</p>
    </Modal>
  )
}

export default function Resenas({ api, d, recargar, setAviso }) {
  const [dia, setDia] = useState(hoyISO())
  const [calificar, setCalificar] = useState(null)
  const [resp, setResp] = useState({})
  const [reportadas, setReportadas] = useState([])
  async function reportar(r) {
    if (!window.confirm('¿Reportar esta reseña? For Her la revisa. Una mala calificación por sí sola no es motivo para quitarla.')) return
    const { error } = await api.from('reportes').insert({ tipo: 'resena', cita_id: r.cita_id, detalle: 'El negocio pide revisar esta reseña.' })
    if (error) { setAviso('No se pudo reportar'); return }
    setReportadas((xs) => [...xs, r.id]); setAviso('Reseña reportada. Te respondemos por correo.')
  }
  const calificadas = new Set(d.calificaciones.map((c) => c.cita_id))
  const porCalificar = d.citas.filter((c) => c.estado === 'completada' && !calificadas.has(c.id))
  const delDia = d.citas.filter((c) => diaDe(c.inicio) === dia && ['completada', 'no_show', 'en_curso', 'aceptada'].includes(c.estado)).sort((a, b) => a.inicio.localeCompare(b.inicio))
  const mes = d.resenas.filter((r) => r.created_at.slice(0, 7) === inicioMes(0))
  const prom = d.resenas.length ? d.resenas.reduce((n, r) => n + r.estrellas, 0) / d.resenas.length : null
  const proDe = (c) => d.equipo.find((e) => e.id === c.profesional_id)?.nombre ?? '—'

  async function responder(r) {
    const { error } = await api.from('resenas').update({ respuesta_salon: resp[r.id] }).eq('id', r.id)
    if (error) { setAviso('No se pudo responder'); return }
    setAviso('Respuesta publicada'); recargar()
  }

  return (
    <section className="vista">
      <header className="vista-cab">
        <div><h1>Califica a tus clientas y responde reseñas</h1><p className="nota">Ellas te califican en público; lo que tú pones es interno.</p></div>
        <div className="herramientas"><input type="date" value={dia} onChange={(e) => e.target.value && setDia(e.target.value)} aria-label="Día" /></div>
      </header>
      <div className="kpis">
        <Kpi valor={prom ? prom.toFixed(1) : '—'} txt="Promedio del salón (sobre 5)" />
        <Kpi valor={mes.length} txt="Reseñas este mes" />
        <Kpi valor={d.resenas.filter((r) => !r.respuesta_salon).length} txt="Sin responder" />
        <Kpi valor={porCalificar.length} txt="Citas por calificar" />
      </div>
      <div className="tarjeta">
        <h2>Citas del {dia === hoyISO() ? 'día de hoy' : fechaCorta(`${dia}T12:00:00-05:00`)}</h2>
        <table className="tabla">
          <thead><tr><th>Hora</th><th>Clienta</th><th>Servicio</th><th>Estilista</th><th>Estado</th><th>Cómo fue la clienta</th><th>Etiquetas internas</th></tr></thead>
          <tbody>
            {delDia.map((c) => { const cal = d.calificaciones.find((x) => x.cita_id === c.id); return (
              <tr key={c.id}>
                <td>{horaDe(c.inicio)}</td><td>{c.clienta_nombre || 'Clienta'}</td><td>{nombresCita(c)}</td><td>{proDe(c)}</td>
                <td><Estado e={c.estado} />{c.llego_tarde_min ? <small> · tarde {c.llego_tarde_min} min</small> : null}</td>
                <td>{c.estado === 'no_show' ? 'No aplica' : cal ? <Estrellas v={cal.estrellas} /> : c.estado === 'completada' ? <button className="boton chico primario" onClick={() => setCalificar(c)}>Calificar</button> : <small className="nota">Al terminar</small>}</td>
                <td>{c.estado === 'no_show' ? (c.cargo_no_show_centavos != null ? 'Cargo por no show aplicado' : 'No show registrado') : cal?.etiquetas.join(' · ') || '—'}</td>
              </tr>) })}
            {!delDia.length && <tr><td colSpan={7} className="nota">No hay citas atendidas ese día.</td></tr>}
          </tbody>
        </table>
        {porCalificar.length > 0 && <p className="nota">Pendientes de otros días: {porCalificar.slice(0, 5).map((c) => <button key={c.id} className="enlace" onClick={() => setCalificar(c)}>{c.clienta_nombre || 'Clienta'} ({fechaCorta(c.inicio)})</button>)}</p>}
        <p className="nota">Se califican las citas atendidas, también las que llegaron tarde. El no show se registra solo y no se califica.</p>
      </div>
      <div className="tarjeta">
        <h2>Reseñas que recibiste</h2>
        <ResumenTemas resenas={d.resenas} />
        <ul className="lista-resenas">
          {d.resenas.map((r) => { const c = d.citas.find((x) => x.id === r.cita_id); return (
            <li key={r.id}>
              <div className="fila-entre"><span><Estrellas v={r.estrellas} /> <b>{r.autora_nombre || 'Clienta'}</b>{c && <small> · {nombresCita(c)} · {proDe(c)}</small>}</span><small className="nota">{fechaCorta(r.created_at)}</small></div>
              <ChipsTema etiquetas={r.etiquetas} />
              {r.comentario && <p>«{r.comentario}»</p>}
              {!reportadas.includes(r.id) && <button type="button" className="cal-comentar" onClick={() => reportar(r)}>Reportar esta reseña</button>}
              {r.respuesta_salon ? <p className="respuesta"><b>Tu respuesta:</b> {r.respuesta_salon}</p> : (
                <div className="fila"><input value={resp[r.id] ?? ''} onChange={(e) => setResp({ ...resp, [r.id]: e.target.value })} placeholder="Gracias por tu visita…" /><button className="boton chico primario" disabled={!resp[r.id]} onClick={() => responder(r)}>Responder</button></div>
              )}
            </li>) })}
          {!d.resenas.length && <li className="nota">Todavía no tienes reseñas.</li>}
        </ul>
      </div>
      {calificar && <Calificar api={api} cita={calificar} onCerrar={() => setCalificar(null)} onListo={async () => { setCalificar(null); setAviso('Calificación guardada'); await recargar() }} />}
    </section>
  )
}
