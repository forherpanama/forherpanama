// Eventos y grupos: tablero (alto nivel) y detalle con cotización (bajo nivel)
import { useState } from 'react'
import CampoCelular from '../CampoCelular.jsx'
import { celularMal } from '../negocio.js'
import { Ico, Kpi, Modal, dinero, TIPOS_EVENTO, diaDe, horaDe, ACTIVAS, inicioMes, instante } from './comun.jsx'
import { Bloquear } from './Agenda.jsx'
import { Cotizador, ESTADO_EVENTO, tituloEvento } from './Cotizador.jsx'
import { fechaEvento } from '../Eventos.jsx'
import { tx, LANG } from '../idiomaPro.js'

const COLUMNAS = [['nueva', tx('Solicitudes nuevas')], ['cotizada', tx('Cotizadas')], ['confirmada', tx('Confirmadas')], ['realizada', tx('Realizadas')]]

export default function Eventos(ctx) {
  const { api, d, salon, recargar, setAviso } = ctx
  const [tipo, setTipo] = useState('')
  const [sel, setSel] = useState(null)
  const [nuevo, setNuevo] = useState(false)
  const mes = `${inicioMes(0)}`
  const delMes = d.eventos.filter((e) => e.fecha.startsWith(mes) && ['nueva', 'cotizada', 'confirmada', 'realizada'].includes(e.estado))
  const cerrados = d.eventos.filter((e) => ['rechazada', 'no_elegida', 'cancelada'].includes(e.estado)).sort((a, b) => b.id - a.id).slice(0, 10)
  const lista = d.eventos.filter((e) => !tipo || e.tipo === tipo)
  const actual = sel && d.eventos.find((e) => e.id === sel)

  async function crear(f) {
    if (celularMal(f.contacto)) { setAviso(tx('El celular debe tener 8 números y empezar con 6, como 6123-4567. Si es de otro país, empieza con + y su código.')); return }
    const { data, error } = await api.from('eventos').insert({ salon_id: salon.id, clienta_id: null, ...f }).select().single()
    if (error) { setAviso(tx('No se pudo crear: ') + (error.message ?? '')); return }
    setAviso(tx('Evento creado')); await recargar(); setNuevo(false); setSel(data.id)
  }

  return (
    <section className="vista">
      <header className="vista-cab">
        <div><h1>{tx('Eventos y grupos')}</h1><p className="nota">{tx('El salón atiende los eventos en su local, con sus colaboradoras.')}</p></div>
        <div className="herramientas"><button className="boton primario" onClick={() => setNuevo(true)}><Ico n="mas" />{tx('Evento manual')}</button></div>
      </header>
      <div className="kpis">
        <Kpi valor={delMes.length} txt={tx('Eventos del mes')} />
        <Kpi valor={d.eventos.filter((e) => ['nueva', 'cotizada'].includes(e.estado)).length} txt={tx('Cotizaciones abiertas')} />
        <Kpi valor={d.eventos.filter((e) => e.estado === 'realizada').reduce((n, e) => n + e.personas, 0)} txt={tx('Personas atendidas')} />
        <Kpi valor={dinero(d.eventos.filter((e) => ['confirmada', 'realizada'].includes(e.estado)).reduce((n, e) => n + e.total_centavos, 0))} txt={tx('Ingresos por eventos')} />
      </div>
      <div className="chips">{[['', tx('Todos')], ...Object.entries(TIPOS_EVENTO)].map(([k, t]) => <button key={k} className={`chip ${tipo === k ? 'sel' : ''}`} onClick={() => setTipo(k)}>{t}</button>)}</div>
      <div className="tablero">
        {COLUMNAS.map(([k, t]) => { const xs = lista.filter((e) => e.estado === k); return (
          <div key={k} className="columna-tablero">
            <h3>{t} · {xs.length}</h3>
            {xs.map((e) => (
              <button key={e.id} className={`tarjeta-evento ${sel === e.id ? 'sel' : ''}`} onClick={() => setSel(e.id)}>
                <b>{e.titulo || TIPOS_EVENTO[e.tipo]} · {fechaEvento(e.fecha, LANG)}</b>
                <small>{e.personas}{tx(' persona')}{e.personas === 1 ? '' : 's'} · {e.lugar === 'domicilio' ? tx('a domicilio') : tx('en salón')}</small>
                <small>{k === 'nueva' ? tx('Pide cotización') : k === 'cotizada' ? tx('Enviada · {0}', dinero(e.total_centavos)) : k === 'confirmada' ? (e.anticipo_recibido ? tx('Anticipo recibido') : tx('Anticipo pendiente')) : tx('Lista para pedir reseña')}</small>
              </button>
            ))}
            {!xs.length && <p className="nota">{k === 'realizada' ? tx('Aquí quedan los eventos terminados, listos para pedir reseña.') : tx('Nada por ahora.')}</p>}
          </div>) })}
      </div>
      {cerrados.length > 0 && <details className="tarjeta"><summary>{tx('Cerrados recientes · ')}{cerrados.length}</summary><table className="tabla"><tbody>{cerrados.map((e) => <tr key={e.id}><td><b>{e.titulo || TIPOS_EVENTO[e.tipo]}</b> · {fechaEvento(e.fecha, LANG)}</td><td>{ESTADO_EVENTO[e.estado]}</td><td className="num">{e.total_centavos ? dinero(e.total_centavos) : '—'}</td></tr>)}</tbody></table></details>}
      {actual?.solicitud_id && <Modal titulo={`${tituloEvento(actual)} · ${ESTADO_EVENTO[actual.estado]}`} ancho={620} onCerrar={() => setSel(null)}><Cotizador key={actual.id} api={api} salon={salon} ev={actual} servicios={d.servicios} citas={d.citas} recargar={recargar} setAviso={setAviso} onListo={() => setSel(null)} /></Modal>}
      {actual && !actual.solicitud_id && <Detalle key={actual.id} {...ctx} ev={actual} onCerrar={() => setSel(null)} />}
      {nuevo && <NuevoEvento onCerrar={() => setNuevo(false)} onCrear={crear} />}
    </section>
  )
}

function NuevoEvento({ onCerrar, onCrear }) {
  const [f, setF] = useState({ tipo: 'boda', titulo: '', fecha: '', hora: '', lugar: 'salon', personas: 1, contacto_nombre: '', contacto: '' })
  return (
    <Modal titulo={tx('Evento manual')} onCerrar={onCerrar}>
      <form className="formulario" onSubmit={(e) => { e.preventDefault(); onCrear({ ...f, hora: f.hora || null, personas: Number(f.personas) || 1 }) }}>
        <div className="dos"><label>{tx('Tipo')}<select value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value })}>{Object.entries(TIPOS_EVENTO).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
          <label>{tx('Nombre del evento')}<input value={f.titulo} maxLength={80} onChange={(e) => setF({ ...f, titulo: e.target.value })} placeholder={tx('Boda de Ana')} /></label></div>
        <div className="tres"><label>{tx('Fecha')}<input type="date" required value={f.fecha} onChange={(e) => setF({ ...f, fecha: e.target.value })} /></label>
          <label>{tx('Hora')}<input type="time" value={f.hora} onChange={(e) => setF({ ...f, hora: e.target.value })} /></label>
          <label>{tx('Personas')}<input inputMode="numeric" value={f.personas} onChange={(e) => setF({ ...f, personas: e.target.value })} /></label></div>
        <div className="tres">{f.lugar === 'domicilio' && <label>{tx('Lugar')}<select value={f.lugar} onChange={(e) => setF({ ...f, lugar: e.target.value })}><option value="salon">{tx('En salón')}</option><option value="domicilio">{tx('A domicilio')}</option></select></label>}
          <label>{tx('Contacto')}<input value={f.contacto_nombre} maxLength={80} onChange={(e) => setF({ ...f, contacto_nombre: e.target.value })} placeholder={tx('Nombre')} /></label>
          <label>WhatsApp<CampoCelular autoComplete="off" value={f.contacto} onChange={(v) => setF({ ...f, contacto: v })} /></label></div>
        <div className="acciones"><button className="boton primario">{tx('Crear evento')}</button><button type="button" className="boton" onClick={onCerrar}>{tx('Cancelar')}</button></div>
      </form>
    </Modal>
  )
}

function Detalle({ api, d, salon, ev, onCerrar, recargar, setAviso }) {
  const [f, setF] = useState({ ...ev, detalle: ev.detalle?.length ? ev.detalle : [{ persona: '', servicio: '', quien: [], precio: '' }] })
  const [bloquear, setBloquear] = useState(null)
  const total = f.detalle.reduce((n, l) => n + Math.round((Number(l.precio) || 0) * 100), 0)
  const anticipoSug = Math.round(total * 0.3)
  const setLinea = (i, k, v) => setF({ ...f, detalle: f.detalle.map((l, j) => (j === i ? { ...l, [k]: v } : l)) })
  const quienes = [...new Set(f.detalle.flatMap((l) => l.quien ?? []))].map((id) => d.equipo.find((e) => e.id === id)).filter(Boolean)
  const choques = quienes.map((e) => ({ e, citas: d.citas.filter((c) => c.profesional_id === e.id && ACTIVAS.includes(c.estado) && diaDe(c.inicio) === f.fecha) })).filter((x) => x.citas.length)

  async function guardar(cambios = {}, msg = tx('Evento guardado')) {
    if (celularMal(f.contacto, ev.contacto)) { setAviso(tx('El celular debe tener 8 números y empezar con 6, como 6123-4567. Si es de otro país, empieza con + y su código.')); return false }
    const fila = {
      tipo: f.tipo, titulo: f.titulo, fecha: f.fecha, hora: f.hora || null, lugar: f.lugar, direccion: f.direccion ?? null, personas: Number(f.personas) || 1,
      contacto_nombre: f.contacto_nombre ?? '', contacto: f.contacto ?? '', prueba_fecha: f.prueba_fecha || null, notas: f.notas ?? '',
      detalle: f.detalle, total_centavos: total, anticipo_centavos: Math.round((Number(f.anticipo) || anticipoSug / 100) * 100),
      anticipo_recibido: !!f.anticipo_recibido, ...cambios,
    }
    const { error } = await api.from('eventos').update(fila).eq('id', ev.id)
    if (error) { setAviso(tx('No se pudo guardar: ') + (error.message ?? '')); return }
    setAviso(msg); await recargar()
  }
  const wa = f.contacto ? `https://wa.me/${f.contacto.replace(/\D/g, '').replace(/^(?=\d{8}$)/, '507')}?text=${encodeURIComponent(`Hola ${f.contacto_nombre || ''}, te enviamos la cotización de ${salon.nombre} para tu ${TIPOS_EVENTO[f.tipo].toLowerCase()} del ${f.fecha}: total ${dinero(total)}, anticipo ${dinero(Math.round((Number(f.anticipo) || anticipoSug / 100) * 100))}.`)}` : null

  return (
    <div className="tarjeta detalle-evento">
      <div className="fila-entre"><h2>{f.titulo || TIPOS_EVENTO[f.tipo]} · {f.fecha}</h2><button className="icono" aria-label={tx('Cerrar')} onClick={onCerrar}><Ico n="cerrar" /></button></div>
      <div className="formulario">
        <div className="cuatro">
          <label>{tx('Fecha')}<input type="date" value={f.fecha} onChange={(e) => setF({ ...f, fecha: e.target.value })} /></label>
          <label>{tx('Hora')}<input type="time" value={f.hora ?? ''} onChange={(e) => setF({ ...f, hora: e.target.value })} /></label>
          <label>{tx('Personas')}<input inputMode="numeric" value={f.personas} onChange={(e) => setF({ ...f, personas: e.target.value })} /></label>
          <label>{tx('Prueba previa')}<input type="date" value={f.prueba_fecha ?? ''} onChange={(e) => setF({ ...f, prueba_fecha: e.target.value })} /></label>
        </div>
        <div className="tres">
          {f.lugar === 'domicilio' && <label>{tx('Lugar')}<select value={f.lugar} onChange={(e) => setF({ ...f, lugar: e.target.value })}><option value="salon">{tx('En salón')}</option><option value="domicilio">{tx('A domicilio')}</option></select></label>}
          {f.lugar === 'domicilio' && <label>{tx('Dirección')}<input value={f.direccion ?? ''} maxLength={200} onChange={(e) => setF({ ...f, direccion: e.target.value })} /></label>}
          <label>{tx('Contacto')}<input value={f.contacto_nombre ?? ''} maxLength={80} onChange={(e) => setF({ ...f, contacto_nombre: e.target.value })} /></label>
          <label>WhatsApp<CampoCelular autoComplete="off" value={f.contacto ?? ''} onChange={(v) => setF({ ...f, contacto: v })} /></label>
        </div>
        <fieldset><legend>{tx('Servicios por persona')}</legend>
          <table className="tabla editable">
            <thead><tr><th>{tx('Persona')}</th><th>{tx('Servicio')}</th><th>{tx('Quién')}</th><th>{tx('Precio ($)')}</th><th /></tr></thead>
            <tbody>{f.detalle.map((l, i) => (
              <tr key={i}>
                <td><input value={l.persona} maxLength={40} onChange={(e) => setLinea(i, 'persona', e.target.value)} placeholder={tx('Novia')} /></td>
                <td><input value={l.servicio} maxLength={80} onChange={(e) => setLinea(i, 'servicio', e.target.value)} placeholder={tx('Peinado + maquillaje')} /></td>
                <td><div className="chips">{d.equipo.filter((e) => e.activo).map((e) => { const on = (l.quien ?? []).includes(e.id); return <button type="button" key={e.id} className={`chip mini ${on ? 'sel' : ''}`} onClick={() => setLinea(i, 'quien', on ? l.quien.filter((x) => x !== e.id) : [...(l.quien ?? []), e.id])}>{e.nombre}</button> })}</div></td>
                <td><input className="corto" inputMode="decimal" value={l.precio} onChange={(e) => setLinea(i, 'precio', e.target.value)} /></td>
                <td><button type="button" className="icono" aria-label={tx('Quitar')} onClick={() => setF({ ...f, detalle: f.detalle.filter((_, j) => j !== i) })}><Ico n="cerrar" size={14} /></button></td>
              </tr>))}</tbody>
          </table>
          <button type="button" className="boton texto" onClick={() => setF({ ...f, detalle: [...f.detalle, { persona: '', servicio: '', quien: [], precio: '' }] })}><Ico n="mas" />{tx('Agregar persona')}</button>
        </fieldset>
        {choques.length > 0 && (
          <div className="bloque punteado"><b><Ico n="alerta" size={16} />{tx(' Disponibilidad del equipo')}</b>
            {choques.map(({ e, citas }) => (
              <div key={e.id} className="fila-entre"><span>{e.nombre}{tx(' ya tiene ')}{citas.length}{tx(' cita')}{citas.length === 1 ? '' : 's'}{tx(' ese día (')}{citas.map((c) => horaDe(c.inicio)).join(', ')}{tx('). Reasigna o bloquea su agenda.')}</span>
                <button type="button" className="boton chico" onClick={() => setBloquear(e.id)}>{tx('Bloquear agenda')}</button></div>
            ))}
          </div>
        )}
        <div className="cotizacion">
          <span>{tx('Total: ')}<b>{dinero(total)}</b></span>
          <label>{tx('Anticipo ($)')}<input className="corto" inputMode="decimal" value={f.anticipo ?? (anticipoSug / 100)} onChange={(e) => setF({ ...f, anticipo: e.target.value })} /></label>
          <span className="nota">{tx('Sugerido: ')}{dinero(anticipoSug)} (30 %)</span>
          <label className="check"><input type="checkbox" checked={!!f.anticipo_recibido} onChange={(e) => setF({ ...f, anticipo_recibido: e.target.checked })} />{tx('Anticipo recibido')}</label>
        </div>
        <label>{tx('Notas internas')}<input value={f.notas ?? ''} maxLength={800} onChange={(e) => setF({ ...f, notas: e.target.value })} /></label>
        <p className="nota">{tx('El pago se acuerda entre la clienta y el salón; For Her no cobra.')}</p>
        <div className="acciones">
          <button type="button" className="boton" onClick={() => guardar()}>{tx('Guardar')}</button>
          {['nueva', 'cotizada'].includes(ev.estado) && <button type="button" className="boton primario" disabled={!total} onClick={async () => { const fue = await guardar({ estado: 'cotizada' }, tx('Cotización marcada como enviada')); if (wa && fue !== false) window.open(wa, '_blank', 'noopener') }}>{tx('Enviar cotización')}{wa ? tx(' por WhatsApp') : ''}</button>}
          {ev.estado === 'cotizada' && <button type="button" className="boton primario" onClick={() => guardar({ estado: 'confirmada' }, tx('Evento confirmado'))}>{tx('Confirmar evento')}</button>}
          {ev.estado === 'confirmada' && <button type="button" className="boton primario" onClick={() => guardar({ estado: 'realizada' }, tx('Evento realizado'))}>{tx('Marcar realizado')}</button>}
          {['nueva', 'cotizada'].includes(ev.estado) && <button type="button" className="boton texto" onClick={() => guardar({ estado: 'rechazada' }, tx('Evento rechazado'))}>{tx('Rechazar')}</button>}
        </div>
      </div>
      {bloquear && <Bloquear api={api} d={d} salon={salon} fecha={f.fecha} pro={bloquear} desde={f.hora || ''} motivo={tx('Evento: {0}', f.titulo || TIPOS_EVENTO[f.tipo])} onCerrar={() => setBloquear(null)} recargar={recargar} setAviso={setAviso} />}
    </div>
  )
}

export { instante }
