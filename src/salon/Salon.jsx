// For Her para salones · plataforma web del salón (CRM / SaaS)
// Mismo backend y mismas cuentas que la app de la clienta; las reglas RLS
// hacen que cada dueña vea y opere solo su salón.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { backend, backendDisponible, errorSesion } from '../backend.js'
import { makeT } from '../i18n.js'
import { Mariposa } from '../Marca.jsx'
import { Ico, ACTIVAS, inicioMes } from './comun.jsx'
import Agenda from './Agenda.jsx'
import Solicitudes from './Solicitudes.jsx'
import Equipo from './Equipo.jsx'
import Servicios from './Servicios.jsx'
import Eventos from './Eventos.jsx'
import Clientas from './Clientas.jsx'
import Resenas from './Resenas.jsx'
import Valor from './Valor.jsx'
import Ajustes from './Ajustes.jsx'
import Nps from './Nps.jsx'
import Promociones from './Promociones.jsx'

const SECCIONES = [
  ['agenda', 'Agenda'], ['solicitudes', 'Solicitudes'], ['equipo', 'Equipo'], ['servicios', 'Servicios'],
  ['eventos', 'Eventos'], ['promociones', 'Promociones'], ['clientas', 'Clientas'], ['resenas', 'Reseñas'], ['valor', 'Reporte de valor'], ['ajustes', 'Ajustes'],
]
const t = makeT('es')

function useHash() {
  const leer = () => (window.location.hash.replace('#', '') || 'agenda')
  const [h, setH] = useState(leer)
  useEffect(() => { const f = () => setH(leer()); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f) }, [])
  return [h, (v) => { window.location.hash = v }]
}

export default function Salon() {
  const api = useMemo(() => backend('es'), [])
  const [sesion, setSesion] = useState(undefined)
  const [salones, setSalones] = useState(null)
  const [salonId, setSalonId] = useState(() => Number(localStorage.getItem('fh-salon')) || null)
  const [seccion, ir] = useHash()
  const [aviso, setAviso] = useState('')

  const leerSesion = useCallback(async () => {
    if (!api) { setSesion(null); return }
    const { data } = await api.auth.getSession()
    setSesion(data?.session ?? null)
  }, [api])
  useEffect(() => { leerSesion() }, [leerSesion])

  const cargarSalones = useCallback(async () => {
    if (!api || !sesion) return
    const { data } = await api.from('salones').select('*').eq('owner_id', sesion.user.id).order('nombre')
    setSalones(data ?? [])
  }, [api, sesion])
  useEffect(() => { cargarSalones() }, [cargarSalones])

  useEffect(() => { if (aviso) { const id = setTimeout(() => setAviso(''), 4000); return () => clearTimeout(id) } }, [aviso])

  if (!backendDisponible()) return <Centro><p>El backend no está configurado en este despliegue.</p></Centro>
  if (sesion === undefined) return <Centro><p className="nota">Cargando…</p></Centro>
  if (!sesion) return <Entrar api={api} onListo={leerSesion} />
  if (salones === null) return <Centro><p className="nota">Cargando tu salón…</p></Centro>
  if (!salones.length) return <Reclamar api={api} sesion={sesion} onListo={cargarSalones} onSalir={async () => { await api.auth.signOut(); setSesion(null) }} />

  const salon = salones.find((s) => s.id === salonId) ?? salones[0]
  return (
    <Panel key={salon.id} api={api} sesion={sesion} salon={salon} salones={salones} seccion={seccion} ir={ir}
      elegirSalon={(id) => { localStorage.setItem('fh-salon', id); setSalonId(id) }}
      onSalonCambiado={cargarSalones} aviso={aviso} setAviso={setAviso}
      onSalir={async () => { await api.auth.signOut(); setSesion(null); setSalones(null) }} />
  )
}

function Panel({ api, sesion, salon, salones, seccion, ir, elegirSalon, onSalonCambiado, aviso, setAviso, onSalir }) {
  const [d, setD] = useState(null)

  const cargar = useCallback(async () => {
    const desde = new Date(`${inicioMes(-6)}-01T00:00:00-05:00`).toISOString()
    const [cat, ss, eq, ci, re, ca, ev, bl, vi, np, pr, cj] = await Promise.all([
      api.from('servicios').select('*').order('orden'),
      api.from('servicios_salon').select('*').eq('salon_id', salon.id),
      api.from('equipo').select('*').eq('salon_id', salon.id).order('id'),
      api.from('citas').select('*').eq('salon_id', salon.id).gte('inicio', desde).order('inicio'),
      api.from('resenas').select('*').eq('salon_id', salon.id).order('created_at', { ascending: false }),
      api.from('calificaciones_clienta').select('*').eq('salon_id', salon.id),
      api.from('eventos').select('*').eq('salon_id', salon.id).order('fecha'),
      api.from('bloqueos').select('*').eq('salon_id', salon.id).order('inicio'),
      api.from('visitas_perfil').select('tipo, created_at').eq('salon_id', salon.id).gte('created_at', desde),
      api.from('nps').select('periodo').eq('salon_id', salon.id),
      api.from('promociones').select('*').eq('salon_id', salon.id).order('created_at', { ascending: false }),
      api.from('canjes').select('*').eq('salon_id', salon.id),
    ])
    setD({
      catalogo: cat.data ?? [], servicios: ss.data ?? [], equipo: eq.data ?? [], citas: ci.data ?? [], resenas: re.data ?? [],
      calificaciones: ca.data ?? [], eventos: ev.data ?? [], bloqueos: bl.data ?? [], visitas: vi.data ?? [], nps: np.data ?? [], promociones: pr.data ?? [], canjes: cj.data ?? [],
    })
  }, [api, salon.id])
  useEffect(() => { cargar(); const id = setInterval(cargar, 30000); return () => clearInterval(id) }, [cargar])

  const pendientes = d ? d.citas.filter((c) => c.estado === 'solicitada').length + d.eventos.filter((e) => e.estado === 'nueva').length : 0
  const sinResponder = d ? d.resenas.filter((r) => !r.respuesta_salon).length : 0
  const insignias = { solicitudes: pendientes, resenas: sinResponder, eventos: d ? d.eventos.filter((e) => e.estado === 'nueva').length : 0 }

  const ctx = { api, sesion, salon, d, recargar: cargar, setAviso, ir }
  const Vista = { agenda: Agenda, solicitudes: Solicitudes, equipo: Equipo, servicios: Servicios, eventos: Eventos, promociones: Promociones, clientas: Clientas, resenas: Resenas, valor: Valor, ajustes: Ajustes }[seccion] ?? Agenda

  return (
    <div className="shell">
      <aside className="lateral">
        <div className="marca">
          <span className="logo-salon" style={{ background: salon.color }}>{salon.nombre[0]}</span>
          <div>
            {salones.length > 1 ? (
              <select aria-label="Salón" value={salon.id} onChange={(e) => elegirSalon(Number(e.target.value))}>
                {salones.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
              </select>
            ) : <b>{salon.nombre}</b>}
            <small>{salon.tipo === 'independiente' ? 'Profesional a domicilio' : 'Salón'} · {salon.zona_texto}</small>
          </div>
        </div>
        <nav>
          {SECCIONES.map(([k, txt]) => (
            <a key={k} href={`#${k}`} className={seccion === k ? 'activo' : ''} aria-current={seccion === k ? 'page' : undefined}>
              <Ico n={k} /><span>{txt}</span>{insignias[k] > 0 && <em>{insignias[k]}</em>}
            </a>
          ))}
        </nav>
        <div className="pie-lateral">
          <a href="/" target="_blank" rel="noreferrer"><Ico n="app" />Ver la app de clientas</a>
          <button onClick={onSalir}><Ico n="salir" />Cerrar sesión</button>
          <div className="firma"><Mariposa size={22} /><span>For Her para salones</span></div>
        </div>
      </aside>
      <main className="principal">
        {d && <Nps api={api} salon={salon} votos={d.nps} onListo={cargar} />}
        {!d ? <p className="nota">Cargando datos del salón…</p> : <Vista {...ctx} onSalonCambiado={onSalonCambiado} />}
      </main>
      {aviso && <div className="toast" role="status">{aviso}</div>}
    </div>
  )
}

function Centro({ children }) {
  return <div className="centro"><div className="tarjeta-centro"><Mariposa size={56} />{children}</div></div>
}

function Entrar({ api, onListo }) {
  const [modo, setModo] = useState('login')
  const [f, setF] = useState({ correo: '', pass: '', nombre: '' })
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  async function enviar(e) {
    e.preventDefault(); setError(''); setEnviando(true)
    try {
      if (modo === 'registro') {
        const r = await api.auth.signUp.email({ email: f.correo.trim(), password: f.pass, name: f.nombre.trim() || f.correo.split('@')[0] })
        if (r.error) { setError(errorSesion(r.error, t)); return }
        if (!r.data?.session) await api.auth.signIn.email({ email: f.correo.trim(), password: f.pass })
      } else {
        const r = await api.auth.signIn.email({ email: f.correo.trim(), password: f.pass })
        if (r.error) { setError(errorSesion(r.error, t)); return }
      }
      await onListo()
    } finally { setEnviando(false) }
  }
  return (
    <div className="centro">
      <form className="tarjeta-centro" onSubmit={enviar}>
        <Mariposa size={56} />
        <h1>For Her para salones</h1>
        <p className="nota">Agenda, solicitudes, equipo, servicios, eventos, clientas, reseñas y el reporte de lo que For Her te trajo.</p>
        {modo === 'registro' && <label>Nombre<input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} autoComplete="name" /></label>}
        <label>Correo<input type="email" required value={f.correo} onChange={(e) => setF({ ...f, correo: e.target.value })} autoComplete="email" /></label>
        <label>Contraseña<input type="password" required minLength={8} value={f.pass} onChange={(e) => setF({ ...f, pass: e.target.value })} autoComplete={modo === 'registro' ? 'new-password' : 'current-password'} /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="boton primario" disabled={enviando}>{enviando ? 'Un momento…' : modo === 'registro' ? 'Crear cuenta' : 'Entrar'}</button>
        <button type="button" className="boton texto" onClick={() => setModo(modo === 'login' ? 'registro' : 'login')}>
          {modo === 'login' ? '¿Primera vez? Crea tu cuenta' : 'Ya tengo cuenta'}
        </button>
      </form>
    </div>
  )
}

// Sin salón propio: en la demo, la dueña toma uno de los salones de ejemplo.
function Reclamar({ api, sesion, onListo, onSalir }) {
  const [libres, setLibres] = useState([])
  useEffect(() => { api.from('salones').select('*').eq('es_demo', true).is('owner_id', null).order('nombre').then(({ data }) => setLibres(data ?? [])) }, [api])
  async function tomar(s) {
    const { error } = await api.from('salones').update({ owner_id: sesion.user.id }).eq('id', s.id).is('owner_id', null).select()
    if (!error) onListo()
  }
  return (
    <div className="centro">
      <div className="tarjeta-centro ancha">
        <Mariposa size={48} />
        <h1>Elige tu salón</h1>
        <p className="nota">Tu cuenta todavía no administra ningún salón. En esta demo puedes tomar uno de los salones de ejemplo para probar el panel.</p>
        <ul className="lista-elegir">
          {libres.map((s) => (
            <li key={s.id}><button onClick={() => tomar(s)}><span className="logo-salon" style={{ background: s.color }}>{s.nombre[0]}</span>
              <span><b>{s.nombre}</b><small>{s.zona_texto} · {s.tipo === 'independiente' ? 'Profesional a domicilio' : 'Salón'}</small></span><Ico n="der" /></button></li>
          ))}
          {!libres.length && <li className="nota">No quedan salones de ejemplo libres.</li>}
        </ul>
        <button className="boton texto" onClick={onSalir}>Cerrar sesión</button>
      </div>
    </div>
  )
}

export { ACTIVAS }
