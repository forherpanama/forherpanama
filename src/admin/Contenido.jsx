// Promociones, reseñas, certificados, reportes y actividad
import { MisPasskeys } from '../passkeys.jsx'
import { ChipsTema, TEMAS, contarTemas } from '../temas.jsx'
import { useCallback, useEffect, useState } from 'react'
import { Estrellas, dinero, nombreServ } from '../salon/comun.jsx'
import { CertificadosNegocio } from './Documentos.jsx'
import { Buscar, Cabecera, Cargando, Interruptor, Motivo, accion, cuando, fecha, plano, useDatos, valorPromo } from './comun.jsx'
import { LANG, tx } from '../idiomaPro.js'

const TIPOS_PROMO = { oferta_relampago: tx('Oferta relámpago'), promo_mes: tx('Promoción del mes'), cupon: tx('Cupón'), tarjeta_regalo: tx('Tarjeta de regalo') }

export function TablaPromos({ lista, cambiar, sinNegocio }) {
  if (!lista.length) return <div className="tarjeta vacio"><p>{tx('No hay promociones.')}</p></div>
  const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Panama' })
  return <div className="tarjeta adm-tabla"><table className="tabla"><thead><tr><th>{tx('Promoción')}</th>{!sinNegocio && <th>{tx('De')}</th>}<th>{tx('Descuento')}</th><th>{tx('Vence')}</th><th className="num">{tx('Usos')}</th><th className="num">{tx('Descontado')}</th><th>{tx('En la app')}</th></tr></thead><tbody>
    {lista.map((p) => { const vencida = p.hasta && p.hasta < hoy; return <tr key={p.id}><td><b>{p.titulo}</b><small>{TIPOS_PROMO[p.tipo]} · {p.codigo}</small></td>{!sinNegocio && <td>{p.salon_id ? <a className="enlace" href={`#negocio/${p.salon_id}`}>{p.negocio}</a> : p.negocio}</td>}
      <td>{valorPromo(p)}</td><td>{p.hasta ? fecha(`${p.hasta}T12:00:00-05:00`) : tx('Sin fecha')}{vencida && <small>{tx('Vencida')}</small>}</td><td className="num">{p.usos}{p.usos_max ? tx(' de {0}', p.usos_max) : ''}</td><td className="num">{dinero(p.descontado)}</td>
      <td><Interruptor on={p.activa} si={tx('Activa')} no={tx('En pausa')} nombre={p.titulo} onCambio={() => cambiar(p)} /></td></tr> })}
  </tbody></table></div>
}

export function Promociones(ctx) {
  const [d, cargar, error] = useDatos(ctx.api, 'admin_promociones')
  const [q, setQ] = useState('')
  return <section className="vista"><Cabecera titulo={tx('Promociones')} nota={tx('Cupones, ofertas y tarjetas de regalo de For Her y de los negocios. El código de las tarjetas de regalo se muestra incompleto.')} />
    <div className="herramientas izquierda"><Buscar valor={q} onCambio={setQ} txt={tx('Título, código o negocio')} /></div>
    {!d ? <Cargando error={error} reintentar={cargar} /> : <TablaPromos lista={d.filter((p) => plano(`${p.titulo} ${p.codigo} ${p.negocio}`).includes(plano(q)))} cambiar={async (p) => { if (await accion(ctx, 'promocion_activa', p.id, { valor: !p.activa }, p.activa ? tx('Promoción en pausa') : tx('Promoción activa'))) cargar() }} />}
  </section>
}

export function TablaResenas({ lista, hacer, sinNegocio }) {
  const [oculta, setOculta] = useState(null)
  if (!lista.length) return <div className="tarjeta vacio"><p>{tx('No hay reseñas.')}</p></div>
  return <>
    <ul className="adm-resenas">{lista.map((r) => <li key={r.id} className={`tarjeta ${r.visible ? '' : 'apagada'}`}>
      <div className="adm-resena-cab"><Estrellas v={r.estrellas} /><span>{!sinNegocio && <a className="enlace" href={`#negocio/${r.salon_id}`}>{r.negocio}</a>}<small>{r.autora_nombre || tx('Clienta')} · {fecha(r.created_at)}{tx(' · cita n.º ')}{r.cita_id}</small></span>
        {r.visible ? <button className="boton chico" onClick={() => setOculta(r)}>{tx('Ocultar')}</button> : <button className="boton chico primario" onClick={() => hacer('resena_visible', r.id, { valor: true }, tx('La reseña vuelve a verse'))}>{tx('Mostrar')}</button>}</div>
      {r.comentario && <p>{r.comentario}</p>}<ChipsTema etiquetas={r.etiquetas} />{r.respuesta_salon && <p className="nota">{tx('Respuesta: ')}{r.respuesta_salon}</p>}{!r.visible && <b className="nota">{tx('Oculta en la app')}</b>}</li>)}</ul>
    {oculta && <Motivo titulo={tx('Ocultar reseña')} texto={tx('Úsalo solo si la reseña incumple las normas: insultos, datos personales o contenido falso. Una mala calificación no es motivo.')} boton={tx('Ocultar')} onCerrar={() => setOculta(null)} onListo={async (motivo) => { await hacer('resena_visible', oculta.id, { valor: false, motivo }, tx('Reseña oculta')); setOculta(null) }} />}
  </>
}

export function Resenas(ctx) {
  const [d, cargar, error] = useDatos(ctx.api, 'admin_resenas')
  const [f, setF] = useState('')
  const [s] = useDatos(ctx.api, 'admin_seguimiento'), [temas] = useDatos(ctx.api, 'admin_temas'), n = (s?.negocios.length ?? 0) + (s?.clientas.length ?? 0)
  const lista = (d ?? []).filter((r) => (f === 'bajas' ? r.estrellas <= 3 : f === 'ocultas' ? !r.visible : true))
  return <section className="vista"><Cabecera titulo={tx('Reseñas')} />
    <div className="chips">{[['', tx('Todas')], ['bajas', tx('3 estrellas o menos')], ['ocultas', tx('Ocultas')], ['seguimiento', tx('Seguimiento{0}', n ? ` (${n})` : '')], ['temas', tx('Temas')]].map(([k, x]) => <button key={k} className={`chip ${f === k ? 'sel' : ''}`} aria-pressed={f === k} onClick={() => setF(k)}>{x}</button>)}</div>
    {f === 'seguimiento' ? <Seguimiento s={s} /> : f === 'temas' ? <Temas lista={temas} /> : !d ? <Cargando error={error} reintentar={cargar} /> : <TablaResenas lista={lista} hacer={async (...a) => { if (await accion(ctx, ...a)) await cargar() }} />}</section>
}

// En qué lo logra y en qué falla cada negocio, según los temas que marcan las clientas
export function Temas({ lista }) {
  if (!lista) return <Cargando />
  return <div className="tarjeta adm-tabla"><h2>{tx('Temas por negocio · últimos 90 días')}</h2>{!lista.length ? <p className="nota">{tx('Todavía nadie marcó temas en sus reseñas.')}</p> : <>
    <p className="nota"><b className="tema-bien">{tx('A favor')}</b>{tx(' con 4 o 5 estrellas · ')}<b className="tema-mal">{tx('por mejorar')}</b>{tx(' con 1, 2 o 3. Primero, los que tienen más por mejorar.')}</p>
    <table className="tabla"><thead><tr><th>{tx('Negocio')}</th>{TEMAS.map(([k, x]) => <th key={k} className="num">{x}</th>)}</tr></thead><tbody>
      {lista.map((x) => { const n = contarTemas([x]); return <tr key={x.id}><td><a className="enlace" href={`#negocio/${x.id}`}><b>{x.nombre}</b></a><small>{x.tipo === 'salon' ? tx('Salón') : tx('Independiente')} · {x.resenas} {Number(x.resenas) === 1 ? tx('reseña') : tx('reseñas')}</small></td>
        {TEMAS.map(([k, y]) => { const [a, b] = n[k]; return <td key={k} className="num" aria-label={tx('{0}: {1} a favor, {2} por mejorar', y, a, b)}>{a + b ? <><b className="tema-bien">{a}</b> · <b className="tema-mal">{b}</b></> : '—'}</td> })}</tr> })}</tbody></table></>}</div>
}

// Quién necesita atención por sus calificaciones. La tabla señala; la decisión es de una persona
const NIVEL = { revision: [tx('Revisar el caso'), 'es-no_show'], plan: [tx('Plan de mejora'), 'es-solicitada'], atencion: [tx('Atención'), 'es-en_curso'] }
const Nivel = ({ n }) => <span className={`estado ${NIVEL[n][1]}`}>{NIVEL[n][0]}</span>
function Seguimiento({ s }) {
  if (!s) return <Cargando />
  return <>
    <div className="tarjeta adm-tabla"><h2>{tx('Salones y profesionales · últimos 90 días')}</h2>{!s.negocios.length ? <p className="nota">{tx('Ninguno necesita atención.')}</p> : <table className="tabla"><thead><tr><th>{tx('Negocio')}</th><th>{tx('Promedio')}</th><th className="num">{tx('Reseñas')}</th><th className="num">{tx('De 1 o 2')}</th><th className="num">{tx('Sin responder')}</th><th>{tx('Paso sugerido')}</th></tr></thead><tbody>
      {s.negocios.map((x) => <tr key={x.id}><td><a className="enlace" href={`#negocio/${x.id}`}><b>{x.nombre}</b></a><small>{x.tipo === 'salon' ? tx('Salón') : tx('Independiente')}</small></td><td>{Number(x.promedio).toFixed(1)}</td><td className="num">{x.resenas}</td><td className="num">{x.bajas}</td><td className="num">{x.sin_responder}</td><td><Nivel n={x.nivel} /></td></tr>)}</tbody></table>}</div>
    <div className="tarjeta adm-tabla"><h2>{tx('Clientas · últimos 180 días')}</h2>{!s.clientas.length ? <p className="nota">{tx('Ninguna necesita atención.')}</p> : <table className="tabla"><thead><tr><th>{tx('Clienta')}</th><th className="num">{tx('No llegó')}</th><th className="num">{tx('Canceló')}</th><th>{tx('Paso sugerido')}</th></tr></thead><tbody>
      {s.clientas.map((x) => <tr key={x.id}><td><b>{x.nombre}</b><small><a className="enlace" href={`mailto:${x.correo}`}>{x.correo}</a></small></td><td className="num">{x.no_llego}</td><td className="num">{x.canceladas}</td><td><Nivel n={x.nivel} /></td></tr>)}</tbody></table>}</div>
    <p className="nota">{tx('Con menos de 5 reseñas no se sugiere un plan por el promedio. Antes de pausar a alguien, escucha a las dos partes. A las clientas no se las califica: aquí solo salen ausencias y cancelaciones. Las reglas están en el Manual de calificaciones.')}</p></>
}

const TIPOS_REPORTE = { cita: tx('Una cita'), salon: tx('Un salón o profesional'), clienta: tx('Una clienta'), resena: tx('Una reseña'), pago: tx('Un pago'), app: tx('La app'), seguridad: tx('Seguridad'), borrar_cuenta: tx('Borrar su cuenta'), otro: tx('Otro') }
const ESTADOS_REPORTE = { recibido: tx('Nuevo'), en_revision: tx('En revisión'), resuelto: tx('Resuelto') }
export function Reportes({ api, setAviso, inicio }) {
  const [d, cargar, error] = useDatos(api, 'admin_reportes', {}, 30000)
  const [f, setF] = useState('abiertos')
  const [ocupado, setOcupado] = useState(null)
  async function mover(r, estado) {
    setOcupado(r.id); const { error: e } = await api.rpc('atender_reporte', { p_id: r.id, p_estado: estado }); setOcupado(null)
    setAviso(e ? tx('No se pudo guardar') : estado === 'resuelto' ? tx('Reporte resuelto') : tx('Reporte en revisión')); cargar(); inicio[1]()
  }
  const orden = { recibido: 0, en_revision: 1, resuelto: 2 }
  const lista = (d ?? []).filter((r) => (f === 'abiertos' ? r.estado !== 'resuelto' : r.estado === 'resuelto')).sort((a, b) => (b.tipo === 'seguridad') - (a.tipo === 'seguridad') || orden[a.estado] - orden[b.estado] || b.creado.localeCompare(a.creado))
  return <section className="vista"><Cabecera titulo={tx('Reportes de ayuda')} nota={tx('Los de seguridad van primero. Responde al correo de la usuaria y marca aquí el resultado.')} />
    <div className="chips">{[['abiertos', tx('Abiertos')], ['resueltos', tx('Resueltos')]].map(([k, x]) => <button key={k} className={`chip ${f === k ? 'sel' : ''}`} aria-pressed={f === k} onClick={() => setF(k)}>{x}</button>)}</div>
    {!d ? <Cargando error={error} reintentar={cargar} /> : !lista.length ? <div className="tarjeta vacio"><p>{f === 'abiertos' ? tx('No hay reportes abiertos.') : tx('Todavía no hay reportes resueltos.')}</p></div> : lista.map((r) => (
      <article key={r.id} className="tarjeta adm-reporte"><div className="adm-resena-cab"><h2>{TIPOS_REPORTE[r.tipo] ?? r.tipo}</h2><span className={`estado ${r.tipo === 'seguridad' ? 'es-no_show' : r.estado === 'recibido' ? 'es-solicitada' : r.estado === 'resuelto' ? 'es-completada' : 'es-en_curso'}`}>{ESTADOS_REPORTE[r.estado]}</span></div>
        <p>{r.detalle || tx('Sin detalle.')}</p>
        <p className="nota">{cuando(r.creado)} · {r.nombre} · <a className="enlace" href={`mailto:${r.correo}`}>{r.correo}</a>{r.cita_id && <>{tx(' · cita n.º ')}{r.cita_id}{r.salon_id && <>{tx(' con ')}<a className="enlace" href={`#negocio/${r.salon_id}`}>{r.negocio}</a></>}</>}{r.clienta && <>{tx(' · clienta: ')}{r.clienta} (<a className="enlace" href={`mailto:${r.clienta_correo}`}>{r.clienta_correo}</a>)</>}</p>
        {r.estado !== 'resuelto' && <div className="acciones">{r.estado === 'recibido' && <button className="boton" disabled={ocupado === r.id} onClick={() => mover(r, 'en_revision')}>{tx('En revisión')}</button>}<button className="boton primario" disabled={ocupado === r.id} onClick={() => mover(r, 'resuelto')}>{tx('Marcar resuelto')}</button></div>}
      </article>))}
  </section>
}

const CAMPOS = { zona_texto: 'zona', hora_apertura: 'hora de apertura', hora_cierre: 'hora de cierre', ofrece_salon: 'atención en el salón', ofrece_domicilio: 'atención a domicilio', radio_km: 'radio', descripcion: 'descripción', direccion: 'dirección', telefono: 'teléfono', en_revision: 'en revisión' }
const legible = (x) => (x ? x.replace(/^([a-z_]+):/, (m, k) => (k === 'cambió' ? m : `${nombreServ(k) || k}:`)).replace(/\b[a-z]+_[a-z]+\b|\b(descripcion|direccion|telefono)\b/g, (k) => CAMPOS[k] ?? k) : '—')
const ACCIONES = { suspender_negocio: tx('Suspendió'), reactivar_negocio: tx('Reactivó'), suspender_cuenta: tx('Suspendió la cuenta'), reactivar_cuenta: tx('Reactivó la cuenta'), servicio_visible: tx('Cambió un servicio de'), promocion_activa: tx('Cambió la promoción'), resena_visible: tx('Moderó'), editar_negocio: tx('Editó'), certificado: tx('Revisó un certificado de'), documento: tx('Revisó un documento de'), ver_documento: tx('Abrió un documento de'), reporte: tx('Atendió') }
export function Actividad({ api }) {
  const [d, cargar, error] = useDatos(api, 'admin_ver_actividad')
  return <section className="vista"><Cabecera titulo={tx('Actividad')} nota={tx('Cada cambio hecho desde esta plataforma, con quién y cuándo. No se puede editar.')} />
    {!d ? <Cargando error={error} reintentar={cargar} /> : !d.length ? <div className="tarjeta vacio"><p>{tx('Aún no hay cambios registrados.')}</p></div> : <div className="tarjeta adm-tabla"><table className="tabla"><thead><tr><th>{tx('Cuándo')}</th><th>{tx('Quién')}</th><th>{tx('Qué hizo')}</th><th>{tx('Detalle')}</th></tr></thead><tbody>{d.map((a) => <tr key={a.id}><td>{cuando(a.en)}</td><td>{a.quien}</td><td>{ACCIONES[a.accion] ?? a.accion} <b>{a.objeto}</b></td><td>{legible(a.detalle)}</td></tr>)}</tbody></table></div>}
  </section>
}

// Lo sospechoso que frenó el servidor y el estado de las protecciones
const SOSPECHA = { limite: tx('Demasiadas llamadas seguidas'), otro_sitio: tx('Envío desde otro sitio'), sin_permiso: tx('Intentos sin permiso'), clave_interna: tx('Clave interna equivocada') }
export function Seguridad({ api, setAviso }) {
  const [d, cargar, error] = useDatos(api, 'admin_seguridad', {}, 60000)
  const n = d?.eventos.reduce((a, x) => a + x.veces, 0), sin = d?.administradoras.filter((x) => !x.dos_pasos).length
  return <section className="vista"><Cabecera titulo={tx('Seguridad')} nota={tx('Lo que el servidor frenó en los últimos 30 días. Se guarda la red de origen recortada, nunca la dirección completa, y se borra a los 90 días.')} />
    {!d ? <Cargando error={error} reintentar={cargar} /> : <>
      <div className="kpis"><div className="kpi"><b>{n}</b><span>{tx('intentos frenados')}</span></div><div className="kpi"><b>{d.tablas - d.sin_rls}{tx(' de ')}{d.tablas}</b><span>{tx('tablas con permisos por fila')}</span></div><div className="kpi"><b>{d.administradoras.length - sin}{tx(' de ')}{d.administradoras.length}</b><span>{tx('administradoras con 2 pasos')}</span></div></div>
      {!d.eventos.length ? <div className="tarjeta vacio"><p>{tx('Nada sospechoso en 30 días.')}</p></div> : <div className="tarjeta adm-tabla"><table className="tabla"><thead><tr><th>{tx('Cuándo')}</th><th>{tx('Qué pasó')}</th><th>{tx('Dónde')}</th><th>{tx('Red')}</th><th className="num">{tx('Veces')}</th></tr></thead>
        <tbody>{d.eventos.map((x) => <tr key={x.id}><td>{cuando(x.en)}</td><td>{SOSPECHA[x.tipo]}</td><td>{x.ruta}</td><td>{x.origen}</td><td className="num">{x.veces}</td></tr>)}</tbody></table></div>}
      <p className="nota">{tx('Los intentos de contraseña fallidos los vigila Amazon CloudWatch: si hay más de 30 en 5 minutos, llega un correo.')}</p></>}
    <div className="tarjeta"><h2>{tx('Mi acceso')}</h2><MisPasskeys api={api} lang={LANG} setAviso={setAviso} /><p className="nota">{tx('La verificación en 2 pasos es obligatoria en administración, también si entras con passkey.')}</p></div>
  </section>
}

// Certificados de profesionales independientes, juntos por profesional. Primero, quienes tienen uno por revisar.
export function Certificados({ api, setAviso, inicio }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(false)
  const cargar = useCallback(async () => {
    const [sv, ce, sa] = await Promise.all([api.from('servicios_salon').select('salon_id, servicio_clave, revision, revision_nota').in('revision', ['en_revision', 'rechazado']), api.from('certificados').select('salon_id, servicio_clave, created_at').order('created_at'), api.rpc('admin_negocios', { p_tipo: 'independiente', p_dias: 1 })])
    if (sv.error || ce.error || sa.error) { setError(true); return }
    setError(false)
    const grupos = [...new Set(sv.data.map((s) => s.salon_id))].map((id) => {
      const servicios = sv.data.filter((s) => s.salon_id === id).map((s) => ({ clave: s.servicio_clave, revision: s.revision, nota: s.revision_nota, certificado: ce.data.some((c) => c.salon_id === id && c.servicio_clave === s.servicio_clave) }))
      const espera = ce.data.find((c) => c.salon_id === id && servicios.some((s) => s.clave === c.servicio_clave && s.revision === 'en_revision'))?.created_at
      return { id, nombre: sa.data.find((x) => x.id === id)?.nombre ?? '', servicios, espera }
    })
    setD(grupos.sort((a, b) => (a.espera ?? '9').localeCompare(b.espera ?? '9')))
  }, [api])
  useEffect(() => { cargar() }, [cargar])
  return <section className="vista"><Cabecera titulo={tx('Certificados')} nota={tx('Al aprobar, el servicio aparece en la app si la cuenta ya está activa. Al devolver, la profesional ve tu explicación y puede subir otro.')} />
    {!d ? <Cargando error={error} reintentar={cargar} /> : <>
      {!d.some((g) => g.espera) && <div className="tarjeta vacio"><p>{tx('No hay certificados por revisar.')}</p></div>}
      {d.map((g) => <article key={g.id} className="tarjeta"><h2><a className="enlace" href={`#negocio/${g.id}`}>{g.nombre}</a></h2><CertificadosNegocio {...{ api, setAviso }} negocio={g} servicios={g.servicios} alCambiar={() => { cargar(); inicio[1]() }} /></article>)}
    </>}</section>
}
