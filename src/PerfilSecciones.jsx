// Pestaña Perfil · pantallas U6 a U12: mis datos, direcciones, favoritos, reseñas,
// privacidad, avisos y ayuda y seguridad. Cada una lee y guarda solo los datos de la usuaria (RLS).
import { FotoPerfil } from './Fotos.jsx'
import { direccionClara, celularValido, formatoCelular } from './negocio.js'
import CampoCelular from './CampoCelular.jsx'
import { MapaPunto, direccionDelPunto } from './Mapa.jsx'
import { PANAMA_CENTRO } from './util.js'
import { enPanama } from './zonas.js'
import { useCallback, useEffect, useRef, useState } from 'react'
import { localePerfil, textoPerfil } from './perfilTexto.js'
import { ruta } from './legal.js'

const meses = (lang) => Array.from({ length: 12 }, (_, i) => new Date(2027, i, 15).toLocaleDateString(localePerfil(lang), { month: 'long' }))

const P = {
  atras: 'M15 6l-6 6 6 6', corazon: 'M12 20s-7-4.6-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.4-7 10-7 10z',
  estrella: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z', pin: 'M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12zM12 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  basura: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3', buscar: 'M4 11a7 7 0 1 0 14 0 7 7 0 0 0-14 0M20 20l-3.5-3.5',
}
const Ic = ({ n, size = 20, fill = 'none' }) => <svg viewBox="0 0 24 24" width={size} height={size} fill={fill} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[n]} /></svg>
function Cab({ titulo, onVolver, lang }) {
  const tp = textoPerfil(lang)
  return <header className="cabecera"><button className="icon-btn" onClick={onVolver} aria-label={tp('Volver')}><Ic n="atras" size={24} /></button><h1 data-vt="cabecera|titulo">{titulo}</h1></header>
}
function Interruptor({ label, sub, on, onChange, bloqueado }) {
  return (
    <label className={`interruptor ${bloqueado ? 'bloq' : ''}`}>
      <span><b>{label}</b>{sub && <small>{sub}</small>}</span>
      <input type="checkbox" role="switch" checked={on} disabled={bloqueado} onChange={(e) => onChange?.(e.target.checked)} />
      <span className="pista" aria-hidden="true" />
    </label>
  )
}
const SinSesion = ({ titulo, onVolver, pedirLogin, lang, tp = textoPerfil(lang) }) => (
  <section className="pantalla-perfil"><Cab lang={lang} titulo={titulo} onVolver={onVolver} /><p className="nota">{tp('Inicia sesión para ver esta sección.')}</p><button className="btn primario" onClick={pedirLogin}>{tp('Iniciar sesión')}</button></section>
)

// Fila de perfiles de la usuaria (se crea al guardar por primera vez)
export function usePerfil(api, sesion) {
  const [perfil, setPerfil] = useState(null)
  const cargar = useCallback(async () => {
    if (!api || !sesion) return
    const { data } = await api.from('perfiles').select('*').eq('usuario_id', sesion.user.id).maybeSingle()
    setPerfil(data ?? { usuario_id: sesion.user.id, nombre: sesion.user.name ?? '', apellido: '', telefono: '', zona: '', cumple_dia: null, cumple_mes: null,
      perm_sugerencias: false, perm_promociones: false, perm_informes: false,
      avisos: { recordatorio_24h: true, recordatorio_2h: true, en_camino: true, ofertas_favoritos: true, ofertas_cerca: false, newsletter: false, push: true, correo: true, whatsapp: false }, nuevo: true })
  }, [api, sesion])
  useEffect(() => { cargar() }, [cargar])
  const guardar = async (cambios) => {
    const fila = { ...perfil, ...cambios, updated_at: new Date().toISOString() }
    delete fila.nuevo
    const { error } = await api.from('perfiles').upsert(fila, { onConflict: 'usuario_id' })
    if (!error) setPerfil(fila)
    return error
  }
  return [perfil, guardar]
}

/* U7 · Mis datos */
export function MisDatos({ api, lang, sesion, onVolver, setAviso, pedirLogin }) {
  const tp = textoPerfil(lang)
  const [perfil, guardar] = usePerfil(api, sesion)
  const [f, setF] = useState(null)
  useEffect(() => { if (perfil) setF({ nombre: perfil.nombre, apellido: perfil.apellido, telefono: formatoCelular(perfil.telefono), zona: perfil.zona, cumple_dia: perfil.cumple_dia ?? '', cumple_mes: perfil.cumple_mes ?? '' }) }, [perfil])
  if (!sesion) return <SinSesion lang={lang} titulo={tp('Mis datos')} onVolver={onVolver} pedirLogin={pedirLogin} />
  if (!f) return <section className="pantalla-perfil"><Cab lang={lang} titulo={tp('Mis datos')} onVolver={onVolver} /><p className="nota">{tp('Cargando…')}</p></section>
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  async function enviar(e) {
    e.preventDefault()
    if (f.telefono && !celularValido(f.telefono)) { setAviso(tp('Tu celular debe tener 8 números y empezar con 6, como 6123-4567. Si es de otro país, empieza con + y su código.')); return }
    const err = await guardar({ ...f, nombre: f.nombre.trim(), apellido: f.apellido.trim(), telefono: f.telefono.trim(), zona: f.zona.trim(),
      cumple_dia: f.cumple_dia ? Number(f.cumple_dia) : null, cumple_mes: f.cumple_mes ? Number(f.cumple_mes) : null })
    setAviso(err ? tp('No se pudo guardar. Revisa los datos.') : tp('Datos guardados'))
  }
  return (
    <section className="pantalla-perfil">
      <Cab lang={lang} titulo={tp('Mis datos')} onVolver={onVolver} />
      <div className="u1-quien"><span className="avatar grande">{(f.nombre || sesion.user.email)[0].toUpperCase()}</span><div><b>{f.nombre || tp('Sin nombre')} {f.apellido}</b><small>{sesion.user.email}</small></div></div>
      <form className="form-perfil" onSubmit={enviar}>
        <div className="dos"><label>{tp('Nombre')}<input value={f.nombre} onChange={set('nombre')} maxLength={60} autoComplete="given-name" /></label>
          <label>{tp('Apellido')}<input value={f.apellido} onChange={set('apellido')} maxLength={60} autoComplete="family-name" /></label></div>
        <label>{tp('Celular (WhatsApp)')}<CampoCelular value={f.telefono} onChange={(telefono) => setF({ ...f, telefono })} /></label>
        <label>{tp('Correo')}<input value={sesion.user.email} readOnly /></label>
        <div className="dos"><label>{tp('Día de cumpleaños')}<input value={f.cumple_dia} onChange={set('cumple_dia')} inputMode="numeric" maxLength={2} placeholder={tp('Día')} /></label>
          <label>{tp('Mes')}<select value={f.cumple_mes} onChange={set('cumple_mes')}><option value="">{tp('Mes')}</option>{meses(lang).map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></label></div>
        <label>{tp('Zona donde vives')}<input value={f.zona} onChange={set('zona')} maxLength={80} placeholder={tp('Ej. El Cangrejo')} /></label>
        <p className="nota">{tp('Tu nombre y celular se usan para confirmar tus citas. El cumpleaños es opcional: ese mes te avisamos de un regalo.')}</p>
        <button className="btn primario">{tp('Guardar cambios')}</button>
      </form>
    </section>
  )
}

/* U3 y U8 · Mis direcciones */
export function MisDirecciones({ api, lang, sesion, onVolver, setAviso, pedirLogin }) {
  const tp = textoPerfil(lang)
  const [lista, setLista] = useState(null)
  const [form, setForm] = useState(null)
  const cargar = useCallback(async () => {
    if (!api || !sesion) return
    const { data } = await api.from('direcciones').select('*').eq('usuario_id', sesion.user.id).order('principal', { ascending: false }).order('created_at')
    setLista(data ?? [])
  }, [api, sesion])
  useEffect(() => { cargar() }, [cargar])
  if (!sesion) return <SinSesion lang={lang} titulo={tp('Mis direcciones')} onVolver={onVolver} pedirLogin={pedirLogin} />
  async function guardar(e) {
    e.preventDefault()
    if (!direccionClara(`${form.direccion} ${form.detalle}`)) { setAviso(tp('Escribe el barrio, la calle y la casa o edificio')); return }
    const fila = { etiqueta: form.etiqueta, direccion: form.direccion.trim(), detalle: form.detalle.trim(), indicaciones: form.indicaciones.trim(), lat: form.lat, lng: form.lng, principal: !lista.length || form.principal }
    if (fila.principal) await api.from('direcciones').update({ principal: false }).eq('usuario_id', sesion.user.id)
    const { error } = form.id ? await api.from('direcciones').update(fila).eq('id', form.id) : await api.from('direcciones').insert(fila)
    if (error) { setAviso(tp('No se pudo guardar la dirección')); return }
    setForm(null); setAviso(tp('Dirección guardada')); cargar()
  }
  async function borrar(d) { await api.from('direcciones').delete().eq('id', d.id); cargar() }
  async function principal(d) { await api.from('direcciones').update({ principal: false }).eq('usuario_id', sesion.user.id); await api.from('direcciones').update({ principal: true }).eq('id', d.id); cargar() }
  // Al marcar el punto se propone la dirección, sin tocar lo que la clienta escribió
  const propuesta = useRef('')
  const ultimoPunto = useRef(0)
  async function ponerPunto(p) {
    setForm((f) => ({ ...f, ...p }))
    const turno = ++ultimoPunto.current
    const d = await direccionDelPunto(p)
    if (turno !== ultimoPunto.current) return
    const antes = propuesta.current
    const nueva = d ? [d.barrio, d.calle].filter(Boolean).join(', ') : ''
    propuesta.current = nueva
    setForm((f) => (f && (!f.direccion.trim() || f.direccion === antes) ? { ...f, direccion: nueva } : f))
  }
  function abrirForm(f) { propuesta.current = ''; ultimoPunto.current++; setForm(f) }
  function ubicar() {
    navigator.geolocation?.getCurrentPosition((p) => { const x = { lat: p.coords.latitude, lng: p.coords.longitude }; if (!enPanama(x)) { setAviso(tp('Tu ubicación está fuera de Panamá. Marca el lugar en el mapa.')); return } ponerPunto(x); setAviso(tp('Ubicación agregada')) }, () => setAviso(tp('No se pudo obtener tu ubicación')))
  }
  if (form) return (
    <section className="pantalla-perfil">
      <Cab lang={lang} titulo={form.id ? tp('Editar dirección') : tp('Nueva dirección')} onVolver={() => setForm(null)} />
      <form className="form-perfil" onSubmit={guardar}>
        <div className="chips">{['Casa', 'Oficina', 'Otra'].map((x) => <button type="button" key={x} className={`chip ${form.etiqueta === x ? 'sel' : ''}`} aria-pressed={form.etiqueta === x} onClick={() => setForm({ ...form, etiqueta: x })}>{tp(x)}</button>)}</div>
        <button type="button" className="btn secundario lugar-aqui" onClick={ubicar}><Ic n="pin" />{form.lat ? tp('Ubicación guardada ✓') : tp('Usar mi ubicación actual')}</button>
        <MapaPunto punto={form.lat == null ? null : { lat: form.lat, lng: form.lng }} centro={PANAMA_CENTRO} nombre={tp('Punto de esta dirección en el mapa')} onPunto={ponerPunto} />
        <p className="lugar-o">{tp('O escribe la dirección')}</p>
        <label>{tp('Dirección')}<input value={form.direccion} onChange={(e) => setForm({ ...form, direccion: e.target.value })} maxLength={160} placeholder={tp('Barrio, calle, edificio')} /></label>
        <label>{tp('Apartamento, piso o casa')}<input value={form.detalle} onChange={(e) => setForm({ ...form, detalle: e.target.value })} maxLength={80} /></label>
        <label>{tp('Indicaciones para la profesional')}<textarea rows={2} value={form.indicaciones} onChange={(e) => setForm({ ...form, indicaciones: e.target.value })} maxLength={200} placeholder={tp('Ej. portón negro, timbre 2')} /></label>
        <label className="check"><input type="checkbox" checked={form.principal} onChange={(e) => setForm({ ...form, principal: e.target.checked })} />{tp('Usar como dirección principal')}</label>
        <p className="nota">{tp('La dirección y las indicaciones solo las ve la profesional cuando acepta tu cita a domicilio.')}</p>
        <button className="btn primario">{tp('Guardar dirección')}</button>
      </form>
    </section>
  )
  return (
    <section className="pantalla-perfil">
      <Cab lang={lang} titulo={tp('Mis direcciones')} onVolver={onVolver} />
      {lista === null ? <p className="nota">{tp('Cargando…')}</p> : (
        <ul className="lista-perfil">
          {lista.map((d) => (
            <li key={d.id}>
              <button className="fila-perfil" onClick={() => abrirForm({ ...d })}><Ic n="pin" /><span><b>{tp(d.etiqueta)}{d.principal && <em className="etq">{tp('Principal')}</em>}</b><small>{d.direccion}{d.detalle ? ` · ${d.detalle}` : ''}</small></span></button>
              <div className="acciones-fila">{!d.principal && <button className="btn link" onClick={() => principal(d)}>{tp('Principal')}</button>}<button className="icon-btn" aria-label={tp('Borrar {0}', tp(d.etiqueta))} onClick={() => borrar(d)}><Ic n="basura" size={18} /></button></div>
            </li>
          ))}
          {!lista.length && <li className="vacio">{tp('Aún no guardas direcciones. Agrega tu casa u oficina para reservar a domicilio más rápido.')}</li>}
        </ul>
      )}
      <button className="btn secundario" onClick={() => abrirForm({ etiqueta: 'Casa', direccion: '', detalle: '', indicaciones: '', lat: null, lng: null, principal: false })}>{tp('+ Agregar dirección')}</button>
    </section>
  )
}

/* Corazón en el perfil del salón */
export function BotonFavorito({ api, lang, sesion, salonId, pedirLogin, setAviso }) {
  const tp = textoPerfil(lang)
  const [fav, setFav] = useState(false)
  useEffect(() => {
    if (!api || !sesion) return
    api.from('favoritos').select('id').eq('usuario_id', sesion.user.id).eq('salon_id', salonId).then(({ data }) => setFav(!!data?.length))
  }, [api, sesion, salonId])
  async function cambiar() {
    if (!sesion) { pedirLogin(); return }
    if (fav) { await api.from('favoritos').delete().eq('usuario_id', sesion.user.id).eq('salon_id', salonId); setFav(false); setAviso?.(tp('Quitado de favoritos')) }
    else { const { error } = await api.from('favoritos').insert({ salon_id: salonId }); if (!error) { setFav(true); setAviso?.(tp('Guardado en favoritos')) } }
  }
  return <button className="icon-btn favorito-portada" onClick={cambiar} aria-pressed={fav} aria-label={fav ? tp('Quitar de favoritos') : tp('Guardar en favoritos')}><Ic n="corazon" fill={fav ? 'currentColor' : 'none'} /></button>
}

/* U9 · Favoritos */
export function Favoritos({ api, lang, sesion, datos, onVolver, onAbrirSalon, pedirLogin }) {
  const tp = textoPerfil(lang)
  const [ids, setIds] = useState(null)
  const [tipo, setTipo] = useState('salon')
  const cargar = useCallback(async () => {
    if (!api || !sesion) return
    const { data } = await api.from('favoritos').select('salon_id').eq('usuario_id', sesion.user.id).order('created_at', { ascending: false })
    setIds((data ?? []).map((x) => x.salon_id))
  }, [api, sesion])
  useEffect(() => { cargar() }, [cargar])
  if (!sesion) return <SinSesion lang={lang} titulo={tp('Favoritos')} onVolver={onVolver} pedirLogin={pedirLogin} />
  const salones = (ids ?? []).map((id) => datos.salones.find((s) => s.id === id)).filter(Boolean)
  const filtrados = salones.filter((s) => (tipo === 'salon' ? s.tipo !== 'independiente' : s.tipo === 'independiente'))
  const estrellas = (sid) => { const r = datos.resenas.filter((x) => x.salon_id === sid); return r.length ? (r.reduce((a, x) => a + x.estrellas, 0) / r.length).toFixed(1) : null }
  async function quitar(id) { await api.from('favoritos').delete().eq('usuario_id', sesion.user.id).eq('salon_id', id); cargar() }
  return (
    <section className="pantalla-perfil">
      <Cab lang={lang} titulo={tp('Favoritos')} onVolver={onVolver} />
      <div className="chips"><button className={`chip ${tipo === 'salon' ? 'sel' : ''}`} onClick={() => setTipo('salon')}>{tp('Salones')}</button><button className={`chip ${tipo === 'indep' ? 'sel' : ''}`} onClick={() => setTipo('indep')}>{tp('Profesionales')}</button></div>
      {ids === null ? <p className="nota">{tp('Cargando…')}</p> : (
        <ul className="lista-perfil">
          {filtrados.map((s) => (
            <li key={s.id}>
              <button className="fila-perfil" onClick={() => onAbrirSalon(s.id)}><FotoPerfil src={s.foto} nombre={s.nombre} className="logo-fav" data-vt={`salon-${s.id}|foto`} style={{ background: s.color || '#D9047F' }}>{s.nombre[0]}</FotoPerfil>
                <span><b data-vt={`salon-${s.id}|titulo`}>{s.nombre}</b><small>{[estrellas(s.id) && `${estrellas(s.id)} ★`, s.zona_texto, s.tipo === 'independiente' ? tp('profesional') : null].filter(Boolean).join(' · ')}</small></span></button>
              <button className="icon-btn corazon-on" aria-label={tp('Quitar {0} de favoritos', s.nombre)} onClick={() => quitar(s.id)}><Ic n="corazon" fill="currentColor" /></button>
            </li>
          ))}
          {!filtrados.length && <li className="vacio">{tp('Aún no tienes favoritos aquí. Toca el corazón en el perfil de un salón o una profesional para guardarlo.')}</li>}
        </ul>
      )}
    </section>
  )
}

/* U10 · Mis reseñas */
export function MisResenas({ api, lang, sesion, datos, onVolver, onIrCitas, setAviso, pedirLogin }) {
  const tp = textoPerfil(lang)
  const [mias, setMias] = useState(null)
  const [porCalificar, setPorCalificar] = useState([])
  const [pestana, setPestana] = useState('hechas')
  const [editar, setEditar] = useState(null)
  const cargar = useCallback(async () => {
    if (!api || !sesion) return
    const [r, c] = await Promise.all([
      api.from('resenas').select('*').eq('autora_id', sesion.user.id).order('created_at', { ascending: false }),
      api.from('citas').select('id, salon_id, servicios, servicio_clave, inicio').eq('clienta_id', sesion.user.id).eq('origen', 'app').eq('estado', 'completada').order('inicio', { ascending: false }),
    ])
    const hechas = r.data ?? []
    setMias(hechas)
    setPorCalificar((c.data ?? []).filter((x) => !hechas.some((h) => h.cita_id === x.id)))
  }, [api, sesion])
  useEffect(() => { cargar() }, [cargar])
  if (!sesion) return <SinSesion lang={lang} titulo={tp('Mis reseñas')} onVolver={onVolver} pedirLogin={pedirLogin} />
  const salon = (id) => datos.salones.find((s) => s.id === id)?.nombre ?? tp('Salón')
  const editable = (r) => Date.now() - new Date(r.created_at).getTime() < 7 * 864e5
  async function guardar(e) {
    e.preventDefault()
    const { error } = await api.from('resenas').update({ estrellas: editar.estrellas, comentario: editar.comentario.trim() }).eq('id', editar.id)
    setAviso(error ? tp('No se pudo editar la reseña') : tp('Reseña actualizada')); setEditar(null); cargar()
  }
  return (
    <section className="pantalla-perfil">
      <Cab lang={lang} titulo={tp('Mis reseñas')} onVolver={onVolver} />
      <div className="chips"><button className={`chip ${pestana === 'hechas' ? 'sel' : ''}`} onClick={() => setPestana('hechas')}>{tp('Hechas ({0})', mias?.length ?? 0)}</button><button className={`chip ${pestana === 'pend' ? 'sel' : ''}`} onClick={() => setPestana('pend')}>{tp('Por calificar ({0})', porCalificar.length)}</button></div>
      {mias === null ? <p className="nota">{tp('Cargando…')}</p> : pestana === 'hechas' ? (
        <ul className="lista-perfil">
          {mias.map((r) => (
            <li key={r.id} className="resena-mia">
              <div className="resena-cab"><b>{salon(r.salon_id)}</b><span className="estrellas-mini" aria-label={tp('{0} de 5', r.estrellas)}>{'★'.repeat(r.estrellas)}<i>{'★'.repeat(5 - r.estrellas)}</i></span></div>
              <small>{new Date(r.created_at).toLocaleDateString(localePerfil(lang), { day: 'numeric', month: 'long' })}</small>
              {editar?.id === r.id ? (
                <form className="form-perfil" onSubmit={guardar}>
                  <div className="chips">{[1, 2, 3, 4, 5].map((n) => <button type="button" key={n} className={`chip ${editar.estrellas === n ? 'sel' : ''}`} onClick={() => setEditar({ ...editar, estrellas: n })}>{n} ★</button>)}</div>
                  <textarea rows={3} value={editar.comentario} onChange={(e) => setEditar({ ...editar, comentario: e.target.value })} maxLength={500} />
                  <div className="dos"><button className="btn primario">{tp('Guardar')}</button><button type="button" className="btn secundario" onClick={() => setEditar(null)}>{tp('Cancelar')}</button></div>
                </form>
              ) : <>
                {r.comentario && <p>“{r.comentario}”</p>}
                {r.respuesta_salon && <p className="respuesta">{tp('Respuesta del salón: {0}', r.respuesta_salon)}</p>}
                {editable(r) && <button className="btn link izq" onClick={() => setEditar({ id: r.id, estrellas: r.estrellas, comentario: r.comentario })}>{tp('Editar (hasta 7 días después)')}</button>}
              </>}
            </li>
          ))}
          {!mias.length && <li className="vacio">{tp('Todavía no has calificado ninguna cita.')}</li>}
        </ul>
      ) : (
        <ul className="lista-perfil">
          {porCalificar.map((c) => (
            <li key={c.id} className="resena-mia"><b>{salon(c.salon_id)}</b><small>{new Date(c.inicio).toLocaleDateString(localePerfil(lang), { day: 'numeric', month: 'long' })}</small>
              <button className="btn primario" onClick={onIrCitas}>{tp('Calificar en Citas')}</button></li>
          ))}
          {!porCalificar.length && <li className="vacio">{tp('No tienes citas pendientes de calificar.')}</li>}
        </ul>
      )}
    </section>
  )
}

/* U11 · Avisos */
export function Avisos({ api, lang, sesion, onVolver, setAviso, pedirLogin }) {
  const tp = textoPerfil(lang)
  const [perfil, guardar] = usePerfil(api, sesion)
  if (!sesion) return <SinSesion lang={lang} titulo={tp('Avisos')} onVolver={onVolver} pedirLogin={pedirLogin} />
  if (!perfil) return <section className="pantalla-perfil"><Cab lang={lang} titulo={tp('Avisos')} onVolver={onVolver} /><p className="nota">{tp('Cargando…')}</p></section>
  const a = perfil.avisos ?? {}
  const cambiar = (k) => async (v) => { const err = await guardar({ avisos: { ...a, [k]: v } }); if (err) setAviso(tp('No se pudo guardar')) }
  return (
    <section className="pantalla-perfil">
      <Cab lang={lang} titulo={tp('Avisos')} onVolver={onVolver} />
      <h2 className="sub-perfil">{tp('Citas')}</h2>
      <Interruptor label={tp('Confirmación y cambios')} sub={tp('Siempre activo: es parte de tu reserva')} on bloqueado />
      <Interruptor label={tp('Recordatorio el día antes')} on={!!a.recordatorio_24h} onChange={cambiar('recordatorio_24h')} />
      <p className="nota">{tp('Por correo te avisamos cuando pides una cita, cuando la confirman y cuando se cancela o cambia de horario, más un recordatorio el día antes. Lo que responde el negocio queda también en la campana de la app.')}</p>
      <h2 className="sub-perfil">{tp('Promociones')}</h2>
      {!perfil.perm_promociones && <p className="nota">{tp('Para recibir promociones activa el permiso en Mis datos y privacidad.')}</p>}
      <Interruptor label={tp('Ofertas de mis favoritos')} on={!!a.ofertas_favoritos && perfil.perm_promociones} bloqueado={!perfil.perm_promociones} onChange={cambiar('ofertas_favoritos')} />
      <Interruptor label={tp('Ofertas cerca de mí')} on={!!a.ofertas_cerca && perfil.perm_promociones} bloqueado={!perfil.perm_promociones} onChange={cambiar('ofertas_cerca')} />
      <Interruptor label={tp('Newsletter mensual')} on={!!a.newsletter && perfil.perm_promociones} bloqueado={!perfil.perm_promociones} onChange={cambiar('newsletter')} />
      <h2 className="sub-perfil">{tp('Canales')}</h2>
      <Interruptor label={tp('Notificaciones en el celular')} on={!!a.push} onChange={cambiar('push')} />
      <Interruptor label={tp('Correo')} on={!!a.correo} onChange={cambiar('correo')} />
      <Interruptor label="WhatsApp" on={!!a.whatsapp} onChange={cambiar('whatsapp')} />
    </section>
  )
}

/* U6 · Mis datos y privacidad */
export function Privacidad({ api, lang, sesion, onVolver, onMisDatos, setAviso, pedirLogin }) {
  const tp = textoPerfil(lang)
  const [perfil, guardar] = usePerfil(api, sesion)
  const [borrar, setBorrar] = useState(false)
  if (!sesion) return <SinSesion lang={lang} titulo={tp('Mis datos y privacidad')} onVolver={onVolver} pedirLogin={pedirLogin} />
  if (!perfil) return <section className="pantalla-perfil"><Cab lang={lang} titulo={tp('Mis datos y privacidad')} onVolver={onVolver} /><p className="nota">{tp('Cargando…')}</p></section>
  const cambiar = (k) => async (v) => { const err = await guardar({ [k]: v }); setAviso(err ? tp('No se pudo guardar') : tp('Permiso actualizado')) }
  async function descargar() {
    const uid = sesion.user.id
    const [pf, d, f, c, r, rp, ev, ac, fo] = await Promise.all([
      api.from('perfiles').select('*').eq('usuario_id', uid), api.from('direcciones').select('*').eq('usuario_id', uid),
      api.from('favoritos').select('*').eq('usuario_id', uid), api.from('citas').select('*').eq('clienta_id', uid),
      api.from('resenas').select('*').eq('autora_id', uid), api.from('reportes').select('*').eq('usuario_id', uid), api.from('solicitudes_evento').select('*').eq('clienta_id', uid), api.from('aceptaciones').select('*').eq('usuario_id', uid), api.from('fotos_clienta').select('*').eq('usuario_id', uid),
    ])
    const todo = { cuenta: { correo: sesion.user.email, creada: sesion.user.created_at }, perfil: pf.data, direcciones: d.data, favoritos: f.data, citas: c.data, resenas: r.data, reportes: rp.data, eventos: ev.data, aceptaciones: ac.data, foto: fo.data, generado: new Date().toISOString() }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(todo, null, 2)], { type: 'application/json' })); a.download = 'mis-datos-for-her.json'; a.click()
    setAviso(tp('Descargamos tus datos'))
  }
  async function pedirBorrado() {
    const { error } = await api.from('reportes').insert({ tipo: 'borrar_cuenta', detalle: 'Solicitud de borrado de cuenta desde la app' })
    setBorrar(false); setAviso(error ? tp('No se pudo enviar la solicitud') : tp('Solicitud recibida: te escribiremos para confirmarla'))
  }
  return (
    <section className="pantalla-perfil">
      <Cab lang={lang} titulo={tp('Mis datos y privacidad')} onVolver={onVolver} />
      <h2 className="sub-perfil">{tp('Permisos')}</h2>
      <Interruptor label={tp('Sugerencias para ti')} sub={tp('Usamos tus reservas y reseñas para recomendarte servicios')} on={perfil.perm_sugerencias} onChange={cambiar('perm_sugerencias')} />
      <Interruptor label={tp('Promociones')} sub={tp('Ofertas y recordatorios; puedes darte de baja en cada mensaje')} on={perfil.perm_promociones} onChange={cambiar('perm_promociones')} />
      <Interruptor label={tp('Informes anónimos')} sub={tp('Cifras agregadas, sin tu nombre ni contacto')} on={perfil.perm_informes} onChange={cambiar('perm_informes')} />
      <h2 className="sub-perfil">{tp('Tus derechos (Ley 81 de Panamá)')}</h2>
      <ul className="lista-perfil">
        <li><button className="fila-perfil" onClick={descargar}><span><b>{tp('Ver y descargar mis datos')}</b><small>{tp('Un archivo con tus citas, reseñas, direcciones y permisos')}</small></span></button></li>
        <li><button className="fila-perfil" onClick={onMisDatos}><span><b>{tp('Corregir mis datos')}</b><small>{tp('Nombre, contacto, zona')}</small></span></button></li>
        <li><button className="fila-perfil" onClick={() => setBorrar(true)}><span><b>{tp('Borrar mi cuenta')}</b><small>{tp('Se conserva solo lo que exige la ley')}</small></span></button></li>
      </ul>
      {borrar && <div className="confirmar"><p>{tp('¿Seguro? Se cancelarán tus citas futuras y perderás cupones, tarjetas de regalo y reseñas. Te escribiremos al correo para confirmar.')}</p>
        <div className="dos"><button className="btn primario" onClick={pedirBorrado}>{tp('Sí, solicitar borrado')}</button><button className="btn secundario" onClick={() => setBorrar(false)}>{tp('Cancelar')}</button></div></div>}
      <p className="nota">{tp('Lee los ')}<a href={ruta('terminos', lang)} target="_blank" rel="noreferrer">{tp('Términos de servicio')}</a>{tp(' y la ')}<a href={ruta('privacidad', lang)} target="_blank" rel="noreferrer">{tp('Política de privacidad')}</a>{tp('. Ahí están los plazos de respuesta.')}</p>
    </section>
  )
}

/* U12 · Ayuda y seguridad */
const TIPOS_REPORTE = { cita: 'Una cita', salon: 'Un salón o profesional', pago: 'Un pago o cupón', seguridad: 'Mi seguridad', app: 'La app no funciona bien', otro: 'Otra cosa', borrar_cuenta: 'Borrado de cuenta' }
const FAQ = [
  ['Citas', '¿Cómo cambio o cancelo una cita?', 'En Citas, abre la cita y toca Reprogramar o Cancelar. No tiene cargo. Si no puedes ir, avisa con al menos 12 horas.'],
  ['Citas', '¿Por qué mi cita dice “Solicitada”?', 'El salón o la profesional aún no la acepta. Te avisamos cuando la confirmen; si la rechazan, el horario vuelve a quedar libre.'],
  ['Pagos', '¿Cómo pago?', 'Pagas en el salón o a la profesional: Yappy, efectivo o tarjeta, según lo que acepte. En la cita ves el total con descuentos.'],
  ['Pagos', '¿Cómo uso un cupón o una tarjeta de regalo?', 'Al reservar, toca + Código promocional y escribe el código. También puedes guardarlo en Cuenta › Cupones y tarjetas de regalo. El descuento se calcula solo.'],
  ['Domicilio', '¿Qué zonas cubren las profesionales?', 'Cada profesional atiende en un radio desde su zona. Al reservar solo ves a quienes llegan a tu dirección.'],
  ['Cuenta', '¿Cómo cambio mis datos o borro mi cuenta?', 'En Cuenta › Mis datos los corriges. En Mis datos y privacidad puedes descargar tus datos o pedir borrar la cuenta.'],
]
export function Ayuda({ api, lang, sesion, citasActivas = [], datos, onVolver, setAviso, pedirLogin }) {
  const tp = textoPerfil(lang)
  const [q, setQ] = useState('')
  const [reporte, setReporte] = useState(null)
  const [mios, setMios] = useState([])
  const cargar = useCallback(async () => { if (api && sesion) { const { data } = await api.from('reportes').select('*').eq('usuario_id', sesion.user.id).order('created_at', { ascending: false }).limit(5); setMios(data ?? []) } }, [api, sesion])
  useEffect(() => { cargar() }, [cargar])
  const faq = FAQ.filter(([, p, r]) => !q || (tp(p) + tp(r)).toLowerCase().includes(q.toLowerCase()))
  const enCurso = citasActivas.find((c) => ['aceptada', 'en_curso'].includes(c.estado))
  const salonDe = (id) => datos.salones.find((s) => s.id === id)?.nombre ?? tp('el salón')
  async function enviar(e) {
    e.preventDefault()
    if (!reporte.detalle.trim()) { setAviso(tp('Cuéntanos qué pasó')); return }
    const { error } = await api.from('reportes').insert({ tipo: reporte.tipo, cita_id: reporte.cita_id ? Number(reporte.cita_id) : null, detalle: reporte.detalle.trim() })
    setAviso(error ? tp('No se pudo enviar el reporte') : tp('Reporte recibido. Te responderemos por correo.')); if (!error) { setReporte(null); cargar() }
  }
  function compartir() {
    const txt = tp('Estoy en mi cita de For Her en {0}, {1}.', salonDe(enCurso.salon_id), new Date(enCurso.inicio).toLocaleString(localePerfil(lang), { weekday: 'long', hour: 'numeric', minute: '2-digit' })) + (enCurso.direccion ? tp(' Dirección: {0}.', enCurso.direccion) : '')
    if (navigator.share) navigator.share({ title: tp('Mi cita'), text: txt }).catch(() => {})
    else window.open(`https://wa.me/?text=${encodeURIComponent(txt)}`, '_blank', 'noopener')
  }
  if (reporte) return (
    <section className="pantalla-perfil">
      <Cab lang={lang} titulo={tp('Reportar un problema')} onVolver={() => setReporte(null)} />
      <form className="form-perfil" onSubmit={enviar}>
        <label>{tp('¿Sobre qué es?')}<select value={reporte.tipo} onChange={(e) => setReporte({ ...reporte, tipo: e.target.value })}>
          <option value="cita">{tp('Una cita')}</option><option value="salon">{tp('Un salón o profesional')}</option><option value="pago">{tp('Un pago o cupón')}</option><option value="seguridad">{tp('Mi seguridad')}</option><option value="app">{tp('La app no funciona bien')}</option><option value="otro">{tp('Otra cosa')}</option></select></label>
        {sesion && citasActivas.length > 0 && <label>{tp('Cita relacionada (opcional)')}<select value={reporte.cita_id} onChange={(e) => setReporte({ ...reporte, cita_id: e.target.value })}><option value="">{tp('Ninguna')}</option>
          {citasActivas.map((c) => <option key={c.id} value={c.id}>{salonDe(c.salon_id)} · {new Date(c.inicio).toLocaleDateString(localePerfil(lang), { day: 'numeric', month: 'short' })}</option>)}</select></label>}
        <label>{tp('Qué pasó')}<textarea rows={5} value={reporte.detalle} onChange={(e) => setReporte({ ...reporte, detalle: e.target.value })} maxLength={1000} autoFocus /></label>
        <p className="nota">{tp('Si estás en peligro, llama primero al 911.')}</p>
        <button className="btn primario">{tp('Enviar reporte')}</button>
      </form>
    </section>
  )
  return (
    <section className="pantalla-perfil">
      <Cab lang={lang} titulo={tp('Ayuda y seguridad')} onVolver={onVolver} />
      <label className="buscador-ayuda"><Ic n="buscar" size={18} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tp('Busca tu pregunta')} aria-label={tp('Buscar en la ayuda')} /></label>
      <h2 className="sub-perfil">{tp('Preguntas frecuentes')}</h2>
      <div className="faq">{faq.map(([cat, p, r]) => <details key={p}><summary><small>{tp(cat)}</small>{tp(p)}</summary><p>{tp(r)}</p></details>)}{!faq.length && <p className="nota">{tp('No encontramos esa pregunta. Escríbenos abajo.')}</p>}</div>
      <h2 className="sub-perfil">{tp('Seguridad')}</h2>
      <ul className="lista-perfil">
        <li><button className="fila-perfil" onClick={() => (sesion ? setReporte({ tipo: 'cita', cita_id: '', detalle: '' }) : pedirLogin())}><span><b>{tp('Reportar un problema')}</b><small>{tp('Con una cita, un salón o un pago')}</small></span></button></li>
        {enCurso && <li><button className="fila-perfil" onClick={compartir}><span><b>{tp('Compartir mi cita en curso')}</b><small>{tp('Envía el lugar y la hora a alguien de confianza')}</small></span></button></li>}
      </ul>
      <div className="emergencia"><b>{tp('¿Una emergencia?')}</b><span>{tp('Llama al ')}<a href="tel:911">911</a>{tp('. Después avísanos con Reportar un problema.')}</span></div>
      {mios.length > 0 && <><h2 className="sub-perfil">{tp('Mis reportes')}</h2><ul className="lista-perfil">{mios.map((r) => <li key={r.id} className="vacio">{new Date(r.created_at).toLocaleDateString(localePerfil(lang))} · {tp(TIPOS_REPORTE[r.tipo] ?? r.tipo.replace('_', ' '))} · <b>{{ recibido: tp('Recibido'), en_revision: tp('En revisión'), resuelto: tp('Resuelto') }[r.estado]}</b></li>)}</ul></>}
      <a className="btn secundario" href="mailto:info@forherpanama.com?subject=Ayuda%20For%20Her">{tp('Escribir a soporte')}</a>
    </section>
  )
}
