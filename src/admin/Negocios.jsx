// Salones y profesionales independientes: listado con sus números y ficha para administrarlos.
import { useState } from 'react'
import CampoCelular from '../CampoCelular.jsx'
import { celularMal } from '../negocio.js'
import { Ico, Kpi, dinero, precioServ, nombreServ } from '../salon/comun.jsx'
import { ElegirIdiomas, listaIdiomas } from '../Idiomas.jsx'
import { EditorFotos } from '../Fotos.jsx'
import { TablaCitas } from './Citas.jsx'
import { TablaPromos, TablaResenas } from './Contenido.jsx'
import { Buscar, Cabecera, Cargando, Interruptor, Motivo, Periodo, Situacion, accion, fecha, noAtendidas, plano, situacion, useDatos } from './comun.jsx'
import { tx } from '../idiomaPro.js'

export function Negocios({ api, tipo }) {
  const [dias, setDias] = useState(30)
  const [q, setQ] = useState('')
  const [f, setF] = useState('')
  const [d, cargar, error] = useDatos(api, 'admin_negocios', { p_tipo: tipo, p_dias: dias }, 60000)
  const lista = (d ?? []).filter((s) => (!f || situacion(s) === f) && plano(`${s.nombre} ${s.zona_texto} ${listaIdiomas(s.idiomas)}`).includes(plano(q)))
  const n = (k) => (d ?? []).filter((s) => situacion(s) === k).length
  return (
    <section className="vista">
      <Cabecera titulo={tipo === 'salon' ? tx('Salones') : tx('Profesionales independientes')} nota={tx('No atendidas: rechazó, canceló o no respondió a tiempo.')}><Periodo dias={dias} setDias={setDias} /></Cabecera>
      <div className="herramientas izquierda"><Buscar valor={q} onCambio={setQ} txt={tx('Nombre, zona o idioma')} />
        <div className="chips">{[['', tx('Todos'), d?.length ?? 0], ['disponible', tx('Disponibles'), n('disponible')], ['apagado', tx('Ocupados'), n('apagado')], ['suspendido', tx('Suspendidos'), n('suspendido')]].map(([k, x, c]) => <button key={k} className={`chip ${f === k ? 'sel' : ''}`} aria-pressed={f === k} onClick={() => setF(k)}>{x} · {c}</button>)}</div></div>
      {!d ? <Cargando error={error} reintentar={cargar} /> : !lista.length ? <div className="tarjeta vacio"><p>{tx('Nadie coincide con estos filtros.')}</p></div> :
        <div className="tarjeta adm-tabla"><table className="tabla"><thead><tr><th>{tx('Negocio')}</th><th>{tx('Estado')}</th><th className="num">{tx('Atendidas')}</th><th className="num">{tx('No atendidas')}</th><th className="num">{tx('Cobrado')}</th><th className="num">{tx('Calificación')}</th><th className="num">{tx('Servicios')}</th></tr></thead><tbody>
          {lista.map((s) => <tr key={s.id} className="clic" onClick={() => { window.location.hash = `negocio/${s.id}` }}>
            <td><a className="adm-negocio" href={`#negocio/${s.id}`}><span className="logo-salon" style={{ background: s.color }}>{s.nombre[0]}</span><span><b>{s.nombre}</b><small>{s.zona_texto} · {(s.idiomas ?? ['es']).map((x) => x.toUpperCase()).join(' ')}{!s.con_cuenta && tx(' · sin cuenta')}{s.es_demo && tx(' · de prueba')}</small></span></a></td>
            <td><Situacion s={s} /></td><td className="num">{s.cifras.atendidas}</td><td className="num">{noAtendidas(s.cifras)}</td><td className="num">{dinero(s.cifras.cobrado)}</td>
            <td className="num">{s.calificacion ? `${Number(s.calificacion).toFixed(1)} (${s.resenas})` : '—'}</td><td className="num">{s.servicios}{s.en_revision > 0 && <small>{s.en_revision}{tx(' en revisión')}</small>}</td></tr>)}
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
  const TABS = [['resumen', tx('Resumen')], ['citas', tx('Citas')], ['servicios', tx('Servicios · {0}', x.servicios.length)], ...(salon ? [['equipo', tx('Equipo · {0}', x.equipo.length)]] : []), ['fotos', tx('Fotos')], ['promociones', tx('Promociones · {0}', x.promociones.length)], ['resenas', tx('Reseñas · {0}', x.resenas.length)], ['configuracion', tx('Configuración')]]
  return (
    <section className="vista">
      <a className="enlace adm-volver" href={salon ? '#salones' : '#profesionales'}><Ico n="izq" />{salon ? tx('Salones') : tx('Profesionales')}</a>
      <div className="vista-cab"><div className="ficha-cab"><span className="logo-salon" style={{ background: s.color }}>{s.nombre[0]}</span><div><h1>{s.nombre}</h1><p className="nota">{s.zona_texto}{tx(' · desde el ')}{fecha(s.created_at)}</p></div><Situacion s={s} /></div>
        <div className="herramientas">{s.alta === 'en_revision' ? null : s.verificado ? <button className="boton" onClick={() => setSusp(true)}>{tx('Suspender')}</button> : <button className="boton primario" onClick={() => hacer('reactivar_negocio', id, {}, tx('Reactivado: vuelve a aparecer en la app'))}>{tx('Reactivar')}</button>}</div></div>
      {s.alta === 'en_revision' && <div className="tarjeta alerta"><b>{tx('Negocio nuevo por aprobar')}</b><p><a className="enlace" href="#altas">{tx('Revisarlo en Negocios por aprobar')}</a></p></div>}
      {!s.verificado && s.alta !== 'en_revision' && <div className="tarjeta alerta"><b>{tx('Suspendido')}{x.suspension ? tx(' el {0}', fecha(x.suspension.desde)) : ''}</b><p>{x.suspension?.motivo ?? tx('Sin motivo registrado.')}</p></div>}
      <div className="chips adm-tabs" role="tablist">{TABS.map(([k, t]) => <button key={k} role="tab" aria-selected={tab === k} className={`chip ${tab === k ? 'sel' : ''}`} onClick={() => setTab(k)}>{t}</button>)}</div>

      {tab === 'resumen' && <>
        <div><Periodo dias={dias} setDias={setDias} /></div>
        <div className="kpis"><Kpi valor={c.atendidas} txt={tx('Atendidas')} /><Kpi valor={noAtendidas(c)} txt={tx('No atendidas')} nota={tx('{0} rechazadas · {1} canceladas · {2} sin respuesta', c.rechazadas, c.canceladas_negocio, c.sin_respuesta)} /><Kpi valor={c.pendientes} txt={tx('Pendientes')} /><Kpi valor={c.canceladas_otras + c.no_llego} txt={tx('Por la clienta')} nota={tx('{0} canceladas · {1} no llegó', c.canceladas_otras, c.no_llego)} /><Kpi valor={dinero(c.cobrado)} txt={tx('Cobrado')} nota={c.por_cobrar ? tx('{0} sin cobro registrado', c.por_cobrar) : ''} /></div>
        <div className="tarjeta"><h2>{tx('Datos')}</h2><table className="tabla datos"><tbody>
          <tr><th>{tx('Cuenta')}</th><td>{x.duena ? <>{x.duena.nombre} · {x.duena.correo}</> : tx('Sin cuenta vinculada')}</td></tr>
          <tr><th>{tx('Dónde atiende')}</th><td>{[s.ofrece_salon && tx('En el salón'), s.ofrece_domicilio && tx('A domicilio, hasta {0} km', Number(s.radio_km))].filter(Boolean).join(' · ')}</td></tr>
          <tr><th>{tx('Horario')}</th><td>{s.hora_apertura.slice(0, 5)} a {s.hora_cierre.slice(0, 5)}</td></tr>
          <tr><th>{tx('Idiomas')}</th><td>{listaIdiomas(s.idiomas)}</td></tr>
          <tr><th>{tx('Teléfono')}</th><td>{[s.telefono, s.telefono_fijo].filter(Boolean).join(' · ') || '—'}</td></tr>{s.direccion && <tr><th>{tx('Dirección')}</th><td>{s.direccion}</td></tr>}
        </tbody></table></div></>}
      {tab === 'citas' && <TablaCitas api={api} args={{ p_dias: 90, p_salon: id }} sinNegocio />}
      {tab === 'servicios' && <div className="tarjeta adm-tabla"><table className="tabla"><thead><tr><th>{tx('Servicio')}</th><th className="num">{tx('Precio')}</th><th className="num">{tx('Duración')}</th><th>{tx('Dónde')}</th><th className="num">{tx('Atendidos')}</th><th>{tx('Revisión')}</th><th>{tx('En la app')}</th></tr></thead><tbody>
        {x.servicios.map((v) => <tr key={v.clave}><td>{nombreServ(v.clave)}</td><td className="num">{v.precio ? precioServ(v.precio) : tx('Sin precio')}</td><td className="num">{v.duracion} min</td><td>{[v.en_salon && tx('Salón'), v.a_domicilio && tx('Domicilio')].filter(Boolean).join(tx(' y ')) || '—'}</td><td className="num">{v.atendidas}</td>
          <td>{v.revision === 'aprobado' ? tx('Aprobado') : <a className="enlace" href="#certificados">{v.revision === 'en_revision' ? tx('En revisión') : tx('Rechazado')}</a>}</td>
          <td>{v.revision !== 'aprobado' ? tx('Aún no se ve') : <Interruptor on={v.activo} si={tx('Visible')} no={tx('En pausa')} nombre={tx('{0} en la app', nombreServ(v.clave))} onCambio={() => hacer('servicio_visible', id, { servicio: v.clave, valor: !v.activo }, v.activo ? tx('Servicio en pausa') : tx('Servicio visible'))} />}</td></tr>)}
      </tbody></table></div>}
      {tab === 'equipo' && (!x.equipo.length ? <div className="tarjeta vacio"><p>{tx('Este salón no ha agregado colaboradoras.')}</p></div> : <div className="tarjeta adm-tabla"><table className="tabla"><thead><tr><th>{tx('Colaboradora')}</th><th>{tx('Relación')}</th><th>{tx('Estado')}</th><th>For Her Pro</th><th className="num">{tx('Atendidas')}</th></tr></thead><tbody>
        {x.equipo.map((e) => <tr key={e.id}><td><b>{e.nombre}</b><small>{e.especialidad}</small></td><td>{{ titular: tx('Dueña'), empleada: tx('Trabaja en el salón'), independiente: tx('Independiente') }[e.relacion]}</td><td>{e.activo ? tx('Activa') : tx('En pausa')}</td><td>{e.cuenta ? tx('Con cuenta') : tx('Sin cuenta')}</td><td className="num">{e.atendidas}</td></tr>)}</tbody></table></div>)}
      {tab === 'fotos' && <div className="tarjeta dir-editor"><EditorFotos api={api} salon={s} setAviso={setAviso} /></div>}
      {tab === 'promociones' && <TablaPromos lista={x.promociones} sinNegocio cambiar={(p) => hacer('promocion_activa', p.id, { valor: !p.activa }, p.activa ? tx('Promoción en pausa') : tx('Promoción activa'))} />}
      {tab === 'resenas' && <TablaResenas lista={x.resenas} sinNegocio hacer={hacer} />}
      {tab === 'configuracion' && <Configuracion key={s.nombre + s.hora_cierre} s={s} guardar={async ({ idiomas, ...f }) => { const { error: e } = await api.rpc('admin_idiomas', { p_salon: id, p_idiomas: idiomas }); if (e) { setAviso(tx('No se pudieron guardar los idiomas')); return } await hacer('editar_negocio', id, f, tx('Configuración guardada')) }} />}
      {susp && <Motivo titulo={tx('Suspender {0}', s.nombre)} texto={tx('Dejará de aparecer en la app y no recibirá reservas nuevas. Sus citas confirmadas siguen en pie. Verá este motivo en su panel.')} boton={tx('Suspender')} onCerrar={() => setSusp(false)} onListo={async (motivo) => { if (await accion(ctx, 'suspender_negocio', id, { motivo }, tx('Negocio suspendido'))) { setSusp(false); cargar() } }} />}
    </section>
  )
}

function Configuracion({ s, guardar }) {
  const [f, setF] = useState({ nombre: s.nombre, descripcion: s.descripcion, zona_texto: s.zona_texto, direccion: s.direccion, telefono: s.telefono ?? '', hora_apertura: s.hora_apertura.slice(0, 5), hora_cierre: s.hora_cierre.slice(0, 5), radio_km: String(s.radio_km), idiomas: s.idiomas ?? ['es'] })
  const [ocupado, setOcupado] = useState(false)
  const [mal, setMal] = useState('')
  const campo = (k, txt, extra = {}) => <label>{txt}<input value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} {...extra} /></label>
  return (
    <form className="tarjeta adm-form" onSubmit={async (e) => { e.preventDefault(); if (celularMal(f.telefono, s.telefono, s.tipo === 'salon')) { setMal(s.tipo === 'salon' ? tx('Escribe un celular (6123-4567) o un teléfono fijo (225-1234). Si es de otro país, empieza con + y su código.') : tx('El celular debe tener 8 números y empezar con 6, como 6123-4567. Si es de otro país, empieza con + y su código.')); return } setOcupado(true); await guardar({ ...f, radio_km: Number(f.radio_km) || 0 }); setOcupado(false) }}>
      <p className="nota">{tx('Estos datos también los edita el negocio. Tus cambios quedan en Actividad.')}</p>
      <div className="adm-campos">{campo('nombre', tx('Nombre'), { required: true, minLength: 2 })}<label>{tx('Teléfono')}<CampoCelular autoComplete="off" fijo={s.tipo === 'salon'} value={f.telefono} onChange={(v) => { setMal(''); setF({ ...f, telefono: v }) }} /></label>{campo('zona_texto', tx('Zona'))}{campo('direccion', tx('Dirección'))}{campo('hora_apertura', tx('Abre'), { type: 'time', required: true })}{campo('hora_cierre', tx('Cierra'), { type: 'time', required: true })}</div>
      <label>{tx('Descripción')}<textarea rows={3} value={f.descripcion} onChange={(e) => setF({ ...f, descripcion: e.target.value })} /></label>
      <div className="herramientas izquierda"><small className="nota">{s.tipo === 'salon' ? tx('Salón: atiende solo en su local.') : tx('Profesional: atiende siempre a domicilio.')}</small>
        {s.tipo !== 'salon' && <label className="adm-filtro">{tx('Hasta ')}<input className="corto" type="number" min="1" max="60" value={f.radio_km} onChange={(e) => setF({ ...f, radio_km: e.target.value })} /> km</label>}</div>
      <div className="herramientas izquierda"><b>{tx('Idiomas')}</b><ElegirIdiomas valor={f.idiomas} onCambio={(x) => setF({ ...f, idiomas: x })} /></div>
      {mal && <p className="error" role="alert">{mal}</p>}
      <div><button className="boton primario" disabled={ocupado || !f.idiomas.length}>{tx('Guardar cambios')}</button></div>
    </form>
  )
}
