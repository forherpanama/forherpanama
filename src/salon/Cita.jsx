// Detalle de una cita y acciones del salón (usado en Agenda, Solicitudes y Clientas)
import { METODOS } from '../negocio.js'
import { useState } from 'react'
import { Modal, Estado, Ico, dinero, precioServ, nombreServ, serviciosDe, fechaCorta, horaDe, diaDe, minDelDia, motivoError, ACTIVAS, MOTIVOS_RECHAZO, motivosRechazo } from './comun.jsx'
import { avisarConfirmacion, avisarCancelacion, avisarAdelanto } from '../backend.js'
import { entregarAvisos } from '../avisosCliente.js'
import { DEMO } from '../demo.js'
import { BotonReportar, FormReporte, NotaServicio } from '../Reporte.jsx'
import { ContactoClienta, useContacto } from '../ContactoClienta.jsx'
import { porCerrar, vencida } from '../citaVencida.js'
import { PreguntaAdelantar, atenderAhora, esTemprano, seCruza } from '../Adelantar.jsx'
import { tx } from '../idiomaPro.js'

const NOTA_VENCIDA = {
  por_cerrar: tx('Esta cita ya pasó. Dinos si la atendiste o si la clienta no llegó: 24 horas después de terminar se cierra sola.'),
  sin_respuesta: tx('Pasó la hora sin que respondieras y la cita se canceló sola.'),
  sin_cierre: tx('Pasaron 24 horas sin cerrarla y se canceló sola.'),
}
const NO_PUEDE = tx('Esa persona no está libre a esa hora o no hace ese servicio.')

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
  return ocupada ? 'ocupada' : enHorario ? 'libre' : tx('fuera de horario')
}
const aMinutos = (s) => { const [a, b] = String(s).split(':').map(Number); return a * 60 + (b || 0) }

export function historialClienta(d, cita) {
  const suyas = cita.origen === 'manual' ? d.citas.filter((c) => c.origen === 'manual' && c.clienta_nombre === cita.clienta_nombre) : d.citas.filter((c) => c.clienta_id === cita.clienta_id)
  const atendidas = suyas.filter((c) => c.estado === 'completada').length
  const noShows = suyas.filter((c) => c.estado === 'no_show').length
  return { total: suyas.length, atendidas, noShows, nueva: atendidas === 0 }
}

export default function CitaDetalle({ api, d, salon, cita, onCerrar, recargar, setAviso, inline = false }) {
  const [tarde, setTarde] = useState('')
  const tareas = tareasDe(d, cita)
  const [cambio, setCambio] = useState({}) // servicio → colaboradora elegida aquí y sin guardar
  const deQuien = (t) => cambio[t.servicio_clave] ?? t.equipo_id ?? ''
  const sinGuardar = tareas.some((t) => deQuien(t) !== (t.equipo_id ?? ''))
  const [rechazando, setRechazando] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [reportando, setReportando] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [adelanta, setAdelanta] = useState(false)   // iniciarla antes de su hora: espera el sí
  const [medio, setMedio] = useState(() => [cita.metodo_pago, cita.metodo_preferido].find((k) => METODOS[k]) ?? '')
  const [corrige, setCorrige] = useState(false)   // pago ya registrado: cambiar el medio o quitarlo
  const cobrable = ['aceptada', 'en_curso', 'completada'].includes(cita.estado)
  const hist = historialClienta(d, cita), { celular } = useContacto(api, cita)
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
    if (error) { setAviso(motivoError(error, NO_PUEDE) || tx('No se pudo asignar')); return }
    if (!DEMO) entregarAvisos(api)   // quien la recibe y quien la suelta se enteran al momento
    setCambio({}); setAviso(tx('Asignación guardada')); await recargar(); if (!inline) onCerrar()
  }
  async function cambiar(cambios, ok, confirmada = false) {
    if (cambios.estado === 'en_curso' && !confirmada && esTemprano(cita)) { setAdelanta(true); return }
    setOcupado(true)
    const e1 = await repartir()
    if (e1) { setOcupado(false); setAviso(motivoError(e1, NO_PUEDE) || tx('No se pudo asignar')); return }
    const { error } = await (confirmada ? atenderAhora(api, cita) : api.from('citas').update(cambios).eq('id', cita.id))
    setOcupado(false); setAdelanta(false)
    if (error) { setAviso(tx('No se pudo guardar: ') + motivoError(error, tx('revisa la cita e intenta otra vez.'))); return }
    if (cambios.estado === 'aceptada') avisarConfirmacion(api, cita.id)
    if (['cancelada', 'rechazada'].includes(cambios.estado) && cita.origen !== 'manual') avisarCancelacion(api, cita.id)
    if (confirmada && cita.origen !== 'manual') avisarAdelanto(api, cita.id)
    setAviso(ok); await recargar(); if (!inline) onCerrar()
  }
  // Con quién se cruzaría: solo las citas donde participa alguna de las colaboradoras de esta
  const deEllas = new Set(tareas.map(deQuien).filter(Boolean))
  const suyas = () => d.citas.filter((c) => tareasDe(d, c).some((t) => deEllas.has(t.equipo_id)))

  if (adelanta) return <Modal titulo={tx('¿La atiendes ahora?')} onCerrar={() => setAdelanta(false)} ancho={440}><p className="nota">{serviciosDe(cita).map(nombreServ).join(' + ')} · {cita.clienta_nombre || tx('Clienta')}</p><PreguntaAdelantar c={cita} ocupado={ocupado} cruce={seCruza(cita, suyas())} clase="acciones" onSi={() => cambiar({ estado: 'en_curso' }, tx('Cita en curso'), true)} onNo={() => setAdelanta(false)} /></Modal>
  if (reportando) return <Modal titulo={tx('Reportar un problema')} onCerrar={() => setReportando(false)}><p className="nota">{cita.clienta_nombre || tx('Clienta')} · {fechaCorta(cita.inicio)} {horaDe(cita.inicio)}</p><FormReporte api={api} cita={cita} clase="opciones-pro" onVolver={() => setReportando(false)} onListo={(x) => { setAviso(x); setReportando(false) }} /></Modal>

  return (
    <Envoltura inline={inline} titulo={serviciosDe(cita).map(nombreServ).join(' + ')} onCerrar={onCerrar} ancho={620}>
      <div className="ficha-clienta">
        <span className="avatar">{(cita.clienta_nombre || '?')[0]}</span>
        <div>
          <b>{cita.clienta_nombre || tx('Clienta')}</b>
          <small>{hist.nueva ? tx('Clienta nueva') : tx('Recurrente · {0} visitas', hist.atendidas)} · {hist.noShows}{tx(' no show')}{hist.noShows === 1 ? '' : 's'}</small>
        </div>
        <Estado e={cita.estado} c={cita} />
        <ContactoClienta {...{ celular }} />
      </div>
      {vencida(cita) && <p className="nota">{NOTA_VENCIDA[vencida(cita)]}</p>}
      <table className="tabla datos">
        <tbody>
          <tr><th>{tx('Fecha y hora')}</th><td>{fechaCorta(cita.inicio)} · {horaDe(cita.inicio)}–{horaDe(cita.fin ?? cita.inicio)}</td></tr>
          {celular && <tr><th>{tx('Celular')}</th><td>{celular}</td></tr>}
          <tr><th>{tx('Lugar')}</th><td>{cita.modalidad === 'domicilio' ? tx('A domicilio · {0}', cita.direccion_servicio ?? '') : tx('En salón')}</td></tr>
          <tr><th>{tx('Origen')}</th><td>{cita.origen === 'manual' ? tx('Cita manual del salón') : tx('Reservada por For Her')}</td></tr>
          {lineas.map(({ k, p }) => <tr key={k}><th>{nombreServ(k)}</th><td>{p ? tx('{0} min · {1}', p.duracion_min, precioServ(p.precio_centavos)) : '—'}</td></tr>)}
          {cita.nota && <tr><th>{tx('Detalles de la clienta')}</th><td>{cita.nota}</td></tr>}
          {cita.estado === 'rechazada' && cita.motivo_cancelacion && <tr><th>{tx('Motivo del rechazo')}</th><td>{MOTIVOS_RECHAZO[cita.motivo_cancelacion]}</td></tr>}
          {cita.descuento_centavos > 0 && <tr><th>{tx('Promoción · ')}{cita.codigo_promocion}</th><td>−{dinero(cita.descuento_centavos)}</td></tr>}
          <tr className="total"><th>{tx('Total')}</th><td>{dinero(cita.precio_centavos)}</td></tr>
          <tr><th>{tx('Pago')}</th><td>{cita.pagada ? tx('Pagada · {0}', METODOS[cita.metodo_pago] ?? cita.metodo_pago) : cita.metodo_preferido ? tx('Pendiente · prefiere {0}', METODOS[cita.metodo_preferido]) : tx('Pendiente')}{cita.pagada && cobrable && !corrige && <button className="boton texto editar-pago" onClick={() => setCorrige(true)}>{tx('Editar pago')}</button>}</td></tr>
          {cita.cargo_no_show_centavos != null && <tr><th>{tx('Cargo por no show')}</th><td>{dinero(cita.cargo_no_show_centavos)}</td></tr>}
          {cita.llego_tarde_min != null && <tr><th>{tx('Llegó tarde')}</th><td>{cita.llego_tarde_min}{tx(' min')}</td></tr>}
        </tbody>
      </table>

      {ACTIVAS.includes(cita.estado) && salon.tipo === 'salon' && (
        <div className="bloque">
          <b>{tx('Quién hace cada servicio')}</b>
          <ul className="reparto">{tareas.map((t) => {
            const quienes = d.equipo.filter((e) => hace(d, e, t.servicio_clave))
            return (
              <li key={t.servicio_clave}>
                <span><b>{nombreServ(t.servicio_clave)}</b><small>{horaDe(t.inicio)}{tx(' a ')}{horaDe(t.fin)}</small></span>
                {quienes.length ? (
                  <select aria-label={tx('Quién hace {0}', nombreServ(t.servicio_clave))} value={deQuien(t)} onChange={(x) => setCambio({ ...cambio, [t.servicio_clave]: Number(x.target.value) })}>
                    {!deQuien(t) && <option value="">{tx('Por asignar')}</option>}
                    {quienes.map((e) => { const l = libre(d, e, t); return <option key={e.id} value={e.id} disabled={l !== 'libre' && e.id !== t.equipo_id}>{e.nombre}{l !== 'libre' ? ` · ${l}` : ''}</option> })}
                  </select>
                ) : <small className="falta">{tx('Nadie de tu equipo lo tiene marcado. Agrégalo en Equipo.')}</small>}
              </li>
            )
          })}</ul>
          <p className="nota">{tx('Solo salen las colaboradoras que hacen ese servicio. For Her propone a la que está libre y tiene menos citas ese día.')}</p>
        </div>
      )}

      <div className="acciones">
        {cita.estado === 'solicitada' && <>
          <button className="boton primario" disabled={ocupado} onClick={() => cambiar({ estado: 'aceptada' }, tx('Cita aceptada'))}>{tx('Aceptar')}{tareas.some(deQuien) ? tx(' y asignar') : ''}</button>
          <button className="boton" disabled={ocupado} aria-expanded={rechazando} onClick={() => setRechazando(!rechazando)}>{tx('Rechazar')}</button>
        </>}
        {['aceptada', 'en_curso'].includes(cita.estado) && sinGuardar && (
          <button className="boton" disabled={ocupado} onClick={guardarReparto}>{tx('Guardar asignación')}</button>
        )}
        {cita.estado === 'aceptada' && !porCerrar(cita) && <button className="boton primario" disabled={ocupado} onClick={() => cambiar({ estado: 'en_curso' }, cita.modalidad === 'domicilio' ? tx('Marcada en camino') : tx('Cita en curso'))}>{cita.modalidad === 'domicilio' ? tx('En camino') : tx('Iniciar')}</button>}
        {['aceptada', 'en_curso'].includes(cita.estado) && !esTemprano(cita) && <button className="boton primario" disabled={ocupado} onClick={() => cambiar({ estado: 'completada' }, tx('Cita atendida'))}>{tx('Marcar atendida')}</button>}
        {cita.estado === 'aceptada' && !porCerrar(cita) && <button className="boton texto" disabled={ocupado} onClick={() => cambiar({ estado: 'cancelada' }, tx('Cita cancelada'))}>{tx('Cancelar cita')}</button>}
      </div>

      {rechazando && cita.estado === 'solicitada' && (
        <div className="bloque">
          <b>{tx('¿Por qué la rechazas?')}</b>
          <div className="opciones-pro">{motivosRechazo(cita).map(([k, x]) => <label key={k} className={motivo === k ? 'sel' : ''}><input type="radio" name="motivo-rechazo" checked={motivo === k} onChange={() => setMotivo(k)} />{x}</label>)}</div>
          <p className="nota">{tx('La clienta verá este motivo y podrá buscar otra opción.')}</p>
          <button className="boton primario" style={{ justifySelf: 'start', alignSelf: 'start' }} disabled={ocupado || !motivo} onClick={() => cambiar({ estado: 'rechazada', motivo_cancelacion: motivo }, tx('Solicitud rechazada'))}>{tx('Rechazar la solicitud')}</button>
        </div>
      )}

      {cobrable && (!cita.pagada || corrige) && (
        <div className="fila">
          <b>{corrige ? tx('Editar pago') : tx('Marcar pagada')}</b><select aria-label={tx('¿Cómo pagó?')} value={medio} onChange={(e) => setMedio(e.target.value)}><option value="">{tx('¿Cómo pagó?')}</option>{Object.entries(METODOS).map(([k, txt]) => <option key={k} value={k}>{txt}</option>)}</select>
          <button className="boton" disabled={ocupado || !medio || (cita.pagada && medio === cita.metodo_pago)} onClick={() => cambiar({ pagada: true, metodo_pago: medio }, corrige ? tx('Pago actualizado') : tx('Pago registrado'))}>{corrige ? tx('Guardar') : tx('Registrar pago')}</button>
          {corrige && <button className="boton texto" disabled={ocupado} onClick={() => cambiar({ pagada: false, metodo_pago: null }, tx('Pago quitado: la cita queda pendiente de pago'))}>{tx('Quitar pago')}</button>}
        </div>
      )}

      {cita.estado === 'aceptada' && new Date(cita.inicio).getTime() < Date.now() + 30 * 60000 && (
        <div className="bloque punteado">
          <b><Ico n="alerta" size={16} />{tx(' ¿La clienta no llega?')}</b>
          <p className="nota">{tx('Tolerancia de 15 minutos. El no show queda en el historial de la clienta y no tiene cargo.')}</p>
          <div className="fila">
            <button className="boton" disabled={ocupado} onClick={() => cambiar({ estado: 'no_show' }, tx('No show registrado'))}>{tx('Marcar no show')}</button>
          </div>
          <div className="fila">
            <label>{tx('Llegó tarde (min)')}<input className="corto" inputMode="numeric" value={tarde} onChange={(e) => setTarde(e.target.value)} placeholder="20" /></label>
            <button className="boton" disabled={ocupado || !tarde} onClick={() => cambiar({ llego_tarde_min: Number(tarde), estado: 'en_curso' }, tx('Llegada tarde registrada'))}>{tx('Llegó tarde')}</button>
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
