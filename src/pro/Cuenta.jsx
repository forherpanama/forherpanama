// Mi cuenta en For Her Pro: se abre desde el círculo de la cabecera (independiente) o desde Perfil (estilista de salón).
import { linkYappy, linkYappyValido } from '../negocio.js'
import { useCallback, useEffect, useState } from 'react'
import { ElegirIdiomas, listaIdiomas } from '../Idiomas.jsx'
import { EditorFotos, FotoPerfil } from '../Fotos.jsx'
import { Seguridad } from '../salon/Ajustes.jsx'
import { usePerfil } from '../PerfilSecciones.jsx'
import { mover, vibrar, vibracionActiva, ponerVibracion } from '../movimiento.jsx'
import { Servicios } from './Gestion.jsx'
import { Bandeja } from '../Avisos.jsx'
import { ElegirLugar } from '../alta/Alta.jsx'
import { lugar } from '../zonas.js'
import { Ico, dinero, nombreServ } from '../salon/comun.jsx'

export const ABRE_EN = 'fh-pro-abre'
const hhmm = (h, x) => String(h ?? x).slice(0, 5)
const TITULOS = { certificados: 'Verificación y certificados', avisos: 'Notificaciones', publico: 'Perfil público', fotos: 'Foto y galería', atencion: 'Dónde y cuándo atiendo', cobros: 'Cómo me pagan', vista: 'Así te ven las clientas', datos: 'Mis datos', seguridad: 'Contraseña y seguridad', preferencias: 'Preferencias de la app', ayuda: 'Ayuda y seguridad', privacidad: 'Mis datos y privacidad' }

export function Cuenta({ api, sesion, modo, modos, elegir, indep, salon, d, foto, cargar, irA, onSalir, onAgregar, onDesvincular, setAviso, avisos, verAviso }) {
  const [sub, ponerSub] = useState(null)
  const abrir = (k) => { vibrar(5); mover(k ? 'adelante' : 'atras', () => ponerSub(k), { scroll: 0 }) }
  const nombre = sesion.user.name || sesion.user.email
  const enRevision = d.servicios.filter((s) => s.revision === 'en_revision').length
  const Fila = ({ k, ico, sub: nota, onClick, children }) => <li><button onClick={onClick ?? (() => abrir(k))}><Ico n={ico} size={22} /><span><b>{children ?? TITULOS[k]}</b><small>{nota}</small></span><Ico n="der" /></button></li>
  if (sub) {
    const comun = { api, sesion, salon, d, indep, foto, cargar, setAviso, avisos, verAviso, volver: () => abrir(null) }
    const Vista = { certificados: Certificados, avisos: Avisos, publico: Publico, fotos: Fotos, atencion: Atencion, cobros: Cobros, vista: VistaClienta, datos: Datos, seguridad: Clave, preferencias: Preferencias, ayuda: Ayuda, privacidad: Privacidad }[sub]
    return <section className="pro-sec"><header><button className="icono" aria-label="Volver" onClick={() => abrir(null)}><Ico n="izq" size={22} /></button><h2 className="pro-titulo">{TITULOS[sub]}</h2></header><Vista {...comun} /></section>
  }
  return (
    <section>
      <div className="pro-yo"><FotoPerfil src={indep ? foto : null} className="avatar grande">{nombre[0].toUpperCase()}</FotoPerfil><div><b>{indep ? salon.nombre : nombre}</b><small>{sesion.user.email}</small></div>
        {indep && <button className="boton chico" onClick={() => abrir('fotos')}>{foto ? 'Cambiar foto' : 'Poner foto'}</button>}</div>
      {modos.length > 1 && <><h2 className="pro-sub">Cambiar de modo</h2><div className="pro-chips">{modos.map((m) => <button key={m.clave} className={`chip ${m.clave === modo.clave ? 'sel' : ''}`} onClick={() => elegir(m.clave)}>{m.tipo === 'independiente' ? `Independiente · ${m.salon.nombre}` : `Estilista · ${m.salon.nombre}`}</button>)}</div></>}
      {indep ? <><h2 className="pro-sub">Tu negocio en la app</h2><ul className="pro-opciones">
        <Fila k="publico" ico="clientas" sub="Nombre, presentación e idiomas" />
        <Fila k="fotos" ico="app" sub="Tu foto y tus trabajos" />
        <Fila k="atencion" ico="reloj" sub={`${salon.ofrece_domicilio ? `A domicilio${salon.ofrece_salon ? ' y en mi espacio' : ''}` : 'En mi espacio'} · ${hhmm(salon.hora_apertura, '09:00')} a ${hhmm(salon.hora_cierre, '18:00')}`} />
        <Fila k="cobros" ico="valor" sub={salon.yappy ? `Yappy: ${salon.yappy}` : 'Agrega tu Yappy'} />
        <Fila k="certificados" ico="check" sub={enRevision ? `${enRevision} en revisión` : salon.verificado ? 'Perfil verificado' : salon.alta === 'en_revision' ? 'Falta tu primer certificado' : 'Perfil suspendido'} >Verificación y certificados</Fila>
        <Fila k="vista" ico="buscar" sub="Revisa tu perfil antes de compartirlo" />
      </ul></> : <><h2 className="pro-sub">Mi salón</h2><ul className="pro-menu"><li><span>Salón</span><b>{salon.nombre}</b></li><li><span>Horario</span><b>{hhmm(salon.hora_apertura)} a {hhmm(salon.hora_cierre)}</b></li></ul><p className="nota">Servicios, precios, promociones y cobros los maneja el salón.</p></>}
      <h2 className="pro-sub">Tu cuenta</h2><ul className="pro-opciones">
        <Fila k="datos" ico="clientas" sub="Nombre, celular y correo" />
        <Fila k="seguridad" ico="candado" sub={sesion.user.twoFactorEnabled ? 'Verificación en 2 pasos activada' : 'Passkeys, 2 pasos y contraseña'} />
        <Fila k="avisos" ico="solicitudes" sub="Push, correo y sonido" />
        <Fila k="preferencias" ico="ajustes" sub="Pantalla de inicio y vibración" />
        <Fila k="ayuda" ico="alerta" sub="Preguntas, reportes y emergencia" />
        <Fila k="privacidad" ico="resenas" sub="Descargar mis datos o cerrar mi cuenta" />
        <Fila ico="equipo" sub={indep ? 'También trabajo en un salón' : 'También trabajo por mi cuenta'} onClick={onAgregar}>Agregar otra forma de trabajar</Fila>
      </ul>
      {!indep && <button className="boton texto" onClick={onDesvincular}>Desvincularme de {salon.nombre}</button>}
      <button className="boton grande pro-salir" onClick={onSalir}><Ico n="salir" />Cerrar sesión</button>
    </section>
  )
}

// Guarda en el negocio y actualiza lo que ya está en pantalla
function useNegocio({ api, salon, cargar, setAviso, volver }, inicial) {
  const [f, setF] = useState(inicial)
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const set = (k, v) => { setError(''); setF((x) => ({ ...x, [k]: v })) }
  async function guardar(e, revisar, fila) {
    e.preventDefault()
    const mal = revisar(); if (mal) { setError(mal); return }
    setOcupado(true); const { error: er } = await api.from('salones').update(fila).eq('id', salon.id); setOcupado(false)
    if (er) { setError('No se pudo guardar. Intenta de nuevo.'); return }
    Object.assign(salon, fila); vibrar([10, 40, 16]); setAviso('Guardado: ya se ve así en la app'); await cargar(); volver()
  }
  return { f, set, error, ocupado, guardar }
}
const Pie = ({ error, ocupado }) => <>{error && <p className="error" role="alert">{error}</p>}<button className="boton primario grande" disabled={ocupado}>{ocupado ? 'Guardando…' : 'Guardar'}</button></>

function Publico(p) {
  const { f, set, guardar, ...x } = useNegocio(p, { nombre_profesional: p.salon.nombre_profesional || (p.sesion.user.name ?? '').trim().split(/\s+/)[0], nombre: p.salon.nombre, descripcion: p.salon.descripcion ?? '', idiomas: p.salon.idiomas ?? ['es'] })
  return <form className="pro-form-hoja" onSubmit={(e) => guardar(e, () => (!f.nombre_profesional.trim() ? 'Escribe tu nombre.' : !f.nombre.trim() ? 'Escribe el nombre de tu negocio.' : !f.idiomas.length ? 'Marca al menos un idioma.' : ''), { ...f, nombre_profesional: f.nombre_profesional.trim(), nombre: f.nombre.trim(), descripcion: f.descripcion.trim() })}>
    <label>Tu nombre<input value={f.nombre_profesional} maxLength={40} autoComplete="given-name" onChange={(e) => set('nombre_profesional', e.target.value)} /><small>Así te saluda For Her Pro. Las clientas no lo ven.</small></label>
    <label>Nombre de tu negocio<input value={f.nombre} maxLength={60} onChange={(e) => set('nombre', e.target.value)} /></label>
    <label>Sobre ti<textarea rows={5} maxLength={400} value={f.descripcion} onChange={(e) => set('descripcion', e.target.value)} placeholder="Tu experiencia y lo que más te gusta hacer" /><small>{f.descripcion.length} de 400</small></label>
    <fieldset><legend>Idiomas en los que atiendes</legend><ElegirIdiomas className="pro-check" valor={f.idiomas} onCambio={(v) => set('idiomas', v)} /><small>Marca solo los que puedes conversar con una clienta.</small></fieldset>
    <Pie {...x} /></form>
}
const Certificados = (p) => <Servicios {...p} certificados />
const Avisos = ({ api, sesion, avisos, verAviso }) => <Bandeja api={api} sesion={sesion} avisos={avisos} onVer={verAviso} inicial="ajustes" />
function Fotos({ api, salon, setAviso, cargar }) {
  useEffect(() => () => { cargar() }, [])
  return <EditorFotos api={api} salon={salon} setAviso={(m) => { setAviso(m); cargar() }} />
}
function Atencion(p) {
  const s = p.salon
  const { f, set, guardar, ...x } = useNegocio(p, { ofrece_domicilio: !!s.ofrece_domicilio, ofrece_salon: !!s.ofrece_salon, zona_texto: s.zona_texto ?? '', radio_km: String(s.radio_km ?? 5), direccion: s.direccion ?? '', hora_apertura: hhmm(s.hora_apertura, '09:00'), hora_cierre: hhmm(s.hora_cierre, '18:00') })
  const [punto, setPunto] = useState(null)
  const km = Number(String(f.radio_km).replace(',', '.'))
  return <form className="pro-form-hoja" onSubmit={(e) => guardar(e, () => (!f.ofrece_domicilio && !f.ofrece_salon ? 'Marca al menos un lugar donde atiendes.' : f.ofrece_domicilio && !(km > 0 && km <= 60) ? 'Escribe hasta cuántos kilómetros llegas (de 1 a 60).' : f.ofrece_salon && f.direccion.trim().length < 3 ? 'Escribe la dirección de tu espacio.' : f.hora_cierre <= f.hora_apertura ? 'La hora de cierre debe ser después de la de inicio.' : ''), { ...f, radio_km: km > 0 && km <= 60 ? km : s.radio_km ?? 0, direccion: f.direccion.trim(), zona_texto: f.zona_texto.trim(), ...(punto && f.ofrece_salon ? punto : f.zona_texto !== s.zona_texto ? lugar(f.zona_texto) ?? {} : {}) })}>
    <fieldset><legend>Dónde atiendes</legend>
      <label className="pro-check"><input type="checkbox" checked={f.ofrece_domicilio} onChange={(e) => set('ofrece_domicilio', e.target.checked)} />A domicilio</label>
      <label className="pro-check"><input type="checkbox" checked={f.ofrece_salon} onChange={(e) => set('ofrece_salon', e.target.checked)} />En mi espacio</label></fieldset>
    <ElegirLugar valor={f.zona_texto} onCambio={(v) => set('zona_texto', v)} punto={punto} onPunto={setPunto} conPunto={f.ofrece_salon} />
    {f.ofrece_domicilio && <label>Voy hasta (km)<input inputMode="decimal" value={f.radio_km} onChange={(e) => set('radio_km', e.target.value)} /></label>}
    {f.ofrece_salon && <label>Dirección de mi espacio<input value={f.direccion} maxLength={160} onChange={(e) => set('direccion', e.target.value)} /><small>La ven todas las clientas en tu perfil.</small></label>}
    <div className="dos"><label>Empiezas<input type="time" value={f.hora_apertura} onChange={(e) => set('hora_apertura', e.target.value)} /></label><label>Terminas<input type="time" value={f.hora_cierre} onChange={(e) => set('hora_cierre', e.target.value)} /></label></div>
    <p className="nota">Es el mismo horario todos los días. Para un descanso o un día libre, usa Agenda › Bloquear horas.</p>
    <Pie {...x} /></form>
}
function Cobros(p) {
  const { f, set, guardar, ...x } = useNegocio(p, { yappy: p.salon.yappy ?? '', yappy_link: p.salon.yappy_link ?? '', telefono: p.salon.telefono ?? '', medios_pago: p.salon.medios_pago ?? ['efectivo', 'tarjeta_local'] })
  return <form className="pro-form-hoja" onSubmit={(e) => guardar(e, () => (f.yappy_link.trim() && !linkYappyValido(linkYappy(f.yappy_link)) ? 'Ese enlace no es de Yappy. Debe verse así: https://link.yappy.com.pa/…' : !f.yappy.trim() && !f.yappy_link.trim() && !f.medios_pago.length ? 'Marca al menos un medio de pago.' : ''), { yappy: f.yappy.trim(), yappy_link: linkYappy(f.yappy_link) || null, telefono: f.telefono.trim(), medios_pago: f.medios_pago })}>
    <label>Tu Yappy<input value={f.yappy} maxLength={40} onChange={(e) => set('yappy', e.target.value)} placeholder="@tunegocio o celular" /></label>
    <label>Link de pago de Yappy (opcional)<input inputMode="url" autoCapitalize="none" autoCorrect="off" value={f.yappy_link} maxLength={320} onChange={(e) => set('yappy_link', e.target.value)} placeholder="https://link.yappy.com.pa/…" /><small>En Yappy Comercial, abre Link de pago y copia tu enlace. Con él, la clienta paga con un toque. Yappy te cobra 1 % + ITBMS por cada pago recibido.</small></label>
    <fieldset><legend>También acepto</legend>{[['efectivo', 'Efectivo'], ['tarjeta_local', 'Tarjeta en persona'], ['transferencia', 'Transferencia bancaria'], ['ach_xpress', 'ACH Xpress']].map(([k, txt]) => <label key={k} className="pro-check"><input type="checkbox" checked={f.medios_pago.includes(k)} onChange={(e) => set('medios_pago', e.target.checked ? [...f.medios_pago, k] : f.medios_pago.filter((x) => x !== k))} />{txt}</label>)}<small>La clienta elige uno al reservar. Para transferencias, dale tu cuenta por WhatsApp.</small></fieldset>
    <label>WhatsApp de tu negocio<input type="tel" value={f.telefono} maxLength={20} onChange={(e) => set('telefono', e.target.value)} placeholder="6000-0000" /><small>Lo ven las clientas para coordinar contigo.</small></label>
    <p className="nota">La clienta te paga directo a ti. For Her no guarda ese dinero ni te pide datos del banco.</p>
    <Pie {...x} /></form>
}
function VistaClienta({ salon, foto, d }) {
  const prom = d.resenas.length ? (d.resenas.reduce((n, r) => n + r.estrellas, 0) / d.resenas.length).toFixed(1) : null
  const servicios = d.servicios.filter((s) => s.activo && (s.revision ?? 'aprobado') === 'aprobado')
  const falta = [!foto && 'una foto de perfil', !salon.descripcion && 'tu presentación', !salon.yappy && 'tu Yappy', !servicios.length && 'al menos un servicio'].filter(Boolean)
  return <>
    <article className="pro-vista"><FotoPerfil src={foto} className="pro-vista-foto" style={{ background: salon.color }}>{salon.nombre[0]}</FotoPerfil><h2>{salon.nombre}</h2>
      <p>{prom ? `${prom} ★ · ${d.resenas.length} reseñas` : 'Nueva en For Her'} · {salon.zona_texto || 'Sin zona'}</p><p>{salon.descripcion || 'Aún no escribes tu presentación.'}</p><p className="nota">Habla {listaIdiomas(salon.idiomas)}</p>
      <ul>{servicios.map((s) => <li key={s.servicio_clave}><span>{nombreServ(s.servicio_clave)}<small>{s.duracion_min} min</small></span><b>{dinero(s.precio_centavos)}</b></li>)}</ul></article>
    {falta.length > 0 && <p className="pro-tip">Para verte mejor, agrega {falta.join(', ').replace(/, ([^,]*)$/, ' y $1')}.</p>}
    {!salon.activo && <p className="pro-tip">Ahora estás como «No disponible»: las clientas no te ven hasta que lo enciendas en Agenda.</p>}
  </>
}

function Datos({ api, sesion, setAviso, volver }) {
  const [perfil, guardar] = usePerfil(api, sesion)
  const [f, setF] = useState(null)
  useEffect(() => { if (perfil) setF({ nombre: perfil.nombre ?? '', apellido: perfil.apellido ?? '', telefono: perfil.telefono ?? '' }) }, [perfil])
  if (!f) return <p className="nota">Cargando…</p>
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  async function enviar(e) {
    e.preventDefault()
    if (!f.nombre.trim()) { setAviso('Escribe tu nombre'); return }
    const er = await guardar({ nombre: f.nombre.trim(), apellido: f.apellido.trim(), telefono: f.telefono.trim() })
    setAviso(er ? 'No se pudo guardar. Revisa los datos.' : 'Datos guardados'); if (!er) volver()
  }
  return <form className="pro-form-hoja" onSubmit={enviar}>
    <div className="dos"><label>Nombre<input value={f.nombre} maxLength={60} autoComplete="given-name" onChange={set('nombre')} /></label><label>Apellido<input value={f.apellido} maxLength={60} autoComplete="family-name" onChange={set('apellido')} /></label></div>
    <label>Celular personal<input type="tel" value={f.telefono} maxLength={20} autoComplete="tel" onChange={set('telefono')} placeholder="6000-0000" /><small>Solo lo usa For Her para contactarte. El de tu negocio está en Cómo me pagan.</small></label>
    <label>Correo de tu cuenta<input value={sesion.user.email} readOnly /><small>Para cambiarlo, escríbenos a info@forherpanama.com.</small></label>
    <button className="boton primario grande">Guardar</button></form>
}
function Clave({ api, sesion, setAviso }) {
  const [enviado, setEnviado] = useState(false)
  async function pedir() {
    const r = await api.auth.requestPasswordReset?.({ email: sesion.user.email, redirectTo: `${window.location.origin}/clave/?pro` })
    if (!r || r.error) setAviso(r?.error?.code === 'DEMO' ? 'En la demostración no se envían correos' : 'No se pudo enviar. Intenta de nuevo.'); else setEnviado(true)
  }
  return <><div className="tarjeta seguridad"><h2>Contraseña</h2><p className="nota">Te enviamos un enlace a {sesion.user.email} para crear una nueva.</p>{enviado ? <p className="info" role="status">Enlace enviado. Revisa tu correo.</p> : <button className="boton" onClick={pedir}>Cambiar contraseña</button>}</div>
    <Seguridad api={api} sesion={sesion} setAviso={setAviso} /></>
}
function Preferencias({ indep }) {
  const [vib, setVib] = useState(vibracionActiva)
  const [abre, setAbre] = useState(() => (localStorage.getItem(ABRE_EN) === 'negocio' ? 'negocio' : 'agenda'))
  return <div className="pro-form-hoja">
    <fieldset><legend>Al abrir la app, mostrar</legend><div className="pro-chips">{[['agenda', 'Agenda'], ['negocio', indep ? 'Mi negocio' : 'Mi trabajo']].map(([k, x]) => <button type="button" key={k} className={`chip ${abre === k ? 'sel' : ''}`} aria-pressed={abre === k} onClick={() => { localStorage.setItem(ABRE_EN, k); setAbre(k); vibrar(5) }}>{x}</button>)}</div></fieldset>
    <label className="pro-check"><input type="checkbox" checked={vib} onChange={(e) => { ponerVibracion(e.target.checked); setVib(e.target.checked); vibrar(20) }} />Vibrar al tocar los botones</label>
    <p className="nota">Se guardan en este teléfono. Los avisos de solicitudes se ajustan en Notificaciones.</p></div>
}
const FAQ = [
  ['¿Cómo dejo de recibir solicitudes?', 'En Hoy, toca el botón de encendido hasta que diga «No disponible». Tus citas confirmadas siguen igual.'],
  ['No puedo llegar a una cita', 'En la tarjeta de tu próxima cita toca «No puedo atender», elige el motivo y la clienta recibe el aviso.'],
  ['¿Cómo agrego un servicio?', 'En Servicios, súmalo con su precio y duración. Si pide certificado, adjúntalo: aparece en la app cuando For Her lo aprueba.'],
  ['¿Cómo bloqueo un descanso?', 'En Agenda, toca «Bloquear horas». Las clientas no verán ese horario.'],
  ['¿Cuándo me pagan?', 'La clienta te paga a ti, por Yappy o en persona, al terminar la cita. Regístralo con «Terminar y cobrar».'],
]
function Ayuda({ api, sesion, setAviso }) {
  const [r, setR] = useState(null)
  const [mios, setMios] = useState([])
  const cargar = useCallback(async () => { const { data } = await api.from('reportes').select('*').eq('usuario_id', sesion.user.id).order('created_at', { ascending: false }).limit(5); setMios(data ?? []) }, [api, sesion])
  useEffect(() => { cargar() }, [cargar])
  async function enviar(e) {
    e.preventDefault(); if (r.detalle.trim().length < 5) { setAviso('Cuéntanos qué pasó'); return }
    const { error } = await api.from('reportes').insert({ tipo: r.tipo, detalle: `[For Her Pro] ${r.detalle.trim()}` })
    setAviso(error ? 'No se pudo enviar' : 'Reporte recibido. Te responderemos por correo.'); if (!error) { setR(null); cargar() }
  }
  return <>
    <div className="pro-emergencia"><b>¿Te sientes insegura en una cita?</b><span>Sal del lugar y llama al <a href="tel:911">911</a>. Después cuéntanos lo que pasó.</span></div>
    <h2 className="pro-sub">Preguntas frecuentes</h2><div className="pro-faq">{FAQ.map(([p, x]) => <details key={p}><summary>{p}</summary><p>{x}</p></details>)}</div>
    <h2 className="pro-sub">Reportar un problema</h2>
    {!r ? <button className="boton grande" onClick={() => setR({ tipo: 'cita', detalle: '' })}>Escribir un reporte</button> : <form className="pro-form-hoja" onSubmit={enviar}>
      <label>¿Sobre qué es?<select value={r.tipo} onChange={(e) => setR({ ...r, tipo: e.target.value })}><option value="cita">Una cita o una clienta</option><option value="pago">Un pago</option><option value="seguridad">Mi seguridad</option><option value="app">La app no funciona bien</option><option value="otro">Otro</option></select></label>
      <label>Qué pasó<textarea rows={4} maxLength={900} value={r.detalle} onChange={(e) => setR({ ...r, detalle: e.target.value })} /></label>
      <button className="boton primario grande">Enviar reporte</button><button type="button" className="boton texto" onClick={() => setR(null)}>Cancelar</button></form>}
    {mios.length > 0 && <ul className="pro-menu" style={{ marginTop: 12 }}>{mios.map((x) => <li key={x.id}><span>{new Date(x.created_at).toLocaleDateString('es-PA')}</span><b>{{ recibido: 'Recibido', en_revision: 'En revisión', resuelto: 'Resuelto' }[x.estado]}</b></li>)}</ul>}
    <a className="boton grande pro-salir" href="mailto:info@forherpanama.com?subject=Ayuda%20For%20Her%20Pro">Escribir a soporte</a></>
}
function Privacidad({ api, sesion, salon, indep, d, setAviso }) {
  const [borrar, setBorrar] = useState(false)
  async function descargar() {
    const uid = sesion.user.id
    const [pf, rp, ac] = await Promise.all([api.from('perfiles').select('*').eq('usuario_id', uid), api.from('reportes').select('*').eq('usuario_id', uid), api.from('aceptaciones').select('*').eq('usuario_id', uid)])
    // Las citas van sin nombre ni dirección: esos datos son de la clienta
    const citas = d.citas.map(({ id, inicio, estado, servicios, precio_centavos, pagada, metodo_pago }) => ({ id, inicio, estado, servicios, precio_centavos, pagada, metodo_pago }))
    const todo = { cuenta: { correo: sesion.user.email, nombre: sesion.user.name }, perfil: pf.data, reportes: rp.data, aceptaciones: ac.data, citas_60_dias: citas, ...(indep ? { negocio: salon, servicios: d.servicios, resenas: d.resenas.map(({ estrellas, comentario, respuesta_salon, created_at }) => ({ estrellas, comentario, respuesta_salon, created_at })) } : {}), generado: new Date().toISOString() }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(todo, null, 2)], { type: 'application/json' })); a.download = 'mis-datos-for-her-pro.json'; a.click(); setAviso('Descargamos tus datos')
  }
  async function pedir() {
    const { error } = await api.from('reportes').insert({ tipo: 'borrar_cuenta', detalle: '[For Her Pro] Solicitud de cierre de cuenta desde la app' })
    setBorrar(false); setAviso(error ? 'No se pudo enviar la solicitud' : 'Solicitud recibida: te escribiremos para confirmarla')
  }
  return <div className="pro-form-hoja"><p className="nota">Tienes derecho a ver, corregir y borrar tus datos (Ley 81 de Panamá).</p>
    <button type="button" className="boton grande" onClick={descargar}>Descargar mis datos</button>
    <button type="button" className="boton grande" onClick={() => setBorrar(true)}>Cerrar mi cuenta</button>
    {borrar && <div className="pro-tip" role="alertdialog"><p><b>¿Seguro que quieres cerrar tu cuenta?</b></p><p>Atiende o cancela primero tus citas confirmadas. Te escribiremos al correo antes de borrar algo.</p><div className="dos" style={{ marginTop: 10 }}><button type="button" className="boton primario" onClick={pedir}>Sí, solicitarlo</button><button type="button" className="boton" onClick={() => setBorrar(false)}>No</button></div></div>}
    <p className="nota"><a href="/web/privacidad/">Política de privacidad</a> · <a href={indep ? '/web/contrato-profesional/' : '/web/terminos/'}>{indep ? 'Mi contrato con For Her' : 'Términos'}</a></p></div>
}
