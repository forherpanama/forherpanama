// Cotizar un evento pedido desde la app. Lo usan el panel del salón y For Her Pro.
import { useMemo, useState } from 'react'
import { Ico, dinero, nombreServ, fechaLarga, sumarDias, hoyISO, diaDe, ACTIVAS } from './comun.jsx'
import { textoEventos } from '../eventosTexto.js'
import { textoPaso, fechaEvento, horaEvento } from '../Eventos.jsx'
import { cronograma, equipoSugerido, precioGrupo, totalPersonas, paraWhatsApp } from '../eventos.js'
import '../eventos.css'
import { tx, LANG } from '../idiomaPro.js'

const e = textoEventos(LANG)
export const tituloEvento = (ev) => ev.titulo || e(ev.tipo)
export const ESTADO_EVENTO = { nueva: tx('Por cotizar'), cotizada: tx('Cotización enviada'), confirmada: tx('Confirmado'), realizada: tx('Realizado'), rechazada: tx('No atendido'), no_elegida: tx('Eligió otra opción'), cancelada: tx('Cancelado') }
const quien = (g) => (g.cantidad === 1 ? e(g.rol) : `${g.cantidad} ${e(g.rol, { n: g.cantidad }).toLowerCase()}`)
const IDIOMA = { en: tx('Prefiere inglés'), pt: tx('Prefiere portugués') }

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
  const nombre = ev.contacto_nombre?.split(' ')[0] || tx('la clienta')
  const wa = ev.contacto && `https://wa.me/${paraWhatsApp(ev.contacto)}?text=${encodeURIComponent(`Hola ${ev.contacto_nombre?.split(' ')[0] ?? ''}, te escribe ${salon.nombre} por tu evento del ${fechaLarga(ev.fecha)}.`)}`

  async function guardar(cambios, ok) {
    setOcupado(true)
    const { error } = await api.from('eventos').update(cambios).eq('id', ev.id).select()
    setOcupado(false)
    if (error) { setAviso(['23514', '42501'].includes(error.code) ? error.message : tx('No se pudo guardar. Intenta otra vez.')); return }
    setCierra(''); setAviso(ok); await recargar(); if (cambios.estado) onListo?.()
  }
  const enviar = () => guardar({
    estado: 'cotizada', detalle: f.lineas.filter((l) => l.rol || Number(l.precio) > 0), total_centavos: total, anticipo_centavos: anticipo, estilistas: f.estilistas,
    hora_inicio: plan.inicio, cronograma: plan.pasos, mensaje: f.mensaje.trim(), condiciones: f.condiciones.trim(), valida_hasta: [sumarDias(hoyISO(), f.dias), sumarDias(ev.fecha, -1)].sort()[0], prueba_fecha: f.prueba || null,
  }, ev.estado === 'nueva' ? tx('Cotización enviada: la clienta ya la ve en su app') : tx('Cotización actualizada'))

  return (
    <div className="cotz">
      <div className="cotz-datos">
        <div><small>{tx('Fecha')}</small><b>{fechaEvento(ev.fecha, LANG)}</b></div><div><small>{tx('Todas listas a las')}</small><b>{horaEvento(ev.hora, LANG)}</b></div>
        <div><small>{tx('Personas')}</small><b>{ev.personas}</b></div><div><small>{tx('Lugar')}</small><b>{domicilio ? tx('A domicilio · {0}', ev.zona) : tx('En tu local')}</b></div>
        {ev.presupuesto_centavos > 0 && <div><small>{tx('Su presupuesto')}</small><b>{dinero(ev.presupuesto_centavos)}</b></div>}
        <div><small>{tx('Prueba previa')}</small><b>{ev.pide_prueba ? tx('La pide') : tx('No la pide')}</b></div>
        {ev.contacto_nombre && <div><small>{tx('Clienta')}</small><b>{ev.contacto_nombre}</b>{IDIOMA[ev.idioma] && <small>{IDIOMA[ev.idioma]}</small>}</div>}
        {domicilio && abierto && <div className="ancho"><small>{tx('Dirección')}</small><b>{ev.direccion || tx('La verás cuando la clienta te elija')}</b></div>}
        {ev.nota_clienta && <div className="ancho"><small>{tx('Lo que pide')}</small><span>{ev.nota_clienta}</span></div>}
      </div>
      {wa && abierto && <a className="boton" href={wa} target="_blank" rel="noreferrer">{tx('Escribir a ')}{nombre}{tx(' por WhatsApp')}</a>}

      <h3>{tx('Personas y servicios')}</h3>
      <ul className="cotz-lineas">{f.lineas.map((l, i) => { const no = (l.servicios ?? []).filter((k) => !ofrece(k)); return (
        <li key={i}>{l.rol ? <span><b>{quien(l)}</b><small>{l.servicios.map(nombreServ).join(' + ')}</small>{editable && no.length > 0 && <small className="no">{tx('No está en tus servicios: ')}{no.map(nombreServ).join(', ')}</small>}</span>
          : editable ? <input value={l.persona} maxLength={40} aria-label={tx('Concepto')} onChange={(x) => linea(i, { persona: x.target.value })} /> : <span><b>{l.persona}</b></span>}
          {editable ? <span className="cotz-precio-caja">$<input className="cotz-precio" inputMode="decimal" aria-label={tx('Precio de {0}', l.rol ? quien(l) : l.persona)} value={l.precio} onChange={(x) => linea(i, { precio: x.target.value.replace(/[^\d.]/g, '').slice(0, 8) })} /></span> : <b>{dinero(Math.round(Number(l.precio) * 100))}</b>}
        </li>) })}</ul>
      {editable && <button type="button" className="boton texto" onClick={() => setF({ ...f, lineas: [...f.lineas, { persona: 'Otro cargo', precio: '0' }] })}><Ico n="mas" />{tx('Agregar otro cargo')}</button>}
      <p className="cotz-total"><span>{tx('Total')}</span><b>{dinero(total)}</b></p>

      {editable && <>
        <div className="cotz-opcion"><span>{tx('¿Cuántas estilistas van a atender?')}</span>
          <span className="ev-pasos"><button type="button" aria-label={tx('Una menos')} disabled={f.estilistas <= 1} onClick={() => setF({ ...f, estilistas: f.estilistas - 1 })}>−</button><b aria-live="polite">{f.estilistas}</b><button type="button" aria-label={tx('Una más')} disabled={f.estilistas >= Math.min(30, totalPersonas(ev.grupos))} onClick={() => setF({ ...f, estilistas: f.estilistas + 1 })}>+</button></span></div>
      </>}
      {plan.inicio || !editable ? <><h3>{tx('Cronograma')}{editable ? tx(' · empiezan a las {0}', horaEvento(plan.inicio, LANG)) : ''}</h3><ol className="ev-cronograma">{(editable ? plan.pasos : ev.cronograma).map((p, i) => <li key={i} className={p.que}><b>{p.hora}</b><span>{textoPaso(p, e, LANG)}</span></li>)}</ol></> : <p className="cotz-mal" role="alert">{tx('No alcanza el tiempo con ')}{f.estilistas === 1 ? tx('una sola estilista') : tx('{0} estilistas', f.estilistas)}{tx('. Suma más para estar a tiempo.')}</p>}
      {editable && delDia > 0 && <p className="ev-aviso">{tx('Ese día ya ')}{delDia === 1 ? tx('hay 1 cita') : tx('hay {0} citas', delDia)}{tx(' en tu agenda. Revisa que no choquen.')}</p>}

      {editable && <>
        <div className="cotz-opcion"><span>{tx('Anticipo: ')}{f.pct ? dinero(anticipo) : tx('no pides')}</span><div className="chips">{[...new Set([0, 20, 30, 50, f.pct])].sort((a, b) => a - b).map((p) => <button type="button" key={p} className={`chip ${f.pct === p ? 'sel' : ''}`} aria-pressed={f.pct === p} onClick={() => setF({ ...f, pct: p })}>{p ? `${p} %` : tx('Sin anticipo')}</button>)}</div></div>
        <div className="cotz-opcion"><span>{tx('La cotización vale por')}</span><div className="chips">{[3, 7, 15].map((n) => <button type="button" key={n} className={`chip ${f.dias === n ? 'sel' : ''}`} aria-pressed={f.dias === n} onClick={() => setF({ ...f, dias: n })}>{n}{tx(' días')}</button>)}</div></div>
        {ev.pide_prueba && <label className="campo">{tx('Fecha de la prueba (opcional)')}<input type="date" min={hoyISO()} max={ev.fecha} value={f.prueba} onChange={(x) => setF({ ...f, prueba: x.target.value })} /></label>}
        <label className="campo">{tx('Mensaje para la clienta')}<textarea rows={2} maxLength={500} value={f.mensaje} onChange={(x) => setF({ ...f, mensaje: x.target.value })} placeholder={tx('Qué incluye, qué productos usan…')} /></label>
        <label className="campo">{tx('Condiciones (opcional)')}<textarea rows={2} maxLength={300} value={f.condiciones} onChange={(x) => setF({ ...f, condiciones: x.target.value })} placeholder={tx('Ej. qué pasa con el anticipo si cancela')} /></label>
        <p className="nota">{tx('La clienta te paga directo a ti. For Her no cobra ni guarda el anticipo.')}</p>
        <div className="cotz-botones"><button className="boton primario grande" disabled={ocupado || !total || !plan.inicio} onClick={enviar}>{ev.estado === 'nueva' ? tx('Enviar cotización') : tx('Actualizar cotización')}</button>
          <button className="boton texto" disabled={ocupado} onClick={() => setCierra('rechazada')}>{tx('No puedo atenderlo')}</button></div>
      </>}
      {ev.estado === 'confirmada' && <>
        {ev.anticipo_centavos > 0 && <label className="cotz-check"><input type="checkbox" checked={ev.anticipo_recibido} disabled={ocupado} onChange={(x) => guardar({ anticipo_recibido: x.target.checked }, x.target.checked ? tx('Anticipo recibido: la clienta ya lo ve') : tx('Anticipo pendiente'))} />{tx('Recibí el anticipo de ')}{dinero(ev.anticipo_centavos)}</label>}
        <div className="cotz-botones">{ev.fecha <= hoyISO() && <button className="boton primario grande" disabled={ocupado} onClick={() => guardar({ estado: 'realizada' }, tx('Evento realizado'))}>{tx('Marcar como realizado')}</button>}
          <button className="boton texto" disabled={ocupado} onClick={() => setCierra('cancelada')}>{tx('No puedo cumplir con este evento')}</button></div>
      </>}
      {cierra && <div className="ev-aviso" role="alertdialog"><p><b>{cierra === 'cancelada' ? tx('¿Cancelas este evento confirmado?') : tx('¿No puedes atender este evento?')}</b></p><p>{cierra === 'cancelada' ? tx('{0} lo verá en su app y podrá elegir otra cotización.{1}', nombre.replace(/^./, (x) => x.toUpperCase()), ev.anticipo_recibido ? tx(' Devuelve el anticipo que recibiste.') : '') : tx('La clienta lo verá en su app. Este paso no se puede deshacer.')}</p>
        <div className="cotz-botones" style={{ marginTop: 10 }}><button className="boton primario" disabled={ocupado} onClick={() => guardar({ estado: cierra }, cierra === 'cancelada' ? tx('Evento cancelado') : tx('Listo: le avisamos en su app'))}>{tx('Sí, confirmar')}</button><button className="boton" onClick={() => setCierra('')}>{tx('Volver')}</button></div></div>}
    </div>
  )
}
