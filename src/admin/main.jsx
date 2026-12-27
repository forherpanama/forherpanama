// /admin/ · Plataforma de administración de For Her: operación, negocios, cuentas y contenido.
// Entra solo quien esté en la tabla administradoras; la base de datos lo comprueba en cada paso.
import { StrictMode, useCallback, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '../salon/salon.css'
import '../clave/clave.css'
import { EntrarPasskey } from '../passkeys.jsx'
import '../passkeys.css'
import './admin.css'
import '../respuesta.css'
import { backend, errorSesion } from '../backend.js'
import { makeT } from '../i18n.js'
import { Mariposa } from '../Marca.jsx'
import { ConfigurarDosPasos, DosPasos } from '../salon/Acceso.jsx'
import { cerrarCodigo, CodigoAdministracion, estadoCodigo } from './Codigo.jsx'
import { Ico } from '../salon/comun.jsx'
import { useDatos } from './comun.jsx'
import { FranjaPrueba } from '../BarraDemo.jsx'
import { Altas } from './Altas.jsx'
import { Inicio } from './Inicio.jsx'
import { Eventos } from './Eventos.jsx'
import { Citas } from './Citas.jsx'
import { Negocio, Negocios } from './Negocios.jsx'
import { Cuentas } from './Cuentas.jsx'
import { Inventario } from './Inventario.jsx'
import { Actividad, Certificados, Promociones, Reportes, Resenas, Seguridad } from './Contenido.jsx'

const t = makeT('es')

function Admin() {
  const api = backend('es')
  const [sesion, setSesion] = useState(undefined)
  const [permiso, setPermiso] = useState(null)
  const [pasos, setPasos] = useState(null)
  const [faltan, setFaltan] = useState(false)
  const [codigo, setCodigo] = useState('abierta')   // código propio de administración: nuevo · pide · abierta · error
  const leer = useCallback(async () => {
    const { data } = await api.auth.getSession().catch(() => ({ data: null }))
    const s = data?.session ?? null
    if (s) {
      const r = await api.from('administradoras').select('usuario_id, dos_pasos_en').eq('usuario_id', s.user.id).maybeSingle()
      let falta = false, cod = 'abierta'
      if (r.data) {   // el servidor confirma la verificación en 2 pasos; en el ambiente de prueba no se exige
        const exige = (await api.rpc('admin_exige_dos_pasos')).data !== false
        if (exige) { const x = await fetch('/api/admin/dos-pasos', { method: 'POST', headers: { authorization: `Bearer ${s.access_token}` } }).then((y) => y.json()).catch(() => null); falta = x?.resultado !== 'activa'; if (!falta) cod = await estadoCodigo(api) }
      }
      setFaltan(falta); setCodigo(cod); setPermiso(!!r.data)
    }
    setPasos(null); setSesion(s)
  }, [api])
  useEffect(() => { leer() }, [leer])
  const salir = async () => { await cerrarCodigo(api); await api.auth.signOut(); setSesion(null); setPermiso(null) }
  // Sin uso durante 20 minutos, la administración se cierra sola
  useEffect(() => {
    if (!sesion) return
    const YA = 'fh-admin-inactiva', LIMITE = 20 * 60000
    let ultimo = Date.now()
    const vivo = () => { ultimo = Date.now() }, EV = ['pointerdown', 'keydown', 'scroll', 'touchstart']
    const mirar = async () => { if (Date.now() - ultimo < LIMITE) return; sessionStorage.setItem(YA, '1'); await cerrarCodigo(api); await api.auth.signOut().catch(() => {}); setSesion(null); setPermiso(null) }
    EV.forEach((x) => window.addEventListener(x, vivo, { passive: true })); document.addEventListener('visibilitychange', mirar); const id = setInterval(mirar, 15000)
    return () => { EV.forEach((x) => window.removeEventListener(x, vivo)); document.removeEventListener('visibilitychange', mirar); clearInterval(id) }
  }, [api, sesion])

  if (sesion === undefined) return <main className="pag-clave"><Mariposa size={80} gira /></main>
  // Ve datos de todas las cuentas: aquí no se ofrece el código por correo, solo la app autenticadora o un código de respaldo.
  if (pasos) return <DosPasos api={api} metodos={['totp']} onListo={leer} onVolver={() => setPasos(null)} />
  if (!sesion) return <Entrar api={api} onListo={leer} onPasos={setPasos} />
  if (!permiso) return <main className="pag-clave"><div className="caja-acceso"><div><h1>Esta cuenta no es de administración</h1><p className="nota">Entraste como {sesion.user.email}. Usa la cuenta autorizada de For Her.</p><button className="boton primario grande" onClick={salir}>Cambiar de cuenta</button></div></div></main>
  if (faltan) return <main className="pag-clave"><p className="nota">La administración ve datos de todas las clientas y negocios. Por eso pide verificación en 2 pasos.</p>{sesion.user.twoFactorEnabled ? <button className="boton primario" onClick={leer}>Volver a comprobar</button> : <ConfigurarDosPasos api={api} onListo={leer} onOmitir={salir} omitir="Cerrar sesión" listo="Entrar a administración" />}</main>
  if (codigo !== 'abierta') return <CodigoAdministracion api={api} estado={codigo} onListo={leer} onSalir={salir} />
  return <Plataforma api={api} sesion={sesion} onSalir={salir} />
}

function Entrar({ api, onListo, onPasos }) {
  const [cerrada] = useState(() => { const x = sessionStorage.getItem('fh-admin-inactiva'); sessionStorage.removeItem('fh-admin-inactiva'); return x })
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
      <div className="caja-acceso"><form onSubmit={enviar}><h1>Administración</h1><p className="nota">{cerrada ? 'Cerramos la sesión por 20 minutos sin uso. Entra de nuevo.' : 'Uso interno de For Her.'}</p>
        <label>Correo<input type="email" required autoComplete="email" value={f.correo} onChange={(e) => setF({ ...f, correo: e.target.value })} /></label>
        <label>Contraseña<input type="password" required autoComplete="current-password" value={f.pass} onChange={(e) => setF({ ...f, pass: e.target.value })} /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="boton primario grande" disabled={ocupado}>{ocupado ? 'Un momento…' : 'Entrar'}</button>
        <EntrarPasskey api={api} onListo={onListo} onDosPasos={onPasos} onError={setError} /><a className="boton texto" href="/clave/">¿Olvidaste tu contraseña?</a></form></div>
    </main>
  )
}

const SECCIONES = [['inicio', 'Inicio', 'valor'], ['citas', 'Citas', 'agenda'], ['eventos', 'Eventos', 'eventos'], ['altas', 'Negocios por aprobar', 'solicitudes'], ['salones', 'Salones', 'equipo'], ['profesionales', 'Profesionales', 'servicios'], ['cuentas', 'Cuentas', 'clientas'], ['certificados', 'Certificados', 'check'], ['promociones', 'Promociones', 'promociones'], ['resenas', 'Reseñas', 'resenas'], ['reportes', 'Reportes', 'alerta'], ['actividad', 'Actividad', 'reloj'], ['seguridad', 'Seguridad', 'candado'], ['inventario', 'Inventario (CMDB)', 'inventario']]
const leerHash = () => { const [k, ...r] = window.location.hash.slice(1).split('/'); return { k: SECCIONES.some(([x]) => x === k) || k === 'negocio' ? k : 'inicio', detalle: r.join('/') } }

function Plataforma({ api, sesion, onSalir }) {
  const [ruta, setRuta] = useState(leerHash)
  const [aviso, setAviso] = useState('')
  const [menu, setMenu] = useState(false)
  const [dias, setDias] = useState(7)
  const inicio = useDatos(api, 'admin_inicio', { p_dias: dias }, 30000)
  useEffect(() => { const f = () => { setRuta(leerHash()); setMenu(false); window.scrollTo(0, 0) }; window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f) }, [])
  useEffect(() => { if (aviso) { const id = setTimeout(() => setAviso(''), 4500); return () => clearTimeout(id) } }, [aviso])
  const altas = useDatos(api, 'admin_altas', {}, 30000)
  const documentos = useDatos(api, 'admin_documentos', {}, 30000)
  const a = inicio[0]?.atender
  const insignias = { altas: (altas[0]?.length ?? 0) + (documentos[0] ?? []).filter((x) => x.alta !== 'en_revision' && x.documentos.some((y) => y.estado === 'en_revision')).length, reportes: a?.reportes, certificados: a?.certificados }
  const ctx = { api, setAviso, altas, documentos, detalle: ruta.detalle, inicio, dias, setDias }
  const activa = (k) => ruta.k === k
  return (
    <div className="shell adm">
      <aside className="lateral">
        <div className="marca"><Mariposa size={34} /><div><b>For Her</b><small>Administración</small></div>
          <button className="boton chico adm-menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? 'Cerrar' : 'Menú'}</button></div>
        <nav className={menu ? 'abierto' : ''} aria-label="Secciones">{SECCIONES.map(([k, txt, ico]) => <a key={k} href={`#${k}`} className={activa(k) ? 'activo' : ''} aria-current={activa(k) ? 'page' : undefined}><Ico n={ico} /><span>{txt}</span>{insignias[k] > 0 && <em>{insignias[k]}</em>}</a>)}</nav>
        <div className={`pie-lateral ${menu ? 'abierto' : ''}`}><small className="adm-quien">{sesion.user.email}</small><button onClick={onSalir}><Ico n="salir" />Cerrar sesión</button></div>
      </aside>
      <main className="principal">
        {activa('inicio') && <Inicio {...ctx} />}{activa('citas') && <Citas {...ctx} />}{activa('eventos') && <Eventos api={api} />}
        {activa('altas') && <Altas {...ctx} />}{activa('salones') && <Negocios key="s" api={api} tipo="salon" />}{activa('profesionales') && <Negocios key="i" api={api} tipo="independiente" />}
        {activa('negocio') && <Negocio key={ruta.detalle} {...ctx} />}{activa('cuentas') && <Cuentas {...ctx} />}
        {activa('certificados') && <Certificados {...ctx} />}{activa('promociones') && <Promociones {...ctx} />}{activa('resenas') && <Resenas {...ctx} />}
        {activa('reportes') && <Reportes {...ctx} />}{activa('actividad') && <Actividad api={api} />}{activa('seguridad') && <Seguridad api={api} setAviso={setAviso} />}{activa('inventario') && <Inventario {...ctx} />}
      </main>
      {aviso && <div className="toast" role="status">{aviso}</div>}
    </div>
  )
}
createRoot(document.getElementById('root')).render(<StrictMode><FranjaPrueba /><Admin /></StrictMode>)
