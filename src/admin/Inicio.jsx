// Inicio: primero lo que espera una decisión; después, los números del periodo.
import { Ico, Kpi, dinero } from '../salon/comun.jsx'
import { Cabecera, Cargando, METODOS, Periodo } from './comun.jsx'

export function Inicio({ altas, documentos, inicio: [o, cargar, error], dias, setDias }) {
  if (!o) return <Cargando error={error} reintentar={cargar} />
  const a = o.atender, n = (...k) => k.reduce((s, x) => s + (o.estados[x] ?? 0), 0)
  const total = Object.values(o.estados).reduce((s, x) => s + x, 0)
  const nuevos = altas?.[0]?.length ?? 0
  const porVer = (documentos?.[0] ?? []).reduce((s, x) => s + x.documentos.filter((y) => y.estado === 'en_revision').length, 0)
  const tareas = [
    [porVer, 'altas', porVer === 1 ? 'documento por revisar' : 'documentos por revisar', ''],
    [nuevos, 'altas', nuevos === 1 ? 'negocio nuevo por aprobar' : 'negocios nuevos por aprobar', ''],
    [a.reportes, 'reportes', a.reportes === 1 ? 'reporte de ayuda abierto' : 'reportes de ayuda abiertos', a.seguridad ? `${a.seguridad} de seguridad` : ''],
    [a.certificados, 'certificados', a.certificados === 1 ? 'certificado por revisar' : 'certificados por revisar', ''],
    [a.esperando, 'citas/solicitada', a.esperando === 1 ? 'solicitud espera respuesta hace más de 12 horas' : 'solicitudes esperan respuesta hace más de 12 horas', ''],
    [a.sin_respuesta, 'citas/solicitada', a.sin_respuesta === 1 ? 'cita pasó sin que el negocio respondiera' : 'citas pasaron sin que el negocio respondiera', ''],
    [a.por_cobrar, 'citas/completada', a.por_cobrar === 1 ? 'cita atendida sin cobro registrado' : 'citas atendidas sin cobro registrado', ''],
  ].filter(([x]) => x > 0)
  const max = Math.max(1, ...o.por_dia.map((x) => x.pedidas))
  const sa = o.negocios.salon ?? {}, ind = o.negocios.independiente ?? {}
  return (
    <section className="vista">
      <Cabecera titulo="Inicio" nota="Se actualiza sola cada 30 segundos."><Periodo dias={dias} setDias={setDias} opciones={[[1, 'Hoy'], [7, '7 días'], [30, '30 días']]} /></Cabecera>
      <div className="tarjeta"><h2>Por atender</h2>
        {!tareas.length ? <p className="nota">Todo al día.</p> : <ul className="adm-tareas">{tareas.map(([x, ir, txt, extra]) => <li key={txt}><a href={`#${ir}`}><b>{x}</b><span>{txt}{extra && <em>{extra}</em>}</span><Ico n="der" /></a></li>)}</ul>}
      </div>
      <div className="kpis">
        <Kpi valor={total} txt="Citas pedidas" />
        <Kpi valor={n('completada')} txt="Atendidas" />
        <Kpi valor={n('cancelada', 'rechazada', 'no_show')} txt="Canceladas, rechazadas o sin llegar" />
        <Kpi valor={dinero(o.cobrado)} txt="Cobrado por los negocios" nota={Object.entries(o.metodos).map(([k, v]) => `${METODOS[k] ?? k} ${dinero(v)}`).join(' · ')} />
        <Kpi valor={o.cuentas} txt="Cuentas" nota={`${o.cuentas_nuevas} nuevas en el periodo`} />
      </div>
      <div className="rejilla-2 adm-rejilla">
        {o.por_dia.length > 1 && <div className="tarjeta"><h2>Citas pedidas por día</h2>
          <ol className="adm-barras" aria-label="Citas pedidas por día">{o.por_dia.map((x, i) => { const d = new Date(`${x.dia}T12:00:00-05:00`), cada = o.por_dia.length > 10 ? 5 : 1; return (
            <li key={x.dia} title={`${d.toLocaleDateString('es-PA', { day: 'numeric', month: 'long' })}: ${x.pedidas}`}><span className={o.por_dia.length > 10 ? 'oculto' : ''}>{x.pedidas}</span><i style={{ height: `${(x.pedidas / max) * 100}%` }} /><small>{(o.por_dia.length - 1 - i) % cada === 0 ? d.toLocaleDateString('es-PA', cada === 1 ? { weekday: 'short' } : { day: 'numeric', month: 'numeric' }) : '\u00a0'}</small></li>) })}</ol>
        </div>}
        <div className="tarjeta"><h2>Negocios en la app</h2>
          <table className="tabla"><thead><tr><th>Tipo</th><th>Disponibles</th><th>Ocupados</th><th>Suspendidos</th></tr></thead><tbody>
            <tr><td><a className="enlace" href="#salones">Salones</a></td><td>{sa.disponibles ?? 0}</td><td>{sa.apagados ?? 0}</td><td>{sa.suspendidos ?? 0}</td></tr>
            <tr><td><a className="enlace" href="#profesionales">Profesionales</a></td><td>{ind.disponibles ?? 0}</td><td>{ind.apagados ?? 0}</td><td>{ind.suspendidos ?? 0}</td></tr>
          </tbody></table>
        </div>
      </div>
    </section>
  )
}
