// Lo único que un negocio registra sobre una clienta: un problema grave, que llega a For Her, y una nota de servicio para atenderla mejor.
import { useState } from 'react'
import './calificacion.css'
import { tx } from './idiomaPro.js'

const MOTIVOS = [['pago', 'No me pagó'], ['clienta', 'Me faltó el respeto'], ['seguridad', 'Me sentí insegura'], ['otro', 'Otro problema']]

// El tipo ordena la bandeja de For Her: lo de seguridad va primero. La clienta no recibe ningún aviso
export function FormReporte({ api, cita, clase = 'pro-motivos', onListo, onVolver }) {
  const [motivo, setMotivo] = useState(''), [detalle, setDetalle] = useState(''), [ocupado, setOcupado] = useState(false), [error, setError] = useState('')
  const falta = !motivo || (motivo === 'otro' && detalle.trim().length < 5)
  async function enviar(e) {
    e.preventDefault(); if (falta || ocupado) return
    setOcupado(true); const { error: x } = await api.from('reportes').insert({ tipo: motivo === 'otro' ? 'clienta' : motivo, cita_id: cita.id, detalle: [MOTIVOS.find(([k]) => k === motivo)[1], detalle.trim()].filter(Boolean).join('. ') }); setOcupado(false)
    if (x) { setError(x.code === 'P0001' ? x.message : tx('No se pudo enviar. Intenta de nuevo.')); return }
    onListo(tx('Reporte enviado a For Her. Te respondemos por correo.'))
  }
  return (
    <form className="reporte" onSubmit={enviar}>
      <fieldset className={clase}><legend>{tx('¿Qué pasó?')}</legend>
        {MOTIVOS.map(([k, x]) => <label key={k} className={motivo === k ? 'sel' : ''}><input type="radio" name="motivo-reporte" checked={motivo === k} onChange={() => setMotivo(k)} />{tx(x)}</label>)}
      </fieldset>
      {motivo === 'seguridad' && <p className="reporte-911" role="status">{tx('Si estás en peligro, sal del lugar y llama al ')}<a href="tel:911">911</a>.</p>}
      {motivo && <textarea className="cal-texto" rows={3} maxLength={800} value={detalle} aria-label={tx('Cuéntanos qué pasó')} placeholder={motivo === 'otro' ? tx('Cuéntanos qué pasó') : tx('Cuéntanos qué pasó (opcional)')} onChange={(e) => setDetalle(e.target.value)} />}
      <p className="nota">{tx('Lo revisa una persona de For Her. La clienta no recibe ningún aviso.')}</p>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="boton primario grande" disabled={falta || ocupado}>{tx('Enviar a For Her')}</button>
      <button type="button" className="boton grande" onClick={onVolver}>{tx('Volver')}</button>
    </form>
  )
}

export const BotonReportar = ({ onClick }) => <button type="button" className="reportar" onClick={onClick}>{tx('Reportar un problema')}</button>

// Una sola nota por clienta y negocio: sirve para atenderla mejor, no para evaluarla
export function NotaServicio({ api, salonId, clientaId, nota = '', onGuardada }) {
  const [abierta, setAbierta] = useState(false), [texto, setTexto] = useState(nota), [ocupado, setOcupado] = useState(false)
  async function guardar() {
    const x = texto.trim(); setOcupado(true)
    const { error } = x ? await api.from('notas_clienta').upsert({ salon_id: salonId, clienta_id: clientaId, nota: x }, { onConflict: 'salon_id,clienta_id' }) : await api.from('notas_clienta').delete().eq('salon_id', salonId).eq('clienta_id', clientaId)
    setOcupado(false); if (!error) setAbierta(false); onGuardada(error ? tx('No se pudo guardar la nota') : x ? tx('Nota guardada') : tx('Nota borrada'), !error)
  }
  if (!abierta) return nota
    ? <p className="nota-servicio"><b>{tx('Nota de servicio')}</b><span>{nota}</span><button type="button" className="cal-comentar" onClick={() => { setTexto(nota); setAbierta(true) }}>{tx('Editar')}</button></p>
    : <button type="button" className="cal-comentar" onClick={() => { setTexto(''); setAbierta(true) }}>{tx('Agregar nota de servicio')}</button>
  return (
    <div className="nota-servicio">
      <b>{tx('Nota de servicio')}</b>
      <textarea className="cal-texto" rows={2} maxLength={300} autoFocus value={texto} aria-label={tx('Nota de servicio')} placeholder={tx('Ej.: prefiere tonos nude y uñas cortas')} onChange={(e) => setTexto(e.target.value)} />
      <small>{tx('Solo lo que ayude a atenderla mejor. Ella puede pedir verla.')}</small>
      <span className="nota-botones"><button type="button" className="boton chico primario" disabled={ocupado || texto.trim() === nota} onClick={guardar}>{tx('Guardar')}</button><button type="button" className="boton chico" onClick={() => setAbierta(false)}>{tx('Cancelar')}</button></span>
    </div>
  )
}
