// Detalle de una cita y acciones del salón (usado en Agenda, Solicitudes y Clientas)
import { METODOS } from '../negocio.js'
import { useState } from 'react'
import { Modal, Estado, Ico, dinero, nombreServ, serviciosDe, fechaCorta, horaDe, diaDe, minDelDia, NIVELES, ACTIVAS, MOTIVOS_RECHAZO, motivosRechazo } from './comun.jsx'
import { avisarConfirmacion, avisarCancelacion } from '../backend.js'
import { Calificar } from './Resenas.jsx'

// ¿Puede esta colaboradora hacer todos los servicios de la cita y está libre a esa hora?
export function puedeAtender(d, e, cita) {
  if (!e.activo) return { ok: false, motivo: 'pausada' }
  const esp = e.especialidades ?? []
  const sabe = !esp.length || serviciosDe(cita).every((k) => esp.includes(k))
  const ini = new Date(cita.inicio).getTime(), fin = new Date(cita.fin ?? cita.inicio).getTime()
  const ocupada = d.citas.some((c) => c.id !== cita.id && c.profesional_id === e.id && ACTIVAS.includes(c.estado)
    && new Date(c.inicio).getTime() < fin && ini < new Date(c.fin ?? c.inicio).getTime())
  const dia = new Date(`${diaDe(cita.inicio)}T12:00:00-05:00`).getUTCDay()
  const h = e.horario?.[dia]
  const m = minDelDia(cita.inicio)
  const enHorario = !e.horario || !Object.keys(e.horario).length || (Array.isArray(h) && m >= aMinutos(h[0]) && m < aMinutos(h[1]))
  return { ok: sabe && !ocupada && enHorario, sabe, ocupada, enHorario }
}
const aMinutos = (s) => { const [a, b] = String(s).split(':').map(Number); return a * 60 + (b || 0) }

export function sugerirEstilista(d, cita) {
  const delDia = (e) => d.citas.filter((c) => c.profesional_id === e.id && diaDe(c.inicio) === diaDe(cita.inicio) && ACTIVAS.includes(c.estado)).length
  return d.equipo.filter((e) => puedeAtender(d, e, cita).ok).sort((a, b) => delDia(a) - delDia(b))[0] ?? null
}

export function historialClienta(d, cita) {
  const suyas = cita.origen === 'manual' ? d.citas.filter((c) => c.origen === 'manual' && c.clienta_nombre === cita.clienta_nombre) : d.citas.filter((c) => c.clienta_id === cita.clienta_id)
  const atendidas = suyas.filter((c) => c.estado === 'completada').length
  const noShows = suyas.filter((c) => c.estado === 'no_show').length
  const cal = d.calificaciones.filter((x) => suyas.some((c) => c.id === x.cita_id))
  const ultima = cal.sort((a, b) => b.created_at.localeCompare(a.created_at))[0]
  return { total: suyas.length, atendidas, noShows, nueva: atendidas === 0, valoracion: ultima?.nivel ?? null }
}

export default function CitaDetalle({ api, d, cita, onCerrar, recargar, setAviso, inline = false }) {
  const [cargo, setCargo] = useState('')
  const [tarde, setTarde] = useState('')
  const [pro, setPro] = useState(cita.profesional_id ?? sugerirEstilista(d, cita)?.id ?? '')
  const [rechazando, setRechazando] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [calificando, setCalificando] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const hist = historialClienta(d, cita)
  const lineas = serviciosDe(cita).map((k) => ({ k, p: d.servicios.find((s) => s.servicio_clave === k) }))
  const sug = sugerirEstilista(d, cita)
  const yaCalificada = d.calificaciones.some((x) => x.cita_id === cita.id)

  async function cambiar(cambios, ok) {
    setOcupado(true)
    const { error } = await api.from('citas').update(cambios).eq('id', cita.id)
    setOcupado(false)
    if (error) { setAviso('No se pudo guardar: ' + (error.message || 'error')); return }
    if (cambios.estado === 'aceptada') avisarConfirmacion(api, cita.id)
    if ((cambios.estado === 'cancelada' && cita.estado === 'aceptada') || (cambios.estado === 'rechazada' && cita.cambio_de_agendada)) avisarCancelacion(api, cita.id)
    setAviso(ok); await recargar(); if (!inline) onCerrar()
  }

  if (calificando) return <Calificar api={api} cita={cita} onCerrar={() => setCalificando(false)} onListo={async () => { setAviso('Calificación guardada'); await recargar(); onCerrar() }} />

  return (
    <Envoltura inline={inline} titulo={serviciosDe(cita).map(nombreServ).join(' + ')} onCerrar={onCerrar} ancho={620}>
      <div className="ficha-clienta">
        <span className="avatar">{(cita.clienta_nombre || '?')[0]}</span>
        <div>
          <b>{cita.clienta_nombre || 'Clienta'}</b>
          <small>{hist.nueva ? 'Clienta nueva' : `Recurrente · ${hist.atendidas} visitas`} · {hist.noShows} no show{hist.noShows === 1 ? '' : 's'}
            {hist.valoracion && ` · valoración ${NIVELES[hist.valoracion].cara} ${NIVELES[hist.valoracion].txt}`}</small>
        </div>
        <Estado e={cita.estado} />
      </div>
      <table className="tabla datos">
        <tbody>
          <tr><th>Fecha y hora</th><td>{fechaCorta(cita.inicio)} · {horaDe(cita.inicio)}–{horaDe(cita.fin ?? cita.inicio)}</td></tr>
          <tr><th>Lugar</th><td>{cita.modalidad === 'domicilio' ? `A domicilio · ${cita.direccion_servicio ?? ''}` : 'En salón'}</td></tr>
          <tr><th>Origen</th><td>{cita.origen === 'manual' ? 'Cita manual del salón' : 'Reservada por For Her'}</td></tr>
          {lineas.map(({ k, p }) => <tr key={k}><th>{nombreServ(k)}</th><td>{p ? `${p.duracion_min} min · ${dinero(p.precio_centavos)}` : '—'}</td></tr>)}
          {cita.estado === 'rechazada' && cita.motivo_cancelacion && <tr><th>Motivo del rechazo</th><td>{MOTIVOS_RECHAZO[cita.motivo_cancelacion]}</td></tr>}
          {cita.descuento_centavos > 0 && <tr><th>Promoción · {cita.codigo_promocion}</th><td>−{dinero(cita.descuento_centavos)}</td></tr>}
          <tr className="total"><th>Total</th><td>{dinero(cita.precio_centavos)}</td></tr>
          <tr><th>Pago</th><td>{cita.pagada ? `Pagada · ${METODOS[cita.metodo_pago] ?? cita.metodo_pago}` : cita.metodo_preferido ? `Pendiente · prefiere ${METODOS[cita.metodo_preferido]}` : 'Pendiente'}</td></tr>
          {cita.cargo_no_show_centavos != null && <tr><th>Cargo por no show</th><td>{dinero(cita.cargo_no_show_centavos)}</td></tr>}
          {cita.llego_tarde_min != null && <tr><th>Llegó tarde</th><td>{cita.llego_tarde_min} min</td></tr>}
        </tbody>
      </table>

      {ACTIVAS.includes(cita.estado) && (
        <div className="bloque">
          <b>Asignar a una colaboradora</b>
          <div className="opciones-pro">
            <label className={pro === '' ? 'sel' : ''}><input type="radio" checked={pro === ''} onChange={() => setPro('')} />Sin asignar</label>
            {d.equipo.filter((e) => e.activo).map((e) => {
              const p = puedeAtender(d, e, cita)
              return (
                <label key={e.id} className={pro === e.id ? 'sel' : ''}>
                  <input type="radio" checked={pro === e.id} onChange={() => setPro(e.id)} />
                  {e.nombre} <small>{!p.sabe ? '· no hace este servicio' : p.ocupada ? '· ocupada' : !p.enHorario ? '· fuera de horario' : '· libre'}</small>
                </label>
              )
            })}
          </div>
          {sug && <p className="nota">Sugerida: <b>{sug.nombre}</b>, porque hace el servicio y tiene el hueco libre.</p>}
        </div>
      )}

      <div className="acciones">
        {cita.estado === 'solicitada' && <>
          <button className="boton primario" disabled={ocupado} onClick={() => cambiar({ estado: 'aceptada', profesional_id: pro || null }, 'Cita aceptada')}>Aceptar{pro ? ' y asignar' : ''}</button>
          <button className="boton" disabled={ocupado} aria-expanded={rechazando} onClick={() => setRechazando(!rechazando)}>Rechazar</button>
        </>}
        {['aceptada', 'en_curso'].includes(cita.estado) && pro !== (cita.profesional_id ?? '') && (
          <button className="boton" disabled={ocupado} onClick={() => cambiar({ profesional_id: pro || null }, 'Colaboradora asignada')}>Guardar asignación</button>
        )}
        {cita.estado === 'aceptada' && <button className="boton primario" disabled={ocupado} onClick={() => cambiar({ estado: 'en_curso', profesional_id: pro || null }, cita.modalidad === 'domicilio' ? 'Marcada en camino' : 'Cita en curso')}>{cita.modalidad === 'domicilio' ? 'En camino' : 'Iniciar'}</button>}
        {['aceptada', 'en_curso'].includes(cita.estado) && <button className="boton primario" disabled={ocupado} onClick={() => cambiar({ estado: 'completada', profesional_id: pro || null }, 'Cita atendida')}>Marcar atendida</button>}
        {cita.estado === 'completada' && !yaCalificada && <button className="boton primario" onClick={() => setCalificando(true)}>Calificar a la clienta</button>}
        {cita.estado === 'aceptada' && <button className="boton texto" disabled={ocupado} onClick={() => cambiar({ estado: 'cancelada' }, 'Cita cancelada')}>Cancelar cita</button>}
      </div>

      {rechazando && cita.estado === 'solicitada' && (
        <div className="bloque">
          <b>¿Por qué la rechazas?</b>
          <div className="opciones-pro">{motivosRechazo(cita).map(([k, x]) => <label key={k} className={motivo === k ? 'sel' : ''}><input type="radio" name="motivo-rechazo" checked={motivo === k} onChange={() => setMotivo(k)} />{x}</label>)}</div>
          <p className="nota">La clienta verá este motivo y podrá buscar otra opción.</p>
          <button className="boton primario" style={{ justifySelf: 'start', alignSelf: 'start' }} disabled={ocupado || !motivo} onClick={() => cambiar({ estado: 'rechazada', motivo_cancelacion: motivo }, 'Solicitud rechazada')}>Rechazar la solicitud</button>
        </div>
      )}

      {['aceptada', 'en_curso', 'completada'].includes(cita.estado) && !cita.pagada && (
        <div className="bloque fila">
          <b>Marcar pagada</b>
          {Object.entries(METODOS).map(([k, txt]) => (
            <button key={k} className="boton chico" disabled={ocupado} onClick={() => cambiar({ pagada: true, metodo_pago: k }, 'Pago registrado')}>{txt}</button>
          ))}
        </div>
      )}

      {cita.estado === 'aceptada' && new Date(cita.inicio).getTime() < Date.now() + 30 * 60000 && (
        <div className="bloque punteado">
          <b><Ico n="alerta" size={16} /> ¿La clienta no llega?</b>
          <p className="nota">Tolerancia de 15 minutos. El no show queda en el historial de la clienta y no se califica.</p>
          <div className="fila">
            <label>Cargo acordado $<input className="corto" inputMode="decimal" value={cargo} onChange={(e) => setCargo(e.target.value)} placeholder="0" /></label>
            <button className="boton" disabled={ocupado} onClick={() => cambiar({ estado: 'no_show', cargo_no_show_centavos: cargo ? Math.round(Number(cargo) * 100) : null }, 'No show registrado')}>Marcar no show</button>
          </div>
          <div className="fila">
            <label>Llegó tarde (min)<input className="corto" inputMode="numeric" value={tarde} onChange={(e) => setTarde(e.target.value)} placeholder="20" /></label>
            <button className="boton" disabled={ocupado || !tarde} onClick={() => cambiar({ llego_tarde_min: Number(tarde), estado: 'en_curso' }, 'Llegada tarde registrada')}>Llegó tarde</button>
          </div>
        </div>
      )}
    </Envoltura>
  )
}

function Envoltura({ inline, titulo, onCerrar, ancho, children }) {
  if (!inline) return <Modal titulo={titulo} onCerrar={onCerrar} ancho={ancho}>{children}</Modal>
  return <div className="tarjeta detalle-inline"><h2>{titulo}</h2>{children}</div>
}
