// Mi cuenta en For Her Pro: se abre desde el círculo de la cabecera (independiente) o desde Perfil (estilista de salón).
import { MEDIOS_TRASLADO } from './Camino.jsx'
import { conCertificado } from '../documentos.js'
import CampoCelular from '../CampoCelular.jsx'
import { celularMal, linkYappy, linkYappyValido } from '../negocio.js'
import { useCallback, useEffect, useState } from 'react'
import { ElegirIdiomas, listaIdiomas } from '../Idiomas.jsx'
import { EditorFotos, FotoPerfil } from '../Fotos.jsx'
import { Seguridad } from '../salon/Ajustes.jsx'
import { usePerfil } from '../PerfilSecciones.jsx'
import { mover, vibrar, vibracionActiva, ponerVibracion } from '../movimiento.jsx'
import { CertificadosPro, Documentos } from '../Documentos.jsx'
import { Bandeja } from '../Avisos.jsx'
import { ElegirLugar } from '../alta/Alta.jsx'
import { lugar } from '../zonas.js'
import { Ico, precioServ, nombreServ } from '../salon/comun.jsx'
import { tx, LOCALE } from '../idiomaPro.js'
import { SelectorIdioma } from '../SelectorIdioma.jsx'

export const ABRE_EN = 'fh-pro-abre'
const hhmm = (h, x) => String(h ?? x).slice(0, 5)
const TITULOS = { certificados: tx('Verificación y certificados'), avisos: tx('Notificaciones'), publico: tx('Perfil público'), fotos: tx('Foto y galería'), atencion: tx('Dónde y cuándo atiendo'), cobros: tx('Cómo me pagan'), vista: tx('Así te ven las clientas'), datos: tx('Mis datos'), seguridad: tx('Contraseña y seguridad'), preferencias: tx('Preferencias de la app'), ayuda: tx('Ayuda y seguridad'), privacidad: tx('Mis datos y privacidad') }

export function Cuenta({ api, sesion, modo, modos, elegir, indep, salon, d, foto, cargar, irA, onSalir, onAgregar, onDesvincular, setAviso, avisos, verAviso, seccion }) {
  const [sub, ponerSub] = useState(seccion ?? null)
  const abrir = (k) => { vibrar(5); mover(k ? 'adelante' : 'atras', () => ponerSub(k), { scroll: 0 }) }
  const nombre = sesion.user.name || sesion.user.email
  const enRevision = d.servicios.filter((s) => s.revision === 'en_revision' && conCertificado(d.certificados, s.servicio_clave, d.servicios)).length
  const Fila = ({ k, ico, sub: nota, onClick, children }) => <li><button onClick={onClick ?? (() => abrir(k))}><Ico n={ico} size={22} /><span><b>{children ?? TITULOS[k]}</b><small>{nota}</small></span><Ico n="der" /></button></li>
  if (sub) {
    const comun = { api, sesion, salon, d, indep, foto, cargar, setAviso, avisos, verAviso, volver: () => abrir(null) }
    const Vista = { certificados: Certificados, avisos: Avisos, publico: Publico, fotos: Fotos, atencion: Atencion, cobros: Cobros, vista: VistaClienta, datos: Datos, seguridad: Clave, preferencias: Preferencias, ayuda: Ayuda, privacidad: Privacidad }[sub]
    return <section className="pro-sec"><header><button className="icono" aria-label={tx('Volver')} onClick={() => abrir(null)}><Ico n="izq" size={22} /></button><h2 className="pro-titulo">{TITULOS[sub]}</h2></header><Vista {...comun} /></section>
  }
  return (
    <section>
      <div className="pro-yo"><FotoPerfil src={indep ? foto : null} className="avatar grande">{nombre[0].toUpperCase()}</FotoPerfil><div><b>{indep ? salon.nombre : nombre}</b><small>{sesion.user.email}</small></div>
        {indep && <button className="boton chico" onClick={() => abrir('fotos')}>{foto ? tx('Cambiar foto') : tx('Poner foto')}</button>}</div>
      {modos.length > 1 && <><h2 className="pro-sub">{tx('Cambiar de modo')}</h2><div className="pro-chips">{modos.map((m) => <button key={m.clave} className={`chip ${m.clave === modo.clave ? 'sel' : ''}`} onClick={() => elegir(m.clave)}>{m.tipo === 'independiente' ? tx('Independiente · {0}', m.salon.nombre) : tx('Estilista · {0}', m.salon.nombre)}</button>)}</div></>}
      {indep ? <><h2 className="pro-sub">{tx('Tu negocio en la app')}</h2><ul className="pro-opciones">
        <Fila k="publico" ico="clientas" sub={tx('Nombre, presentación e idiomas')} />
        <Fila k="fotos" ico="app" sub={tx('Tu foto y tus trabajos')} />
        <Fila k="atencion" ico="reloj" sub={`${tx('A domicilio')} · ${hhmm(salon.hora_apertura, '09:00')}${tx(' a ')}${hhmm(salon.hora_cierre, '18:00')}`} />
        <Fila k="cobros" ico="valor" sub={salon.yappy ? tx('Yappy: {0}', salon.yappy) : tx('Agrega tu Yappy')} />
        <Fila k="certificados" ico="check" sub={d.sinEntregar ? tx('Faltan documentos por entregar') : enRevision ? tx('{0} en revisión', enRevision) : salon.verificado ? tx('Perfil verificado') : salon.alta === 'en_revision' ? tx('En revisión') : tx('Perfil suspendido')} >{tx('Verificación y certificados')}</Fila>
        <Fila k="vista" ico="buscar" sub={tx('Revisa tu perfil antes de compartirlo')} />
      </ul></> : <><h2 className="pro-sub">{tx('Mi salón')}</h2><ul className="pro-menu"><li><span>{tx('Salón')}</span><b>{salon.nombre}</b></li><li><span>{tx('Horario')}</span><b>{hhmm(salon.hora_apertura)}{tx(' a ')}{hhmm(salon.hora_cierre)}</b></li></ul><p className="nota">{tx('Servicios, precios, promociones y cobros los maneja el salón.')}</p></>}
      <h2 className="pro-sub">{tx('Tu cuenta')}</h2><ul className="pro-opciones">
        <Fila k="datos" ico="clientas" sub={tx('Nombre, celular y correo')} />
        <Fila k="seguridad" ico="candado" sub={sesion.user.twoFactorEnabled ? tx('Verificación en 2 pasos activada') : tx('Passkeys, 2 pasos y contraseña')} />
        <Fila k="avisos" ico="solicitudes" sub={tx('Push, correo y sonido')} />
        <Fila k="preferencias" ico="ajustes" sub={tx('Pantalla de inicio y vibración')} />
        <Fila k="ayuda" ico="alerta" sub={tx('Preguntas, reportes y emergencia')} />
        <Fila k="privacidad" ico="resenas" sub={tx('Descargar mis datos o cerrar mi cuenta')} />
        {(indep || modo.propio) && <Fila ico="equipo" sub={indep ? tx('Mi propio salón') : tx('También voy a domicilio')} onClick={onAgregar}>{tx('Agregar otra forma de trabajar')}</Fila>}
      </ul>
      {!indep && <button className="boton texto" onClick={onDesvincular}>{tx('Desvincularme de ')}{salon.nombre}</button>}
      <button className="boton grande pro-salir" onClick={onSalir}><Ico n="salir" />{tx('Cerrar sesión')}</button>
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
    if (er) { setError(tx('No se pudo guardar. Intenta de nuevo.')); return }
    Object.assign(salon, fila); vibrar([10, 40, 16]); setAviso(tx('Guardado: ya se ve así en la app')); await cargar(); volver()
  }
  return { f, set, error, ocupado, guardar }
}
const Pie = ({ error, ocupado }) => <>{error && <p className="error" role="alert">{error}</p>}<button className="boton primario grande" disabled={ocupado}>{ocupado ? tx('Guardando…') : tx('Guardar')}</button></>

function Publico(p) {
  const { f, set, guardar, ...x } = useNegocio(p, { nombre_profesional: p.salon.nombre_profesional || (p.sesion.user.name ?? '').trim().split(/\s+/)[0], nombre: p.salon.nombre, descripcion: p.salon.descripcion ?? '', idiomas: p.salon.idiomas ?? ['es'] })
  return <form className="pro-form-hoja" onSubmit={(e) => guardar(e, () => (!f.nombre_profesional.trim() ? tx('Escribe tu nombre.') : !f.nombre.trim() ? tx('Escribe el nombre de tu negocio.') : !f.idiomas.length ? tx('Marca al menos un idioma.') : ''), { ...f, nombre_profesional: f.nombre_profesional.trim(), nombre: f.nombre.trim(), descripcion: f.descripcion.trim() })}>
    <label>{tx('Tu nombre')}<input value={f.nombre_profesional} maxLength={40} autoComplete="given-name" onChange={(e) => set('nombre_profesional', e.target.value)} /><small>{tx('Así te saluda For Her Pro. Las clientas no lo ven.')}</small></label>
    <label>{tx('Nombre de tu negocio')}<input readOnly={p.salon.verificado} value={f.nombre} maxLength={60} onChange={(e) => set('nombre', e.target.value)} />{p.salon.verificado && <small>{tx('Para cambiar el nombre, escríbenos a info@forherpanama.com.')}</small>}</label>
    <label>{tx('Sobre ti')}<textarea rows={5} maxLength={400} value={f.descripcion} onChange={(e) => set('descripcion', e.target.value)} placeholder={tx('Tu experiencia y lo que más te gusta hacer')} /><small>{f.descripcion.length}{tx(' de 400')}</small></label>
    <fieldset><legend>{tx('Idiomas en los que atiendes')}</legend><ElegirIdiomas className="pro-check" valor={f.idiomas} onCambio={(v) => set('idiomas', v)} /><small>{tx('Marca solo los que puedes conversar con una clienta.')}</small></fieldset>
    <Pie {...x} /></form>
}
// Todo lo que For Her revisa, en una sola pantalla
const Certificados = ({ api, salon, d, cargar, setAviso }) => <>
  <p className="nota">{salon.verificado ? tx('✓ Tu perfil está verificado.') : salon.alta === 'en_revision' ? tx('Tu perfil se publica cuando For Her aprueba tus documentos y al menos un certificado.') : tx('Tu perfil está suspendido.')}</p>
  {!salon.es_demo && <><h2 className="pro-sub">{tx('Tus documentos')}</h2><Documentos {...{ api, salon, setAviso }} /></>}
  <h2 className="pro-sub">{tx('Tus certificados')}</h2><CertificadosPro {...{ api, salon, d, cargar, setAviso, nombreServ }} />
</>
const Avisos = ({ api, sesion, avisos, verAviso }) => <Bandeja api={api} sesion={sesion} avisos={avisos} onVer={verAviso} inicial="ajustes" />
function Fotos({ api, salon, setAviso, cargar }) {
  useEffect(() => () => { cargar() }, [])
  return <EditorFotos api={api} salon={salon} setAviso={(m) => { setAviso(m); cargar() }} />
}
function Atencion(p) {
  const s = p.salon
  const { f, set, guardar, ...x } = useNegocio(p, { zona_texto: s.zona_texto ?? '', radio_km: String(s.radio_km ?? 5), hora_apertura: hhmm(s.hora_apertura, '09:00'), hora_cierre: hhmm(s.hora_cierre, '18:00'), transporte: s.transporte ?? 'carro', traslado_extra_min: s.traslado_extra_min ?? 0 })
  const km = Number(String(f.radio_km).replace(',', '.'))
  return <form className="pro-form-hoja" onSubmit={(e) => guardar(e, () => (!(km >= 1 && km <= 60) ? tx('Escribe hasta cuántos kilómetros llegas (de 1 a 60).') : f.hora_cierre <= f.hora_apertura ? tx('La hora de cierre debe ser después de la de inicio.') : ''), { ...f, radio_km: km, zona_texto: f.zona_texto.trim(), ...(f.zona_texto !== s.zona_texto ? lugar(f.zona_texto) ?? {} : {}) })}>
    <p className="nota">{tx('Como profesional vas siempre a donde la clienta.')} {tx('¿Tienes un local?')} <a href="/salon/">{tx('Regístralo como salón')}</a></p>
    <ElegirLugar valor={f.zona_texto} onCambio={(v) => set('zona_texto', v)} />
    <label>{tx('Voy hasta (km)')}<input inputMode="decimal" value={f.radio_km} onChange={(e) => set('radio_km', e.target.value)} /></label>
    <fieldset><legend>{tx('Cómo te mueves')}</legend><div className="pro-chips" role="radiogroup" aria-label={tx('Cómo te mueves')}>{MEDIOS_TRASLADO.map(([k, x]) => <button type="button" role="radio" key={k} aria-checked={f.transporte === k} className={`chip ${f.transporte === k ? 'sel' : ''}`} onClick={() => { vibrar(5); set('transporte', k) }}>{x}</button>)}</div>
      <small>{tx('Dejamos tiempo de camino entre tus citas, según la distancia y la hora.')}</small></fieldset>
    <label>{tx('Tiempo extra entre citas')}<select value={f.traslado_extra_min} onChange={(e) => set('traslado_extra_min', Number(e.target.value))}><option value={0}>{tx('Sin tiempo extra')}</option><option value={15}>15 min</option><option value={30}>30 min</option></select></label>
    <div className="dos"><label>{tx('Empiezas')}<input type="time" value={f.hora_apertura} onChange={(e) => set('hora_apertura', e.target.value)} /></label><label>{tx('Terminas')}<input type="time" value={f.hora_cierre} onChange={(e) => set('hora_cierre', e.target.value)} /></label></div>
    <p className="nota">{tx('Es el mismo horario todos los días. Para un descanso o un día libre, usa Inicio › Bloquear.')}</p>
    <Pie {...x} /></form>
}
function Cobros(p) {
  const { f, set, guardar, ...x } = useNegocio(p, { yappy: p.salon.yappy ?? '', yappy_link: p.salon.yappy_link ?? '', telefono: p.salon.telefono ?? '', medios_pago: p.salon.medios_pago ?? ['efectivo', 'tarjeta_local'] })
  return <form className="pro-form-hoja" onSubmit={(e) => guardar(e, () => (f.yappy_link.trim() && !linkYappyValido(linkYappy(f.yappy_link)) ? tx('Ese enlace no es de Yappy. Debe verse así: https://link.yappy.com.pa/…') : !f.yappy.trim() && !f.yappy_link.trim() && !f.medios_pago.length ? tx('Marca al menos un medio de pago.') : celularMal(f.telefono, p.salon.telefono) ? tx('El celular debe tener 8 números y empezar con 6, como 6123-4567. Si es de otro país, empieza con + y su código.') : ''), { yappy: f.yappy.trim(), yappy_link: linkYappy(f.yappy_link) || null, telefono: f.telefono.trim(), medios_pago: f.medios_pago })}>
    <label>{tx('Tu Yappy')}<input value={f.yappy} maxLength={40} onChange={(e) => set('yappy', e.target.value)} placeholder={tx('@tunegocio o celular')} /></label>
    <label>{tx('Link de pago de Yappy (opcional)')}<input inputMode="url" autoCapitalize="none" autoCorrect="off" value={f.yappy_link} maxLength={320} onChange={(e) => set('yappy_link', e.target.value)} placeholder="https://link.yappy.com.pa/…" /><small>{tx('En Yappy Comercial, abre Link de pago y copia tu enlace. Con él, la clienta paga con un toque. Yappy te cobra 1 % + ITBMS por cada pago recibido.')}</small></label>
    <fieldset><legend>{tx('También acepto')}</legend>{[['efectivo', tx('Efectivo')], ['tarjeta_local', tx('Tarjeta en persona')], ['transferencia', tx('Transferencia bancaria')], ['ach_xpress', tx('ACH Xpress')]].map(([k, txt]) => <label key={k} className="pro-check"><input type="checkbox" checked={f.medios_pago.includes(k)} onChange={(e) => set('medios_pago', e.target.checked ? [...f.medios_pago, k] : f.medios_pago.filter((x) => x !== k))} />{txt}</label>)}<small>{tx('La clienta elige uno al reservar. Para transferencias, dale tu cuenta por WhatsApp.')}</small></fieldset>
    <label>{tx('WhatsApp de tu negocio')}<CampoCelular value={f.telefono} onChange={(v) => set('telefono', v)} /><small>{tx('Lo ven las clientas para coordinar contigo.')}</small></label>
    <p className="nota">{tx('La clienta te paga directo a ti. For Her no guarda ese dinero ni te pide datos del banco.')}</p>
    <Pie {...x} /></form>
}
function VistaClienta({ salon, foto, d }) {
  const prom = d.resenas.length ? (d.resenas.reduce((n, r) => n + r.estrellas, 0) / d.resenas.length).toFixed(1) : null
  const servicios = d.servicios.filter((s) => s.activo && (s.revision ?? 'aprobado') === 'aprobado')
  const falta = [!foto && tx('una foto de perfil'), !salon.descripcion && tx('tu presentación'), !salon.yappy && tx('tu Yappy'), !servicios.length && tx('al menos un servicio')].filter(Boolean)
  return <>
    <article className="pro-vista"><FotoPerfil src={foto} className="pro-vista-foto" style={{ background: salon.color }}>{salon.nombre[0]}</FotoPerfil><h2>{salon.nombre}</h2>
      <p>{prom ? tx('{0} ★ · {1} reseñas', prom, d.resenas.length) : tx('Nueva en For Her')}</p>
      <ul>{servicios.map((s) => <li key={s.servicio_clave}><span>{nombreServ(s.servicio_clave)}<small>{s.duracion_min}{tx(' min')}</small></span><b>{precioServ(s.precio_centavos)}</b></li>)}</ul>
      {/* Mismo orden que ve la clienta: primero los servicios; lo demás está en «Info» */}
      <div className="pro-vista-info"><b>{tx('Info')}</b><p>{salon.descripcion || tx('Aún no escribes tu presentación.')}</p><p className="nota">{salon.zona_texto || tx('Sin zona')} · {tx('Habla ')}{listaIdiomas(salon.idiomas)}</p></div></article>
    {falta.length > 0 && <p className="pro-tip">{tx('Para verte mejor, agrega ')}{falta.join(', ').replace(/, ([^,]*)$/, `${tx(' y ')}$1`)}.</p>}
    {!salon.activo && <p className="pro-tip">{tx('Ahora estás como «Ocupada»: las clientas no te ven hasta que lo enciendas en Inicio.')}</p>}
  </>
}

function Datos({ api, sesion, indep, salon, setAviso, volver }) {
  const [perfil, guardar] = usePerfil(api, sesion)
  const [f, setF] = useState(null), [error, setError] = useState('')
  useEffect(() => { if (perfil) setF({ nombre: perfil.nombre ?? '', apellido: perfil.apellido ?? '', telefono: perfil.telefono || (indep && salon.telefono) || '' }) }, [perfil]) // ya dio su celular al crear el negocio: no lo escribe dos veces
  if (!f) return <p className="nota">{tx('Cargando…')}</p>
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  async function enviar(e) {
    e.preventDefault()
    if (!f.nombre.trim()) { setAviso(tx('Escribe tu nombre')); return }
    if (celularMal(f.telefono, perfil.telefono)) { setError(tx('El celular debe tener 8 números y empezar con 6, como 6123-4567. Si es de otro país, empieza con + y su código.')); return }
    const er = await guardar({ nombre: f.nombre.trim(), apellido: f.apellido.trim(), telefono: f.telefono.trim() })
    setAviso(er ? tx('No se pudo guardar. Revisa los datos.') : tx('Datos guardados')); if (!er) volver()
  }
  return <form className="pro-form-hoja" onSubmit={enviar}>
    <div className="dos"><label>{tx('Nombre')}<input value={f.nombre} maxLength={60} autoComplete="given-name" onChange={set('nombre')} /></label><label>{tx('Apellido')}<input value={f.apellido} maxLength={60} autoComplete="family-name" onChange={set('apellido')} /></label></div>
    <label>{tx('Celular personal')}<CampoCelular value={f.telefono} onChange={(v) => { setError(''); setF({ ...f, telefono: v }) }} />{error && <p className="error" role="alert">{error}</p>}<small>{tx('Solo lo usa For Her para contactarte. El de tu negocio está en Cómo me pagan.')}</small></label>
    <label>{tx('Correo de tu cuenta')}<input value={sesion.user.email} readOnly /><small>{tx('Para cambiarlo, escríbenos a info@forherpanama.com.')}</small></label>
    <button className="boton primario grande">{tx('Guardar')}</button></form>
}
function Clave({ api, sesion, setAviso }) {
  const [enviado, setEnviado] = useState(false)
  async function pedir() {
    const r = await api.auth.requestPasswordReset?.({ email: sesion.user.email, redirectTo: `${window.location.origin}/clave/?pro` })
    if (!r || r.error) setAviso(r?.error?.code === 'DEMO' ? tx('En la demostración no se envían correos') : tx('No se pudo enviar. Intenta de nuevo.')); else setEnviado(true)
  }
  return <><div className="tarjeta seguridad"><h2>{tx('Contraseña')}</h2><p className="nota">{tx('Te enviamos un enlace a ')}{sesion.user.email}{tx(' para crear una nueva.')}</p>{enviado ? <p className="info" role="status">{tx('Enlace enviado. Revisa tu correo.')}</p> : <button className="boton" onClick={pedir}>{tx('Cambiar contraseña')}</button>}</div>
    <Seguridad api={api} sesion={sesion} setAviso={setAviso} /></>
}
function Preferencias({ indep }) {
  const [vib, setVib] = useState(vibracionActiva)
  const [abre, setAbre] = useState(() => (localStorage.getItem(ABRE_EN) === 'negocio' ? 'negocio' : 'agenda'))
  return <div className="pro-form-hoja">
    <SelectorIdioma etiqueta />
    <fieldset><legend>{tx('Al abrir la app, mostrar')}</legend><div className="pro-chips">{[['agenda', tx('Inicio')], ['negocio', indep ? tx('Negocio') : tx('Trabajo')]].map(([k, x]) => <button type="button" key={k} className={`chip ${abre === k ? 'sel' : ''}`} aria-pressed={abre === k} onClick={() => { localStorage.setItem(ABRE_EN, k); setAbre(k); vibrar(5) }}>{x}</button>)}</div></fieldset>
    <label className="pro-check"><input type="checkbox" checked={vib} onChange={(e) => { ponerVibracion(e.target.checked); setVib(e.target.checked); vibrar(20) }} />{tx('Vibrar al tocar los botones')}</label>
    <p className="nota">{tx('Se guardan en este teléfono. Los avisos de solicitudes se ajustan en Notificaciones.')}</p></div>
}
const FAQ = [
  [tx('¿Cómo dejo de recibir solicitudes?'), tx('En Inicio, toca el botón de encendido hasta que diga «Ocupada». Tus citas confirmadas siguen igual.')],
  [tx('No puedo llegar a una cita'), tx('En la tarjeta de tu próxima cita toca «No puedo atender», elige el motivo y la clienta recibe el aviso.')],
  [tx('¿Cómo agrego un servicio?'), tx('En Servicios, súmalo con su precio y duración. Si pide certificado, adjúntalo: aparece en la app cuando For Her lo aprueba.')],
  [tx('¿Cómo bloqueo un descanso?'), tx('En Inicio, toca «Bloquear». Las clientas no verán ese horario.')],
  [tx('¿Cuándo me pagan?'), tx('La clienta te paga a ti, por Yappy o en persona, al terminar la cita. Regístralo con «Finalizar servicio».')],
]
function Ayuda({ api, sesion, setAviso }) {
  const [r, setR] = useState(null)
  const [mios, setMios] = useState([])
  const cargar = useCallback(async () => { const { data } = await api.from('reportes').select('*').eq('usuario_id', sesion.user.id).order('created_at', { ascending: false }).limit(5); setMios(data ?? []) }, [api, sesion])
  useEffect(() => { cargar() }, [cargar])
  async function enviar(e) {
    e.preventDefault(); if (r.detalle.trim().length < 5) { setAviso(tx('Cuéntanos qué pasó')); return }
    const { error } = await api.from('reportes').insert({ tipo: r.tipo, detalle: `[For Her Pro] ${r.detalle.trim()}` })
    setAviso(error ? tx('No se pudo enviar') : tx('Reporte recibido. Te responderemos por correo.')); if (!error) { setR(null); cargar() }
  }
  return <>
    <div className="pro-emergencia"><b>{tx('¿Te sientes insegura en una cita?')}</b><span>{tx('Sal del lugar y llama al ')}<a href="tel:911">911</a>{tx('. Después cuéntanos lo que pasó.')}</span></div>
    <h2 className="pro-sub">{tx('Preguntas frecuentes')}</h2><div className="pro-faq">{FAQ.map(([p, x]) => <details key={p}><summary>{p}</summary><p>{x}</p></details>)}</div>
    <h2 className="pro-sub">{tx('Reportar un problema')}</h2>
    {!r ? <button className="boton grande" onClick={() => setR({ tipo: 'cita', detalle: '' })}>{tx('Escribir un reporte')}</button> : <form className="pro-form-hoja" onSubmit={enviar}>
      <label>{tx('¿Sobre qué es?')}<select value={r.tipo} onChange={(e) => setR({ ...r, tipo: e.target.value })}><option value="cita">{tx('Una cita o una clienta')}</option><option value="pago">{tx('Un pago')}</option><option value="seguridad">{tx('Mi seguridad')}</option><option value="app">{tx('La app no funciona bien')}</option><option value="otro">{tx('Otro')}</option></select></label>
      <label>{tx('Qué pasó')}<textarea rows={4} maxLength={900} value={r.detalle} onChange={(e) => setR({ ...r, detalle: e.target.value })} /></label>
      <button className="boton primario grande">{tx('Enviar reporte')}</button><button type="button" className="boton texto" onClick={() => setR(null)}>{tx('Cancelar')}</button></form>}
    {mios.length > 0 && <ul className="pro-menu" style={{ marginTop: 12 }}>{mios.map((x) => <li key={x.id}><span>{new Date(x.created_at).toLocaleDateString(LOCALE)}</span><b>{{ recibido: tx('Recibido'), en_revision: tx('En revisión'), resuelto: tx('Resuelto') }[x.estado]}</b></li>)}</ul>}
    <a className="boton grande pro-salir" href="mailto:info@forherpanama.com?subject=Ayuda%20For%20Her%20Pro">{tx('Escribir a soporte')}</a></>
}
function Privacidad({ api, sesion, salon, indep, d, setAviso }) {
  const [borrar, setBorrar] = useState(false)
  async function descargar() {
    const uid = sesion.user.id
    const [pf, rp, ac, dc] = await Promise.all([api.from('perfiles').select('*').eq('usuario_id', uid), api.from('reportes').select('*').eq('usuario_id', uid), api.from('aceptaciones').select('*').eq('usuario_id', uid), indep ? api.from('documentos_negocio').select('tipo, estado, nota, subido_en, revisado_en').eq('salon_id', salon.id) : { data: [] }])
    // Las citas van sin nombre ni dirección: esos datos son de la clienta
    const citas = d.citas.map(({ id, inicio, estado, servicios, precio_centavos, pagada, metodo_pago }) => ({ id, inicio, estado, servicios, precio_centavos, pagada, metodo_pago }))
    const todo = { cuenta: { correo: sesion.user.email, nombre: sesion.user.name }, perfil: pf.data, reportes: rp.data, aceptaciones: ac.data, citas_60_dias: citas, ...(indep ? { negocio: salon, documentos: dc.data, servicios: d.servicios, resenas: d.resenas.map(({ estrellas, comentario, respuesta_salon, created_at }) => ({ estrellas, comentario, respuesta_salon, created_at })) } : {}), generado: new Date().toISOString() }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(todo, null, 2)], { type: 'application/json' })); a.download = 'mis-datos-for-her-pro.json'; a.click(); setAviso(tx('Descargamos tus datos'))
  }
  async function pedir() {
    const { error } = await api.from('reportes').insert({ tipo: 'borrar_cuenta', detalle: '[For Her Pro] Solicitud de cierre de cuenta desde la app' })
    setBorrar(false); setAviso(error ? tx('No se pudo enviar la solicitud') : tx('Solicitud recibida: te escribiremos para confirmarla'))
  }
  return <div className="pro-form-hoja"><p className="nota">{tx('Tienes derecho a ver, corregir y borrar tus datos (Ley 81 de Panamá).')}</p>
    <button type="button" className="boton grande" onClick={descargar}>{tx('Descargar mis datos')}</button>
    <button type="button" className="boton grande" onClick={() => setBorrar(true)}>{tx('Cerrar mi cuenta')}</button>
    {borrar && <div className="pro-tip" role="alertdialog"><p><b>{tx('¿Seguro que quieres cerrar tu cuenta?')}</b></p><p>{tx('Atiende o cancela primero tus citas confirmadas. Te escribiremos al correo antes de borrar algo.')}</p><div className="dos" style={{ marginTop: 10 }}><button type="button" className="boton primario" onClick={pedir}>{tx('Sí, solicitarlo')}</button><button type="button" className="boton" onClick={() => setBorrar(false)}>{tx('No')}</button></div></div>}
    <p className="nota"><a href="/web/privacidad/">{tx('Política de privacidad')}</a> · <a href={indep ? '/web/contrato-profesional/' : '/web/terminos/'}>{indep ? tx('Mi contrato con For Her') : tx('Términos')}</a></p></div>
}
