// Encuesta NPS sobre la plataforma: aviso arriba del panel, no bloquea la agenda
import { useState } from 'react'
import { Modal } from './comun.jsx'

const MOTIVOS = ['Más clientas', 'Agenda y control', 'Pagos', 'Comisiones y planes', 'Soporte', 'Otro']
const periodo = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Panama' }).slice(0, 7)

export default function Nps({ api, salon, votos, onListo }) {
  const yaVoto = votos.some((v) => v.periodo === periodo())
  const [luego, setLuego] = useState(() => sessionStorage.getItem('fh-nps') === periodo())
  const [abierto, setAbierto] = useState(false)
  const [nota, setNota] = useState(null)
  const [motivo, setMotivo] = useState('')
  const [gracias, setGracias] = useState(false)
  if ((yaVoto || luego) && !gracias) return null

  async function enviar() {
    const { error } = await api.from('nps').insert({ salon_id: salon.id, nota, motivo })
    if (!error) { setGracias(true); onListo() }
  }
  if (gracias) return (
    <Modal titulo="¡Gracias por tu opinión!" onCerrar={() => setGracias(false)}>
      <p>La usamos para mejorar For Her para ti y tus clientas.</p>
      <div className="acciones"><button className="boton primario" onClick={() => setGracias(false)}>Volver al panel</button></div>
    </Modal>
  )
  return (
    <>
      <div className="aviso-nps" role="region" aria-label="Encuesta">
        <span><b>Tu opinión sobre For Her</b> · Es una encuesta corta sobre la plataforma, no sobre tus clientas.</span>
        <button className="boton chico primario" onClick={() => setAbierto(true)}>Responder (1 minuto)</button>
        <button className="boton chico texto" onClick={() => { sessionStorage.setItem('fh-nps', periodo()); setLuego(true) }}>Más tarde</button>
      </div>
      {abierto && (
        <Modal titulo="¿Qué tan probable es que recomiendes For Her?" onCerrar={() => setAbierto(false)}>
          <p>Del 0 al 10, ¿qué tan probable es que recomiendes For Her a otro salón o profesional?</p>
          <div className="escala" role="radiogroup">{[...Array(11).keys()].map((n) => <button key={n} role="radio" aria-checked={nota === n} className={nota === n ? 'sel' : ''} onClick={() => setNota(n)}>{n}</button>)}</div>
          <div className="fila-entre nota"><span>0 · Nada probable</span><span>10 · Muy probable</span></div>
          <p><b>¿Cuál es el motivo principal de tu nota?</b></p>
          <div className="chips">{MOTIVOS.map((m) => <button key={m} className={`chip ${motivo === m ? 'sel' : ''}`} onClick={() => setMotivo(m)}>{m}</button>)}</div>
          <div className="acciones"><button className="boton primario" disabled={nota == null} onClick={enviar}>Enviar</button></div>
        </Modal>
      )}
    </>
  )
}
