// Calificar en un toque: cinco estrellas, un comentario que solo aparece si lo pides y, si fue mal, la opción de que For Her lo revise.
import { useState } from 'react'
import { vibrar } from './movimiento.jsx'
import './calificacion.css'

const D = 'M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3.1-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9z'

// Tocar otra vez la misma estrella la quita: 0 es «sin calificar»
export function EstrellasTocar({ valor, onCambio, nombre, palabras, disabled }) {
  return (
    <div className="cal-fila">
      <div className="cal-estrellas" role="radiogroup" aria-label={nombre}>
        {[1, 2, 3, 4, 5].map((i) => (
          <button key={i} type="button" role="radio" disabled={disabled} aria-checked={valor === i} aria-label={`${i}`} title={palabras?.[i - 1]} className={i <= valor ? 'on' : ''} onClick={() => { vibrar(i * 4); onCambio(valor === i ? 0 : i) }}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={D} /></svg>
          </button>))}
      </div>
      {palabras && <span className="cal-palabra" aria-live="polite">{valor ? palabras[valor - 1] : ''}</span>}
    </div>
  )
}

export function ComentarioOpcional({ valor, onCambio, abrir, ph }) {
  const [on, setOn] = useState(!!valor)
  if (!on) return <button type="button" className="cal-comentar" onClick={() => setOn(true)}>{abrir}</button>
  return <textarea className="cal-texto" rows={2} maxLength={500} autoFocus value={valor} placeholder={ph} aria-label={ph} onChange={(e) => onCambio(e.target.value)} />
}

export const PedirRevision = ({ valor, onCambio, texto }) => <label className="cal-revisar"><input type="checkbox" checked={valor} onChange={(e) => onCambio(e.target.checked)} />{texto}</label>

export const PALABRAS_CLIENTA = ['Muy difícil', 'Difícil', 'Normal', 'Buena', 'Excelente']

// La calificación que un negocio da a su clienta. Devuelve el error, si lo hubo
export async function guardarCalificacion(api, cita, { estrellas, nota = '', etiquetas = [], revisar = false }) {
  const { error } = await api.from('calificaciones_clienta').upsert({ cita_id: cita.id, salon_id: cita.salon_id, clienta_id: cita.clienta_id, estrellas, nivel: estrellas >= 4 ? 'excelente' : estrellas === 3 ? 'normal' : 'dificil', etiquetas, nota: nota.trim() }, { onConflict: 'cita_id' })
  if (!error && revisar && estrellas <= 2) await api.from('reportes').insert({ tipo: 'clienta', cita_id: cita.id, detalle: nota.trim() || `Calificó con ${estrellas} de 5 y pidió que For Her lo revise.` })
  return error
}
