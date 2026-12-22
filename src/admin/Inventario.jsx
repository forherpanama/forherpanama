// Inventario del ecosistema (CMDB): componentes, bases de datos, dispositivos y de qué depende cada cosa.
import { useEffect, useState } from 'react'
import { Modal } from '../salon/comun.jsx'
import { Buscar, Cabecera, Cargando, cuando, fecha, plano, useDatos } from './comun.jsx'

const CLASES = { aplicacion: 'Aplicación', base: 'Base de datos', servicio: 'Servicio', integracion: 'Integración', repositorio: 'Repositorio', dominio: 'Dominio', equipo: 'Equipo' }
const ESTADOS = { activo: 'Activo', revisar: 'Por revisar', apagado: 'Apagado', planeado: 'Planeado', retirado: 'Retirado' }
const COLOR = { activo: 'adm-disponible', revisar: 'adm-revisar', apagado: 'adm-apagado', planeado: 'adm-apagado', retirado: 'adm-suspendido' }
const ENTORNOS = { preview: 'Vista previa', production: 'Producción' }
const APPS = { pro: 'For Her Pro', salon: 'Panel del salón' }
const tam = (b) => (b == null ? 'Sin dato' : b < 1048576 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1048576).toFixed(1)} MB`)
const slug = (x) => plano(x).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40)
const Estado = ({ e }) => <span className={`estado ${COLOR[e]}`}>{ESTADOS[e]}</span>

// Todo lo que deja de funcionar si este componente falla, directo o por otro
function afectados(id, lista) {
  const v = new Set(), cola = [id]
  while (cola.length) { const x = cola.pop(); for (const c of lista) if (c.estado === 'activo' && c.depende_de.includes(x) && c.id !== id && !v.has(c.id)) { v.add(c.id); cola.push(c.id) } }
  return lista.filter((c) => v.has(c.id))
}

function useServidor(api) {
  const [s, setS] = useState(null)
  useEffect(() => { (async () => {
    try {
      const { data } = await api.auth.getSession()
      const r = await fetch('/api/estado', { headers: { authorization: `Bearer ${data?.session?.access_token}` } })
      const j = await r.json(); setS(r.ok && j.resultado?.version ? j.resultado : { error: true })
    } catch { setS({ error: true }) }
  })() }, [api])
  return s
}

export function Inventario({ api, setAviso }) {
  const [d, cargar, error] = useDatos(api, 'admin_inventario')
  const servidor = useServidor(api)
  const [tab, setTab] = useState('componentes')
  const [q, setQ] = useState('')
  const [clase, setClase] = useState('')
  const [abierto, setAbierto] = useState(null)
  if (!d) return <Cargando error={error} reintentar={cargar} />
  const lista = d.componentes.filter((c) => (!clase || c.clase === clase) && plano(`${c.nombre} ${c.que_hace} ${c.nota}`).includes(plano(q)))
  const tablas = d.tablas.filter((t) => plano(`${t.nombre} ${t.uso} ${t.dato}`).includes(plano(q)))
  const sinRls = d.tablas.filter((t) => !t.rls).length, equipos = d.dispositivos.reduce((n, x) => n + x.n, 0)
  const c = abierto && abierto !== 'nuevo' ? d.componentes.find((x) => x.id === abierto) : null
  return (
    <section className="vista">
      <Cabecera titulo="Inventario (CMDB)" nota={`Qué existe en For Her y de qué depende. Medido ${cuando(d.medido)}, solo en este entorno${servidor?.entorno ? `: ${ENTORNOS[servidor.entorno] ?? servidor.entorno}` : ''}.`}>
        <button className="boton" onClick={() => { cargar(); setAviso('Inventario actualizado') }}>Medir de nuevo</button><button className="boton primario" onClick={() => setAbierto('nuevo')}>Agregar componente</button>
      </Cabecera>
      <div className="kpis">
        <div className="kpi"><b>{d.componentes.filter((x) => x.estado === 'activo').length}</b><span>componentes activos</span><small>{d.componentes.filter((x) => x.estado === 'revisar').length} por revisar</small></div>
        <div className="kpi"><b>{d.motor.tablas}</b><span>tablas</span><small>{sinRls ? `${sinRls} sin protección por fila` : 'todas con protección por fila'}</small></div>
        <div className="kpi"><b>{tam(d.motor.bytes)}</b><span>base de datos</span><small>PostgreSQL {d.motor.version}</small></div>
        <div className="kpi"><b>{d.cuentas}</b><span>cuentas</span><small>{d.negocios.reales} negocios reales, {d.negocios.ejemplo} de ejemplo</small></div>
        <div className="kpi"><b>{!servidor ? '…' : servidor.error ? 'Sin respuesta' : servidor.version}</b><span>servidor</span><small>{servidor && !servidor.error ? `Correos ${servidor.correos ? 'listos' : 'sin configurar'} · Push ${servidor.push ? 'listo' : 'sin configurar'}` : 'Versión publicada'}</small></div>
      </div>
      <div className="chips adm-tabs" role="tablist">{[['componentes', 'Componentes'], ['bases', 'Base de datos'], ['dispositivos', 'Dispositivos y avisos']].map(([k, x]) => <button key={k} role="tab" aria-selected={tab === k} className={`chip ${tab === k ? 'sel' : ''}`} onClick={() => { setTab(k); setQ('') }}>{x}</button>)}</div>

      {tab === 'componentes' && <>
        <div className="herramientas"><Buscar valor={q} onCambio={setQ} txt="Buscar componente" /><label className="adm-filtro">Tipo<select value={clase} onChange={(e) => setClase(e.target.value)}><option value="">Todos</option>{Object.entries(CLASES).map(([k, x]) => <option key={k} value={k}>{x}</option>)}</select></label></div>
        <div className="tarjeta adm-tabla"><table className="tabla"><thead><tr><th>Componente</th><th>Tipo</th><th>Estado</th><th>Entornos</th><th className="num">Depende de</th><th className="num">Si falla, afecta a</th></tr></thead>
          <tbody>{lista.map((x) => <tr key={x.id} className="clic" onClick={() => setAbierto(x.id)}><td><button className="enlace" onClick={(e) => { e.stopPropagation(); setAbierto(x.id) }}><b>{x.nombre}</b></button><small>{x.que_hace}</small></td><td>{CLASES[x.clase]}</td><td><Estado e={x.estado} /></td><td>{x.entornos.map((e) => ENTORNOS[e]).join(', ') || 'Ninguno'}</td><td className="num">{x.depende_de.length}</td><td className="num">{afectados(x.id, d.componentes).length}</td></tr>)}</tbody></table>
          {!lista.length && <p className="nota">Nada coincide con esa búsqueda.</p>}</div></>}

      {tab === 'bases' && <>
        <div className="herramientas"><Buscar valor={q} onCambio={setQ} txt="Buscar tabla" /></div>
        <div className="tarjeta adm-tabla"><table className="tabla"><thead><tr><th>Tabla</th><th>Tipo de dato</th><th className="num">Filas</th><th className="num">Tamaño</th><th>Protección</th></tr></thead>
          <tbody>{tablas.map((t) => <tr key={t.nombre}><td><b>{t.nombre}</b><small>{t.uso}</small></td><td>{t.dato ? t.dato[0].toUpperCase() + t.dato.slice(1) : 'Sin clasificar'}</td><td className="num">{t.filas.toLocaleString('es-PA')}</td><td className="num">{tam(t.bytes)}</td><td><span className={`estado ${t.rls ? 'adm-disponible' : 'adm-suspendido'}`}>{t.rls ? 'Por fila' : 'Sin protección'}</span><small>{t.reglas ? `${t.reglas} ${t.reglas === 1 ? 'regla' : 'reglas'}` : 'Solo servidor y funciones'}</small></td></tr>)}</tbody></table></div></>}

      {tab === 'dispositivos' && <div className="adm-rejilla rejilla-2">
        <div className="tarjeta"><h2>Dispositivos con notificaciones</h2><p className="nota">{equipos} en total. Solo se ven los que aceptaron notificaciones: una instalación sin ese permiso no se puede contar.</p>
          {equipos > 0 && <table className="tabla"><thead><tr><th>Aplicación</th><th>Equipo</th><th className="num">Cantidad</th><th>Último registro</th></tr></thead><tbody>{d.dispositivos.map((x) => <tr key={x.app + x.equipo}><td>{APPS[x.app]}</td><td>{x.equipo || 'Sin identificar'}</td><td className="num">{x.n}</td><td>{fecha(x.ultimo)}</td></tr>)}</tbody></table>}</div>
        <div className="tarjeta"><h2>Avisos de los últimos 7 días</h2><ul className="admin-lista adm-pares">{[['Creados', d.avisos.creados], ['Entregados', d.avisos.entregados], ['En espera', d.avisos.pendientes], ['Sin entregar', d.avisos.sin_entregar], ['Push enviados', d.avisos.push], ['Correos enviados', d.avisos.correo]].map(([a, b]) => <li key={a}><span>{a}</span><b>{b}</b></li>)}</ul>
          {servidor && !servidor.error && <><h2>Servidor</h2><ul className="admin-lista adm-pares">{[['Versión', servidor.version], ['Publicación', servidor.despliegue || 'Sin dato'], ['Node', servidor.node], ['Encendido desde', cuando(servidor.desde)]].map(([a, b]) => <li key={a}><span>{a}</span><b>{b}</b></li>)}</ul></>}</div>
      </div>}
      {abierto && <Ficha key={abierto} c={c} lista={d.componentes} onCerrar={() => setAbierto(null)} onAbrir={setAbierto} onGuardar={async (id, datos) => {
        const { error: e } = await api.rpc('admin_inventario_guardar', { p_id: id, p_datos: datos })
        if (e) return e.code === 'P0001' ? e.message : 'No se pudo guardar. Revisa los datos.'
        setAviso('Inventario guardado'); setAbierto(id); await cargar(); return ''
      }} />}
    </section>
  )
}

function Ficha({ c, lista, onCerrar, onAbrir, onGuardar }) {
  const [editar, setEditar] = useState(!c)
  const [f, setF] = useState(c ?? { nombre: '', clase: 'servicio', que_hace: '', estado: 'activo', entornos: ['production'], depende_de: [], responsable: 'For Her', enlace: '', costo: '', datos: '', nota: '' })
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const set = (k, v) => setF({ ...f, [k]: v })
  const alternar = (k, v) => set(k, f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v])
  const Lazos = ({ xs, vacio }) => (xs.length ? <div className="chips">{xs.map((x) => <button key={x.id} className="chip" onClick={() => onAbrir(x.id)}>{x.nombre}</button>)}</div> : <p className="nota">{vacio}</p>)
  if (!editar) return (
    <Modal titulo={c.nombre} onCerrar={onCerrar} ancho={620}>
      <p><Estado e={c.estado} /> <span className="nota">{CLASES[c.clase]} · {c.entornos.map((e) => ENTORNOS[e]).join(' y ') || 'Sin entorno'}</span></p>
      <p>{c.que_hace}</p>{c.nota && <p className="nota">{c.nota}</p>}
      <h3>Depende de</h3><Lazos xs={lista.filter((x) => c.depende_de.includes(x.id))} vacio="De nada más en este inventario." />
      <h3>Si falla, afecta a</h3><Lazos xs={afectados(c.id, lista)} vacio="A ningún otro componente activo." />
      <ul className="admin-lista adm-pares">{[['Responsable', c.responsable], ['Costo', c.costo], ['Datos personales', c.datos], ['Última revisión', c.revisado_en ? fecha(`${c.revisado_en}T12:00:00-05:00`) : 'Nunca']].filter(([, v]) => v).map(([a, b]) => <li key={a}><span>{a}</span><b>{b}</b></li>)}</ul>
      <div className="acciones"><button className="boton primario" onClick={() => setEditar(true)}>Editar</button>{c.enlace && <a className="boton" href={c.enlace} target="_blank" rel="noreferrer">Abrir</a>}</div>
    </Modal>
  )
  return (
    <Modal titulo={c ? `Editar ${c.nombre}` : 'Agregar componente'} onCerrar={onCerrar} ancho={620}>
      <form className="adm-form" onSubmit={async (e) => {
        e.preventDefault(); const id = c?.id ?? slug(f.nombre)
        if (!c && (id.length < 2 || lista.some((x) => x.id === id))) { setError('Ya existe un componente con ese nombre.'); return }
        setOcupado(true); const m = await onGuardar(id, f); setOcupado(false); setError(m); if (!m) setEditar(false)
      }}>
        <label>Nombre<input required minLength={2} maxLength={80} value={f.nombre} onChange={(e) => set('nombre', e.target.value)} /></label>
        <div className="adm-campos"><label>Tipo<select value={f.clase} onChange={(e) => set('clase', e.target.value)}>{Object.entries(CLASES).map(([k, x]) => <option key={k} value={k}>{x}</option>)}</select></label>
          <label>Estado<select value={f.estado} onChange={(e) => set('estado', e.target.value)}>{Object.entries(ESTADOS).map(([k, x]) => <option key={k} value={k}>{x}</option>)}</select></label></div>
        <label>Para qué sirve<textarea rows={2} maxLength={300} value={f.que_hace} onChange={(e) => set('que_hace', e.target.value)} /></label>
        <fieldset className="adm-grupo"><legend>Entornos</legend>{Object.entries(ENTORNOS).map(([k, x]) => <label key={k} className="check"><input type="checkbox" checked={f.entornos.includes(k)} onChange={() => alternar('entornos', k)} />{x}</label>)}</fieldset>
        <fieldset className="adm-grupo"><legend>Depende de</legend>{lista.filter((x) => x.id !== c?.id).map((x) => <label key={x.id} className="check"><input type="checkbox" checked={f.depende_de.includes(x.id)} onChange={() => alternar('depende_de', x.id)} />{x.nombre}</label>)}</fieldset>
        <div className="adm-campos"><label>Responsable<input maxLength={80} value={f.responsable} onChange={(e) => set('responsable', e.target.value)} /></label><label>Costo<input maxLength={120} value={f.costo} onChange={(e) => set('costo', e.target.value)} /></label></div>
        <label>Datos personales que maneja<input maxLength={200} value={f.datos} onChange={(e) => set('datos', e.target.value)} /></label>
        <label>Enlace<input value={f.enlace} onChange={(e) => set('enlace', e.target.value)} placeholder="https://…" pattern="(https://|/).*" /></label>
        <label>Nota<textarea rows={2} maxLength={500} value={f.nota} onChange={(e) => set('nota', e.target.value)} /></label>
        <p className="nota">No escribas contraseñas ni claves aquí.</p>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="acciones"><button className="boton primario" disabled={ocupado}>{ocupado ? 'Guardando…' : 'Guardar'}</button><button type="button" className="boton" onClick={() => (c ? setEditar(false) : onCerrar())}>Volver</button></div>
      </form>
    </Modal>
  )
}
