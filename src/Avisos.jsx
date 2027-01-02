// Notificaciones de For Her Pro y del panel del salón: bandeja, franja al llegar una solicitud y ajustes.
import { useCallback, useEffect, useRef, useState } from 'react'
import './avisos.css'
import { textoAviso } from './avisosTexto.js'
import { DEMO } from './demo.js'
import { vibrar } from './movimiento.jsx'
import { APP, SONIDO, activarPush, entregarAvisos, estadoPush, probarAviso, quitarPush, renovarPush, sonar, sonidoActivo } from './avisosCliente.js'
import { tx, LANG } from './idiomaPro.js'

const LUEGO = 'fh-avisos-luego'
export const Campanita = ({ size = 22 }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 16v-5a6 6 0 0 1 12 0v5l1.6 2H4.4zM10 21h4" /></svg>
const hace = (x) => { const m = Math.max(0, Math.round((Date.now() - new Date(x)) / 60000)); return m < 1 ? 'ahora' : m < 60 ? tx('hace {0} min', m) : m < 1440 ? tx('hace {0} h', Math.round(m / 60)) : tx('hace {0} d', Math.round(m / 1440)) }

// Mira la bandeja cada 15 segundos mientras la pantalla está a la vista; con push activo, al instante.
export function useAvisos({ api, sesion, salonId, rol = 'negocio', onNuevo, onAbrir }) {
  const [lista, setLista] = useState([])
  const [franja, setFranja] = useState(null)
  const ultimo = useRef(null), f = useRef({}); f.current = { onNuevo, onAbrir }
  const cargar = useCallback(async () => {
    const { data, error } = await api.from('notificaciones').select('*').eq('salon_id', salonId).eq('rol', rol).order('id', { ascending: false }).limit(50)
    if (error || !data) return
    const tope = data[0]?.id ?? 0
    if (ultimo.current !== null && tope > ultimo.current) {
      const nuevas = data.filter((n) => n.id > ultimo.current && !n.leida_en)
      if (nuevas.length) { setFranja({ n: nuevas[0], mas: nuevas.length - 1 }); sonar(); vibrar([120, 60, 120]); f.current.onNuevo?.() }
    }
    ultimo.current = tope; setLista(data)
    // Red de seguridad: si algo lleva más de 30 s sin entregarse, se le pide al servidor que lo mande
    if (data.some((n) => !n.enviada_en && Date.now() - new Date(n.creada) > 30000 && Date.now() - new Date(n.creada) < 6 * 36e5)) entregarAvisos(api)
  }, [api, salonId, rol])
  useEffect(() => {
    cargar(); renovarPush(api)
    const id = setInterval(() => { if (!document.hidden) cargar() }, 15000)
    const ver = () => { if (!document.hidden) cargar() }
    const msj = (e) => { if (e.data?.aviso === 'nuevo') cargar(); if (e.data?.aviso === 'abrir') f.current.onAbrir?.(new URL(e.data.url)) }
    document.addEventListener('visibilitychange', ver); navigator.serviceWorker?.addEventListener('message', msj)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', ver); navigator.serviceWorker?.removeEventListener('message', msj) }
  }, [cargar, api])
  // Los correos y avisos llegan en el idioma que la persona usa en la app
  const usuario = sesion.user.id
  useEffect(() => {
    api.from('ajustes_avisos').select('idioma').eq('usuario_id', usuario).maybeSingle().then(({ data, error }) => {
      if (!error && (data?.idioma ?? 'es') !== LANG) api.from('ajustes_avisos').upsert({ usuario_id: usuario, idioma: LANG }, { onConflict: 'usuario_id' }).then(() => {})
    })
  }, [api, usuario])
  useEffect(() => { if (!franja) return; const id = setTimeout(() => setFranja(null), 12000); return () => clearTimeout(id) }, [franja])
  const sinLeer = lista.filter((n) => !n.leida_en)
  useEffect(() => { try { if (sinLeer.length) navigator.setAppBadge?.(sinLeer.length); else navigator.clearAppBadge?.() } catch { /* sin contador en el ícono */ } }, [sinLeer.length])
  const leer = useCallback(async (ids) => {
    if (!ids.length) return
    const en = new Date().toISOString()
    setLista((xs) => xs.map((n) => (ids.includes(n.id) ? { ...n, leida_en: n.leida_en ?? en } : n)))
    await api.from('notificaciones').update({ leida_en: en }).in('id', ids)
  }, [api])
  return { lista, sinLeer: sinLeer.length, leer, leerTodo: () => leer(sinLeer.map((n) => n.id)), franja, cerrarFranja: () => setFranja(null) }
}

export function Franja({ avisos, onVer }) {
  if (!avisos.franja) return null
  const { n, mas } = avisos.franja, x = textoAviso(n)
  return (
    <div className="av-franja" role="alert">
      <button className="av-franja-cuerpo" onClick={() => { avisos.cerrarFranja(); avisos.leer([n.id]); onVer(n) }}>
        <Campanita /><span><b>{x.titulo}</b><small>{x.texto}{mas > 0 ? tx(' · y {0} más', mas) : ''}</small></span><i>{tx('Ver')}</i>
      </button>
      <button className="av-franja-x" aria-label={tx('Cerrar aviso')} onClick={avisos.cerrarFranja}>✕</button>
    </div>
  )
}

const MOTIVOS = { permiso: tx('El navegador no dio permiso. Puedes darlo en los ajustes del sitio.'), servidor: tx('El servidor todavía no tiene listo el envío. Intenta más tarde.'), guardar: tx('No se pudo guardar este dispositivo. Intenta de nuevo.'), navegador: tx('Este navegador no pudo activarlas. Actualízalo e intenta otra vez.') }
function PasosIPhone() {
  return <ol className="av-pasos"><li>{tx('Abre esta página en ')}<b>Safari</b>.</li><li>{tx('Toca ')}<b>{tx('Compartir')}</b>{tx(' y luego ')}<b>{tx('Agregar a inicio')}</b>.</li><li>{tx('Abre For Her desde el ícono nuevo y vuelve aquí a activarlas.')}</li></ol>
}
function useActivar(api) {
  const [estado, setEstado] = useState('')
  const [nota, setNota] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const mirar = useCallback(() => estadoPush().then(setEstado).catch(() => setEstado('no_disponible')), [])
  useEffect(() => { mirar() }, [mirar])
  const activar = async () => { setOcupado(true); setNota(''); const r = await activarPush(api); if (!r.ok) setNota(MOTIVOS[r.motivo]); await mirar(); setOcupado(false); return r.ok }
  return { estado, nota, setNota, ocupado, activar, mirar }
}

// Invitación en la pantalla principal, hasta activarlas o tocar «Ahora no»
export function InvitarAvisos({ api }) {
  const a = useActivar(api)
  const [oculta, setOculta] = useState(() => Number(localStorage.getItem(LUEGO) || 0) > Date.now())
  if (oculta || !['inactivo', 'instalar'].includes(a.estado)) return null
  return (
    <aside className="av-invita"><Campanita size={26} /><div>
      <b>{tx('Entérate al instante de cada solicitud')}</b>
      {a.estado === 'instalar' ? <><p>{tx('En iPhone, primero agrega For Her a tu pantalla de inicio:')}</p><PasosIPhone /></> : <p>{tx('Activa las notificaciones para recibirlas aunque tengas la app cerrada.')}</p>}
      {a.nota && <p className="error" role="alert">{a.nota}</p>}
      <div>{a.estado === 'inactivo' && <button className="boton primario" disabled={a.ocupado} onClick={a.activar}>{a.ocupado ? tx('Activando…') : tx('Activar')}</button>}
        <button className="boton texto" onClick={() => { localStorage.setItem(LUEGO, Date.now() + 7 * 864e5); setOculta(true) }}>{tx('Ahora no')}</button></div>
    </div></aside>
  )
}

const Interruptor = ({ on, titulo, nota, disabled, onCambio }) => (
  <label className="av-opcion"><span><b>{titulo}</b><small>{nota}</small></span><input type="checkbox" role="switch" checked={on} disabled={disabled} onChange={(e) => onCambio(e.target.checked)} /></label>
)

function AjustesAvisos({ api, sesion }) {
  const a = useActivar(api)
  const [correo, setCorreo] = useState(true)
  const [sonido, setSonido] = useState(sonidoActivo)
  useEffect(() => { api.from('ajustes_avisos').select('*').eq('usuario_id', sesion.user.id).maybeSingle().then(({ data }) => { if (data) setCorreo(data.correo) }) }, [api, sesion])
  const push = async (on) => { if (on) { if (await a.activar()) await api.from('ajustes_avisos').upsert({ usuario_id: sesion.user.id, push: true, correo }, { onConflict: 'usuario_id' }) } else { await quitarPush(api); a.mirar() } }
  const guardarCorreo = async (on) => { setCorreo(on); const { error } = await api.from('ajustes_avisos').upsert({ usuario_id: sesion.user.id, push: true, correo: on }, { onConflict: 'usuario_id' }); if (error) { setCorreo(!on); a.setNota(tx('No se pudo guardar. Intenta de nuevo.')) } }
  const probar = async () => { a.setNota(tx('Enviando…')); const r = await probarAviso(api); a.setNota(r === 'enviado' ? tx('Enviada. Debe aparecer en unos segundos.') : tx('No se pudo enviar. Apágalas, enciéndelas y prueba otra vez.')) }
  const NOTA = { activo: tx('Llegan a este dispositivo aunque la app esté cerrada.'), inactivo: tx('Actívalas en cada teléfono o computadora que uses.'), bloqueado: tx('Están bloqueadas. Permítelas en los ajustes del navegador para este sitio y recarga.'), instalar: tx('En iPhone, primero agrega For Her a tu pantalla de inicio.'), no_disponible: tx('Este navegador no las permite. Usa Chrome, Edge, Firefox o Safari actualizados.'), demo: tx('En la demostración no se activan.') }
  return (
    <div className="av-ajustes">
      <Interruptor titulo={tx('Notificaciones push')} nota={NOTA[a.estado] ?? tx('Revisando…')} on={a.estado === 'activo'} disabled={a.ocupado || !['activo', 'inactivo'].includes(a.estado)} onCambio={push} />
      {a.estado === 'instalar' && <PasosIPhone />}
      <Interruptor titulo={tx('Correo de respaldo')} nota={tx('Solicitudes, citas agendadas, cambios y cancelaciones a {0}', sesion.user.email)} on={correo} disabled={DEMO} onCambio={guardarCorreo} />
      <Interruptor titulo={tx('Sonido')} nota={tx('Cuando la pantalla está abierta. Se guarda en este dispositivo.')} on={sonido} onCambio={(on) => { localStorage.setItem(SONIDO, on ? 'si' : 'no'); setSonido(on); if (on) sonar() }} />
      {a.estado === 'activo' && <button className="boton" onClick={probar}>{tx('Enviarme una prueba')}</button>}
      {a.nota && <p className="nota" role="status">{a.nota}</p>}
    </div>
  )
}

// Bandeja y ajustes. onVer lleva a la cita, el evento o la reseña.
export function Bandeja({ api, sesion, avisos, onVer, inicial = 'lista' }) {
  const [vista, setVista] = useState(inicial)
  return (
    <div className="av-bandeja">
      <div className="av-pestanas" role="tablist">{[['lista', tx('Recibidas')], ['ajustes', tx('Ajustes')]].map(([k, x]) => <button key={k} role="tab" aria-selected={vista === k} className={vista === k ? 'sel' : ''} onClick={() => setVista(k)}>{x}</button>)}</div>
      {vista === 'ajustes' ? <AjustesAvisos api={api} sesion={sesion} /> : <>
        {avisos.sinLeer > 0 && <button className="boton texto av-todo" onClick={avisos.leerTodo}>{tx('Marcar todas como leídas')}</button>}
        {!avisos.lista.length && <p className="nota">{tx('Aquí verás tus solicitudes nuevas, cancelaciones, eventos y reseñas.')}</p>}
        <ul>{avisos.lista.map((n) => { const x = textoAviso(n); return <li key={n.id} className={n.leida_en ? '' : 'nueva'}><button onClick={() => { avisos.leer(n.leida_en ? [] : [n.id]); onVer(n) }}><span><b>{x.titulo}</b><small>{x.texto}</small></span><time dateTime={n.creada}>{hace(n.creada)}</time></button></li> })}</ul>
      </>}
    </div>
  )
}
