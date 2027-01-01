// For Her para salones · plataforma web del salón (CRM / SaaS)
// Mismo backend y mismas cuentas que la app de la clienta; las reglas RLS
// hacen que cada dueña vea y opere solo su salón.
import { useAvisos, Franja, InvitarAvisos, Bandeja, Campanita } from '../Avisos.jsx'
import { enlaceAviso } from '../avisosTexto.js'
import { citasAlDia, quitarPush } from '../avisosCliente.js'
import { PuertaLegal } from '../PuertaLegal.jsx'
import { Suspendido } from './Suspendido.jsx'
import { Alta } from '../alta/Alta.jsx'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { backend, backendDisponible } from '../backend.js'
import { useCuentaAlDia } from '../cuentaAlDia.js'
import { Mariposa } from '../Marca.jsx'
import { Ico, ACTIVAS, hoyISO, inicioMes } from './comun.jsx'
import Agenda from './Agenda.jsx'
import Sillas from './Sillas.jsx'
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
import { PUBLICO, contactos, conContacto } from '../negocio.js'
import { Splash, Entrar, DosPasos, ConfigurarDosPasos, VERIFICACION_OBLIGATORIA } from './Acceso.jsx'
import { tx, LANG } from '../idiomaPro.js'
import { cadaTanto } from '../cadaTanto.js'

const SECCIONES = [
  ['agenda', tx('Agenda')], ['sillas', tx('Puestos')], ['solicitudes', tx('Solicitudes')], ['avisos', tx('Notificaciones')], ['equipo', tx('Equipo')], ['servicios', tx('Servicios')],
  ['eventos', tx('Eventos')], ['promociones', tx('Promociones')], ['clientas', tx('Clientas')], ['resenas', tx('Reseñas')], ['valor', tx('Reporte de valor')], ['ajustes', tx('Ajustes')],
]

function useHash() {
  const leer = () => (window.location.hash.replace('#', '') || 'agenda')
  const [h, setH] = useState(leer)
  useEffect(() => { const f = () => setH(leer()); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f) }, [])
  return [h, (v) => { window.location.hash = v }]
}

export default function Salon() {
  const api = useMemo(() => backend(LANG), [])
  const [sesion, setSesion] = useState(undefined)
  const [salones, setSalones] = useState(null)
  const [salonId, setSalonId] = useState(() => Number(localStorage.getItem('fh-salon')) || null)
  const [seccion, ir] = useHash()
  const [aviso, setAviso] = useState('')
  const [splash, setSplash] = useState(true)
  const [dosPasos, setDosPasos] = useState(null) // métodos pendientes al iniciar sesión
  const [configurar, setConfigurar] = useState(null) // { pass } cuando toca activar la verificación
  useEffect(() => { const id = setTimeout(() => setSplash(false), 1400); return () => clearTimeout(id) }, [])

  const leerSesion = useCallback(async (info) => {
    if (!api) { setSesion(null); return }
    const { data } = await api.auth.getSession()
    const s = data?.session ?? null
    // Primera entrada sin verificación en 2 pasos: proponer activarla (una vez por sesión del navegador)
    if (s && !s.user?.twoFactorEnabled && (VERIFICACION_OBLIGATORIA || !sessionStorage.getItem('fh-2fa-luego'))) setConfigurar({ pass: info?.pass ?? '' })
    setDosPasos(null); setSesion(s)
  }, [api])
  useEffect(() => { leerSesion() }, [leerSesion])

  const cargarSalones = useCallback(async () => {
    if (!api || !sesion) return
    const [{ data }, ct] = await Promise.all([api.from('salones').select(PUBLICO).eq('owner_id', sesion.user.id).eq('tipo', 'salon').order('nombre'), contactos(api)]) // su perfil de profesional vive en For Her Pro
    setSalones(conContacto(data ?? [], ct))
  }, [api, sesion])
  useEffect(() => { cargarSalones() }, [cargarSalones])
  const cerrarSesion = useCuentaAlDia(api, sesion, (nueva) => { setSalones(null); setSesion(nueva) })

  useEffect(() => { if (aviso) { const id = setTimeout(() => setAviso(''), 4000); return () => clearTimeout(id) } }, [aviso])

  if (!backendDisponible()) return <Centro><p>{tx('El backend no está configurado en este despliegue.')}</p></Centro>
  if (splash || sesion === undefined) return <Splash />
  if (dosPasos) return <DosPasos api={api} metodos={dosPasos} onListo={leerSesion} onVolver={() => setDosPasos(null)} />
  if (!sesion) return <Entrar api={api} onListo={leerSesion} onDosPasos={setDosPasos} />
  if (configurar) return <ConfigurarDosPasos api={api} passInicial={configurar.pass}
    onListo={() => { setConfigurar(null); leerSesion() }}
    onOmitir={async () => { if (VERIFICACION_OBLIGATORIA) { await cerrarSesion(); setSesion(null) } else sessionStorage.setItem('fh-2fa-luego', '1'); setConfigurar(null) }} />
  if (salones === null) return <Centro><p className="nota">{tx('Cargando tu salón…')}</p></Centro>
  if (!salones.length) return <Reclamar api={api} sesion={sesion} onListo={cargarSalones} onSalir={async () => { await cerrarSesion(); setSesion(null) }} />

  const salon = salones.find((s) => s.id === salonId) ?? salones[0]
  const salir = async () => { await quitarPush(api); await cerrarSesion(); setSesion(null); setSalones(null) }
  return (
    <PuertaLegal lang={LANG} key={salon.id} api={api} sesion={sesion} quien="salon" salonId={salon.id} onSalir={salir}><Panel key={salon.id} api={api} sesion={sesion} salon={salon} salones={salones} seccion={seccion} ir={ir}
      elegirSalon={(id) => { localStorage.setItem('fh-salon', id); setSalonId(id) }}
      onSalonCambiado={cargarSalones} aviso={aviso} setAviso={setAviso}
      onSalir={salir} /></PuertaLegal>
  )
}

function Panel({ api, sesion, salon, salones, seccion, ir, elegirSalon, onSalonCambiado, aviso, setAviso, onSalir }) {
  const [d, setD] = useState(null)

  const cargar = useCallback(async () => {
    const desde = new Date(`${inicioMes(-6)}-01T00:00:00-05:00`).toISOString()
    const [cat, ss, eq, ci, re, ca, ev, bl, vi, np, pr, cj, vp, ip, ta, si, se] = await Promise.all([
      api.from('servicios').select('*').order('orden'),
      api.from('servicios_salon').select('*').eq('salon_id', salon.id),
      api.from('equipo').select('*').eq('salon_id', salon.id).order('id').then(async (r) => { if (r.error || !r.data) return r; const { data: pv } = await api.from('equipo_privado').select('*').in('equipo_id', r.data.map((e) => e.id)); const m = new Map((pv ?? []).map((x) => [x.equipo_id, x])); return { ...r, data: r.data.map((e) => ({ ...e, telefono: m.get(e.id)?.telefono ?? '', ausencias: m.get(e.id)?.ausencias ?? '' })) } }),
      api.from('citas').select('*').eq('salon_id', salon.id).gte('inicio', desde).order('inicio'),
      api.from('resenas').select('*').eq('salon_id', salon.id).order('created_at', { ascending: false }),
      api.from('notas_clienta').select('clienta_id, nota').eq('salon_id', salon.id),
      api.from('eventos').select('*').eq('salon_id', salon.id).order('fecha'),
      api.from('bloqueos').select('*').eq('salon_id', salon.id).order('inicio'),
      api.from('visitas_perfil').select('tipo, total, created_at').eq('salon_id', salon.id).gte('created_at', desde),
      api.from('nps').select('periodo').eq('salon_id', salon.id),
      api.from('promociones').select('*').eq('salon_id', salon.id).order('created_at', { ascending: false }),
      api.from('canjes').select('*').eq('salon_id', salon.id),
      api.from('vinculos_pro').select('*').eq('salon_id', salon.id),
      api.from('invitaciones_pro').select('*').eq('salon_id', salon.id).is('usada_en', null).gt('vence', new Date().toISOString()),
      api.from('cita_tareas').select('*').gte('inicio', desde).order('orden'),
      api.from('sillas').select('*').eq('salon_id', salon.id).order('orden'),
      api.from('sillas_equipo').select('*').eq('salon_id', salon.id),
    ])
    setD({
      catalogo: cat.data ?? [], servicios: ss.data ?? [], equipo: eq.data ?? [], citas: citasAlDia(api, ci.data ?? []), resenas: re.data ?? [],
      notas: ca.data ?? [], eventos: ev.data ?? [], bloqueos: bl.data ?? [], visitas: vi.data ?? [], nps: np.data ?? [], promociones: pr.data ?? [], canjes: cj.data ?? [], vinculos: vp.data ?? [], invitaciones: ip.data ?? [], tareas: ta.data ?? [], sillas: si.data ?? [], sillasEquipo: se.data ?? [],
    })
  }, [api, salon.id])
  useEffect(() => { cargar(); return cadaTanto(cargar, 30000) }, [cargar])

  const avisos = useAvisos({ api, sesion, salonId: salon.id, onNuevo: cargar, onAbrir: (url) => { cargar(); if (url.hash) ir(url.hash.slice(1)) } })
  const verAviso = (n) => { avisos.leer(n.leida_en ? [] : [n.id]); ir(enlaceAviso(n, 'salon').split('#')[1]) }

  const pendientes = d ? d.citas.filter((c) => c.estado === 'solicitada').length + d.eventos.filter((e) => e.estado === 'nueva' && e.fecha >= hoyISO()).length : 0
  const sinResponder = d ? d.resenas.filter((r) => !r.respuesta_salon).length : 0
  const insignias = { solicitudes: pendientes, avisos: avisos.sinLeer, resenas: sinResponder, eventos: d ? d.eventos.filter((e) => e.estado === 'nueva' && e.fecha >= hoyISO()).length : 0 }

  const ctx = { avisos, verAviso, api, sesion, salon, d, recargar: cargar, setAviso, ir, sesion }
  const Vista = { agenda: Agenda, sillas: Sillas, solicitudes: Solicitudes, avisos: Notificaciones, equipo: Equipo, servicios: Servicios, eventos: Eventos, promociones: Promociones, clientas: Clientas, resenas: Resenas, valor: Valor, ajustes: Ajustes }[seccion] ?? Agenda

  return (
    <div className="shell">
      <aside className="lateral">
        <div className="marca">
          <span className="logo-salon" style={{ background: salon.color }}>{salon.nombre[0]}</span>
          <div>
            {salones.length > 1 ? (
              <select aria-label={tx('Salón')} value={salon.id} onChange={(e) => elegirSalon(Number(e.target.value))}>
                {salones.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
              </select>
            ) : <b>{salon.nombre}</b>}
            <small>{salon.tipo === 'independiente' ? tx('Profesional de la belleza') : tx('Salón')} · {salon.zona_texto}</small>
          </div>
        </div>
        <nav>
          {SECCIONES.map(([k, txt]) => (
            <a key={k} href={`#${k}`} className={seccion === k ? 'activo' : ''} aria-current={seccion === k ? 'page' : undefined}>
              {k === 'avisos' ? <Campanita size={20} /> : <Ico n={k} />}<span>{txt}</span>{insignias[k] > 0 && <em>{insignias[k]}</em>}
            </a>
          ))}
        </nav>
        <div className="pie-lateral">
          <a href="/" target="_blank" rel="noreferrer"><Ico n="app" />{tx('Ver la app de clientas')}</a>
          <button onClick={onSalir}><Ico n="salir" />{tx('Cerrar sesión')}</button>
          <div className="firma"><Mariposa size={22} /><span>{tx('For Her para salones')}</span></div>
        </div>
      </aside>
      <main className="principal">
        <Suspendido api={api} salon={salon} />
        {d && ['agenda', 'solicitudes'].includes(seccion) && <InvitarAvisos api={api} />}
        {d && <Nps api={api} salon={salon} votos={d.nps} citas={d.citas} onListo={cargar} />}
        {!d ? <p className="nota">{tx('Cargando datos del salón…')}</p> : <Vista {...ctx} onSalonCambiado={onSalonCambiado} />}
      </main>
      <Franja avisos={avisos} onVer={verAviso} />
      {aviso && <div className="toast" role="status">{aviso}</div>}
    </div>
  )
}

function Notificaciones({ api, sesion, avisos, verAviso }) {
  return <section><h1>{tx('Notificaciones')}</h1><p className="nota">{tx('Cada solicitud nueva, cancelación, evento y reseña de tu salón.')}</p><Bandeja api={api} sesion={sesion} avisos={avisos} onVer={verAviso} /></section>
}

function Centro({ children }) {
  return <div className="centro"><div className="tarjeta-centro"><Mariposa size={56} />{children}</div></div>
}

// Cuenta sin salón: lo registra aquí. En la vista previa también puede tomar uno de ejemplo.
function Reclamar({ api, sesion, onListo, onSalir }) {
  const [libres, setLibres] = useState([])
  useEffect(() => { api.rpc('tomar_ejemplos').then(({ data: si }) => { if (si === true) api.from('salones').select(PUBLICO).eq('es_demo', true).eq('tipo', 'salon').is('owner_id', null).order('nombre').then(({ data }) => setLibres(data ?? [])) }) }, [api])
  async function tomar(s) {
    const { error } = await api.from('salones').update({ owner_id: sesion.user.id }).eq('id', s.id).is('owner_id', null).select('id')
    if (!error) onListo()
  }
  return (
    <div className="centro">
      <div className="tarjeta-centro ancha">
        <Mariposa size={48} />
        <Alta api={api} tipo="salon" sesion={sesion} onListo={onListo} />
        {libres.length > 0 && <details><summary>{tx('Usar un salón de ejemplo (solo en la versión de prueba)')}</summary><ul className="lista-elegir">
          {libres.map((s) => (
            <li key={s.id}><button onClick={() => tomar(s)}><span className="logo-salon" style={{ background: s.color }}>{s.nombre[0]}</span>
              <span><b>{s.nombre}</b><small>{s.zona_texto} · {s.tipo === 'independiente' ? tx('Profesional de la belleza') : tx('Salón')}</small></span><Ico n="der" /></button></li>
          ))}</ul></details>}
        <p className="nota">{tx('¿Vas a domicilio por tu cuenta?')} <a href="/pro/">{tx('Usa For Her Pro')}</a></p>
        <button className="boton texto" onClick={onSalir}>{tx('Cerrar sesión')}</button>
      </div>
    </div>
  )
}

export { ACTIVAS }
