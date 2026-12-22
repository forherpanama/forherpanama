// Cotizar un evento pedido desde la app. Lo usan el panel del salón y For Her Pro.
import { useMemo, useState } from 'react'
import { Ico, dinero, nombreServ, fechaLarga, sumarDias, hoyISO, diaDe, ACTIVAS } from './comun.jsx'
import { textoEventos } from '../eventosTexto.js'
import { textoPaso, fechaEvento, horaEvento } from '../Eventos.jsx'
import { cronograma, equipoSugerido, precioGrupo, totalPersonas, paraWhatsApp } from '../eventos.js'
import '../eventos.css'

const e = textoEventos('es')
export const tituloEvento = (ev) => ev.titulo || e(ev.tipo)
export const ESTADO_EVENTO = { nueva: 'Por cotizar', cotizada: 'Cotización enviada', confirmada: 'Confirmado', realizada: 'Realizado', rechazada: 'No atendido', no_elegida: 'Eligió otra opción', cancelada: 'Cancelado' }
const quien = (g) => (g.cantidad === 1 ? e(g.rol) : `${g.cantidad} ${e(g.rol, { n: g.cantidad }).toLowerCase()}`)
const IDIOMA = { en: 'Prefiere inglés', pt: 'Prefiere portugués' }

export function Cotizador({ api, salon, ev, servicios, equipo = [], citas = [], recargar, setAviso, onListo }) {
  const precios = useMemo(() => servicios.filter((s) => s.activo && (s.revision ?? 'aprobado') === 'aprobado'), [servicios])
  const ofrece = (k) => precios.some((p) => p.servicio_clave === k)
  const domicilio = ev.lugar === 'domicilio'
  const base = { grupos: ev.grupos, precios, hora: ev.hora, domicilio }
  const [f, setF] = useState(() => ({
    lineas: ev.detalle?.length ? ev.detalle : [...ev.grupos.map((g) => ({ rol: g.rol, cantidad: g.cantidad, servicios: g.servicios, precio: String(precioGrupo(g, precios) / 100) })), ...(domicilio ? [{ persona: 'Traslado', precio: '0' }] : [])],
    estilistas: ev.cotizada_en ? ev.estilistas : equipoSugerido(base),
    pct: ev.total_centavos ? Math.round((ev.anticipo_centavos / ev.total_centavos) * 100) : 30, dias: 7, mensaje: ev.mensaje ?? '', condiciones: ev.condiciones ?? '', prueba: ev.prueba_fecha ?? '',
  }))
  const [ocupado, setOcupado] = useState(false)
  const [cierra, setCierra] = useState('')
  const total = f.lineas.reduce((n, l) => n + Math.round((Number(l.precio) || 0) * 100), 0)
  const anticipo = Math.round((total * f.pct) / 100)
  const plan = cronograma({ ...base, estilistas: f.estilistas })
  const editable = ['nueva', 'cotizada'].includes(ev.estado)
  const abierto = editable || ev.estado === 'confirmada'
  const delDia = citas.filter((c) => ACTIVAS.includes(c.estado) && diaDe(c.inicio) === ev.fecha).length
  const linea = (i, c) => setF({ ...f, lineas: f.lineas.map((l, j) => (j === i ? { ...l, ...c } : l)) })
  const nombre = ev.contacto_nombre?.split(' ')[0] || 'la clienta'
  const wa = ev.contacto && `https://wa.me/${paraWhatsApp(ev.contacto)}?text=${encodeURIComponent(`Hola ${ev.contacto_nombre?.split(' ')[0] ?? ''}, te escribe ${salon.nombre} por tu evento del ${fechaLarga(ev.fecha)}.`)}`

  async function guardar(cambios, ok) {
    setOcupado(true)
    const { error } = await api.from('eventos').update(cambios).eq('id', ev.id).select()
    setOcupado(false)
    if (error) { setAviso(['23514', '42501'].includes(error.code) ? error.message : 'No se pudo guardar. Intenta otra vez.'); return }
    setCierra(''); setAviso(ok); await recargar(); if (cambios.estado) onListo?.()
  }
  const enviar = () => guardar({
    estado: 'cotizada', detalle: f.lineas.filter((l) => l.rol || Number(l.precio) > 0), total_centavos: total, anticipo_centavos: anticipo, estilistas: f.estilistas,
    hora_inicio: plan.inicio, cronograma: plan.pasos, mensaje: f.mensaje.trim(), condiciones: f.condiciones.trim(), valida_hasta: [sumarDias(hoyISO(), f.dias), sumarDias(ev.fecha, -1)].sort()[0], prueba_fecha: f.prueba || null,
  }, ev.estado === 'nueva' ? 'Cotización enviada: la clienta ya la ve en su app' : 'Cotización actualizada')

  return (
    <div className="cotz">
      <div className="cotz-datos">
        <div><small>Fecha</small><b>{fechaEvento(ev.fecha, 'es')}</b></div><div><small>Todas listas a las</small><b>{horaEvento(ev.hora, 'es')}</b></div>
        <div><small>Personas</small><b>{ev.personas}</b></div><div><small>Lugar</small><b>{domicilio ? `A domicilio · ${ev.zona}` : 'En tu local'}</b></div>
        {ev.presupuesto_centavos > 0 && <div><small>Su presupuesto</small><b>{dinero(ev.presupuesto_centavos)}</b></div>}
        <div><small>Prueba previa</small><b>{ev.pide_prueba ? 'La pide' : 'No la pide'}</b></div>
        {ev.contacto_nombre && <div><small>Clienta</small><b>{ev.contacto_nombre}</b>{IDIOMA[ev.idioma] && <small>{IDIOMA[ev.idioma]}</small>}</div>}
        {domicilio && abierto && <div className="ancho"><small>Dirección</small><b>{ev.direccion || 'La verás cuando la clienta te elija'}</b></div>}
        {ev.nota_clienta && <div className="ancho"><small>Lo que pide</small><span>{ev.nota_clienta}</span></div>}
      </div>
      {wa && abierto && <a className="boton" href={wa} target="_blank" rel="noreferrer">Escribir a {nombre} por WhatsApp</a>}

      <h3>Personas y servicios</h3>
      <ul className="cotz-lineas">{f.lineas.map((l, i) => { const no = (l.servicios ?? []).filter((k) => !ofrece(k)); return (
        <li key={i}>{l.rol ? <span><b>{quien(l)}</b><small>{l.servicios.map(nombreServ).join(' + ')}</small>{editable && no.length > 0 && <small className="no">No está en tus servicios: {no.map(nombreServ).join(', ')}</small>}</span>
          : editable ? <input value={l.persona} maxLength={40} aria-label="Concepto" onChange={(x) => linea(i, { persona: x.target.value })} /> : <span><b>{l.persona}</b></span>}
          {editable ? <span className="cotz-precio-caja">$<input className="cotz-precio" inputMode="decimal" aria-label={`Precio de ${l.rol ? quien(l) : l.persona}`} value={l.precio} onChange={(x) => linea(i, { precio: x.target.value.replace(/[^\d.]/g, '').slice(0, 8) })} /></span> : <b>{dinero(Math.round(Number(l.precio) * 100))}</b>}
        </li>) })}</ul>
      {editable && <button type="button" className="boton texto" onClick={() => setF({ ...f, lineas: [...f.lineas, { persona: 'Otro cargo', precio: '0' }] })}><Ico n="mas" />Agregar otro cargo</button>}
      <p className="cotz-total"><span>Total</span><b>{dinero(total)}</b></p>

      {editable && <>
        <div className="cotz-opcion"><span>¿Cuántas estilistas van a atender?</span>
          <span className="ev-pasos"><button type="button" aria-label="Una menos" disabled={f.estilistas <= 1} onClick={() => setF({ ...f, estilistas: f.estilistas - 1 })}>−</button><b aria-live="polite">{f.estilistas}</b><button type="button" aria-label="Una más" disabled={f.estilistas >= Math.min(30, totalPersonas(ev.grupos))} onClick={() => setF({ ...f, estilistas: f.estilistas + 1 })}>+</button></span></div>
      </>}
      {plan.inicio || !editable ? <><h3>Cronograma{editable ? ` · empiezan a las ${horaEvento(plan.inicio, 'es')}` : ''}</h3><ol className="ev-cronograma">{(editable ? plan.pasos : ev.cronograma).map((p, i) => <li key={i} className={p.que}><b>{p.hora}</b><span>{textoPaso(p, e, 'es')}</span></li>)}</ol></> : <p className="cotz-mal" role="alert">No alcanza el tiempo con {f.estilistas === 1 ? 'una sola estilista' : `${f.estilistas} estilistas`}. Suma más para estar a tiempo.</p>}
      {editable && delDia > 0 && <p className="ev-aviso">Ese día ya {delDia === 1 ? 'hay 1 cita' : `hay ${delDia} citas`} en tu agenda. Revisa que no choquen.</p>}

      {editable && <>
        <div className="cotz-opcion"><span>Anticipo: {f.pct ? dinero(anticipo) : 'no pides'}</span><div className="chips">{[...new Set([0, 20, 30, 50, f.pct])].sort((a, b) => a - b).map((p) => <button type="button" key={p} className={`chip ${f.pct === p ? 'sel' : ''}`} aria-pressed={f.pct === p} onClick={() => setF({ ...f, pct: p })}>{p ? `${p} %` : 'Sin anticipo'}</button>)}</div></div>
        <div className="cotz-opcion"><span>La cotización vale por</span><div className="chips">{[3, 7, 15].map((n) => <button type="button" key={n} className={`chip ${f.dias === n ? 'sel' : ''}`} aria-pressed={f.dias === n} onClick={() => setF({ ...f, dias: n })}>{n} días</button>)}</div></div>
        {ev.pide_prueba && <label className="campo">Fecha de la prueba (opcional)<input type="date" min={hoyISO()} max={ev.fecha} value={f.prueba} onChange={(x) => setF({ ...f, prueba: x.target.value })} /></label>}
        <label className="campo">Mensaje para la clienta<textarea rows={2} maxLength={500} value={f.mensaje} onChange={(x) => setF({ ...f, mensaje: x.target.value })} placeholder="Qué incluye, qué productos usan…" /></label>
        <label className="campo">Condiciones (opcional)<textarea rows={2} maxLength={300} value={f.condiciones} onChange={(x) => setF({ ...f, condiciones: x.target.value })} placeholder="Ej. qué pasa con el anticipo si cancela" /></label>
        <p className="nota">La clienta te paga directo a ti. For Her no cobra ni guarda el anticipo.</p>
        <div className="cotz-botones"><button className="boton primario grande" disabled={ocupado || !total || !plan.inicio} onClick={enviar}>{ev.estado === 'nueva' ? 'Enviar cotización' : 'Actualizar cotización'}</button>
          <button className="boton texto" disabled={ocupado} onClick={() => setCierra('rechazada')}>No puedo atenderlo</button></div>
      </>}
      {ev.estado === 'confirmada' && <>
        {ev.anticipo_centavos > 0 && <label className="cotz-check"><input type="checkbox" checked={ev.anticipo_recibido} disabled={ocupado} onChange={(x) => guardar({ anticipo_recibido: x.target.checked }, x.target.checked ? 'Anticipo recibido: la clienta ya lo ve' : 'Anticipo pendiente')} />Recibí el anticipo de {dinero(ev.anticipo_centavos)}</label>}
        <div className="cotz-botones">{ev.fecha <= hoyISO() && <button className="boton primario grande" disabled={ocupado} onClick={() => guardar({ estado: 'realizada' }, 'Evento realizado')}>Marcar como realizado</button>}
          <button className="boton texto" disabled={ocupado} onClick={() => setCierra('cancelada')}>No puedo cumplir con este evento</button></div>
      </>}
      {cierra && <div className="ev-aviso" role="alertdialog"><p><b>{cierra === 'cancelada' ? '¿Cancelas este evento confirmado?' : '¿No puedes atender este evento?'}</b></p><p>{cierra === 'cancelada' ? `${nombre.replace(/^./, (x) => x.toUpperCase())} lo verá en su app y podrá elegir otra cotización.${ev.anticipo_recibido ? ' Devuelve el anticipo que recibiste.' : ''}` : 'La clienta lo verá en su app. Este paso no se puede deshacer.'}</p>
        <div className="cotz-botones" style={{ marginTop: 10 }}><button className="boton primario" disabled={ocupado} onClick={() => guardar({ estado: cierra }, cierra === 'cancelada' ? 'Evento cancelado' : 'Listo: le avisamos en su app')}>Sí, confirmar</button><button className="boton" onClick={() => setCierra('')}>Volver</button></div></div>}
    </div>
  )
}
