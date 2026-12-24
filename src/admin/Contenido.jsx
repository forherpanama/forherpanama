// Promociones, reseñas, certificados, reportes y actividad
import { MisPasskeys } from '../passkeys.jsx'
import { ChipsTema, TEMAS, contarTemas } from '../temas.jsx'
import { useCallback, useEffect, useState } from 'react'
import { Estrellas, Ico, dinero, nombreServ } from '../salon/comun.jsx'
import { Buscar, Cabecera, Cargando, Interruptor, Motivo, accion, cuando, fecha, plano, useDatos, valorPromo } from './comun.jsx'

const TIPOS_PROMO = { oferta_relampago: 'Oferta relámpago', promo_mes: 'Promoción del mes', cupon: 'Cupón', tarjeta_regalo: 'Tarjeta de regalo' }

export function TablaPromos({ lista, cambiar, sinNegocio }) {
  if (!lista.length) return <div className="tarjeta vacio"><p>No hay promociones.</p></div>
  const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Panama' })
  return <div className="tarjeta adm-tabla"><table className="tabla"><thead><tr><th>Promoción</th>{!sinNegocio && <th>De</th>}<th>Descuento</th><th>Vence</th><th className="num">Usos</th><th className="num">Descontado</th><th>En la app</th></tr></thead><tbody>
    {lista.map((p) => { const vencida = p.hasta && p.hasta < hoy; return <tr key={p.id}><td><b>{p.titulo}</b><small>{TIPOS_PROMO[p.tipo]} · {p.codigo}</small></td>{!sinNegocio && <td>{p.salon_id ? <a className="enlace" href={`#negocio/${p.salon_id}`}>{p.negocio}</a> : p.negocio}</td>}
      <td>{valorPromo(p)}</td><td>{p.hasta ? fecha(`${p.hasta}T12:00:00-05:00`) : 'Sin fecha'}{vencida && <small>Vencida</small>}</td><td className="num">{p.usos}{p.usos_max ? ` de ${p.usos_max}` : ''}</td><td className="num">{dinero(p.descontado)}</td>
      <td><Interruptor on={p.activa} si="Activa" no="En pausa" nombre={p.titulo} onCambio={() => cambiar(p)} /></td></tr> })}
  </tbody></table></div>
}

export function Promociones(ctx) {
  const [d, cargar, error] = useDatos(ctx.api, 'admin_promociones')
  const [q, setQ] = useState('')
  return <section className="vista"><Cabecera titulo="Promociones" nota="Cupones, ofertas y tarjetas de regalo de For Her y de los negocios. El código de las tarjetas de regalo se muestra incompleto." />
    <div className="herramientas izquierda"><Buscar valor={q} onCambio={setQ} txt="Título, código o negocio" /></div>
    {!d ? <Cargando error={error} reintentar={cargar} /> : <TablaPromos lista={d.filter((p) => plano(`${p.titulo} ${p.codigo} ${p.negocio}`).includes(plano(q)))} cambiar={async (p) => { if (await accion(ctx, 'promocion_activa', p.id, { valor: !p.activa }, p.activa ? 'Promoción en pausa' : 'Promoción activa')) cargar() }} />}
  </section>
}

export function TablaResenas({ lista, hacer, sinNegocio }) {
  const [oculta, setOculta] = useState(null)
  if (!lista.length) return <div className="tarjeta vacio"><p>No hay reseñas.</p></div>
  return <>
    <ul className="adm-resenas">{lista.map((r) => <li key={r.id} className={`tarjeta ${r.visible ? '' : 'apagada'}`}>
      <div className="adm-resena-cab"><Estrellas v={r.estrellas} /><span>{!sinNegocio && <a className="enlace" href={`#negocio/${r.salon_id}`}>{r.negocio}</a>}<small>{r.autora_nombre || 'Clienta'} · {fecha(r.created_at)} · cita n.º {r.cita_id}</small></span>
        {r.visible ? <button className="boton chico" onClick={() => setOculta(r)}>Ocultar</button> : <button className="boton chico primario" onClick={() => hacer('resena_visible', r.id, { valor: true }, 'La reseña vuelve a verse')}>Mostrar</button>}</div>
      {r.comentario && <p>{r.comentario}</p>}<ChipsTema etiquetas={r.etiquetas} />{r.respuesta_salon && <p className="nota">Respuesta: {r.respuesta_salon}</p>}{!r.visible && <b className="nota">Oculta en la app</b>}</li>)}</ul>
    {oculta && <Motivo titulo="Ocultar reseña" texto="Úsalo solo si la reseña incumple las normas: insultos, datos personales o contenido falso. Una mala calificación no es motivo." boton="Ocultar" onCerrar={() => setOculta(null)} onListo={async (motivo) => { await hacer('resena_visible', oculta.id, { valor: false, motivo }, 'Reseña oculta'); setOculta(null) }} />}
  </>
}

export function Resenas(ctx) {
  const [d, cargar, error] = useDatos(ctx.api, 'admin_resenas')
  const [f, setF] = useState('')
  const [s] = useDatos(ctx.api, 'admin_seguimiento'), [temas] = useDatos(ctx.api, 'admin_temas'), n = (s?.negocios.length ?? 0) + (s?.clientas.length ?? 0)
  const lista = (d ?? []).filter((r) => (f === 'bajas' ? r.estrellas <= 3 : f === 'ocultas' ? !r.visible : true))
  return <section className="vista"><Cabecera titulo="Reseñas" />
    <div className="chips">{[['', 'Todas'], ['bajas', '3 estrellas o menos'], ['ocultas', 'Ocultas'], ['seguimiento', `Seguimiento${n ? ` (${n})` : ''}`], ['temas', 'Temas']].map(([k, x]) => <button key={k} className={`chip ${f === k ? 'sel' : ''}`} aria-pressed={f === k} onClick={() => setF(k)}>{x}</button>)}</div>
    {f === 'seguimiento' ? <Seguimiento s={s} /> : f === 'temas' ? <Temas lista={temas} /> : !d ? <Cargando error={error} reintentar={cargar} /> : <TablaResenas lista={lista} hacer={async (...a) => { if (await accion(ctx, ...a)) await cargar() }} />}</section>
}

// En qué lo logra y en qué falla cada negocio, según los temas que marcan las clientas
export function Temas({ lista }) {
  if (!lista) return <Cargando />
  return <div className="tarjeta adm-tabla"><h2>Temas por negocio · últimos 90 días</h2>{!lista.length ? <p className="nota">Todavía nadie marcó temas en sus reseñas.</p> : <>
    <p className="nota"><b className="tema-bien">A favor</b> con 4 o 5 estrellas · <b className="tema-mal">por mejorar</b> con 1, 2 o 3. Primero, los que tienen más por mejorar.</p>
    <table className="tabla"><thead><tr><th>Negocio</th>{TEMAS.map(([k, x]) => <th key={k} className="num">{x}</th>)}</tr></thead><tbody>
      {lista.map((x) => { const n = contarTemas([x]); return <tr key={x.id}><td><a className="enlace" href={`#negocio/${x.id}`}><b>{x.nombre}</b></a><small>{x.tipo === 'salon' ? 'Salón' : 'Independiente'} · {x.resenas} {Number(x.resenas) === 1 ? 'reseña' : 'reseñas'}</small></td>
        {TEMAS.map(([k, y]) => { const [a, b] = n[k]; return <td key={k} className="num" aria-label={`${y}: ${a} a favor, ${b} por mejorar`}>{a + b ? <><b className="tema-bien">{a}</b> · <b className="tema-mal">{b}</b></> : '—'}</td> })}</tr> })}</tbody></table></>}</div>
}

// Quién necesita atención por sus calificaciones. La tabla señala; la decisión es de una persona
const NIVEL = { revision: ['Revisar el caso', 'es-no_show'], plan: ['Plan de mejora', 'es-solicitada'], atencion: ['Atención', 'es-en_curso'] }
const Nivel = ({ n }) => <span className={`estado ${NIVEL[n][1]}`}>{NIVEL[n][0]}</span>
function Seguimiento({ s }) {
  if (!s) return <Cargando />
  return <>
    <div className="tarjeta adm-tabla"><h2>Salones y profesionales · últimos 90 días</h2>{!s.negocios.length ? <p className="nota">Ninguno necesita atención.</p> : <table className="tabla"><thead><tr><th>Negocio</th><th>Promedio</th><th className="num">Reseñas</th><th className="num">De 1 o 2</th><th className="num">Sin responder</th><th>Paso sugerido</th></tr></thead><tbody>
      {s.negocios.map((x) => <tr key={x.id}><td><a className="enlace" href={`#negocio/${x.id}`}><b>{x.nombre}</b></a><small>{x.tipo === 'salon' ? 'Salón' : 'Independiente'}</small></td><td>{Number(x.promedio).toFixed(1)}</td><td className="num">{x.resenas}</td><td className="num">{x.bajas}</td><td className="num">{x.sin_responder}</td><td><Nivel n={x.nivel} /></td></tr>)}</tbody></table>}</div>
    <div className="tarjeta adm-tabla"><h2>Clientas · últimos 180 días</h2>{!s.clientas.length ? <p className="nota">Ninguna necesita atención.</p> : <table className="tabla"><thead><tr><th>Clienta</th><th className="num">No llegó</th><th className="num">Canceló</th><th>Paso sugerido</th></tr></thead><tbody>
      {s.clientas.map((x) => <tr key={x.id}><td><b>{x.nombre}</b><small><a className="enlace" href={`mailto:${x.correo}`}>{x.correo}</a></small></td><td className="num">{x.no_llego}</td><td className="num">{x.canceladas}</td><td><Nivel n={x.nivel} /></td></tr>)}</tbody></table>}</div>
    <p className="nota">Con menos de 5 reseñas no se sugiere un plan por el promedio. Antes de pausar a alguien, escucha a las dos partes. A las clientas no se las califica: aquí solo salen ausencias y cancelaciones. Las reglas están en el Manual de calificaciones.</p></>
}

const TIPOS_REPORTE = { cita: 'Una cita', salon: 'Un salón o profesional', clienta: 'Una clienta', resena: 'Una reseña', pago: 'Un pago', app: 'La app', seguridad: 'Seguridad', borrar_cuenta: 'Borrar su cuenta', otro: 'Otro' }
const ESTADOS_REPORTE = { recibido: 'Nuevo', en_revision: 'En revisión', resuelto: 'Resuelto' }
export function Reportes({ api, setAviso, inicio }) {
  const [d, cargar, error] = useDatos(api, 'admin_reportes', {}, 30000)
  const [f, setF] = useState('abiertos')
  const [ocupado, setOcupado] = useState(null)
  async function mover(r, estado) {
    setOcupado(r.id); const { error: e } = await api.rpc('atender_reporte', { p_id: r.id, p_estado: estado }); setOcupado(null)
    setAviso(e ? 'No se pudo guardar' : estado === 'resuelto' ? 'Reporte resuelto' : 'Reporte en revisión'); cargar(); inicio[1]()
  }
  const orden = { recibido: 0, en_revision: 1, resuelto: 2 }
  const lista = (d ?? []).filter((r) => (f === 'abiertos' ? r.estado !== 'resuelto' : r.estado === 'resuelto')).sort((a, b) => (b.tipo === 'seguridad') - (a.tipo === 'seguridad') || orden[a.estado] - orden[b.estado] || b.creado.localeCompare(a.creado))
  return <section className="vista"><Cabecera titulo="Reportes de ayuda" nota="Los de seguridad van primero. Responde al correo de la usuaria y marca aquí el resultado." />
    <div className="chips">{[['abiertos', 'Abiertos'], ['resueltos', 'Resueltos']].map(([k, x]) => <button key={k} className={`chip ${f === k ? 'sel' : ''}`} aria-pressed={f === k} onClick={() => setF(k)}>{x}</button>)}</div>
    {!d ? <Cargando error={error} reintentar={cargar} /> : !lista.length ? <div className="tarjeta vacio"><p>{f === 'abiertos' ? 'No hay reportes abiertos.' : 'Todavía no hay reportes resueltos.'}</p></div> : lista.map((r) => (
      <article key={r.id} className="tarjeta adm-reporte"><div className="adm-resena-cab"><h2>{TIPOS_REPORTE[r.tipo] ?? r.tipo}</h2><span className={`estado ${r.tipo === 'seguridad' ? 'es-no_show' : r.estado === 'recibido' ? 'es-solicitada' : r.estado === 'resuelto' ? 'es-completada' : 'es-en_curso'}`}>{ESTADOS_REPORTE[r.estado]}</span></div>
        <p>{r.detalle || 'Sin detalle.'}</p>
        <p className="nota">{cuando(r.creado)} · {r.nombre} · <a className="enlace" href={`mailto:${r.correo}`}>{r.correo}</a>{r.cita_id && <> · cita n.º {r.cita_id}{r.salon_id && <> con <a className="enlace" href={`#negocio/${r.salon_id}`}>{r.negocio}</a></>}</>}{r.clienta && <> · clienta: {r.clienta} (<a className="enlace" href={`mailto:${r.clienta_correo}`}>{r.clienta_correo}</a>)</>}</p>
        {r.estado !== 'resuelto' && <div className="acciones">{r.estado === 'recibido' && <button className="boton" disabled={ocupado === r.id} onClick={() => mover(r, 'en_revision')}>En revisión</button>}<button className="boton primario" disabled={ocupado === r.id} onClick={() => mover(r, 'resuelto')}>Marcar resuelto</button></div>}
      </article>))}
  </section>
}

const CAMPOS = { zona_texto: 'zona', hora_apertura: 'hora de apertura', hora_cierre: 'hora de cierre', ofrece_salon: 'atención en su espacio', ofrece_domicilio: 'atención a domicilio', radio_km: 'radio', descripcion: 'descripción', direccion: 'dirección', telefono: 'teléfono', en_revision: 'en revisión' }
const legible = (x) => (x ? x.replace(/^([a-z_]+):/, (m, k) => (k === 'cambió' ? m : `${nombreServ(k) || k}:`)).replace(/\b[a-z]+_[a-z]+\b|\b(descripcion|direccion|telefono)\b/g, (k) => CAMPOS[k] ?? k) : '—')
const ACCIONES = { suspender_negocio: 'Suspendió', reactivar_negocio: 'Reactivó', suspender_cuenta: 'Suspendió la cuenta', reactivar_cuenta: 'Reactivó la cuenta', servicio_visible: 'Cambió un servicio de', promocion_activa: 'Cambió la promoción', resena_visible: 'Moderó', editar_negocio: 'Editó', certificado: 'Revisó un certificado de', reporte: 'Atendió' }
export function Actividad({ api }) {
  const [d, cargar, error] = useDatos(api, 'admin_ver_actividad')
  return <section className="vista"><Cabecera titulo="Actividad" nota="Cada cambio hecho desde esta plataforma, con quién y cuándo. No se puede editar." />
    {!d ? <Cargando error={error} reintentar={cargar} /> : !d.length ? <div className="tarjeta vacio"><p>Aún no hay cambios registrados.</p></div> : <div className="tarjeta adm-tabla"><table className="tabla"><thead><tr><th>Cuándo</th><th>Quién</th><th>Qué hizo</th><th>Detalle</th></tr></thead><tbody>{d.map((a) => <tr key={a.id}><td>{cuando(a.en)}</td><td>{a.quien}</td><td>{ACCIONES[a.accion] ?? a.accion} <b>{a.objeto}</b></td><td>{legible(a.detalle)}</td></tr>)}</tbody></table></div>}
  </section>
}

// Lo sospechoso que frenó el servidor y el estado de las protecciones
const SOSPECHA = { limite: 'Demasiadas llamadas seguidas', otro_sitio: 'Envío desde otro sitio', sin_permiso: 'Intentos sin permiso', clave_interna: 'Clave interna equivocada' }
export function Seguridad({ api, setAviso }) {
  const [d, cargar, error] = useDatos(api, 'admin_seguridad', {}, 60000)
  const n = d?.eventos.reduce((a, x) => a + x.veces, 0), sin = d?.administradoras.filter((x) => !x.dos_pasos).length
  return <section className="vista"><Cabecera titulo="Seguridad" nota="Lo que el servidor frenó en los últimos 30 días. Se guarda la red de origen recortada, nunca la dirección completa, y se borra a los 90 días." />
    {!d ? <Cargando error={error} reintentar={cargar} /> : <>
      <div className="kpis"><div className="kpi"><b>{n}</b><span>intentos frenados</span></div><div className="kpi"><b>{d.tablas - d.sin_rls} de {d.tablas}</b><span>tablas con permisos por fila</span></div><div className="kpi"><b>{d.administradoras.length - sin} de {d.administradoras.length}</b><span>administradoras con 2 pasos</span></div></div>
      {!d.eventos.length ? <div className="tarjeta vacio"><p>Nada sospechoso en 30 días.</p></div> : <div className="tarjeta adm-tabla"><table className="tabla"><thead><tr><th>Cuándo</th><th>Qué pasó</th><th>Dónde</th><th>Red</th><th className="num">Veces</th></tr></thead>
        <tbody>{d.eventos.map((x) => <tr key={x.id}><td>{cuando(x.en)}</td><td>{SOSPECHA[x.tipo]}</td><td>{x.ruta}</td><td>{x.origen}</td><td className="num">{x.veces}</td></tr>)}</tbody></table></div>}
      <p className="nota">Los intentos de contraseña fallidos los vigila Amazon CloudWatch: si hay más de 30 en 5 minutos, llega un correo.</p></>}
    <div className="tarjeta"><h2>Mi acceso</h2><MisPasskeys api={api} setAviso={setAviso} /><p className="nota">La verificación en 2 pasos es obligatoria en administración, también si entras con passkey.</p></div>
  </section>
}

// Certificados de profesionales independientes
export function Certificados({ api, setAviso, inicio }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(false)
  const cargar = useCallback(async () => {
    const [sv, ce, sa] = await Promise.all([api.from('servicios_salon').select('*').in('revision', ['en_revision', 'rechazado']), api.from('certificados').select('salon_id, servicio_clave, nombre, created_at').order('created_at'), api.rpc('admin_negocios', { p_tipo: 'independiente', p_dias: 1 })])
    if (sv.error || ce.error || sa.error) { setError(true); return }
    setError(false)
    const lista = sv.data.map((s) => ({ ...s, salon: sa.data.find((x) => x.id === s.salon_id), cert: ce.data.find((c) => c.salon_id === s.salon_id && c.servicio_clave === s.servicio_clave) }))
    setD({ listos: lista.filter((s) => s.revision === 'en_revision' && s.cert).sort((a, b) => a.cert.created_at.localeCompare(b.cert.created_at)), faltan: lista.filter((s) => s.revision === 'en_revision' && !s.cert), rechazados: lista.filter((s) => s.revision === 'rechazado') })
  }, [api])
  useEffect(() => { cargar() }, [cargar])
  const fila = (s) => <li key={`${s.salon_id}-${s.servicio_clave}`}><b>{nombreServ(s.servicio_clave)}</b> · <a className="enlace" href={`#negocio/${s.salon_id}`}>{s.salon?.nombre}</a>{s.revision === 'rechazado' && <small>{s.revision_nota}</small>}</li>
  return <section className="vista"><Cabecera titulo="Certificados" nota="Al aprobar, el servicio aparece en la app al momento. Al rechazar, la profesional ve tu explicación y puede subir otro." />
    {!d ? <Cargando error={error} reintentar={cargar} /> : <>
      {!d.listos.length && <div className="tarjeta vacio"><p>No hay certificados pendientes.</p></div>}
      {d.listos.map((s) => <Ficha key={`${s.salon_id}-${s.servicio_clave}`} {...{ api, s, setAviso }} cargar={() => { cargar(); inicio[1]() }} />)}
      {d.faltan.length > 0 && <div className="tarjeta"><h2>Esperando que suban el certificado</h2><ul className="admin-lista">{d.faltan.map(fila)}</ul></div>}
      {d.rechazados.length > 0 && <div className="tarjeta"><h2>Rechazados</h2><ul className="admin-lista">{d.rechazados.map(fila)}</ul></div>}
    </>}</section>
}

function Ficha({ api, s, cargar, setAviso }) {
  const [ver, setVer] = useState(null)
  const [rechazar, setRechazar] = useState(false)
  const [nota, setNota] = useState('')
  const [ocupado, setOcupado] = useState(false)
  async function abrir() {
    const { data } = await api.from('certificados').select('archivo').eq('salon_id', s.salon_id).eq('servicio_clave', s.servicio_clave).maybeSingle()
    if (!data) { setAviso('No se pudo abrir el certificado'); return }
    if (data.archivo.startsWith('data:image/jpeg;')) { setVer({ img: data.archivo }); return }
    const bytes = Uint8Array.from(atob(data.archivo.split(',')[1]), (c) => c.charCodeAt(0))
    setVer({ pdf: URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' })) })
  }
  async function decidir(aprobar) {
    setOcupado(true)
    const { error } = await api.rpc('revisar_servicio', { p_salon: s.salon_id, p_servicio: s.servicio_clave, p_aprobar: aprobar, p_nota: nota })
    setOcupado(false)
    if (error) { setAviso(error.message || 'No se pudo guardar'); return }
    setAviso(aprobar ? 'Aprobado: ya aparece en la app' : 'Rechazado: la profesional verá tu explicación'); cargar()
  }
  return (
    <article className="tarjeta admin-ficha">
      <div><h2>{nombreServ(s.servicio_clave)}</h2><p><b>{s.salon?.nombre}</b> · {s.salon?.zona_texto}</p><p className="nota">{dinero(s.precio_centavos)} · {s.duracion_min} min · recibido el {fecha(s.cert.created_at)}</p></div>
      {!ver ? <button className="boton" onClick={abrir}><Ico n="buscar" />Ver certificado</button>
        : ver.img ? <img src={ver.img} alt={`Certificado de ${s.salon?.nombre} para ${nombreServ(s.servicio_clave)}`} />
          : <a className="boton" href={ver.pdf} target="_blank" rel="noreferrer">Abrir el PDF en otra pestaña</a>}
      {rechazar ? <form onSubmit={(e) => { e.preventDefault(); decidir(false) }}>
        <label>¿Qué falta o qué debe corregir?<textarea required maxLength={300} rows={3} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="La foto no se lee. Sube una más nítida." /></label>
        <div className="acciones"><button className="boton primario" disabled={ocupado}>Rechazar y avisar</button><button type="button" className="boton texto" onClick={() => setRechazar(false)}>Cancelar</button></div></form>
        : <div className="acciones"><button className="boton primario" disabled={ocupado || !ver} onClick={() => decidir(true)}>Aprobar</button><button className="boton" disabled={ocupado || !ver} onClick={() => setRechazar(true)}>Rechazar</button>{!ver && <span className="nota">Abre el certificado para decidir.</span>}</div>}
    </article>
  )
}
