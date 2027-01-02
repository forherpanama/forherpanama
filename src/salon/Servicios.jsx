// Catálogo de servicios del salón: precio, duración, quién lo hace y reglas
import { useState } from 'react'
import { Ico, Kpi, Modal, precioServ, unDecimal, nombreServ, ZONAS, ACTIVAS, serviciosDe } from './comun.jsx'
import { tx } from '../idiomaPro.js'
import { Niveles } from '../Niveles.jsx'
import { useDocumentos } from '../Documentos.jsx'
import { documentosDe } from '../documentos.js'

export default function Servicios({ api, d, salon, recargar, setAviso }) {
  const [zona, setZona] = useState('')
  const [q, setQ] = useState('')
  const [editar, setEditar] = useState(null)
  const { filas } = useDocumentos(api, salon)
  const alDia = salon.verificado !== false && !!filas && documentosDe(salon.tipo).every(([k, obligatorio]) => !obligatorio || filas.some((f) => f.tipo === k && f.estado === 'aprobado'))
  // Asociada: el salón, con sus documentos aprobados; la independiente, con el certificado de ese servicio aprobado
  const nivelDe = (s) => ((salon.tipo === 'independiente' ? !!s.revision_en && s.revision === 'aprobado' : alDia) ? 1 : 0)
  const zonaDe = (k) => d.catalogo.find((c) => c.clave === k)?.zona
  const quienes = (s) => {
    const asignadas = (s.profesionales ?? []).map((id) => d.equipo.find((e) => e.id === id)).filter(Boolean)
    if (asignadas.length) return asignadas
    return d.equipo.filter((e) => e.activo && (e.especialidades ?? []).includes(s.servicio_clave))
  }
  const reservas = {}
  for (const c of d.citas.filter((c) => [...ACTIVAS, 'completada'].includes(c.estado))) for (const k of serviciosDe(c)) reservas[k] = (reservas[k] || 0) + 1
  const masReservado = Object.entries(reservas).sort((a, b) => b[1] - a[1])[0]
  let lista = d.servicios
  if (zona) lista = lista.filter((s) => zonaDe(s.servicio_clave) === zona)
  if (q.trim()) lista = lista.filter((s) => nombreServ(s.servicio_clave).toLowerCase().includes(q.trim().toLowerCase()))
  const faltan = d.catalogo.filter((c) => !d.servicios.some((s) => s.servicio_clave === c.clave))

  return (
    <section className="vista">
      <header className="vista-cab">
        <div><h1>{tx('Servicios')}</h1><p className="nota">{tx('Las zonas son las mismas que ve la clienta en la app.')}</p></div>
        <div className="herramientas"><button className="boton primario" disabled={!faltan.length} onClick={() => setEditar({ nuevo: true })}><Ico n="mas" />{tx('Nuevo servicio')}</button></div>
      </header>
      <div className="kpis">
        <Kpi valor={d.servicios.filter((s) => s.activo).length} txt={tx('Servicios activos')} />
        <Kpi valor={d.servicios.filter((s) => !s.activo).length} txt={tx('Pausados')} />
        <Kpi valor={d.servicios.filter((s) => s.activo && !quienes(s).length).length} txt={tx('Sin quién los haga')} />
        <Kpi valor={masReservado ? nombreServ(masReservado[0]) : '—'} txt={tx('Más reservado')} nota={masReservado ? tx('{0} citas', masReservado[1]) : ''} />
      </div>
      <div className="herramientas izquierda">
        <label className="buscador"><Ico n="buscar" /><input placeholder={tx('Buscar servicio')} value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <div className="chips">{[['', tx('Todos')], ...Object.entries(ZONAS)].map(([k, t]) => <button key={k} className={`chip ${zona === k ? 'sel' : ''}`} onClick={() => setZona(k)}>{t}</button>)}</div>
      </div>
      <div className="tarjeta">
        <table className="tabla">
          <thead><tr><th>{tx('Servicio')}</th><th>{tx('Zona')}</th><th>{tx('Duración')}</th><th>{tx('Precio')}</th><th>{tx('Quién lo hace')}</th><th>{tx('Nivel')}</th><th>{tx('Estado')}</th><th /></tr></thead>
          <tbody>
            {lista.map((s) => { const q2 = quienes(s); return (
              <tr key={s.servicio_clave} className={s.activo ? '' : 'apagada'}>
                <td><b>{nombreServ(s.servicio_clave)}</b>{s.descripcion && <small className="bloque-texto">{s.descripcion}</small>}</td>
                <td>{ZONAS[zonaDe(s.servicio_clave)] ?? '—'}</td>
                <td>{s.duracion_min}{tx(' min')}{s.preparacion_min ? ` + ${s.preparacion_min}` : ''}</td>
                <td>{s.precio_centavos ? precioServ(s.precio_centavos) : tx('Sin precio')}</td>
                <td>{q2.length ? q2.map((e) => e.nombre).join(', ') : <span className="alerta-txt">{tx('Sin asignar')}</span>}</td>
                <td><Niveles n={nivelDe(s)} /></td>
                <td><span className={`estado ${s.activo ? 'es-aceptada' : 'es-cancelada'}`}>{s.activo ? tx('Activo') : tx('Pausado')}</span>{(s.revision ?? 'aprobado') !== 'aprobado' && <small className="bloque-revision">{s.revision === 'en_revision' ? tx('En revisión: sube el certificado desde For Her Pro') : tx('Certificado por corregir: {0}', s.revision_nota)}</small>}</td>
                <td><button className="boton chico" onClick={() => setEditar(s)}>{tx('Editar')}</button></td>
              </tr>) })}
          </tbody>
        </table>
      </div>
      {editar && <Editor api={api} d={d} salon={salon} s={editar} faltan={faltan} onCerrar={() => setEditar(null)} recargar={recargar} setAviso={setAviso} />}
    </section>
  )
}

function Editor({ api, d, salon, s, faltan, onCerrar, recargar, setAviso }) {
  const nuevo = !!s.nuevo
  const base = nuevo ? d.catalogo.find((c) => c.clave === faltan[0]?.clave) : null
  const [f, setF] = useState(nuevo ? {
    servicio_clave: base?.clave ?? '', precio: (base?.precio_base_centavos ?? 0) / 100, duracion_min: base?.duracion_min ?? 30, preparacion_min: 0,
    descripcion: '', pide_anticipo: false, activo: true, profesionales: [],
  } : { ...s, precio: s.precio_centavos ? s.precio_centavos / 100 : '', activo: s.activo || !s.precio_centavos })
  const [error, setError] = useState('')

  async function guardar(e) {
    e.preventDefault(); setError('')
    const fila = {
      precio_centavos: Math.round(Number(f.precio) * 100), duracion_min: Number(f.duracion_min), preparacion_min: Number(f.preparacion_min) || 0,
      descripcion: f.descripcion ?? '', en_salon: true, a_domicilio: false, pide_anticipo: !!f.pide_anticipo,
      activo: !!f.activo, profesionales: f.profesionales ?? [],
    }
    if (!(fila.precio_centavos > 0) || !(fila.duracion_min > 0)) { setError(tx('Precio y duración deben ser mayores que cero.')); return }
    const { error: er } = nuevo
      ? await api.from('servicios_salon').insert({ salon_id: salon.id, servicio_clave: f.servicio_clave, ...fila })
      : await api.from('servicios_salon').update(fila).eq('salon_id', salon.id).eq('servicio_clave', s.servicio_clave)
    if (er) { setError(tx('No se pudo guardar: ') + (er.message ?? '')); return }
    setAviso(nuevo && salon.tipo === 'independiente' ? tx('Servicio guardado: sube tu certificado desde For Her Pro para publicarlo') : fila.activo ? tx('Servicio guardado') : tx('Servicio guardado y pausado: no se muestra a las clientas')); await recargar(); onCerrar()
  }

  return (
    <Modal titulo={nuevo ? tx('Nuevo servicio') : tx('Editar · {0}', nombreServ(s.servicio_clave))} onCerrar={onCerrar} ancho={640}>
      <form className="formulario" onSubmit={guardar}>
        {nuevo && <label>{tx('Servicio del catálogo de For Her')}<select value={f.servicio_clave} onChange={(e) => { const c = d.catalogo.find((x) => x.clave === e.target.value); setF({ ...f, servicio_clave: e.target.value, precio: c.precio_base_centavos / 100, duracion_min: c.duracion_min }) }}>
          {Object.entries(ZONAS).map(([z, nombre]) => { const xs = faltan.filter((c) => c.zona === z); return xs.length > 0 && <optgroup key={z} label={nombre}>{xs.map((c) => <option key={c.clave} value={c.clave}>{nombreServ(c.clave)}</option>)}</optgroup> })}</select></label>}
        {nuevo && <p className="nota">{tx('El precio y la duración son una sugerencia: cámbialos por los tuyos.')}</p>}
        {d.catalogo.find((c) => c.clave === f.servicio_clave)?.solo_adultas && <p className="nota">{tx('Solo para mayores de 18 años. No subas fotos de este servicio.')}</p>}
        <div className="tres">
          <label>{tx('Precio ($)')}<input inputMode="decimal" value={f.precio} onChange={(e) => setF({ ...f, precio: unDecimal(e.target.value) })} /></label>
          <label>{tx('Duración (min)')}<input inputMode="numeric" value={f.duracion_min} onChange={(e) => setF({ ...f, duracion_min: e.target.value })} /></label>
          <label>{tx('Preparación (min)')}<input inputMode="numeric" value={f.preparacion_min} onChange={(e) => setF({ ...f, preparacion_min: e.target.value })} /></label>
        </div>
        <label>{tx('Descripción corta (la ve la clienta)')}<input value={f.descripcion ?? ''} onChange={(e) => setF({ ...f, descripcion: e.target.value })} maxLength={140} /></label>
        <fieldset><legend>{tx('Quién lo puede hacer')}</legend><div className="chips">
          {d.equipo.filter((e) => e.activo).map((e) => { const on = (f.profesionales ?? []).includes(e.id); return (
            <button type="button" key={e.id} className={`chip ${on ? 'sel' : ''}`} aria-pressed={on} onClick={() => setF({ ...f, profesionales: on ? f.profesionales.filter((x) => x !== e.id) : [...(f.profesionales ?? []), e.id] })}>{e.nombre}</button>) })}
        </div><p className="nota">{tx('Si no eliges a nadie, lo hacen las colaboradoras que tengan esta especialidad en su ficha.')}</p></fieldset>
        <fieldset><legend>{tx('Reglas')}</legend><div className="chips">
          <label className="check"><input type="checkbox" checked={!!f.pide_anticipo} onChange={(e) => setF({ ...f, pide_anticipo: e.target.checked })} />{tx('Pedir anticipo')}</label>
          <label className="check"><input type="checkbox" checked={!!f.activo} onChange={(e) => setF({ ...f, activo: e.target.checked })} />{tx('Visible en la app')}</label>
        </div></fieldset>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="acciones">
          <button className="boton primario">{tx('Guardar')}</button>
          {!nuevo && <button type="button" className="boton" onClick={() => setF({ ...f, activo: !f.activo })}>{f.activo ? tx('Pausar servicio') : tx('Reactivar servicio')}</button>}
          <button type="button" className="boton texto" onClick={onCerrar}>{tx('Cancelar')}</button>
        </div>
      </form>
    </Modal>
  )
}
