// Operación: qué está pasando entre clientas, salones y profesionales. La clienta aparece sin nombre ni dirección.
import { useCallback, useEffect, useState } from 'react'
import { dinero, nombreServ } from '../salon/comun.jsx'

const ESTADOS = { solicitada: 'Solicitada', aceptada: 'Confirmada', en_curso: 'En curso', completada: 'Completada', cancelada: 'Cancelada', rechazada: 'Rechazada', no_show: 'No show' }
const METODOS = { yappy: 'Yappy', efectivo: 'Efectivo', tarjeta_local: 'Tarjeta' }
const QUIEN = { clienta: 'clienta', negocio: 'negocio', estilista: 'estilista', sistema: 'sistema' }
const TIPOS = { cita: 'Una cita', salon: 'Un salón o profesional', pago: 'Un pago', app: 'La app', seguridad: 'Seguridad', borrar_cuenta: 'Borrar su cuenta', otro: 'Otro' }
const cuando = (x) => new Date(x).toLocaleString('es-PA', { timeZone: 'America/Panama', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false })

export function useOperacion(api, dias) {
  const [o, setO] = useState(null)
  const [error, setError] = useState(false)
  const cargar = useCallback(async () => { const { data, error: e } = await api.rpc('operacion', { p_dias: dias }); setError(!!e); if (data) setO(data) }, [api, dias])
  useEffect(() => { cargar(); const id = setInterval(cargar, 30000); return () => clearInterval(id) }, [cargar])
  return [o, cargar, error]
}

export function Operacion({ o, dias, setDias, error }) {
  const [estado, setEstado] = useState('')
  const [abierta, setAbierta] = useState(null)
  if (!o) return <p className="nota">{error ? 'No se pudo cargar. Recarga la página.' : 'Cargando…'}</p>
  const n = (...e) => e.reduce((s, k) => s + (o.estados[k] ?? 0), 0)
  const lista = o.citas.filter((c) => !estado || c.estado === estado)
  return <>
    <h1>Operación</h1>
    <p className="nota">Se actualiza sola cada 30 segundos. Por privacidad, no muestra el nombre ni la dirección de la clienta.</p>
    <div className="chips">{[[1, 'Últimas 24 horas'], [7, '7 días'], [30, '30 días']].map(([d, x]) => <button key={d} className={`chip ${dias === d ? 'sel' : ''}`} aria-pressed={dias === d} onClick={() => setDias(d)}>{x}</button>)}</div>
    <dl className="op-cifras">
      <div><dt>Citas pedidas</dt><dd>{Object.values(o.estados).reduce((s, x) => s + x, 0)}</dd></div>
      <div><dt>Completadas</dt><dd>{n('completada')}</dd></div>
      <div><dt>Canceladas o rechazadas</dt><dd>{n('cancelada', 'rechazada')}</dd></div>
      <div><dt>Cobrado por los negocios</dt><dd>{dinero(o.cobrado_centavos)}</dd><small>{o.cobradas} cobros{Object.entries(o.metodos).map(([k, v]) => ` · ${METODOS[k] ?? k} ${dinero(v)}`)}</small></div>
      <div><dt>Negocios disponibles</dt><dd>{o.disponibles}</dd><small>{o.apagados} no disponibles</small></div>
    </dl>
    <label className="op-filtro">Estado <select value={estado} onChange={(e) => setEstado(e.target.value)}><option value="">Todos</option>{Object.entries(ESTADOS).map(([k, x]) => <option key={k} value={k}>{x}</option>)}</select></label>
    {!lista.length && <p className="admin-vacio">No hay citas en este periodo.</p>}
    <ul className="admin-lista op-lista">{lista.map((c) => (
      <li key={c.id}><button aria-expanded={abierta === c.id} onClick={() => setAbierta(abierta === c.id ? null : c.id)}>
        <span><b>{c.negocio}</b><small>{(c.servicios ?? []).map(nombreServ).join(' + ')} · {c.modalidad === 'domicilio' ? 'a domicilio' : 'en salón'}{c.origen === 'manual' ? ' · cita manual' : ''}</small><small>Cita n.º {c.id} · {cuando(c.inicio)}</small></span>
        <span className="op-lado"><span className={`op-estado e-${c.estado}`}>{ESTADOS[c.estado]}</span><b>{dinero(c.precio_centavos)}</b><small>{c.pagada ? `Pagada · ${METODOS[c.metodo_pago] ?? ''}` : 'Sin cobrar'}</small></span>
      </button>
      {abierta === c.id && (c.pasos.length ? <ol className="op-pasos">{c.pasos.map((p, i) => <li key={i}>{ESTADOS[p.estado]}{p.pagada ? ' y pagada' : ''} · {cuando(p.en)} · {QUIEN[p.quien]}</li>)}</ol> : <p className="nota">Esta cita es anterior al registro de pasos.</p>)}
      </li>))}</ul>
  </>
}

export function Reportes({ api, o, cargar, setAviso }) {
  const [ocupado, setOcupado] = useState(null)
  if (!o) return <p className="nota">Cargando…</p>
  async function mover(r, estado) {
    setOcupado(r.id); const { error } = await api.rpc('atender_reporte', { p_id: r.id, p_estado: estado }); setOcupado(null)
    setAviso(error ? 'No se pudo guardar' : estado === 'resuelto' ? 'Reporte resuelto' : 'Reporte en revisión'); cargar()
  }
  const orden = { recibido: 0, en_revision: 1, resuelto: 2 }
  const lista = [...o.reportes].sort((a, b) => orden[a.estado] - orden[b.estado] || (b.tipo === 'seguridad') - (a.tipo === 'seguridad'))
  return <>
    <h1>Reportes de ayuda</h1>
    <p className="nota">Lo que las usuarias envían desde Ayuda y seguridad, y las solicitudes de borrar su cuenta. Respóndeles a su correo.</p>
    {!lista.length && <p className="admin-vacio">No hay reportes.</p>}
    {lista.map((r) => (
      <article key={r.id} className="admin-ficha">
        <div><h2>{TIPOS[r.tipo] ?? r.tipo}</h2><p className="nota">{cuando(r.creado)} · {r.correo}{r.cita_id ? ` · cita n.º ${r.cita_id} con ${r.negocio ?? ''}` : ''}</p></div>
        <p>{r.detalle || 'Sin detalle.'}</p>
        {r.estado === 'resuelto' ? <p className="nota">Resuelto</p> : <div className="acciones">
          {r.estado === 'recibido' && <button className="boton" disabled={ocupado === r.id} onClick={() => mover(r, 'en_revision')}>En revisión</button>}
          <button className="boton primario" disabled={ocupado === r.id} onClick={() => mover(r, 'resuelto')}>Marcar resuelto</button></div>}
      </article>))}
  </>
}
