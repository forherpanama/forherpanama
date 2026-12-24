// Detalle de una cita y acciones del salón (usado en Agenda, Solicitudes y Clientas)
import { METODOS } from '../negocio.js'
import { useState } from 'react'
import { Modal, Estado, Ico, dinero, nombreServ, serviciosDe, fechaCorta, horaDe, diaDe, minDelDia, ACTIVAS, MOTIVOS_RECHAZO, motivosRechazo } from './comun.jsx'
import { avisarConfirmacion, avisarCancelacion } from '../backend.js'
import { DEMO } from '../demo.js'
import { BotonReportar, FormReporte, NotaServicio } from '../Reporte.jsx'

// Quién hace un servicio: las marcadas en el servicio; si no hay, las que lo tienen en su ficha; una ficha vacía hace de todo
export function hace(d, e, clave) {
  if (!e.activo || e.rol === 'recepcion') return false
  const marcadas = d.servicios.find((s) => s.servicio_clave === clave)?.profesionales ?? []
  const esp = e.especialidades ?? []
  return marcadas.length ? marcadas.includes(e.id) : !esp.length || esp.includes(clave)
}
// Reparto de la cita: qué servicio, a qué hora y con quién. Lo calcula la base de datos; en la demostración sale de la cita.
export function tareasDe(d, cita) {
  const mias = (d.tareas ?? []).filter((t) => t.cita_id === cita.id)
  if (mias.length) return mias
  let ini = new Date(cita.inicio).getTime()
  return serviciosDe(cita).map((k, i) => {
    const s = d.servicios.find((x) => x.servicio_clave === k), fin = ini + ((s?.duracion_min ?? 30) + (s?.preparacion_min ?? 0)) * 60000
    const t = { cita_id: cita.id, servicio_clave: k, orden: i + 1, equipo_id: cita.profesional_id ?? null, inicio: new Date(ini).toISOString(), fin: new Date(fin).toISOString() }
    ini = fin; return t
  })
}
// ¿Está libre a esa hora, dentro de su horario?
function libre(d, e, t) {
  const ini = new Date(t.inicio).getTime(), fin = new Date(t.fin).getTime()
  const ocupada = d.citas.some((c) => c.id !== t.cita_id && ACTIVAS.includes(c.estado) && tareasDe(d, c).some((x) => x.equipo_id === e.id && new Date(x.inicio).getTime() < fin && ini < new Date(x.fin).getTime()))
  const dia = new Date(`${diaDe(t.inicio)}T12:00:00-05:00`).getUTCDay(), h = e.horario?.[dia], m = minDelDia(t.inicio)
  const enHorario = !e.horario || !Object.keys(e.horario).length || (Array.isArray(h) && m >= aMinutos(h[0]) && m + (fin - ini) / 60000 <= aMinutos(h[1]))
  return ocupada ? 'ocupada' : enHorario ? 'libre' : 'fuera de horario'
}
const aMinutos = (s) => { const [a, b] = String(s).split(':').map(Number); return a * 60 + (b || 0) }

export function historialClienta(d, cita) {
  const suyas = cita.origen === 'manual' ? d.citas.filter((c) => c.origen === 'manual' && c.clienta_nombre === cita.clienta_nombre) : d.citas.filter((c) => c.clienta_id === cita.clienta_id)
  const atendidas = suyas.filter((c) => c.estado === 'completada').length
  const noShows = suyas.filter((c) => c.estado === 'no_show').length
  return { total: suyas.length, atendidas, noShows, nueva: atendidas === 0 }
}

export default function CitaDetalle({ api, d, salon, cita, onCerrar, recargar, setAviso, inline = false }) {
  const [cargo, setCargo] = useState('')
  const [tarde, setTarde] = useState('')
  const tareas = tareasDe(d, cita)
  const [cambio, setCambio] = useState({}) // servicio → colaboradora elegida aquí y sin guardar
  const deQuien = (t) => cambio[t.servicio_clave] ?? t.equipo_id ?? ''
  const sinGuardar = tareas.some((t) => deQuien(t) !== (t.equipo_id ?? ''))
  const [rechazando, setRechazando] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [reportando, setReportando] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const hist = historialClienta(d, cita)
  const lineas = serviciosDe(cita).map((k) => ({ k, p: d.servicios.find((s) => s.servicio_clave === k) }))
  const conCuenta = !!cita.clienta_id && cita.origen !== 'manual'

  // Primero el reparto y después el estado: si alguien no puede, la cita no cambia
  async function repartir() {
    if (!sinGuardar) return null
    const p_reparto = Object.fromEntries(tareas.filter((t) => deQuien(t)).map((t) => [t.servicio_clave, deQuien(t)]))
    const { error } = DEMO ? await api.from('citas').update({ profesional_id: deQuien(tareas[0]) || null }).eq('id', cita.id) : await api.rpc('asignar_cita', { p_cita: cita.id, p_reparto })
    return error
  }
  async function guardarReparto() {
    setOcupado(true); const error = await repartir(); setOcupado(false)
    if (error) { setAviso(error.message || 'No se pudo asignar'); return }
    setCambio({}); setAviso('Asignación guardada'); await recargar(); if (!inline) onCerrar()
  }
  async function cambiar(cambios, ok) {
    setOcupado(true)
    const e1 = await repartir()
    if (e1) { setOcupado(false); setAviso(e1.message || 'No se pudo asignar'); return }
    const { error } = await api.from('citas').update(cambios).eq('id', cita.id)
    setOcupado(false)
    if (error) { setAviso('No se pudo guardar: ' + (error.message || 'error')); return }
    if (cambios.estado === 'aceptada') avisarConfirmacion(api, cita.id)
    if ((cambios.estado === 'cancelada' && cita.estado === 'aceptada') || (cambios.estado === 'rechazada' && cita.cambio_de_agendada)) avisarCancelacion(api, cita.id)
    setAviso(ok); await recargar(); if (!inline) onCerrar()
  }

  if (reportando) return <Modal titulo="Reportar un problema" onCerrar={() => setReportando(false)}><p className="nota">{cita.clienta_nombre || 'Clienta'} · {fechaCorta(cita.inicio)} {horaDe(cita.inicio)}</p><FormReporte api={api} cita={cita} clase="opciones-pro" onVolver={() => setReportando(false)} onListo={(x) => { setAviso(x); setReportando(false) }} /></Modal>

  return (
    <Envoltura inline={inline} titulo={serviciosDe(cita).map(nombreServ).join(' + ')} onCerrar={onCerrar} ancho={620}>
      <div className="ficha-clienta">
        <span className="avatar">{(cita.clienta_nombre || '?')[0]}</span>
        <div>
          <b>{cita.clienta_nombre || 'Clienta'}</b>
          <small>{hist.nueva ? 'Clienta nueva' : `Recurrente · ${hist.atendidas} visitas`} · {hist.noShows} no show{hist.noShows === 1 ? '' : 's'}</small>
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

      {ACTIVAS.includes(cita.estado) && salon.tipo === 'salon' && (
        <div className="bloque">
          <b>Quién hace cada servicio</b>
          <ul className="reparto">{tareas.map((t) => {
            const quienes = d.equipo.filter((e) => hace(d, e, t.servicio_clave))
            return (
              <li key={t.servicio_clave}>
                <span><b>{nombreServ(t.servicio_clave)}</b><small>{horaDe(t.inicio)} a {horaDe(t.fin)}</small></span>
                {quienes.length ? (
                  <select aria-label={`Quién hace ${nombreServ(t.servicio_clave)}`} value={deQuien(t)} onChange={(x) => setCambio({ ...cambio, [t.servicio_clave]: Number(x.target.value) })}>
                    {!deQuien(t) && <option value="">Por asignar</option>}
                    {quienes.map((e) => { const l = libre(d, e, t); return <option key={e.id} value={e.id} disabled={l !== 'libre' && e.id !== t.equipo_id}>{e.nombre}{l !== 'libre' ? ` · ${l}` : ''}</option> })}
                  </select>
                ) : <small className="falta">Nadie de tu equipo lo tiene marcado. Agrégalo en Equipo.</small>}
              </li>
            )
          })}</ul>
          <p className="nota">Solo salen las colaboradoras que hacen ese servicio. For Her propone a la que está libre y tiene menos citas ese día.</p>
        </div>
      )}

      <div className="acciones">
        {cita.estado === 'solicitada' && <>
          <button className="boton primario" disabled={ocupado} onClick={() => cambiar({ estado: 'aceptada' }, 'Cita aceptada')}>Aceptar{tareas.some(deQuien) ? ' y asignar' : ''}</button>
          <button className="boton" disabled={ocupado} aria-expanded={rechazando} onClick={() => setRechazando(!rechazando)}>Rechazar</button>
        </>}
        {['aceptada', 'en_curso'].includes(cita.estado) && sinGuardar && (
          <button className="boton" disabled={ocupado} onClick={guardarReparto}>Guardar asignación</button>
        )}
        {cita.estado === 'aceptada' && <button className="boton primario" disabled={ocupado} onClick={() => cambiar({ estado: 'en_curso' }, cita.modalidad === 'domicilio' ? 'Marcada en camino' : 'Cita en curso')}>{cita.modalidad === 'domicilio' ? 'En camino' : 'Iniciar'}</button>}
        {['aceptada', 'en_curso'].includes(cita.estado) && <button className="boton primario" disabled={ocupado} onClick={() => cambiar({ estado: 'completada' }, 'Cita atendida')}>Marcar atendida</button>}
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
          <p className="nota">Tolerancia de 15 minutos. El no show queda en el historial de la clienta.</p>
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
      {conCuenta && cita.estado !== 'solicitada' && <NotaServicio key={cita.clienta_id} api={api} salonId={salon.id} clientaId={cita.clienta_id} nota={d.notas.find((x) => x.clienta_id === cita.clienta_id)?.nota} onGuardada={(x, bien) => { setAviso(x); if (bien) recargar() }} />}
      {conCuenta && ['aceptada', 'en_curso', 'completada', 'no_show'].includes(cita.estado) && <BotonReportar onClick={() => setReportando(true)} />}
    </Envoltura>
  )
}

function Envoltura({ inline, titulo, onCerrar, ancho, children }) {
  if (!inline) return <Modal titulo={titulo} onCerrar={onCerrar} ancho={ancho}>{children}</Modal>
  return <div className="tarjeta detalle-inline"><h2>{titulo}</h2>{children}</div>
}
