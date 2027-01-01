// Bandeja de solicitudes: citas nuevas, cambios y cancelaciones, eventos y lo que hay que revisar
import { useState } from 'react'
import { Ico, Estado, nombresCita, horaDe, diaDe, fechaCorta, hoyISO, sumarDias, TIPOS_EVENTO } from './comun.jsx'
import CitaDetalle, { historialClienta, tareasDe } from './Cita.jsx'
import { porCerrar } from '../citaVencida.js'
import { tx } from '../idiomaPro.js'

export default function Solicitudes(ctx) {
  const { d, ir } = ctx
  const [tab, setTab] = useState('todas')
  const [cuando, setCuando] = useState('todo')
  const [pro, setPro] = useState('')
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(null)

  const ahora = Date.now()
  const nuevas = d.citas.filter((c) => c.estado === 'solicitada')
  const cambios = d.citas.filter((c) => c.estado === 'cancelada' && c.cancelada_por !== 'sistema' && c.origen !== 'manual' && new Date(c.inicio).getTime() > ahora - 86400000)
  const eventos = d.eventos.filter((e) => e.estado === 'nueva' && e.fecha >= hoyISO())
  const porRevisar = d.citas.filter((c) => c.estado === 'aceptada' && !porCerrar(c) && (
    tareasDe(d, c).some((t) => !t.equipo_id) || historialClienta(d, c).noShows >= 2 || (new Date(c.inicio).getTime() - ahora < 2 * 3600000 && new Date(c.inicio).getTime() > ahora - 3600000)))
  const motivo = (c) => (tareasDe(d, c).some((t) => !t.equipo_id) ? tx('Confirmada con un servicio por asignar') : historialClienta(d, c).noShows >= 2 ? tx('Clienta con varios no shows · riesgo') : tx('Empieza pronto · confirma que la clienta viene'))

  let items = [
    ...nuevas.map((c) => ({ tipo: 'nueva', c })), ...cambios.map((c) => ({ tipo: 'cambio', c })),
    ...eventos.map((e) => ({ tipo: 'evento', e })), ...porRevisar.map((c) => ({ tipo: 'revisar', c })),
  ]
  if (tab !== 'todas') items = items.filter((i) => i.tipo === tab)
  const fechaDe = (i) => (i.c ? diaDe(i.c.inicio) : i.e.fecha)
  if (cuando === 'hoy') items = items.filter((i) => fechaDe(i) === hoyISO())
  if (cuando === 'semana') items = items.filter((i) => fechaDe(i) >= hoyISO() && fechaDe(i) <= sumarDias(hoyISO(), 7))
  if (pro) items = items.filter((i) => i.c && tareasDe(d, i.c).some((t) => String(t.equipo_id ?? '') === pro))
  if (q.trim()) { const t = q.trim().toLowerCase(); items = items.filter((i) => (i.c ? `${nombresCita(i.c)} ${i.c.clienta_nombre}` : `${i.e.titulo} ${i.e.contacto_nombre}`).toLowerCase().includes(t)) }
  items.sort((a, b) => fechaDe(a).localeCompare(fechaDe(b)))
  const actual = sel && (sel.c ? { ...sel, c: d.citas.find((c) => c.id === sel.c.id) ?? sel.c } : sel)

  const etiqueta = { nueva: tx('Cita nueva'), cambio: tx('Cancelación'), evento: tx('Evento'), revisar: tx('Por revisar') }
  const tabs = [['todas', tx('Todas · {0}', nuevas.length + cambios.length + eventos.length + porRevisar.length)], ['nueva', tx('Citas nuevas · {0}', nuevas.length)], ['cambio', tx('Cambios y cancelaciones · {0}', cambios.length)], ['evento', tx('Eventos y cotizaciones · {0}', eventos.length)], ['revisar', tx('Por revisar · {0}', porRevisar.length)]]

  return (
    <section className="vista">
      <header className="vista-cab">
        <div><h1>{tx('Solicitudes')}</h1><p className="nota">{tx('Responde rápido: si una cita nueva no tiene respuesta, la clienta puede irse a otro salón.')}</p></div>
        <div className="herramientas">
          <label className="buscador"><Ico n="buscar" /><input placeholder={tx('Buscar clienta o servicio')} value={q} onChange={(e) => setQ(e.target.value)} /></label>
          <div className="segmento">{[['todo', tx('Todas las fechas')], ['hoy', tx('Hoy')], ['semana', tx('Esta semana')]].map(([k, t]) => <button key={k} className={cuando === k ? 'sel' : ''} onClick={() => setCuando(k)}>{t}</button>)}</div>
          <select value={pro} onChange={(e) => setPro(e.target.value)} aria-label={tx('Colaboradora')}><option value="">{tx('Todas las colaboradoras')}</option>{d.equipo.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}</select>
        </div>
      </header>
      <div className="chips">{tabs.map(([k, t]) => <button key={k} className={`chip ${tab === k ? 'sel' : ''}`} onClick={() => setTab(k)}>{t}</button>)}</div>

      <div className="bandeja">
        <ul className="lista-bandeja">
          {!items.length && <li className="nota vacio">{tx('No hay solicitudes en esta vista.')}</li>}
          {items.map((i) => {
            const k = i.c ? `c${i.c.id}-${i.tipo}` : `e${i.e.id}`
            const activo = actual && ((actual.c && i.c && actual.c.id === i.c.id && actual.tipo === i.tipo) || (actual.e && i.e && actual.e.id === i.e.id))
            return (
              <li key={k}>
                <button className={activo ? 'sel' : ''} onClick={() => (i.e ? ir('eventos') : setSel(i))}>
                  <div className="fila-entre"><b>{i.c ? `${nombresCita(i.c)} · ${fechaCorta(i.c.inicio)} ${horaDe(i.c.inicio)}` : `${TIPOS_EVENTO[i.e.tipo]} · ${i.e.fecha}`}</b><span className={`etiqueta t-${i.tipo}`}>{etiqueta[i.tipo]}</span></div>
                  <small>{i.c ? (i.tipo === 'revisar' ? motivo(i.c) : `${historialClienta(d, i.c).nueva ? tx('Clienta nueva') : tx('Clienta recurrente')} · ${i.c.modalidad === 'domicilio' ? tx('a domicilio') : tx('en salón')}${i.tipo === 'nueva' ? tx(' · responde antes de 15 min') : ''}`) : tx('{0} personas · pide cotización', i.e.personas)}</small>
                </button>
              </li>
            )
          })}
        </ul>
        <div className="detalle-bandeja">
          {actual?.c ? (
            <>
              {actual.tipo === 'cambio' && <p className="nota">{tx('La clienta canceló esta cita. El horario quedó libre en la app.')}</p>}
              <CitaDetalle {...ctx} cita={actual.c} inline onCerrar={() => setSel(null)} />
            </>
          ) : <div className="tarjeta vacio"><p className="nota">{tx('Elige una solicitud para ver el detalle, asignarla a una colaboradora y responder.')}</p></div>}
        </div>
      </div>
      <p className="nota">{tx('Las cotizaciones de eventos se continúan en ')}<button className="enlace" onClick={() => ir('eventos')}>{tx('Eventos')}</button>.</p>
    </section>
  )
}

export { Estado }
