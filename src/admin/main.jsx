// /admin/ · Uso interno de For Her: operación, reportes, certificados y directorio.
// Entra solo quien esté en la tabla administradoras; la base de datos lo comprueba en cada paso.
import { StrictMode, useCallback, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '../salon/salon.css'
import '../clave/clave.css'
import './admin.css'
import { backend, errorSesion } from '../backend.js'
import { makeT } from '../i18n.js'
import { Mariposa } from '../Marca.jsx'
import { DosPasos } from '../salon/Acceso.jsx'
import { Ico, dinero, nombreServ } from '../salon/comun.jsx'
import { Directorio } from './Directorio.jsx'
import { Operacion, Reportes, useOperacion } from './Operacion.jsx'

const t = makeT('es')
const fecha = (x) => new Date(x).toLocaleDateString('es-PA', { timeZone: 'America/Panama', day: 'numeric', month: 'long', year: 'numeric' })

function Admin() {
  const api = backend('es')
  const [sesion, setSesion] = useState(undefined)
  const [permiso, setPermiso] = useState(null)
  const [pasos, setPasos] = useState(null)
  const leer = useCallback(async () => {
    const { data } = await api.auth.getSession().catch(() => ({ data: null }))
    const s = data?.session ?? null
    if (s) { const r = await api.from('administradoras').select('usuario_id').eq('usuario_id', s.user.id).maybeSingle(); setPermiso(!!r.data) }
    setPasos(null); setSesion(s)
  }, [api])
  useEffect(() => { leer() }, [leer])
  const salir = async () => { await api.auth.signOut(); setSesion(null); setPermiso(null) }

  if (sesion === undefined) return <main className="pag-clave"><Mariposa size={80} gira /></main>
  if (pasos) return <DosPasos api={api} metodos={pasos} onListo={leer} onVolver={() => setPasos(null)} />
  if (!sesion) return <Entrar api={api} onListo={leer} onPasos={setPasos} />
  if (!permiso) return <main className="pag-clave"><div className="caja-acceso"><div><h1>Esta cuenta no es de administración</h1><p className="nota">Entraste como {sesion.user.email}. Usa la cuenta autorizada de For Her.</p><button className="boton primario grande" onClick={salir}>Cambiar de cuenta</button></div></div></main>
  return <Revision api={api} onSalir={salir} />
}

function Entrar({ api, onListo, onPasos }) {
  const [f, setF] = useState({ correo: '', pass: '' })
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  async function enviar(e) {
    e.preventDefault(); setError(''); setOcupado(true)
    const r = await api.auth.signIn.email({ email: f.correo.trim(), password: f.pass })
    setOcupado(false)
    if (r.error) { setError(errorSesion(r.error, t)); return }
    if (r.data?.twoFactorRedirect) onPasos(r.data.twoFactorMethods ?? ['totp']); else onListo()
  }
  return (
    <main className="pag-clave"><span className="pag-marca"><Mariposa size={44} /><span>for her</span></span>
      <div className="caja-acceso"><form onSubmit={enviar}><h1>Administración</h1><p className="nota">Uso interno de For Her.</p>
        <label>Correo<input type="email" required autoComplete="email" value={f.correo} onChange={(e) => setF({ ...f, correo: e.target.value })} /></label>
        <label>Contraseña<input type="password" required autoComplete="current-password" value={f.pass} onChange={(e) => setF({ ...f, pass: e.target.value })} /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="boton primario grande" disabled={ocupado}>{ocupado ? 'Un momento…' : 'Entrar'}</button><a className="boton texto" href="/clave/">¿Olvidaste tu contraseña?</a></form></div>
    </main>
  )
}

function Revision({ api, onSalir }) {
  const [d, setD] = useState(null)
  const [aviso, setAviso] = useState('')
  const [vista, setVista] = useState('operacion')
  const [dias, setDias] = useState(7)
  const [o, cargarO, errorO] = useOperacion(api, dias)
  const abiertos = o ? o.reportes.filter((r) => r.estado !== 'resuelto').length : 0
  const cargar = useCallback(async () => {
    const [sv, ce, sa] = await Promise.all([
      api.from('servicios_salon').select('*').in('revision', ['en_revision', 'rechazado']),
      api.from('certificados').select('salon_id, servicio_clave, nombre, created_at').order('created_at'),
      api.from('salones').select('*').eq('tipo', 'independiente'),
    ])
    if (sv.error || ce.error || sa.error) { setAviso('No se pudo cargar. Recarga la página.'); return }
    const lista = sv.data.map((s) => ({ ...s, salon: sa.data.find((x) => x.id === s.salon_id), cert: ce.data.find((c) => c.salon_id === s.salon_id && c.servicio_clave === s.servicio_clave) }))
    setD({
      listos: lista.filter((s) => s.revision === 'en_revision' && s.cert).sort((a, b) => a.cert.created_at.localeCompare(b.cert.created_at)),
      faltan: lista.filter((s) => s.revision === 'en_revision' && !s.cert), rechazados: lista.filter((s) => s.revision === 'rechazado'),
    })
  }, [api])
  useEffect(() => { cargar() }, [cargar])
  useEffect(() => { if (aviso) { const id = setTimeout(() => setAviso(''), 4500); return () => clearTimeout(id) } }, [aviso])
  return (
    <main className="admin">
      <header><span className="pag-marca"><Mariposa size={34} /><span>for her</span></span><button className="boton" onClick={onSalir}>Cerrar sesión</button></header>
      <nav className="chips" aria-label="Secciones">{[['operacion', 'Operación'], ['reportes', `Reportes${abiertos ? ` · ${abiertos}` : ''}`], ['certificados', `Certificados${d?.listos.length ? ` · ${d.listos.length}` : ''}`], ['directorio', 'Salones y profesionales']].map(([k, x]) => <button key={k} className={`chip ${vista === k ? 'sel' : ''}`} aria-pressed={vista === k} onClick={() => setVista(k)}>{x}</button>)}</nav>
      {vista === 'operacion' ? <Operacion {...{ o, dias, setDias }} error={errorO} /> : vista === 'reportes' ? <Reportes {...{ api, o, setAviso }} cargar={cargarO} /> : vista === 'directorio' ? <Directorio api={api} setAviso={setAviso} /> : <>
      <h1>Certificados por revisar</h1>
      <p className="nota">Al aprobar, el servicio aparece en la app al momento. Al rechazar, la profesional ve tu explicación y puede subir otro.</p>
      {!d ? <p className="nota">Cargando…</p> : <>
        {!d.listos.length && <p className="admin-vacio">No hay certificados pendientes.</p>}
        {d.listos.map((s) => <Ficha key={`${s.salon_id}-${s.servicio_clave}`} {...{ api, s, cargar, setAviso }} />)}
        {d.faltan.length > 0 && <><h2>Esperando certificado</h2><ul className="admin-lista">{d.faltan.map((s) => <li key={`${s.salon_id}-${s.servicio_clave}`}><b>{nombreServ(s.servicio_clave)}</b> {s.salon?.nombre}</li>)}</ul></>}
        {d.rechazados.length > 0 && <><h2>Rechazados</h2><ul className="admin-lista">{d.rechazados.map((s) => <li key={`${s.salon_id}-${s.servicio_clave}`}><b>{nombreServ(s.servicio_clave)}</b> {s.salon?.nombre}<small>{s.revision_nota}</small></li>)}</ul></>}
      </>}
      </>}
      {aviso && <div className="toast" role="status">{aviso}</div>}
    </main>
  )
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
    <article className="admin-ficha">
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
createRoot(document.getElementById('root')).render(<StrictMode><Admin /></StrictMode>)
