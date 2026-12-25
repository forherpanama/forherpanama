// Salones y profesionales independientes: listado con sus números y ficha para administrarlos.
import { useState } from 'react'
import { Ico, Kpi, dinero, nombreServ } from '../salon/comun.jsx'
import { ElegirIdiomas, listaIdiomas } from '../Idiomas.jsx'
import { EditorFotos } from '../Fotos.jsx'
import { TablaCitas } from './Citas.jsx'
import { TablaPromos, TablaResenas } from './Contenido.jsx'
import { Buscar, Cabecera, Cargando, Interruptor, Motivo, Periodo, Situacion, accion, fecha, noAtendidas, plano, situacion, useDatos } from './comun.jsx'

export function Negocios({ api, tipo }) {
  const [dias, setDias] = useState(30)
  const [q, setQ] = useState('')
  const [f, setF] = useState('')
  const [d, cargar, error] = useDatos(api, 'admin_negocios', { p_tipo: tipo, p_dias: dias }, 60000)
  const lista = (d ?? []).filter((s) => (!f || situacion(s) === f) && plano(`${s.nombre} ${s.zona_texto} ${listaIdiomas(s.idiomas)}`).includes(plano(q)))
  const n = (k) => (d ?? []).filter((s) => situacion(s) === k).length
  return (
    <section className="vista">
      <Cabecera titulo={tipo === 'salon' ? 'Salones' : 'Profesionales independientes'} nota="No atendidas: rechazó, canceló o no respondió a tiempo."><Periodo dias={dias} setDias={setDias} /></Cabecera>
      <div className="herramientas izquierda"><Buscar valor={q} onCambio={setQ} txt="Nombre, zona o idioma" />
        <div className="chips">{[['', 'Todos', d?.length ?? 0], ['disponible', 'Disponibles', n('disponible')], ['apagado', 'Ocupados', n('apagado')], ['suspendido', 'Suspendidos', n('suspendido')]].map(([k, x, c]) => <button key={k} className={`chip ${f === k ? 'sel' : ''}`} aria-pressed={f === k} onClick={() => setF(k)}>{x} · {c}</button>)}</div></div>
      {!d ? <Cargando error={error} reintentar={cargar} /> : !lista.length ? <div className="tarjeta vacio"><p>Nadie coincide con estos filtros.</p></div> :
        <div className="tarjeta adm-tabla"><table className="tabla"><thead><tr><th>Negocio</th><th>Estado</th><th className="num">Atendidas</th><th className="num">No atendidas</th><th className="num">Cobrado</th><th className="num">Calificación</th><th className="num">Servicios</th></tr></thead><tbody>
          {lista.map((s) => <tr key={s.id} className="clic" onClick={() => { window.location.hash = `negocio/${s.id}` }}>
            <td><a className="adm-negocio" href={`#negocio/${s.id}`}><span className="logo-salon" style={{ background: s.color }}>{s.nombre[0]}</span><span><b>{s.nombre}</b><small>{s.zona_texto} · {(s.idiomas ?? ['es']).map((x) => x.toUpperCase()).join(' ')}{!s.con_cuenta && ' · sin cuenta'}{s.es_demo && ' · de prueba'}</small></span></a></td>
            <td><Situacion s={s} /></td><td className="num">{s.cifras.atendidas}</td><td className="num">{noAtendidas(s.cifras)}</td><td className="num">{dinero(s.cifras.cobrado)}</td>
            <td className="num">{s.calificacion ? `${Number(s.calificacion).toFixed(1)} (${s.resenas})` : '—'}</td><td className="num">{s.servicios}{s.en_revision > 0 && <small>{s.en_revision} en revisión</small>}</td></tr>)}
        </tbody></table></div>}
    </section>
  )
}

export function Negocio(ctx) {
  const { api, detalle, setAviso } = ctx
  const id = Number(detalle)
  const [dias, setDias] = useState(30)
  const [tab, setTab] = useState('resumen')
  const [susp, setSusp] = useState(false)
  const [x, cargar, error] = useDatos(api, 'admin_negocio', { p_id: id, p_dias: dias })
  if (!x) return <Cargando error={error} reintentar={cargar} />
  const s = x.negocio, c = x.cifras, salon = s.tipo === 'salon'
  const hacer = async (...a) => { if (await accion(ctx, ...a)) await cargar() }
  const TABS = [['resumen', 'Resumen'], ['citas', 'Citas'], ['servicios', `Servicios · ${x.servicios.length}`], ...(salon ? [['equipo', `Equipo · ${x.equipo.length}`]] : []), ['fotos', 'Fotos'], ['promociones', `Promociones · ${x.promociones.length}`], ['resenas', `Reseñas · ${x.resenas.length}`], ['configuracion', 'Configuración']]
  return (
    <section className="vista">
      <a className="enlace adm-volver" href={salon ? '#salones' : '#profesionales'}><Ico n="izq" />{salon ? 'Salones' : 'Profesionales'}</a>
      <div className="vista-cab"><div className="ficha-cab"><span className="logo-salon" style={{ background: s.color }}>{s.nombre[0]}</span><div><h1>{s.nombre}</h1><p className="nota">{s.zona_texto} · desde el {fecha(s.created_at)}</p></div><Situacion s={s} /></div>
        <div className="herramientas">{s.alta === 'en_revision' ? null : s.verificado ? <button className="boton" onClick={() => setSusp(true)}>Suspender</button> : <button className="boton primario" onClick={() => hacer('reactivar_negocio', id, {}, 'Reactivado: vuelve a aparecer en la app')}>Reactivar</button>}</div></div>
      {s.alta === 'en_revision' && <div className="tarjeta alerta"><b>Negocio nuevo por aprobar</b><p><a className="enlace" href="#altas">Revisarlo en Negocios por aprobar</a></p></div>}
      {!s.verificado && s.alta !== 'en_revision' && <div className="tarjeta alerta"><b>Suspendido{x.suspension ? ` el ${fecha(x.suspension.desde)}` : ''}</b><p>{x.suspension?.motivo ?? 'Sin motivo registrado.'}</p></div>}
      <div className="chips adm-tabs" role="tablist">{TABS.map(([k, t]) => <button key={k} role="tab" aria-selected={tab === k} className={`chip ${tab === k ? 'sel' : ''}`} onClick={() => setTab(k)}>{t}</button>)}</div>

      {tab === 'resumen' && <>
        <div><Periodo dias={dias} setDias={setDias} /></div>
        <div className="kpis"><Kpi valor={c.atendidas} txt="Atendidas" /><Kpi valor={noAtendidas(c)} txt="No atendidas" nota={`${c.rechazadas} rechazadas · ${c.canceladas_negocio} canceladas · ${c.sin_respuesta} sin respuesta`} /><Kpi valor={c.pendientes} txt="Pendientes" /><Kpi valor={c.canceladas_otras + c.no_llego} txt="Por la clienta" nota={`${c.canceladas_otras} canceladas · ${c.no_llego} no llegó`} /><Kpi valor={dinero(c.cobrado)} txt="Cobrado" nota={c.por_cobrar ? `${c.por_cobrar} sin cobro registrado` : ''} /></div>
        <div className="tarjeta"><h2>Datos</h2><table className="tabla datos"><tbody>
          <tr><th>Cuenta</th><td>{x.duena ? <>{x.duena.nombre} · {x.duena.correo}</> : 'Sin cuenta vinculada'}</td></tr>
          <tr><th>Dónde atiende</th><td>{[s.ofrece_salon && 'En el salón', s.ofrece_domicilio && `A domicilio, hasta ${Number(s.radio_km)} km`].filter(Boolean).join(' · ')}</td></tr>
          <tr><th>Horario</th><td>{s.hora_apertura.slice(0, 5)} a {s.hora_cierre.slice(0, 5)}</td></tr>
          <tr><th>Idiomas</th><td>{listaIdiomas(s.idiomas)}</td></tr>
          <tr><th>Teléfono</th><td>{s.telefono || '—'}</td></tr>{s.direccion && <tr><th>Dirección</th><td>{s.direccion}</td></tr>}
        </tbody></table></div></>}
      {tab === 'citas' && <TablaCitas api={api} args={{ p_dias: 90, p_salon: id }} sinNegocio />}
      {tab === 'servicios' && <div className="tarjeta adm-tabla"><table className="tabla"><thead><tr><th>Servicio</th><th className="num">Precio</th><th className="num">Duración</th><th>Dónde</th><th className="num">Atendidos</th><th>Revisión</th><th>En la app</th></tr></thead><tbody>
        {x.servicios.map((v) => <tr key={v.clave}><td>{nombreServ(v.clave)}</td><td className="num">{dinero(v.precio)}</td><td className="num">{v.duracion} min</td><td>{[v.en_salon && 'Salón', v.a_domicilio && 'Domicilio'].filter(Boolean).join(' y ') || '—'}</td><td className="num">{v.atendidas}</td>
          <td>{v.revision === 'aprobado' ? 'Aprobado' : <a className="enlace" href="#certificados">{v.revision === 'en_revision' ? 'En revisión' : 'Rechazado'}</a>}</td>
          <td>{v.revision !== 'aprobado' ? 'Aún no se ve' : <Interruptor on={v.activo} si="Visible" no="En pausa" nombre={`${nombreServ(v.clave)} en la app`} onCambio={() => hacer('servicio_visible', id, { servicio: v.clave, valor: !v.activo }, v.activo ? 'Servicio en pausa' : 'Servicio visible')} />}</td></tr>)}
      </tbody></table></div>}
      {tab === 'equipo' && (!x.equipo.length ? <div className="tarjeta vacio"><p>Este salón no ha agregado colaboradoras.</p></div> : <div className="tarjeta adm-tabla"><table className="tabla"><thead><tr><th>Colaboradora</th><th>Relación</th><th>Estado</th><th>For Her Pro</th><th className="num">Atendidas</th></tr></thead><tbody>
        {x.equipo.map((e) => <tr key={e.id}><td><b>{e.nombre}</b><small>{e.especialidad}</small></td><td>{{ titular: 'Dueña', empleada: 'Trabaja en el salón', independiente: 'Independiente' }[e.relacion]}</td><td>{e.activo ? 'Activa' : 'En pausa'}</td><td>{e.cuenta ? 'Con cuenta' : 'Sin cuenta'}</td><td className="num">{e.atendidas}</td></tr>)}</tbody></table></div>)}
      {tab === 'fotos' && <div className="tarjeta dir-editor"><EditorFotos api={api} salon={s} setAviso={setAviso} /></div>}
      {tab === 'promociones' && <TablaPromos lista={x.promociones} sinNegocio cambiar={(p) => hacer('promocion_activa', p.id, { valor: !p.activa }, p.activa ? 'Promoción en pausa' : 'Promoción activa')} />}
      {tab === 'resenas' && <TablaResenas lista={x.resenas} sinNegocio hacer={hacer} />}
      {tab === 'configuracion' && <Configuracion key={s.nombre + s.hora_cierre} s={s} guardar={async ({ idiomas, ...f }) => { const { error: e } = await api.rpc('admin_idiomas', { p_salon: id, p_idiomas: idiomas }); if (e) { setAviso('No se pudieron guardar los idiomas'); return } await hacer('editar_negocio', id, f, 'Configuración guardada') }} />}
      {susp && <Motivo titulo={`Suspender ${s.nombre}`} texto="Dejará de aparecer en la app y no recibirá reservas nuevas. Sus citas confirmadas siguen en pie. Verá este motivo en su panel." boton="Suspender" onCerrar={() => setSusp(false)} onListo={async (motivo) => { if (await accion(ctx, 'suspender_negocio', id, { motivo }, 'Negocio suspendido')) { setSusp(false); cargar() } }} />}
    </section>
  )
}

function Configuracion({ s, guardar }) {
  const [f, setF] = useState({ nombre: s.nombre, descripcion: s.descripcion, zona_texto: s.zona_texto, direccion: s.direccion, telefono: s.telefono ?? '', hora_apertura: s.hora_apertura.slice(0, 5), hora_cierre: s.hora_cierre.slice(0, 5), ofrece_salon: s.ofrece_salon, ofrece_domicilio: s.ofrece_domicilio, radio_km: String(s.radio_km), idiomas: s.idiomas ?? ['es'] })
  const [ocupado, setOcupado] = useState(false)
  const campo = (k, txt, extra = {}) => <label>{txt}<input value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} {...extra} /></label>
  return (
    <form className="tarjeta adm-form" onSubmit={async (e) => { e.preventDefault(); setOcupado(true); await guardar({ ...f, radio_km: Number(f.radio_km) || 0 }); setOcupado(false) }}>
      <p className="nota">Estos datos también los edita el negocio. Tus cambios quedan en Actividad.</p>
      <div className="adm-campos">{campo('nombre', 'Nombre', { required: true, minLength: 2 })}{campo('telefono', 'Teléfono', { type: 'tel' })}{campo('zona_texto', 'Zona')}{campo('direccion', 'Dirección')}{campo('hora_apertura', 'Abre', { type: 'time', required: true })}{campo('hora_cierre', 'Cierra', { type: 'time', required: true })}</div>
      <label>Descripción<textarea rows={3} value={f.descripcion} onChange={(e) => setF({ ...f, descripcion: e.target.value })} /></label>
      <div className="herramientas izquierda">{s.tipo !== 'salon' && <small className="nota">Profesional: atiende siempre a domicilio.</small>}{(s.tipo === 'salon' ? [['ofrece_salon', 'Atiende en el salón'], ['ofrece_domicilio', 'Atiende a domicilio']] : []).map(([k, x]) => <label key={k} className="check"><input type="checkbox" checked={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.checked })} />{x}</label>)}
        {f.ofrece_domicilio && <label className="adm-filtro">Hasta <input className="corto" type="number" min="0" max="100" value={f.radio_km} onChange={(e) => setF({ ...f, radio_km: e.target.value })} /> km</label>}</div>
      <div className="herramientas izquierda"><b>Idiomas</b><ElegirIdiomas valor={f.idiomas} onCambio={(x) => setF({ ...f, idiomas: x })} /></div>
      <div><button className="boton primario" disabled={ocupado || !f.idiomas.length || (!f.ofrece_salon && !f.ofrece_domicilio)}>Guardar cambios</button></div>
    </form>
  )
}
