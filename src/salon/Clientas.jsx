// Clientas (CRM): historial, gasto, no shows y nota de servicio
import { useMemo, useState } from 'react'
import { Ico, Kpi, Modal, Estado, dinero, nombresCita, fechaCorta, horaDe, diaDe, hoyISO, sumarDias } from './comun.jsx'
import CitaDetalle from './Cita.jsx'
import { NotaServicio } from '../Reporte.jsx'
import { tx } from '../idiomaPro.js'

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
      if (!m.has(k)) m.set(k, { k, nombre: c.clienta_nombre || tx('Clienta'), origen: c.origen === 'manual' ? tx('Propia del salón') : 'For Her', citas: [] })
      const x = m.get(k); x.citas.push(c); if (c.clienta_nombre) x.nombre = c.clienta_nombre
    }
    return [...m.values()].map((x) => {
      const at = x.citas.filter((c) => c.estado === 'completada')
      const ultima = at.map((c) => c.inicio).sort().at(-1)
      const proxima = x.citas.filter((c) => ['solicitada', 'aceptada'].includes(c.estado) && new Date(c.inicio) > new Date()).map((c) => c.inicio).sort()[0]
      return { ...x, visitas: at.length, gasto: at.reduce((n, c) => n + c.precio_centavos, 0), noShows: x.citas.filter((c) => c.estado === 'no_show').length,
        ultima, proxima }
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
        <div><h1>{tx('Clientas')}</h1><p className="nota">{tx('Tu cartera: quién viene, cuánto gasta y a quién conviene escribirle.')}</p></div>
        <div className="herramientas"><label className="buscador"><Ico n="buscar" /><input placeholder={tx('Buscar clienta')} value={q} onChange={(e) => setQ(e.target.value)} /></label></div>
      </header>
      <div className="kpis">
        <Kpi valor={clientas.length} txt={tx('Clientas (6 meses)')} />
        <Kpi valor={clientas.filter((x) => x.origen === 'For Her').length} txt={tx('Llegaron por For Her')} />
        <Kpi valor={clientas.filter((x) => x.visitas >= 2).length} txt={tx('Recurrentes')} />
        <Kpi valor={dinero(clientas.length ? Math.round(clientas.reduce((n, x) => n + x.gasto, 0) / Math.max(1, clientas.filter((x) => x.visitas).length)) : 0)} txt={tx('Gasto promedio')} />
      </div>
      <div className="chips">{[['todas', tx('Todas')], ['forher', tx('Por For Her')], ['propias', tx('Propias del salón')], ['volver', tx('Sin volver en 5 semanas')], ['riesgo', tx('Con no shows')]].map(([k, t]) => <button key={k} className={`chip ${filtro === k ? 'sel' : ''}`} onClick={() => setFiltro(k)}>{t}</button>)}</div>
      <div className="tarjeta">
        <table className="tabla filas-clic">
          <thead><tr><th>{tx('Clienta')}</th><th>{tx('Origen')}</th><th>{tx('Visitas')}</th><th>{tx('Última visita')}</th><th>{tx('Próxima cita')}</th><th>{tx('Gasto')}</th><th>{tx('No shows')}</th></tr></thead>
          <tbody>
            {lista.map((x) => (
              <tr key={x.k} onClick={() => setSel(x.k)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setSel(x.k)}>
                <td><span className="avatar chico">{x.nombre[0]}</span> <b>{x.nombre}</b></td><td>{x.origen}</td><td>{x.visitas}</td>
                <td>{x.ultima ? fechaCorta(x.ultima) : '—'}</td><td>{x.proxima ? `${fechaCorta(x.proxima)} ${horaDe(x.proxima)}` : '—'}</td>
                <td>{dinero(x.gasto)}</td><td>{x.noShows || '—'}</td>
              </tr>
            ))}
            {!lista.length && <tr><td colSpan={7} className="nota">{tx('Sin clientas en esta vista.')}</td></tr>}
          </tbody>
        </table>
      </div>
      {actual && (
        <Modal titulo={actual.nombre} onCerrar={() => setSel(null)} ancho={680}>
          <div className="kpis mini" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
            <Kpi valor={actual.visitas} txt={tx('Visitas')} /><Kpi valor={dinero(actual.gasto)} txt={tx('Gasto')} /><Kpi valor={actual.noShows} txt={tx('No shows')} />
          </div>
          {actual.origen === 'For Her' && <NotaServicio key={actual.k} api={ctx.api} salonId={ctx.salon.id} clientaId={actual.k} nota={d.notas.find((x) => x.clienta_id === actual.k)?.nota} onGuardada={(x, bien) => { ctx.setAviso(x); if (bien) ctx.recargar() }} />}
          <table className="tabla filas-clic">
            <thead><tr><th>{tx('Fecha')}</th><th>{tx('Servicios')}</th><th>{tx('Total')}</th><th>{tx('Estado')}</th></tr></thead>
            <tbody>{[...actual.citas].sort((a, b) => b.inicio.localeCompare(a.inicio)).map((c) => (
              <tr key={c.id} onClick={() => setCita(c)}><td>{fechaCorta(c.inicio)} {horaDe(c.inicio)}</td><td>{nombresCita(c)}</td><td>{dinero(c.precio_centavos)}</td><td><Estado e={c.estado} c={c} /></td></tr>
            ))}</tbody>
          </table>
          <p className="nota">{tx('Los datos de contacto llegan cuando la clienta los comparte con el salón.')}</p>
        </Modal>
      )}
      {cita && <CitaDetalle {...ctx} cita={d.citas.find((c) => c.id === cita.id) ?? cita} onCerrar={() => setCita(null)} />}
    </section>
  )
}
