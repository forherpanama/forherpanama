// Encuesta NPS sobre la plataforma: aviso arriba del panel, no bloquea la agenda
import { useState } from 'react'
import { Modal } from './comun.jsx'
import { tx } from '../idiomaPro.js'

const MOTIVOS = ['Más clientas', 'Agenda y control', 'Pagos', 'Comisiones y planes', 'Soporte', 'Otro']
const periodo = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Panama' }).slice(0, 7)

const MINIMO = 3   // citas de For Her ya atendidas antes de pedir opinión: un salón recién activado aún no puede opinar

export default function Nps({ api, salon, votos, citas, onListo }) {
  const yaVoto = votos.some((v) => v.periodo === periodo())
  const [luego, setLuego] = useState(() => sessionStorage.getItem('fh-nps') === periodo())
  const [abierto, setAbierto] = useState(false)
  const [nota, setNota] = useState(null)
  const [motivo, setMotivo] = useState('')
  const [gracias, setGracias] = useState(false)
  const sinUso = citas.filter((c) => c.estado === 'completada' && c.origen !== 'manual').length < MINIMO
  if ((sinUso || yaVoto || luego) && !gracias) return null

  async function enviar() {
    const { error } = await api.from('nps').insert({ salon_id: salon.id, nota, motivo })
    if (!error) { setGracias(true); onListo() }
  }
  if (gracias) return (
    <Modal titulo={tx('¡Gracias por tu opinión!')} onCerrar={() => setGracias(false)}>
      <p>{tx('La usamos para mejorar For Her para ti y tus clientas.')}</p>
      <div className="acciones"><button className="boton primario" onClick={() => setGracias(false)}>{tx('Volver al panel')}</button></div>
    </Modal>
  )
  return (
    <>
      <div className="aviso-nps" role="region" aria-label={tx('Encuesta')}>
        <span><b>{tx('Tu opinión sobre For Her')}</b>{tx(' · Es una encuesta corta sobre la plataforma, no sobre tus clientas.')}</span>
        <button className="boton chico primario" onClick={() => setAbierto(true)}>{tx('Responder (1 minuto)')}</button>
        <button className="boton chico texto" onClick={() => { sessionStorage.setItem('fh-nps', periodo()); setLuego(true) }}>{tx('Más tarde')}</button>
      </div>
      {abierto && (
        <Modal titulo={tx('¿Qué tan probable es que recomiendes For Her?')} onCerrar={() => setAbierto(false)}>
          <p>{tx('Del 0 al 10, ¿qué tan probable es que recomiendes For Her a otro salón o profesional?')}</p>
          <div className="escala" role="radiogroup">{[...Array(11).keys()].map((n) => <button key={n} role="radio" aria-checked={nota === n} className={nota === n ? 'sel' : ''} onClick={() => setNota(n)}>{n}</button>)}</div>
          <div className="fila-entre nota"><span>{tx('0 · Nada probable')}</span><span>{tx('10 · Muy probable')}</span></div>
          <p><b>{tx('¿Cuál es el motivo principal de tu nota?')}</b></p>
          <div className="chips">{MOTIVOS.map((m) => <button key={m} className={`chip ${motivo === m ? 'sel' : ''}`} onClick={() => setMotivo(m)}>{tx(m)}</button>)}</div>
          <div className="acciones"><button className="boton primario" disabled={nota == null} onClick={enviar}>{tx('Enviar')}</button></div>
        </Modal>
      )}
    </>
  )
}
