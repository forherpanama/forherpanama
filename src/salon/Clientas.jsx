// Clientas (CRM): historial, gasto, no shows, valoración interna y notas
import { useMemo, useState } from 'react'
import { Ico, Kpi, Modal, Estado, dinero, nombresCita, fechaCorta, horaDe, diaDe, hoyISO, sumarDias, Estrellas } from './comun.jsx'
import CitaDetalle from './Cita.jsx'

const clave = (c) => (c.origen === 'manual' ? `m:${(c.clienta_nombre || '').trim().toLowerCase()}` : c.clienta_id)

export default function Clientas(ctx) {
  const { d } = ctx
  const [q, setQ] = useState('')
  const [filtro, setFiltro] = useState('todas')
  const [sel, setSel] = useState(null)
  const [cita, setCita] = useState(null)

  const clientas = useMemo(() => {
    const m = new Map()
    for (const c of d.citas) {
      const k = clave(c)
      if (!m.has(k)) m.set(k, { k, nombre: c.clienta_nombre || 'Clienta', origen: c.origen === 'manual' ? 'Propia del salón' : 'For Her', citas: [] })
      const x = m.get(k); x.citas.push(c); if (c.clienta_nombre) x.nombre = c.clienta_nombre
    }
    return [...m.values()].map((x) => {
      const at = x.citas.filter((c) => c.estado === 'completada')
      const cal = d.calificaciones.filter((z) => x.citas.some((c) => c.id === z.cita_id)).sort((a, b) => b.created_at.localeCompare(a.created_at))
      const ultima = at.map((c) => c.inicio).sort().at(-1)
      const proxima = x.citas.filter((c) => ['solicitada', 'aceptada'].includes(c.estado) && new Date(c.inicio) > new Date()).map((c) => c.inicio).sort()[0]
      return { ...x, visitas: at.length, gasto: at.reduce((n, c) => n + c.precio_centavos, 0), noShows: x.citas.filter((c) => c.estado === 'no_show').length,
        valoracion: cal.length ? cal.reduce((n, z) => n + z.estrellas, 0) / cal.length : null, etiquetas: [...new Set(cal.flatMap((z) => z.etiquetas))], notas: cal.filter((z) => z.nota).map((z) => z.nota), ultima, proxima }
    }).sort((a, b) => (b.ultima ?? '').localeCompare(a.ultima ?? ''))
  }, [d])

  let lista = clientas
  if (filtro === 'forher') lista = lista.filter((x) => x.origen === 'For Her')
  if (filtro === 'propias') lista = lista.filter((x) => x.origen !== 'For Her')
  if (filtro === 'riesgo') lista = lista.filter((x) => x.noShows >= 1)
  if (filtro === 'volver') lista = lista.filter((x) => x.ultima && diaDe(x.ultima) < sumarDias(hoyISO(), -35) && !x.proxima)
  if (q.trim()) lista = lista.filter((x) => x.nombre.toLowerCase().includes(q.trim().toLowerCase()))
  const actual = sel && clientas.find((x) => x.k === sel)

  return (
    <section className="vista">
      <header className="vista-cab">
        <div><h1>Clientas</h1><p className="nota">Tu cartera: quién viene, cuánto gasta y a quién conviene escribirle.</p></div>
        <div className="herramientas"><label className="buscador"><Ico n="buscar" /><input placeholder="Buscar clienta" value={q} onChange={(e) => setQ(e.target.value)} /></label></div>
      </header>
      <div className="kpis">
        <Kpi valor={clientas.length} txt="Clientas (6 meses)" />
        <Kpi valor={clientas.filter((x) => x.origen === 'For Her').length} txt="Llegaron por For Her" />
        <Kpi valor={clientas.filter((x) => x.visitas >= 2).length} txt="Recurrentes" />
        <Kpi valor={dinero(clientas.length ? Math.round(clientas.reduce((n, x) => n + x.gasto, 0) / Math.max(1, clientas.filter((x) => x.visitas).length)) : 0)} txt="Gasto promedio" />
      </div>
      <div className="chips">{[['todas', 'Todas'], ['forher', 'Por For Her'], ['propias', 'Propias del salón'], ['volver', 'Sin volver en 5 semanas'], ['riesgo', 'Con no shows']].map(([k, t]) => <button key={k} className={`chip ${filtro === k ? 'sel' : ''}`} onClick={() => setFiltro(k)}>{t}</button>)}</div>
      <div className="tarjeta">
        <table className="tabla filas-clic">
          <thead><tr><th>Clienta</th><th>Origen</th><th>Visitas</th><th>Última visita</th><th>Próxima cita</th><th>Gasto</th><th>No shows</th><th>Valoración interna</th></tr></thead>
          <tbody>
            {lista.map((x) => (
              <tr key={x.k} onClick={() => setSel(x.k)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setSel(x.k)}>
                <td><span className="avatar chico">{x.nombre[0]}</span> <b>{x.nombre}</b></td><td>{x.origen}</td><td>{x.visitas}</td>
                <td>{x.ultima ? fechaCorta(x.ultima) : '—'}</td><td>{x.proxima ? `${fechaCorta(x.proxima)} ${horaDe(x.proxima)}` : '—'}</td>
                <td>{dinero(x.gasto)}</td><td>{x.noShows || '—'}</td><td>{x.valoracion ? <Estrellas v={x.valoracion} /> : '—'}</td>
              </tr>
            ))}
            {!lista.length && <tr><td colSpan={8} className="nota">Sin clientas en esta vista.</td></tr>}
          </tbody>
        </table>
      </div>
      {actual && (
        <Modal titulo={actual.nombre} onCerrar={() => setSel(null)} ancho={680}>
          <div className="kpis mini">
            <Kpi valor={actual.visitas} txt="Visitas" /><Kpi valor={dinero(actual.gasto)} txt="Gasto" /><Kpi valor={actual.noShows} txt="No shows" />
            <Kpi valor={actual.valoracion ? actual.valoracion.toFixed(1) : '—'} txt="Valoración interna" />
          </div>
          {actual.etiquetas.length > 0 && <p className="chips">{actual.etiquetas.map((e) => <span key={e} className="chip">{e}</span>)}</p>}
          {actual.notas.length > 0 && <div className="bloque"><b>Notas internas</b>{actual.notas.map((n, i) => <p key={i} className="nota">«{n}»</p>)}</div>}
          <table className="tabla filas-clic">
            <thead><tr><th>Fecha</th><th>Servicios</th><th>Total</th><th>Estado</th></tr></thead>
            <tbody>{[...actual.citas].sort((a, b) => b.inicio.localeCompare(a.inicio)).map((c) => (
              <tr key={c.id} onClick={() => setCita(c)}><td>{fechaCorta(c.inicio)} {horaDe(c.inicio)}</td><td>{nombresCita(c)}</td><td>{dinero(c.precio_centavos)}</td><td><Estado e={c.estado} /></td></tr>
            ))}</tbody>
          </table>
          <p className="nota">La valoración interna no la ve la clienta en la app; puede pedirla. Los datos de contacto llegan cuando la clienta los comparte con el salón.</p>
        </Modal>
      )}
      {cita && <CitaDetalle {...ctx} cita={d.citas.find((c) => c.id === cita.id) ?? cita} onCerrar={() => setCita(null)} />}
    </section>
  )
}
