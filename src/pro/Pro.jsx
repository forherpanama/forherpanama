// For Her Pro · app de trabajo para profesionales independientes y estilistas de salón.
// Mismo backend y mismas cuentas que For Her. Dos modos:
//  - Independiente: es dueña de su "salón" tipo independiente (reglas de dueña).
//  - Estilista: vinculada a una ficha del equipo con el código del salón (vinculos_pro).
import { Letras } from '../Letras.jsx'
import { anchoTexto } from '../anchotexto.js'
import { useRefrescar } from '../barraSuperior.js'
import { OfrecerPasskey } from '../passkeys.jsx'
import { OtrasEntradas } from '../social.jsx'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Suspendido } from '../salon/Suspendido.jsx'
import { backend, backendDisponible, errorSesion, avisarConfirmacion, avisarCancelacion, avisarAdelanto } from '../backend.js'
import { useCuentaAlDia } from '../cuentaAlDia.js'
import { registrar } from '../claveSegura.js'
import { makeT } from '../i18n.js'
import { Mariposa, MariposaCabeza, MarcaPro } from '../Marca.jsx'
import { useAtras } from '../atras.js'
import { mover, vibrar, BIENVENIDA_MS, Dock, Deslizante, Cifra, Esqueleto } from '../movimiento.jsx'
import { DosPasos } from '../salon/Acceso.jsx'
import { PUBLICO, contactos, conContacto, METODOS, mediosDe, paraMapa } from '../negocio.js'
import { Hoja } from './Hoja.jsx'
import { appsPara } from '../ComoLlegar.jsx'
import { BotonesPago } from '../MedioPago.jsx'
import { ChipsTema, ResumenTemas } from '../temas.jsx'
import { BotonReportar, FormReporte, NotaServicio } from '../Reporte.jsx'
import { ContactoClienta, useCelular } from '../ContactoClienta.jsx'
import { abrirArchivo, deApple } from '../AgregarCalendario.jsx'
import { enGoogle, enOutlook, eventoDePro } from '../calendario.js'
import { Servicios, Promociones } from './Gestion.jsx'
import { PuertaLegal } from '../PuertaLegal.jsx'
import { Alta, ConfirmaCorreo, TEXTO_CONFIRMA } from '../alta/Alta.jsx'
import { destinoCorreo } from '../CorreoConfirmado.jsx'
import { Cuenta, ABRE_EN } from './Cuenta.jsx'
import { porEntregar } from '../documentos.js'
import { useAvisos, Franja, InvitarAvisos, Bandeja, Campanita } from '../Avisos.jsx'
import { FotoPerfil } from '../Fotos.jsx'
import { citasAlDia, quitarPush } from '../avisosCliente.js'
import { porCerrar, vencida } from '../citaVencida.js'
import { Camino, noAlcanza } from './Camino.jsx'
import { PreguntaAdelantar, atenderAhora, esTemprano, seCruza } from '../Adelantar.jsx'
import { Cotizador, ESTADO_EVENTO, tituloEvento } from '../salon/Cotizador.jsx'
import { fechaEvento } from '../Eventos.jsx'
import { motivosRechazo, Ico, Estado, Estrellas, dinero, nombresCita, horaDe, diaDe, hoyISO, sumarDias, fechaLarga, instante, serviciosDe, nombreServ } from '../salon/comun.jsx'
import { tx, LANG, LOCALE } from '../idiomaPro.js'
import { SelectorIdioma } from '../SelectorIdioma.jsx'
import { PRUEBA } from '../BarraDemo.jsx'
import { cadaTanto } from '../cadaTanto.js'

const t = makeT(LANG)
// Menú inferior: lo que más se usa en cada forma de trabajar.
// Las solicitudes viven arriba en Inicio (con su contador); la cuenta se abre desde el círculo de la cabecera.
const PESTANAS = {
  independiente: [['agenda', tx('Inicio'), 'inicio'], ['servicios', tx('Servicios'), 'servicios'], ['promos', tx('Promociones'), 'promociones'], ['negocio', tx('Negocio'), 'valor']],
  estilista: [['agenda', tx('Inicio'), 'inicio'], ['negocio', tx('Trabajo'), 'valor'], ['perfil', tx('Perfil'), 'clientas']],
}
// La pestaña de abajo y el contenido ya dicen dónde estás: arriba queda solo la mariposa (el título sigue para lectores de pantalla)
const SOLO_MARIPOSA = ['servicios', 'promos', 'negocio']
const mapaTexto = (c, s) => (c.direccion_servicio
  ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(paraMapa(c.direccion_servicio))}`
  : `https://www.google.com/maps/search/?api=1&query=${s.lat},${s.lng}`)

// Con el punto que marcó la clienta se elige la app y solo viajan las coordenadas. Las citas de antes no lo tienen: van por el texto
function Ruta({ c, salon, className }) {
  const [abierta, setAbierta] = useState(false)
  if (c.destino_lat == null) return <a className={className} href={mapaTexto(c, salon)} target="_blank" rel="noreferrer">{tx('Cómo llegar')}</a>
  const cerrar = () => setAbierta(false)
  return <>
    <button type="button" className={className} onClick={() => setAbierta(true)}>{tx('Cómo llegar')}</button>
    {abierta && createPortal(<Hoja titulo={tx('Cómo llegar')} onCerrar={cerrar}>
      <p>{c.direccion_servicio}</p>
      <div className="pro-rutas">{appsPara({ lat: c.destino_lat, lng: c.destino_lng }).map(([n, u]) => <a key={n} className="boton" href={u} target="_blank" rel="noreferrer" onClick={cerrar}>{n}</a>)}</div>
    </Hoja>, document.body)}
  </>
}

// La cita en el calendario personal de la profesional. Con la dirección solo cuando ya la puede ver
function AlCalendario({ c, salon }) {
  const [abierta, setAbierta] = useState(false)
  const cerrar = () => setAbierta(false)
  const evento = eventoDePro({ cita: c, servicios: nombresCita(c), clienta: c.clienta_nombre || tx('Clienta'), lugar: c.modalidad === 'domicilio' ? c.direccion_servicio ?? '' : [salon.nombre, salon.direccion].filter(Boolean).join(', '), nota: tx('Ver la cita en For Her Pro:'), sitio: `${window.location.origin}/pro/?cita=${c.id}` })
  return <>
    <button type="button" className="boton" onClick={() => { vibrar(5); setAbierta(true) }}>{tx('Calendario')}</button>
    {abierta && createPortal(<Hoja titulo={tx('Agregar a mi calendario')} onCerrar={cerrar}>
      <p className="nota">{tx('Si la cita cambia o se cancela, cámbiala también en tu calendario.')}</p>
      <div className="pro-rutas">
        {[['Google Calendar', enGoogle], ['Outlook', enOutlook]].map(([n, enlace]) => <a key={n} className="boton" href={enlace(evento)} target="_blank" rel="noreferrer" onClick={cerrar}>{n}</a>)}
        <button type="button" className="boton" onClick={() => { abrirArchivo(evento); cerrar() }}>{deApple() ? tx('Calendario de Apple') : tx('Otro calendario')}</button>
      </div>
    </Hoja>, document.body)}
  </>
}

// Si la solicitud cambia una cita anterior, la profesional ve qué hora tenía antes de responder
const momento = (x) => `${new Date(x).toLocaleDateString(LOCALE, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'America/Panama' })}, ${horaDe(x)}`
const antesDe = (c, d) => { const x = c.reprogramada_de && d.citas.find((y) => y.id === c.reprogramada_de); return x ? tx('Cambia su cita del {0}', momento(x.inicio)) : '' }

export default function Pro() {
  const api = useMemo(() => backend(LANG), [])
  const [sesion, setSesion] = useState(undefined)
  const [dosPasos, setDosPasos] = useState(null)
  const [modos, setModos] = useState(null)
  const [elegido, setElegido] = useState(() => localStorage.getItem('fh-pro-modo') || '')

  const inicio = useRef(performance.now())
  const leerSesion = useCallback(async () => {
    if (!api) { setSesion(null); return }
    const { data } = await api.auth.getSession().catch(() => ({ data: null }))
    // Al abrir la app se deja terminar la vuelta de la mariposa
    await new Promise((r) => setTimeout(r, Math.max(0, BIENVENIDA_MS - (performance.now() - inicio.current))))
    // La mariposa de la espera viaja hasta la siguiente pantalla
    mover('splash', () => { setDosPasos(null); setSesion(data?.session ?? null) }, { clave: 'marca', scroll: 0 })
  }, [api])
  useEffect(() => { leerSesion() }, [leerSesion])

  const cargarModos = useCallback(async () => {
    if (!api || !sesion) return
    const [ind, vin, ct, np] = await Promise.all([
      api.from('salones').select(PUBLICO).eq('owner_id', sesion.user.id).order('nombre'),
      api.from('vinculos_pro').select(`*, equipo(nombre, especialidad), salones(${PUBLICO})`).eq('usuario_id', sesion.user.id),
      contactos(api),
      api.rpc('mis_nombres_profesionales'),
    ])
    const propios = ind.data ?? []
    const lista = [
      ...conContacto(propios.filter((s) => s.tipo === 'independiente'), ct).map((s) => ({ clave: `i${s.id}`, tipo: 'independiente', salon: { ...s, nombre_profesional: np.data?.find((x) => x.salon_id === s.id)?.nombre ?? '' }, nombre: s.nombre })),
      ...(vin.data ?? []).map((v) => ({ clave: `e${v.equipo_id}`, tipo: 'estilista', salon: { ...v.salones, ...ct.get(v.salones?.id) }, equipo_id: v.equipo_id, propio: propios.some((s) => s.id === v.salon_id), nombre: v.equipo?.nombre ?? '' })),
    ]
    mover('splash', () => setModos(lista), { clave: 'marca' })
  }, [api, sesion])
  useEffect(() => { cargarModos() }, [cargarModos])

  const cerrarSesion = useCuentaAlDia(api, sesion, (nueva) => { setModos(null); setSesion(nueva) })
  const salir = async () => { await quitarPush(api); await cerrarSesion(); setSesion(null); setModos(null) }

  if (!backendDisponible()) return <Centro><p>{tx('El backend no está configurado en este despliegue.')}</p></Centro>
  if (sesion === undefined) return <Centro><Mariposa size={120} color="#F2B8D8" gira /><MarcaPro /></Centro>
  if (dosPasos) return <DosPasos api={api} metodos={dosPasos} onListo={leerSesion} onVolver={() => setDosPasos(null)} />
  if (!sesion) return <Entrar api={api} onListo={leerSesion} onDosPasos={setDosPasos} />
  if (modos === null) return <Centro><Mariposa size={120} color="#F2B8D8" /><MarcaPro /><p className="nota">{tx('Preparando tu agenda')}</p></Centro>
  if (!modos.length) return <ComoTrabajas api={api} sesion={sesion} onListo={cargarModos} onSalir={salir} />

  const modo = modos.find((m) => m.clave === elegido) ?? modos[0]
  const app = <App key={modo.clave} api={api} sesion={sesion} modo={modo} modos={modos} onSalir={salir}
    elegir={(k) => { localStorage.setItem('fh-pro-modo', k); mover('fundido', () => setElegido(k), { scroll: 0 }) }} onCambio={cargarModos} />
  // La estilista de un salón trabaja bajo el contrato de su salón
  return modo.tipo === 'independiente' ? <PuertaLegal lang={LANG} key={modo.clave} api={api} sesion={sesion} quien="pro" salonId={modo.salon.id} onSalir={salir}>{app}</PuertaLegal> : app
}

function Centro({ children }) { return <div className="pro-centro">{children}</div> }

// P2 · Entrar
function Entrar({ api, onListo, onDosPasos }) {
  const [registro, setRegistro] = useState(() => new URLSearchParams(window.location.search).has('unirme'))
  const [f, setF] = useState({ correo: '', pass: '', nombre: '' })
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [confirmar, setConfirmar] = useState(false)
  async function enviar(e) {
    e.preventDefault(); setError(''); setInfo(''); setEnviando(true)
    try {
      const correo = f.correo.trim()
      if (registro) {
        const r = await registrar(api, { email: correo, password: f.pass, name: f.nombre.trim() || correo.split('@')[0], callbackURL: destinoCorreo('/pro/') })
        if (r.error) { setError(errorSesion(r.error, t)); return }
        if (!r.data?.session) { setConfirmar(true); return }
        await onListo(); return
      }
      const r = await api.auth.signIn.email({ email: correo, password: f.pass })
      if (r.error?.code === 'EMAIL_NOT_VERIFIED') { setConfirmar(true); return }
      if (r.error) { setError(errorSesion(r.error, t)); return }
      if (r.data?.twoFactorRedirect) { onDosPasos(r.data.twoFactorMethods ?? ['totp']); return }
      await onListo()
    } finally { setEnviando(false) }
  }
  if (confirmar) return <div className="pro-acceso"><div className="pro-marca"><Mariposa size={64} color="#F2B8D8" /><MarcaPro ancho={108} /></div><div className="pro-form"><ConfirmaCorreo api={api} correo={f.correo.trim()} pass={f.pass} alDestino={destinoCorreo('/pro/')} x={TEXTO_CONFIRMA[LANG]}
    onEntrar={(r) => (r.data?.twoFactorRedirect ? onDosPasos(r.data.twoFactorMethods ?? ['totp']) : onListo())} onVolver={() => { setConfirmar(false); setRegistro(true) }} /></div></div>
  return (
    <div className="pro-acceso">
      <div className="pro-marca"><Mariposa size={92} color="#F2B8D8" /><MarcaPro ancho={108} /><small>{tx('Tu agenda, tus clientas y tu negocio')}</small></div>
      <form className="pro-form" onSubmit={enviar}>
        <h1>{registro ? tx('Crea tu cuenta') : tx('Bienvenida')}</h1>
        <p className="nota">{registro ? tx('Para profesionales independientes y estilistas de salón.') : tx('Entra con la misma cuenta que usas en For Her.')}</p>
        <OtrasEntradas api={api} lang={LANG} ruta="/pro/" registro={registro} onListo={onListo} onDosPasos={onDosPasos} onError={setError} />
        {registro && <label>{tx('Nombre')}<input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} autoComplete="name" /></label>}
        <label>{tx('Correo')}<input type="email" required value={f.correo} onChange={(e) => setF({ ...f, correo: e.target.value })} autoComplete="email" /></label>
        <label>{tx('Contraseña')}<input type="password" required minLength={registro ? 12 : 1} value={f.pass} onChange={(e) => setF({ ...f, pass: e.target.value })} autoComplete={registro ? 'new-password' : 'current-password'} /></label>
        {error && <p className="error" role="alert">{error}</p>}
        {info && <p className="info" role="status">{info}</p>}
        <button className="boton primario grande" disabled={enviando}>{enviando ? tx('Un momento…') : registro ? tx('Crear cuenta') : tx('Entrar')}</button>
        {!registro && <a className="boton texto" href="/clave/?pro">{tx('¿Olvidaste tu contraseña?')}</a>}
        <button type="button" className="boton texto" onClick={() => mover('fundido', () => { setRegistro(!registro); setError('') })}>{registro ? tx('Ya tengo cuenta') : tx('¿Primera vez? Crea tu cuenta')}</button>
        <p className="seguro"><Ico n="candado" size={14} />{tx('Conexión cifrada · verificación en 2 pasos')}</p>
      </form>
      {PRUEBA && <a className="pro-link" href="/pro/?demo">{tx('Explorar sin cuenta')}</a>}
      <a className="pro-link" href="/">{tx('¿Eres clienta? Ir a For Her')}</a>
      <SelectorIdioma />
      <div className="con-aws"><picture><source srcSet="/powered-by-aws-white.avif" type="image/avif" /><img src="/powered-by-aws-white.webp" alt="Powered by AWS" width="100" height="36" /></picture></div>
    </div>
  )
}

// P1 · P3 · P4 · ¿Cómo trabajas? Una cuenta es de empleada o de negocio propio: quien ya tiene negocio (onVolver) solo suma los suyos
function ComoTrabajas({ api, sesion, onListo, onSalir, onVolver, conPerfil }) {
  const [paso, ponerPaso] = useState('elegir')
  const setPaso = (p) => mover(p === 'elegir' ? 'atras' : 'adelante', () => ponerPaso(p), { scroll: 0 })
  const [codigo, setCodigo] = useState('')
  const [error, setError] = useState('')
  const [libres, setLibres] = useState([])
  const [enviando, setEnviando] = useState(false)

  async function vincular(e) {
    e.preventDefault(); setError(''); setEnviando(true)
    const { data, error: er } = await api.rpc('vincular_pro', { p_codigo: codigo })
    setEnviando(false)
    if (er) { setError(er.message?.includes('negocio propio') ? tx('Esta cuenta ya tiene un negocio propio: no puede quedar vinculada al equipo de otro salón.') : er.message?.includes('código') || er.message?.includes('vinculada') ? er.message : tx('No se pudo vincular. Revisa el código con la dueña del salón.')); return }
    localStorage.setItem('fh-pro-modo', `e${data.equipo_id}`)
    onListo()
  }
  async function porMiCuenta() {
    setPaso('independiente')
    const { data: si } = await api.rpc('tomar_ejemplos') // solo en la vista previa
    if (si !== true) return
    const { data } = await api.from('salones').select(PUBLICO).eq('es_demo', true).eq('tipo', 'independiente').is('owner_id', null).order('nombre')
    setLibres(data ?? [])
  }
  async function tomar(s) {
    const { error: er } = await api.from('salones').update({ owner_id: sesion.user.id }).eq('id', s.id).is('owner_id', null).select('id')
    if (!er) { localStorage.setItem('fh-pro-modo', `i${s.id}`); onListo() }
  }

  return (
    <div className="pro-acceso">
      {onVolver && <button className="icono pro-volver" aria-label={tx('Volver')} onClick={() => (paso === 'elegir' ? onVolver() : setPaso('elegir'))}><Ico n="izq" size={22} /></button>}
      <div className="pro-marca"><Mariposa size={64} color="#F2B8D8" /><MarcaPro ancho={108} /></div>
      <div className="pro-form">
        {paso === 'elegir' && <>
          <h1>{tx('¿Cómo trabajas?')}</h1>
          <p className="nota">{onVolver ? tx('Suma tu propio salón o tu trabajo a domicilio.') : tx('Si trabajas en el salón de otra persona, esta cuenta será solo para la agenda de ese salón.')}</p>
          <button className="pro-opcion" onClick={() => setPaso('codigo')}><Ico n="equipo" size={26} /><span><b>{onVolver ? tx('Atiendo en mi salón') : tx('En un salón')}</b><small>{onVolver ? tx('Ya lo registré y tengo mi código de Equipo') : tx('Tengo un código de invitación de la dueña')}</small></span><Ico n="der" /></button>
          {!conPerfil && <button className="pro-opcion" onClick={porMiCuenta}><Ico n="app" size={26} /><span><b>{tx('Por mi cuenta')}</b><small>{tx('Voy a donde la clienta, siempre a domicilio')}</small></span><Ico n="der" /></button>}
          <a className="pro-opcion" href="/salon/"><Ico n="valor" size={26} /><span><b>{tx('Tengo un salón')}</b><small>{tx('Las clientas vienen a mi local: lo registro como salón')}</small></span><Ico n="der" /></a>
          <OfrecerPasskey api={api} lang={LANG} boton="boton grande" />
        </>}
        {paso === 'codigo' && <form onSubmit={vincular}>
          <h1>{tx('Vincúlate a tu salón')}</h1>
          <p className="nota">{tx('La dueña genera tu código en el panel web › Equipo › ')}<b>{tx('Invitar a For Her Pro')}</b>{tx('. Vale 7 días y una sola vez.')}</p>
          <label>{tx('Código de invitación')}<input className="pro-codigo" value={codigo} onChange={(e) => setCodigo(e.target.value.toUpperCase().slice(0, 8))} placeholder="A1B2C3D4" autoCapitalize="characters" autoComplete="off" required minLength={8} /></label>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="boton primario grande" disabled={enviando || codigo.length < 8}>{enviando ? tx('Vinculando…') : tx('Vincularme')}</button>
          <button type="button" className="boton texto" onClick={() => setPaso('elegir')}>{tx('Volver')}</button>
        </form>}
        {paso === 'independiente' && <>
          <Alta api={api} tipo="independiente" sesion={sesion} onVolver={() => setPaso('elegir')} onListo={(id) => { localStorage.setItem('fh-pro-modo', `i${id}`); onListo() }} />
          {libres.length > 0 && <details><summary>{tx('Usar un perfil de ejemplo (solo en la versión de prueba)')}</summary><ul className="pro-lista">
            {libres.map((s) => <li key={s.id}><button onClick={() => tomar(s)}><span className="logo-salon" style={{ background: s.color }}>{s.nombre[0]}</span><span><b>{s.nombre}</b><small>{s.zona_texto}</small></span><Ico n="der" /></button></li>)}</ul></details>}
        </>}
        <button className="boton texto" onClick={onSalir}>{tx('Cerrar sesión (')}{sesion.user.email})</button>
      </div>
    </div>
  )
}

// Título de cada pantalla en el encabezado; Inicio lleva la marca, como el inicio de For Her
function App({ api, sesion, modo, modos, elegir, onSalir, onCambio }) {
  const [tab, ponerTab] = useState(() => { const k = localStorage.getItem(ABRE_EN); return k === 'negocio' ? k : 'agenda' })
  const [vuelta, setVuelta] = useState(0) // tocar otra vez la misma pestaña regresa a su primera pantalla
  const seccion = useRef(null) // pantalla de Cuenta que se abre directo
  const setTab = (k, sub = null) => mover('fundido', () => { seccion.current = sub; ponerTab(k); setVuelta((n) => n + 1) }, { scroll: 0 })
  const raiz = useRef(tab), regresar = useRef(null); regresar.current = () => setTab(raiz.current)
  useAtras(tab === raiz.current ? 0 : 1, regresar)
  const [d, setD] = useState(null)
  const [aviso, setAviso] = useState('')
  const [abierta, ponerAbierta] = useState(null)
  const [tocada, setTocada] = useState(null) // cita que se está respondiendo: queda en foco y el resto se desenfoca
  // El título de la tarjeta viaja hasta la hoja de detalle y regresa al cerrar
  // Un servicio en curso solo se finaliza desde el botón principal: desde la agenda, su detalle es informativo
  const [finaliza, setFinaliza] = useState(false)
  const setAbierta = (id, fin = false) => { vibrar(); if (id) setFinaliza(fin === true); mover('hoja', () => ponerAbierta(id), { clave: ['hoja', `cita-${id ?? abierta}`] }) }
  const indep = modo.tipo === 'independiente'
  const salon = modo.salon

  const primera = useRef(true)
  const negocio = useRef(salon); negocio.current = salon // siempre el vigente: «cargar» se guarda entre pantallas y podría quedarse con uno viejo
  const sinSoltar = useRef(false) // el botón de disponibilidad se está guardando
  const ultimo = useRef(0) // al mover una cita la pantalla se reordena: un segundo toque no debe caer en otro botón
  const [cancelando, setCancelando] = useState(null)
  const [evento, ponerEvento] = useState(null)
  const setEvento = (id) => { vibrar(5); mover('hoja', () => ponerEvento(id), { clave: ['hoja'] }) }
  const cargar = useCallback(async (animar = false) => {
    const desde = new Date(`${sumarDias(hoyISO(), -60)}T00:00:00-05:00`).toISOString()
    let q = api.from('citas').select('*').eq('salon_id', salon.id).gte('inicio', desde).order('inicio')
    // Estilista de salón: las citas donde le toca al menos un servicio
    let mias = []
    if (!indep) {
      mias = (await api.from('cita_tareas').select('*').eq('equipo_id', modo.equipo_id).gte('inicio', desde).order('orden')).data ?? []
      q = q.in('id', [0, ...new Set(mias.map((x) => x.cita_id))])
    }
    const nada = Promise.resolve({ data: [] })
    const [ci, re, bl, sv, cat, pm, cj, sa, ev, ft, ce, cc, dc, tr, cm, lg] = await Promise.all([
      q,
      api.from('resenas').select('*').eq('salon_id', salon.id).order('created_at', { ascending: false }),
      api.from('bloqueos').select('*').eq('salon_id', salon.id).gte('fin', new Date().toISOString()).order('inicio'),
      api.from('servicios_salon').select('*').eq('salon_id', salon.id),
      indep ? api.from('servicios').select('*').order('orden') : nada,
      indep ? api.from('promociones').select('*').eq('salon_id', salon.id) : nada,
      indep ? api.from('canjes').select('*').eq('salon_id', salon.id) : nada,
      indep ? api.from('salones').select(PUBLICO).eq('id', salon.id).maybeSingle() : nada,
      indep ? api.from('eventos').select('*').eq('salon_id', salon.id).order('fecha') : nada,
      indep ? api.from('fotos_salon').select('archivo').eq('salon_id', salon.id).eq('uso', 'perfil') : nada,
      indep ? api.from('certificados').select('servicio_clave').eq('salon_id', salon.id) : nada,
      indep ? api.from('notas_clienta').select('clienta_id, nota').eq('salon_id', salon.id) : nada,
      indep && !salon.es_demo ? api.from('documentos_negocio').select('tipo, estado').eq('salon_id', salon.id) : nada,
      indep ? api.rpc('mis_traslados', { p_salon: salon.id }) : nada,
      indep ? api.rpc('como_me_muevo', { p_salon: salon.id }) : nada,
      indep ? api.from('citas_llegada').select('cita_id, tarde_min, llega_en, avisada_en').gte('avisada_en', new Date(Date.now() - 864e5).toISOString()) : nada,
    ])
    // La disponibilidad es la de la base de datos, también si se cambió desde otro teléfono
    if (typeof sa.data?.activo === 'boolean' && !sinSoltar.current) negocio.current.activo = sa.data.activo
    if (typeof sa.data?.verificado === 'boolean') { negocio.current.verificado = sa.data.verificado; negocio.current.alta = sa.data.alta }
    // Ve lo que le toca a ella: sus servicios y su hora
    if (cm.data?.[0]) Object.assign(negocio.current, cm.data[0])
    const llegadas = new Map((lg.data ?? []).map((x) => [x.cita_id, x]))
    const todas = citasAlDia(api, ci.data ?? []).map((c) => (llegadas.has(c.id) ? { ...c, llegada: llegadas.get(c.id) } : c))
    const citas = indep ? todas : todas.map((c) => { const xs = mias.filter((x) => x.cita_id === c.id); return xs.length ? { ...c, servicios: xs.map((x) => x.servicio_clave), servicio_clave: xs[0].servicio_clave, inicio: xs[0].inicio, fin: xs.at(-1).fin, fin_cita: c.fin, inicio_cita: c.inicio } : c }).sort((a, b) => a.inicio.localeCompare(b.inicio))
    const ids = new Set(citas.map((c) => c.id))
    const nuevo = { traslados: new Map((Array.isArray(tr.data) ? tr.data : []).map((x) => [x.cita_id, x])), foto: ft.data?.[0]?.archivo ?? null, eventos: (ev.data ?? []).filter((x) => x.solicitud_id), citas, resenas: (re.data ?? []).filter((r) => indep || ids.has(r.cita_id)), bloqueos: (bl.data ?? []).filter((b) => indep || !b.profesional_id || b.profesional_id === modo.equipo_id), servicios: sv.data ?? [], catalogo: cat.data ?? [], promociones: pm.data ?? [], canjes: cj.data ?? [], certificados: ce.data ?? [], notas: cc.data ?? [], sinEntregar: indep && !salon.es_demo && dc.data ? porEntregar(salon.tipo, dc.data).length : 0 }
    if (animar || primera.current) mover(primera.current ? 'fundido' : 'orden', () => { setD(nuevo); setTocada(null) }, { clave: 'orden' })
    else setD(nuevo)
    primera.current = false
  }, [api, salon.id, indep, modo.equipo_id])
  useEffect(() => { cargar(); return cadaTanto(() => cargar(), 25000) }, [cargar])
  useRefrescar(cargar)
  // La franja del reloj del teléfono acompaña: clara dentro de la app, morada en la entrada
  useEffect(() => { const m = document.querySelector('meta[name="theme-color"]'); const c = m?.content; if (m) m.content = '#FFF8FB'; return () => { if (m) m.content = c } }, [])
  useEffect(() => { if (aviso) { const id = setTimeout(() => setAviso(''), 3500); return () => clearTimeout(id) } }, [aviso])

  // Notificaciones: la que se toca abre su cita o su evento
  const [bandeja, setBandeja] = useState(false)
  const irAEnlace = (cita, ev) => { setBandeja(false); if (cita) { ponerEvento(null); ponerAbierta(Number(cita)) } else if (ev) { ponerAbierta(null); ponerEvento(Number(ev)) } }
  const avisos = useAvisos({ api, sesion, salonId: salon.id, rol: indep ? 'negocio' : 'estilista', onNuevo: () => cargar(), onAbrir: (url) => { cargar(); irAEnlace(url.searchParams.get('cita'), url.searchParams.get('evento')) } })
  const verAviso = (n) => { if (n.tipo === 'resena') { setBandeja(false); setTab('negocio') } else if (n.tipo === 'documento_rechazado') { setBandeja(false); setTab('perfil', 'certificados') } else if (n.tipo.startsWith('servicio_')) { setBandeja(false); setTab('servicios') } else if (['alta_aprobada', 'sigue_ocupada', 'cita_reasignada'].includes(n.tipo)) { setBandeja(false); setTab('agenda') } else irAEnlace(n.cita_id, n.evento_id) }
  useEffect(() => { const p = new URLSearchParams(window.location.search); if (p.has('cita') || p.has('evento')) { irAEnlace(p.get('cita'), p.get('evento')); p.delete('cita'); p.delete('evento'); window.history.replaceState(window.history.state, '', `${window.location.pathname}${p.size ? `?${p}` : ''}`) } }, [])

  // Al terminar la última cita del día la base la vuelve a poner «Disponible»: aquí se le dice y puede seguir ocupada
  const [reactivada, setReactivada] = useState(false)
  const [adelanta, setAdelanta] = useState(null)   // cita que se quiere iniciar antes de su hora: espera el sí
  async function cambiar(c, cambios, ok, confirmada = false) {
    if (Date.now() - ultimo.current < 700) return false
    if (cambios.estado === 'en_curso' && !confirmada && esTemprano(c)) { vibrar(); mover('hoja', () => setAdelanta(c.id), { clave: ['hoja'] }); return false }
    vibrar(); setTocada(c.id); const estaba = negocio.current.activo
    const { error } = await (confirmada ? atenderAhora(api, c) : api.from('citas').update(cambios).eq('id', c.id))
    if (error) { setTocada(null); setAviso(error.message || tx('No se pudo actualizar')); return false }
    vibrar([10, 40, 16]); if (cambios.estado === 'aceptada') avisarConfirmacion(api, c.id)
    if (['cancelada', 'rechazada'].includes(cambios.estado) && c.origen !== 'manual') avisarCancelacion(api, c.id)
    if (confirmada && c.origen !== 'manual') avisarAdelanto(api, c.id)
    setAviso(ok); await cargar(true); ultimo.current = Date.now()
    if (indep && !estaba && negocio.current.activo) setReactivada(true)
    return true
  }

  const ctx = { api, sesion, modo, indep, salon, d, cargar, cambiar, tocada, setAviso, sinSoltar, ultimo, avisos, verAviso, reactivada, setReactivada, noPuedo: (id) => { vibrar(); mover('hoja', () => setCancelando(id), { clave: ['hoja'] }) }, abrir: setAbierta, abrirEvento: setEvento, modos, elegir, onSalir, onCambio, irA: setTab, seccion: seccion.current }
  const solicitudes = d ? d.citas.filter((c) => c.estado === 'solicitada' && new Date(c.inicio) > new Date()).length + d.eventos.filter((x) => x.estado === 'nueva' && x.fecha > hoyISO()).length : 0
  const Vista = { agenda: Agenda, servicios: Servicios, promos: Promociones, negocio: Negocio, perfil: Perfil }[tab]

  return (
    <div className="pro">
      <header className="pro-cab">
        <span className="pro-linea"><MariposaCabeza key={vuelta} entra={vuelta > 0} size={30} color="#5B2E8C" aletea={!d} />{!SOLO_MARIPOSA.includes(tab) && <i aria-hidden="true" />}{tab === 'agenda'
          ? <span className="pro-linea-marca"><Letras pro /></span>
          : <h1 data-vt="cabecera|titulo" className={SOLO_MARIPOSA.includes(tab) ? 'solo-lector' : undefined}>{PESTANAS[modo.tipo].find(([k]) => k === tab)?.[1] ?? tx('Cuenta')}</h1>}</span>
        <button className="av-campana" aria-label={avisos.sinLeer ? tx('Notificaciones: {0} sin leer', avisos.sinLeer) : tx('Notificaciones')} onClick={() => { vibrar(5); setBandeja(true) }}><Campanita />{avisos.sinLeer > 0 && <em>{avisos.sinLeer > 9 ? '9+' : avisos.sinLeer}</em>}</button>
        <button className={`pro-cuenta ${tab === 'perfil' ? 'activo' : ''}`} aria-label={tx('Cuenta')} onClick={() => setTab(tab === 'perfil' ? 'agenda' : 'perfil')}><FotoPerfil src={indep ? d?.foto : null} key={d?.foto?.slice(-40)}>{(indep ? salon.nombre_profesional || sesion.user.name || sesion.user.email : modo.nombre || sesion.user.email)[0].toUpperCase()}</FotoPerfil></button>
      </header>
      <main className="pro-main">{d && tab === 'agenda' && <InvitarAvisos api={api} />}{d ? <Vista key={`${tab}-${vuelta}`} {...ctx} /> : <Esqueleto n={4} alto={84} />}</main>
      <Dock activo={tab} onElegir={setTab}
        items={PESTANAS[modo.tipo].map(([k, txt, ico]) => ({ k, txt, ico: <Ico n={ico} size={22} />, aviso: k === 'agenda' && indep ? solicitudes : 0 }))} />
      {cancelando && d && <NoPuedo cita={d.citas.find((x) => x.id === cancelando)} cambiar={cambiar} onVolver={() => mover('hoja', () => setCancelando(null), { clave: ['hoja'] })} onListo={() => { setCancelando(null); ponerAbierta(null) }} />}
      {evento && d && d.eventos.some((x) => x.id === evento) && <Hoja titulo={`${tituloEvento(d.eventos.find((x) => x.id === evento))} · ${ESTADO_EVENTO[d.eventos.find((x) => x.id === evento).estado]}`} onCerrar={() => setEvento(null)}><Cotizador key={evento} api={api} salon={salon} ev={d.eventos.find((x) => x.id === evento)} servicios={d.servicios} citas={d.citas} recargar={cargar} setAviso={setAviso} onListo={() => setEvento(null)} /></Hoja>}
      {adelanta && d && <Adelantar c={d.citas.find((x) => x.id === adelanta)} citas={d.citas} cambiar={cambiar} onVolver={() => mover('hoja', () => setAdelanta(null), { clave: ['hoja'] })} onListo={() => { setAdelanta(null); ponerAbierta(null) }} />}
      {abierta && !cancelando && !adelanta && d && <DetalleCita {...ctx} c={d.citas.find((x) => x.id === abierta)} finaliza={finaliza} onCerrar={() => setAbierta(null)} />}
      {bandeja && <Hoja titulo={tx('Notificaciones')} onCerrar={() => setBandeja(false)}><Bandeja api={api} sesion={sesion} avisos={avisos} onVer={verAviso} /></Hoja>}
      <Franja avisos={avisos} onVer={verAviso} />
      {aviso && <div className="toast" role="status">{aviso}</div>}
    </div>
  )
}

// Una cita aceptada dice «Confirmada», la misma palabra que ve la clienta en su app
const NOMBRE_ESTADO = { aceptada: tx('Confirmada') }
const EstadoPro = ({ e, c }) => (NOMBRE_ESTADO[e] && !(c && vencida(c)) ? <span className={`estado es-${e}`}>{NOMBRE_ESTADO[e]}</span> : <Estado e={e} c={c} />)

// A la derecha de cada cita: círculo vacío si falta, con punto si está en curso y con check si ya se atendió. Informa, no se toca aparte
const Marca = ({ e }) => (
  <span className={`pro-marca-cita m-${e}`}>
    <svg viewBox="0 0 32 32" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="16" cy="16" r="13.6" />{e === 'en_curso' && <circle className="punto-curso" cx="16" cy="16" r="6" />}{e === 'completada' && <path d="M9.8 16.6l4.3 4.3 8.2-8.8" />}</svg>
    <EstadoPro e={e} />
  </span>)

function TarjetaCita({ c, abrir, accion, vt = true, fecha = false }) {
  const marca = !accion && !porCerrar(c) && ['aceptada', 'en_curso', 'completada'].includes(c.estado)
  return (
    <div data-vt={vt ? `orden|cita-${c.id}` : undefined} className={`pro-cita es-${c.estado}`}>
      <button className="pro-cita-cuerpo" onClick={() => abrir(c.id)}>
        <span className="pro-hora">{horaDe(c.inicio)}{c.fin && <small>{horaDe(c.fin)}</small>}</span>
        <span className="pro-info"><b data-vt={vt ? `cita-${c.id}|titulo` : undefined}>{nombresCita(c)}</b><small>{c.clienta_nombre || tx('Clienta')} · {c.modalidad === 'domicilio' ? tx('A domicilio') : tx('En salón')}</small>{fecha && diaDe(c.inicio) !== hoyISO() && <small>{fechaLarga(diaDe(c.inicio)).replace(/^./, (x) => x.toUpperCase())}</small>}{!marca && <EstadoPro e={c.estado} c={c} />}</span>
        {marca && <Marca e={c.estado} />}
      </button>
      {accion}
    </div>
  )
}


// Ya pasó su hora: se dice qué ocurrió. «No llegó» la marca el negocio; la estilista del salón solo cierra la que atendió
function CerrarCita({ c, indep, cambiar, onListo }) {
  const cerrar = async (estado, ok) => { if (await cambiar(c, { estado }, ok)) onListo?.() }
  return (
    <div className="pro-responder">
      {indep && <button className="boton" onClick={() => cerrar('no_show', tx('Registrado: la clienta no llegó'))}>{tx('No llegó')}</button>}
      <button className="boton primario" onClick={() => cerrar('completada', indep ? tx('Cita atendida') : tx('Cita terminada. Recepción registra el cobro.'))}>{tx('La atendí')}</button>
    </div>
  )
}

function Avanzar({ c, indep, cambiar, abrir, visto }) {
  const ico = visto ? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.4" /><path d="M7.7 12.4l3 3 5.6-6" /></svg> : null
  if (c.estado === 'aceptada') return <button className="boton primario" onClick={() => cambiar(c, { estado: 'en_curso' }, tx('Cita iniciada'))}>{tx('Iniciar')}</button>
  if (c.estado === 'en_curso') return indep
    ? <button className="boton primario" onClick={() => abrir(c.id, true)}><span className="pro-fin">{ico}{tx('Finalizar servicio')}</span></button>
    : <button className="boton primario" onClick={() => cambiar(c, { estado: 'completada' }, tx('Cita terminada. Recepción registra el cobro.'))}><span className="pro-fin">{ico}{tx('Finalizar servicio')}</span></button>
  return null
}

// Encendido, junto al saludo: solo la tecla negra se toca. Disponible en verde y Ocupada en rojo. Mientras dura un bloqueo se oculta: lo dice el panel amarillo.
function Encendido({ on, ocupado, atendiendo, onCambio }) {
  return (
    <div className={`pro-encendido ${on ? 'on' : 'off'}`}>
      <button type="button" role="switch" aria-checked={on} aria-busy={ocupado} aria-label={on ? tx('Disponible. Apagar solicitudes nuevas') : tx('Ocupada. Encender solicitudes nuevas')}
        className="pro-tecla" onClick={onCambio}>
        <span className="pro-aro" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M12 3.2v8.3M7.1 6.4a7.6 7.6 0 1 0 9.8 0" /></svg></span>
      </button>
      <span className="pro-placa" aria-hidden="true">{!on ? tx('Ocupada') : atendiendo ? tx('Atendiendo') : tx('Disponible')}</span>
    </div>
  )
}

// El bloqueo que corre en este momento, si hay. Un reloj lo revisa justo cuando empieza o termina el siguiente
function useBloqueoActual(bloqueos) {
  const [, latir] = useState(0)
  const ahora = Date.now(), corren = bloqueos.filter((b) => new Date(b.inicio) <= ahora && new Date(b.fin) > ahora)
  const cambio = Math.min(...bloqueos.flatMap((b) => [+new Date(b.inicio), +new Date(b.fin)]).filter((x) => x > ahora))
  useEffect(() => {
    if (!Number.isFinite(cambio)) return
    const id = setTimeout(() => latir((n) => n + 1), Math.min(cambio - Date.now() + 300, 36e5))
    return () => clearTimeout(id)
  })
  // Con el teléfono bloqueado los relojes se duermen: al volver a la app se revisa otra vez
  useEffect(() => { const ver = () => { if (!document.hidden) latir((n) => n + 1) }; document.addEventListener('visibilitychange', ver); return () => document.removeEventListener('visibilitychange', ver) }, [])
  return corren.sort((a, b) => new Date(b.fin) - new Date(a.fin))[0] ?? null
}

// Bloqueada: de qué hora a qué hora, por qué, cuánto falta y qué viene después. Al terminar, el panel cambia solo a la cita o a la espera
function PanelBloqueo({ b, proxima, porResponder, abrir, onBloqueo }) {
  const [, latir] = useState(0)
  useEffect(() => { const id = setInterval(() => latir((n) => n + 1), 20000); return () => clearInterval(id) }, [])
  const ini = +new Date(b.inicio), fin = +new Date(b.fin), hecho = Math.min(100, Math.max(3, ((Date.now() - ini) / (fin - ini)) * 100)), min = Math.max(1, Math.ceil((fin - Date.now()) / 60000)), h = Math.floor(min / 60)
  const falta = [h && `${h} h`, min % 60 && `${min % 60} min`].filter(Boolean).join(' ')
  return (
    <div className="pro-bloqueada" role="status">
      {/* Como el botón de disponibilidad: tecla negra que se toca y placa de color que informa. A la izquierda, lejos del «Bloquear» de la semana */}
      <button type="button" className="quita" onClick={() => onBloqueo(b)}><Candado /><span>{b.evento_id ? tx('Ver bloqueo') : tx('Desbloquear')}</span></button>
      <div className="placa">
        <div className="cual"><small>{tx('Agenda bloqueada')}</small><b>{horaDe(b.inicio)}{tx(' a ')}{horaDe(b.fin)}</b>{b.motivo && <span className="motivo">{b.motivo}</span>}</div>
        <div className="avance"><i aria-hidden="true"><u style={{ width: `${hecho}%` }} /></i><span>{tx('Faltan {0}', falta)}</span></div>
        {proxima ? <button type="button" className="sigue" onClick={() => abrir(proxima.id)}><b>{tx('Próxima cita:')}</b>{' '}{diaDe(proxima.inicio) === hoyISO() ? horaDe(proxima.inicio) : `${fechaLarga(diaDe(proxima.inicio))}, ${horaDe(proxima.inicio)}`}<br />{nombresCita(proxima)} · {proxima.clienta_nombre || tx('Clienta')}</button>
          : <p className="sigue"><b>{porResponder > 0 ? (porResponder === 1 ? tx('1 solicitud por responder') : tx('{0} solicitudes por responder', porResponder)) : tx('Sin citas hoy')}</b><br />{tx('Disponible a las {0}', horaDe(b.fin))}</p>}
      </div>
    </div>
  )
}

// Sin cita próxima: informa, no se toca. Tres mariposas aparecen en orden mientras espera; apagada, quedan quietas y no salen
function Esperando({ indep, salon, porResponder }) {
  const on = !indep || (salon.activo && salon.verificado !== false)
  return (
    <div className="pro-espera" role="status">
      {on && <div className="pro-maripositas" aria-hidden="true">{[0, 1, 2].map((k) => <Mariposa key={k} size={38} />)}</div>}
      <b>{on ? tx('Esperando citas') : tx('Sin citas agendadas')}</b>
      <span>{porResponder > 0 ? (porResponder === 1 ? tx('Tienes 1 solicitud por responder. ¡No la dejes ir!') : tx('Tienes {0} solicitudes por responder. ¡No las dejes ir!', porResponder)) : !indep ? tx('Aquí verás la próxima que te asigne el salón.') : salon.verificado === false ? tx('Tu negocio está en pausa.') : on ? tx('Te avisamos apenas llegue una. ¡Mantente pendiente!') : tx('Enciende tu disponibilidad para recibir solicitudes.')}</span>
    </div>
  )
}

// Deslizar para iniciar: evita que una cita empiece por un toque sin querer. Con teclado o lector de pantalla basta activarlo.
function Deslizar({ texto, nombre, onListo }) {
  const caja = useRef(null), g = useRef(null), [va, setVa] = useState(false)
  const max = () => { const t = caja.current.querySelector('.pro-desliza-tecla'); return caja.current.clientWidth - t.offsetWidth - 2 * t.offsetLeft }
  const poner = (d) => caja.current?.style.setProperty('--b', `${d}px`)
  async function listo() { if (va) return; setVa(true); poner(max()); const bien = await onListo(); if (!bien) { setVa(false); poner(0) } }
  const soltar = (e, cancelado) => {
    if (g.current === null || va) return
    const d = e.clientX - g.current; g.current = null; caja.current.classList.remove('tira')
    if (!cancelado && d > max() * .8) listo(); else poner(0)
  }
  return (
    <button type="button" ref={caja} className="pro-desliza" aria-label={nombre} aria-busy={va} onClick={(e) => { if (e.detail === 0) listo() }}
      onPointerDown={(e) => { if (va || e.button > 0) return; g.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); e.currentTarget.classList.add('tira') }}
      onPointerMove={(e) => { if (g.current !== null) poner(Math.max(0, Math.min(max(), e.clientX - g.current))) }}
      onPointerUp={(e) => soltar(e)} onPointerCancel={(e) => soltar(e, true)}>
      <span className="pro-desliza-texto" aria-hidden="true">{texto}</span>
      <span className="pro-desliza-tecla" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M9 5l7 7-7 7" /></svg></span>
    </button>
  )
}

// Cita en curso: a quién atiende, qué le toca hacer y cuánto va a cobrar. El bloque del total mide lo mismo con uno o con varios servicios
function EnCurso({ c, indep, donde, abrir }) {
  const quien = c.clienta_nombre || tx('Clienta'), todos = serviciosDe(c), caben = todos.length > 2 ? 1 : 2 // dos líneas como máximo: el resto, al tocar
  return (
    <button className="pro-curso" onClick={() => abrir(c.id)}>
      <span className="pro-curso-alto"><small>{tx('En curso')}</small>{c.fin && <span>{tx('Termina ')}{horaDe(c.fin)}</span>}</span>
      <span className="pro-curso-quien"><i aria-hidden="true">{quien.trim()[0].toUpperCase()}</i><span><b>{quien}</b><span>{donde}</span></span></span>
      <span className="pro-curso-que">
        <span className="pro-curso-lista">{todos.slice(0, caben).map((x, k) => <span key={k}>{nombreServ(x)}</span>)}{todos.length > caben && <span>{tx('+{0} servicios más', todos.length - caben)}</span>}</span>
        {indep && <span className="pro-curso-total"><strong className={dinero(c.precio_centavos).length > 6 ? 'largo' : undefined}>{dinero(c.precio_centavos)}</strong><span>{c.metodo_preferido ? METODOS[c.metodo_preferido] : tx('Total')}</span></span>}
      </span>
    </button>
  )
}

function Proxima({ c, sigue, d, api, cargar, setAviso, indep, salon, cambiar, abrir, noPuedo }) {
  const dia = diaDe(c.inicio), esHoy = dia === hoyISO(), enCurso = c.estado === 'en_curso', celular = useCelular(api, c)
  const cuando = esHoy ? '' : dia === sumarDias(hoyISO(), 1) ? tx('Mañana · ') : `${fechaLarga(dia).replace(/^./, (x) => x.toUpperCase())} · `
  return (
    <div className="pro-proxima">
      {enCurso ? <EnCurso c={c} indep={indep} donde={c.modalidad === 'domicilio' ? (c.direccion_servicio || tx('A domicilio')) : salon.nombre} abrir={abrir} /> : <button className="pro-proxima-datos" onClick={() => abrir(c.id)}>
        <small>{tx('Tu próxima cita')}</small>
        <b>{cuando}{horaDe(c.inicio)} · {nombresCita(c)}</b>
        <span>{c.clienta_nombre || tx('Clienta')} · {c.modalidad === 'domicilio' ? (c.direccion_servicio || tx('A domicilio')) : salon.nombre}</span>
      </button>}
      {!enCurso && <Camino {...{ api, c, cargar, setAviso }} t={d.traslados.get(c.id)} />}
      {enCurso ? <div className="pro-principal"><Avanzar visto c={c} indep={indep} cambiar={cambiar} abrir={abrir} /></div>
        : <Deslizar key={c.id} texto={tx('Desliza para iniciar')} nombre={tx('Deslizar para iniciar')} onListo={() => cambiar(c, { estado: 'en_curso' }, tx('Cita iniciada'))} />}
      {enCurso && <Camino {...{ api, cargar, setAviso }} c={sigue} t={d.traslados.get(sigue?.id)} sigue />}
      {!enCurso && <div className="pro-secundarias">
        <span><Ruta {...{ c, salon }} className="boton" /><ContactoClienta {...{ celular }} clase="boton pro-wa" /></span>
        {indep && <button className="pro-no-puedo" onClick={() => noPuedo(c.id)}>{tx('No puedo atender')}</button>}
      </div>}
    </div>
  )
}

// P6 · Inicio. Una sola pantalla, de lo urgente a lo planificado: disponibilidad y próxima cita, solicitudes, cobros pendientes y la semana día por día
function Agenda({ sesion, abrirEvento, d, indep, modo, salon, cambiar, abrir, setAviso, api, cargar, irA, noPuedo, sinSoltar, ultimo, reactivada, setReactivada }) {
  const pendientes = d.citas.filter((c) => c.estado === 'en_curso' || (c.estado === 'aceptada' && diaDe(c.inicio) >= hoyISO() && !porCerrar(c))).sort((a, b) => a.inicio.localeCompare(b.inicio))
  const proxima = pendientes.find((c) => c.estado === 'en_curso') ?? pendientes[0]
  const sinCerrar = d.citas.filter((c) => c.estado === 'aceptada' && porCerrar(c))
  const porCobrar = d.citas.filter((c) => c.estado === 'completada' && !c.pagada)
  // Saluda a la profesional, no a la cuenta: su nombre en el perfil público o, si es estilista, el que tiene en el equipo
  const saludo = ((indep ? salon.nombre_profesional : modo.nombre) || sesion.user.name || '').trim().split(/\s+/)[0]
  const porResponder = indep ? d.citas.filter((c) => c.estado === 'solicitada' && new Date(c.inicio) > new Date()).length : 0
  // Bajo el nombre va lo que le falta hoy; el total del día ya está en la agenda y las solicitudes tienen su propia sección
  const deHoy = d.citas.filter((c) => diaDe(c.inicio) === hoyISO())
  const faltan = deHoy.filter((c) => ['aceptada', 'en_curso'].includes(c.estado) && !(c.estado === 'aceptada' && porCerrar(c))).length, atendidas = deHoy.filter((c) => c.estado === 'completada').length
  const resumen = faltan > 0 ? (faltan === 1 ? tx('1 cita pendiente') : tx('{0} citas pendientes', faltan)) : atendidas > 0 ? (atendidas === 1 ? tx('1 cita atendida') : tx('{0} citas atendidas', atendidas)) : ''
  const bloqueoActual = useBloqueoActual(d.bloqueos), bloqueo = indep && salon.verificado !== false ? bloqueoActual : null
  const enBloqueo = !!bloqueo && proxima?.estado !== 'en_curso' // si está atendiendo, manda la cita en curso
  const [verBloqueo, ponerVerBloqueo] = useState(null), setVerBloqueo = (b) => mover('hoja', () => ponerVerBloqueo(b), { clave: ['hoja'] })
  const [cambiando, setCambiando] = useState(false)
  // Terminó (o quitó) el bloqueo y estaba «Ocupada» sin más citas hoy: vuelve a «Disponible». Con la app cerrada lo hace la base
  const habia = useRef(!!bloqueo)
  useEffect(() => {
    const termino = habia.current && !bloqueo; habia.current = !!bloqueo
    if (!termino || !indep || salon.activo || salon.verificado === false || faltan > 0) return
    api.from('salones').update({ activo: true }).eq('id', salon.id).then(({ error }) => { if (!error) { salon.activo = true; setReactivada(true); cargar() } })
  }, [!!bloqueo]) // eslint-disable-line react-hooks/exhaustive-deps
  async function disponible() {
    if (salon.verificado === false) { setAviso(salon.alta === 'en_revision' ? tx('Tu perfil se activa cuando For Her aprueba tus documentos') : tx('Tu negocio está suspendido')); return }
    if (cambiando || Date.now() - ultimo.current < 900) return
    vibrar(14); setReactivada(false); setCambiando(true); sinSoltar.current = true
    const { error } = await api.from('salones').update({ activo: !salon.activo }).eq('id', salon.id)
    setCambiando(false); sinSoltar.current = false
    if (error) { setAviso(tx('No se pudo cambiar. Revisa tu conexión e intenta otra vez.')); return }
    salon.activo = !salon.activo
    setAviso(salon.activo ? tx('Disponible: las clientas pueden pedirte citas') : faltan > 0 ? tx('Ocupada: vuelves a «Disponible» al terminar tus citas de hoy') : tx('Ocupada: no recibes solicitudes nuevas')); cargar()
  }
  return (
    <section>
      <div className="pro-cabeza"><div className="pro-quien"><h1 style={{ '--n': anchoTexto(saludo ? `Hola, ${saludo}` : 'Hola') }}>{tx('Hola')}{saludo && `, ${saludo}`}</h1><p>{!indep && `${salon.nombre} · `}{resumen ? <><b>{resumen}</b>{tx(' hoy')}</> : tx('Sin citas hoy')}</p></div>
        {indep && salon.alta !== 'en_revision' && (enBloqueo
          ? <div className="pro-encendido" style={{ visibility: 'hidden' }} aria-hidden="true" /> // guarda el espacio del botón: el saludo no cambia de tamaño y nada se mueve
          : <Encendido on={salon.activo && salon.verificado !== false} ocupado={cambiando} atendiendo={proxima?.estado === 'en_curso'} onCambio={disponible} />)}
      </div>
      {verBloqueo && <Desbloquear api={api} b={verBloqueo} onCerrar={() => setVerBloqueo(null)} onListo={() => { setVerBloqueo(null); setAviso(tx('Espacio desbloqueado: las clientas ya pueden reservarlo')); cargar() }} />}
      {reactivada && salon.activo && <div className="pro-reactivada" role="status">
        <p><b>{tx('Ya estás disponible')}</b><small>{tx('Las clientas ya pueden verte y pedirte citas.')}</small></p>
        <button type="button" className="boton" disabled={cambiando} onClick={disponible}>{tx('Seguir ocupada')}</button>
        <button type="button" className="cerrar" aria-label={tx('Cerrar')} onClick={() => setReactivada(false)}>×</button>
      </div>}
      {indep && <Suspendido api={api} salon={salon} />}
      {indep && salon.alta !== 'en_revision' && salon.verificado !== false && d.sinEntregar > 0 && <button className="pro-pendiente" onClick={() => irA('perfil', 'certificados')}><span><b>{tx('Completa tu verificación')}</b><small>{tx('Tu cuenta sigue activa. Entrega los documentos que faltan.')}</small></span><Ico n="der" /></button>}
      {indep && salon.alta === 'en_revision' && <Pasos {...{ d, salon, irA }} />}
      {(!indep || salon.alta !== 'en_revision' || proxima) && (
        <div className="pro-mando">
          {enBloqueo ? <PanelBloqueo b={bloqueo} proxima={proxima} porResponder={porResponder} abrir={abrir} onBloqueo={setVerBloqueo} /> : proxima ? <Proxima {...{ c: proxima, sigue: pendientes.find((x) => x.estado === 'aceptada' && x.id !== proxima.id), d, api, cargar, setAviso, indep, salon, cambiar, abrir, noPuedo }} /> : <Esperando {...{ indep, salon, porResponder }} />}
        </div>
      )}
      {indep && salon.alta !== 'en_revision' && !d.servicios.some((s) => s.activo) && <button className="pro-pendiente" onClick={() => irA('servicios')}><span><b>{tx('Agrega tus servicios')}</b><small>{tx('Sin servicios activos las clientas no pueden reservarte.')}</small></span><Ico n="der" /></button>}
      {/* Tres bloques separados por una línea: lo de ahora, lo que espera respuesta y la semana */}
      <div className="pro-bloque">
      {sinCerrar.length > 0 && <>
        <h2 className="pro-sub">{tx('Por cerrar')}</h2>
        <p className="nota">{tx('Ya pasó su hora. ¿Qué ocurrió? A las 24 horas se cancela sola.')}</p>
        {sinCerrar.map((c) => <div key={c.id} className="pro-por-cerrar"><TarjetaCita c={c} abrir={abrir} fecha vt={false} />
          <CerrarCita {...{ c, indep, cambiar }} /></div>)}
      </>}
      <Solicitudes d={d} indep={indep} abrir={abrir} cambiar={cambiar} noPuedo={noPuedo} />
      <EventosPro d={d} abrir={abrirEvento} />
      {indep && porCobrar.length > 0 && <>
        <h2 className="pro-sub">{tx('Por cobrar')}</h2>
        {porCobrar.map((c) => <TarjetaCita key={c.id} c={c} abrir={abrir} fecha accion={<button className="boton" onClick={() => abrir(c.id)}>{tx('Cobrar ')}{dinero(c.precio_centavos)}</button>} />)}
      </>}
      </div>
      <Semana {...{ d, indep, salon, api, cargar, setAviso, cambiar, abrir, proxima }} />
    </section>
  )
}

// Lo que falta para recibir la primera cita
function Pasos({ d, salon, irA }) {
  const con = d.certificados?.length ?? 0
  const pasos = [
    [true, tx('Cuenta y perfil creados')],
    [d.servicios.length > 0, tx('Agrega tus servicios y precios'), () => irA('servicios')],
    [!d.sinEntregar, tx('Entrega tus documentos'), () => irA('perfil', 'certificados')],
    [con > 0, tx('Sube el certificado de al menos un servicio'), () => irA('perfil', 'certificados')],
    [false, con > 0 && !d.sinEntregar ? tx('For Her está revisando tus documentos. Te avisamos.') : tx('For Her los revisa y activa tu perfil')],
  ]
  return <div className="pro-tip" role="status"><b>{salon.nombre}{tx(', te falta poco para recibir citas')}</b><ul className="alta-lista">{pasos.map(([ok, txt, ir]) => <li key={txt} className={ok ? 'si' : ''}><i aria-label={ok ? tx('Listo') : tx('Pendiente')}>{ok ? '✓' : ''}</i>{!ok && ir ? <button onClick={ir}>{txt}</button> : <span>{txt}</span>}</li>)}</ul></div>
}

// P7 · Solicitudes: van primero en Inicio, porque la clienta está esperando respuesta.
// Ocupan una sola línea de cajitas para no confundirse con las citas de hoy, que van una debajo de otra.
function Solicitudes({ d, indep, abrir, cambiar, noPuedo }) {
  const carril = useRef(null)
  const [i, setI] = useState(0)
  const nuevas = d.citas.filter((c) => c.estado === 'solicitada' && new Date(c.inicio) > new Date()).sort((a, b) => a.inicio.localeCompare(b.inicio))
  const n = nuevas.length, actual = Math.min(i, Math.max(0, n - 1)), desde = Math.max(0, Math.min(actual - 3, n - 7))
  const ir = (x) => { vibrar(5); const c = carril.current; c?.scrollTo({ left: x * (c.clientWidth + 12), behavior: 'smooth' }) }
  const cuando = (dia) => dia === hoyISO() ? tx('Hoy') : dia === sumarDias(hoyISO(), 1) ? tx('Mañana') : new Date(`${dia}T12:00:00-05:00`).toLocaleDateString(LOCALE, { weekday: 'short', day: 'numeric', timeZone: 'America/Panama' }).replace(',', '').replace('.', '').replace(/^./, (x) => x.toUpperCase())
  if (!n) return null
  return (
    <div className="pro-nuevas">
      {n > 0 && <>
        <h2 className="pro-sub"><i>{n}</i>{!indep ? tx('Por confirmar en recepción') : n === 1 ? tx('Solicitud por responder') : tx('Solicitudes por responder')}</h2>
          <div className="pro-carril" ref={carril} onScroll={(e) => setI(Math.round(e.currentTarget.scrollLeft / (e.currentTarget.clientWidth + 12)))}>
            {nuevas.map((c, k) => {
              const quien = (c.clienta_nombre || tx('Clienta')).trim().split(/\s+/)[0]
              return (
                <article key={c.id} data-id={c.id} className="pro-sol" inert={k !== actual}>
                  <button className="pro-sol-datos" onClick={() => { vibrar(5); abrir(c.id) }} aria-label={tx('Ver detalle: {0}, {1}, {2}', nombresCita(c), fechaLarga(diaDe(c.inicio)), horaDe(c.inicio))}>
                    <span className="pro-sol-hora">{cuando(diaDe(c.inicio))}<b>{horaDe(c.inicio)}</b></span>
                    <span className="pro-sol-que"><b data-vt={`cita-${c.id}|titulo`}>{nombresCita(c)}</b><small>{[c.precio_centavos != null && dinero(c.precio_centavos), quien, c.modalidad === 'domicilio' ? c.direccion_servicio || tx('A domicilio') : ''].filter(Boolean).join(' · ')}</small></span>
                  </button>
                  {indep && <>
                    <button className="pro-sol-no" aria-label={tx('Rechazar la solicitud de {0}', quien)} onClick={() => noPuedo(c.id)}><svg viewBox="0 0 24 24"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" /></svg></button>
                    <button className="pro-sol-si" aria-label={tx('Aceptar la solicitud de {0}', quien)} onClick={() => cambiar(c, { estado: 'aceptada' }, tx('Cita de {0} confirmada', quien))}><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></button>
                  </>}
                  {(antesDe(c, d) || c.nota || noAlcanza(d.traslados.get(c.id))) && <p className="pro-sol-nota">{noAlcanza(d.traslados.get(c.id)) && <b>{noAlcanza(d.traslados.get(c.id))}</b>}{antesDe(c, d) && <b>{antesDe(c, d)}</b>}{c.nota && <span>{c.nota}</span>}</p>}
                </article>
              )
            })}
          </div>
          {/* Hasta 7 puntos; con más solicitudes la fila se corre con la que está a la vista */}
          {n > 1 && <div className="pro-puntos" role="group" aria-label={tx('Solicitud {0} de {1}', actual + 1, n)}>{nuevas.slice(desde, desde + 7).map((c, k) => <button key={c.id} className={desde + k === actual ? 'sel' : ''} aria-current={desde + k === actual || undefined} aria-label={tx('Ver la solicitud {0} de {1}', desde + k + 1, n)} onClick={() => ir(desde + k)}><i /></button>)}</div>}
      </>}
    </div>
  )
}

// Eventos especiales: los que piden cotización y los ya confirmados
function EventosPro({ d, abrir }) {
  const xs = d.eventos.filter((x) => ['nueva', 'cotizada', 'confirmada'].includes(x.estado) && x.fecha >= sumarDias(hoyISO(), -7) && (x.estado === 'confirmada' || x.fecha > hoyISO())).sort((a, b) => (b.estado === 'nueva') - (a.estado === 'nueva') || a.fecha.localeCompare(b.fecha))
  if (!xs.length) return null
  return <><h2 className="pro-sub">{tx('Eventos especiales')}</h2>
    {xs.map((x) => <button key={x.id} className={`pro-evento ${x.estado === 'nueva' ? 'nuevo' : ''}`} onClick={() => abrir(x.id)}><Ico n="eventos" size={24} />
      <span><b>{tituloEvento(x)} · {fechaEvento(x.fecha, LANG)}</b><small>{x.personas} {x.personas === 1 ? tx('persona') : tx('personas')} · {x.lugar === 'domicilio' ? (x.zona || tx('A domicilio')) : tx('En tu local')}</small><small><b>{ESTADO_EVENTO[x.estado]}</b>{x.estado !== 'nueva' && ` · ${dinero(x.total_centavos)}`}</small></span><Ico n="der" /></button>)}</>
}

// P11 · Tu semana: siete días a la vista, un punto donde hay citas y solo la lista del día elegido
const Candado = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5" /><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" /></svg>

// Horas bloqueadas: misma forma que una cita, con franja amarilla y negra para distinguirlas al recorrer la lista
function TarjetaBloqueo({ b, abrir }) {
  const dentro = <>
    <span className="pro-hora">{horaDe(b.inicio)}<small>{horaDe(b.fin)}</small></span>
    <span className="pro-info"><b>{b.motivo || tx('Horas bloqueadas')}</b><small>{tx('Las clientas no ven estas horas')}</small></span>
    <span className="pro-bloqueo-marca"><i><Candado /></i>{tx('Bloqueado')}</span></>
  return abrir ? <button className="pro-bloqueo" onClick={() => abrir(b)}>{dentro}</button> : <div className="pro-bloqueo">{dentro}</div>
}

// Quitar un bloqueo. Los que reserva un evento confirmado se liberan solos si el evento se cancela
function Desbloquear({ api, b, onCerrar, onListo }) {
  const [error, setError] = useState(''), [ocupado, setOcupado] = useState(false)
  const quitar = async () => {
    setOcupado(true); setError('')
    const { error: er } = await api.from('bloqueos').delete().eq('id', b.id)
    if (er) { setOcupado(false); setError(tx('No se pudo desbloquear. Intenta de nuevo.')) } else onListo()
  }
  return (
    <Hoja titulo={b.motivo || tx('Horas bloqueadas')} onCerrar={onCerrar}>
      <div className="pro-form-hoja">
        <p className="pro-cuando">{fechaLarga(diaDe(b.inicio)).replace(/^./, (x) => x.toUpperCase())}<br />{horaDe(b.inicio)}{tx(' a ')}{horaDe(b.fin)}</p>
        <p className="nota">{b.evento_id ? tx('Este espacio es de un evento confirmado. Se desbloquea solo si el evento se cancela.') : tx('Al desbloquear este espacio, las clientas podrán reservarlo.')}</p>
        {error && <p className="error">{error}</p>}
        <div className={b.evento_id ? undefined : 'pro-responder'}><button className="boton" onClick={onCerrar}>{tx('Volver')}</button>{!b.evento_id && <button className="boton primario" disabled={ocupado} onClick={quitar}>{tx('Desbloquear')}</button>}</div>
      </div>
    </Hoja>)
}

const VISIBLES = ['solicitada', 'aceptada', 'en_curso', 'completada']
// Hacia atrás se ven también las que no se dieron; de ahí en adelante, las que siguen en pie
const seVe = (c) => VISIBLES.includes(c.estado) || c.estado === 'no_show' || c.cancelada_por === 'sistema' || (['cancelada', 'rechazada'].includes(c.estado) && diaDe(c.inicio) < hoyISO())
const ATRAS = -8   // semanas hacia atrás: los 60 días que carga la agenda
function Semana({ d, indep, salon, api, cargar, setAviso, cambiar, abrir, proxima }) {
  const hoy = hoyISO()
  const [semana, setSemana] = useState(0)
  // Cuatro semanas, o las que hagan falta para llegar a la última cita reservada
  const ultima = d.citas.filter((c) => VISIBLES.includes(c.estado)).reduce((m, c) => (c.inicio > m ? c.inicio : m), '')
  const semanas = Math.max(4, ultima ? Math.ceil((new Date(ultima) - Date.now()) / 6048e5) + 1 : 0)
  const [dia, setDia] = useState(hoy)
  const [bloquear, ponerBloquear] = useState(false), [bloqueo, ponerBloqueo] = useState(null)
  const setBloqueo = (v) => mover('hoja', () => ponerBloqueo(v), { clave: 'hoja' })
  const setBloquear = (v) => mover('hoja', () => ponerBloquear(v), { clave: 'hoja' })
  const dias = Array.from({ length: 7 }, (_, i) => sumarDias(hoy, semana * 7 + i))
  const citasDe = (x) => d.citas.filter((c) => diaDe(c.inicio) === x && seVe(c))
  const bloqueosDe = (x) => d.bloqueos.filter((b) => diaDe(b.inicio) <= x && diaDe(b.fin) >= x)
  const irSemana = (n) => { vibrar(5); setSemana(n); setDia(sumarDias(hoy, n * 7 + (n < 0 ? 6 : 0))) }
  // Si la medianoche pasa con la app abierta, el día elegido no se queda fuera de la tira
  const elegido = dias.includes(dia) ? dia : dias[0]
  const cs = citasDe(elegido)
  // Citas y horas bloqueadas en una sola lista, en el orden en que ocurren
  const delDia = [...cs, ...bloqueosDe(elegido).map((b) => ({ ...b, bloqueo: true }))].sort((a, b) => new Date(a.inicio) - new Date(b.inicio) || new Date(a.fin ?? a.inicio) - new Date(b.fin ?? b.inicio))
  const parte = (x, o) => new Date(`${x}T12:00:00-05:00`).toLocaleDateString(LOCALE, { ...o, timeZone: 'America/Panama' }).replace('.', '')
  const mayus = (x) => x.replace(/^./, (y) => y.toUpperCase())
  return (
    <div className="pro-semana">
      <div className="pro-fila"><h2>{tx('Tu semana')}</h2>{indep && <button className="boton pro-bloquear" onClick={() => setBloquear(true)}><i><Candado /></i>{tx('Bloquear')}</button>}</div>
      <div className="pro-semana-mes">
        <button aria-label={tx('Semana anterior')} disabled={semana <= ATRAS} onClick={() => irSemana(semana - 1)}>‹</button>
        <span aria-live="polite">{parte(dias[0], { day: 'numeric', month: 'short' })}{tx(' a ')}{parte(dias[6], { day: 'numeric', month: 'short' })}</span>
        <button aria-label={tx('Semana siguiente')} disabled={semana >= semanas - 1} onClick={() => irSemana(semana + 1)}>›</button>
      </div>
      <div className="pro-tira" role="group" aria-label={tx('Elige un día')}>
        {dias.map((x) => {
          const n = citasDe(x).length, bl = bloqueosDe(x).length > 0
          return <button key={x} className={x === elegido ? 'sel' : ''} aria-pressed={x === elegido} aria-label={`${fechaLarga(x)}: ${n === 0 ? tx('sin citas') : n === 1 ? tx('1 cita') : tx('{0} citas', n)}${bl ? tx(', con horas bloqueadas') : ''}`} onClick={() => { vibrar(5); setDia(x) }}>
            <span>{x === hoy ? tx('Hoy') : mayus(parte(x, { weekday: 'short' }))}</span><b>{Number(x.slice(8))}</b><i className={n ? 'con' : bl ? 'bloq' : ''} />
          </button>
        })}
      </div>
      <h3 className="pro-sub">{mayus(fechaLarga(elegido))}{cs.length > 0 && ` · ${cs.length} ${cs.length === 1 ? tx('cita') : tx('citas')}`}</h3>
      {delDia.map((x) => (x.bloqueo
        ? <TarjetaBloqueo key={`b${x.id}`} b={x} abrir={indep ? setBloqueo : null} />
        : <TarjetaCita key={x.id} c={x} abrir={abrir} vt={false}
          accion={elegido === hoy && x.id !== proxima?.id && proxima?.estado !== 'en_curso' && x.estado === 'aceptada' && !porCerrar(x) ? <Avanzar c={x} indep={indep} cambiar={cambiar} abrir={abrir} /> : null} />))}
      {!cs.length && <p className="pro-vacio">{elegido === hoy ? tx('No tienes citas hoy.') : tx('No tienes citas este día.')}</p>}
      {!indep && <p className="nota">{tx('Tu horario lo define el salón. Para cambiarlo, habla con la dueña.')}</p>}
      {bloqueo && <Desbloquear api={api} b={bloqueo} onCerrar={() => setBloqueo(null)} onListo={() => { setBloqueo(null); setAviso(tx('Espacio desbloqueado: las clientas ya pueden reservarlo')); cargar() }} />}
      {bloquear && <Bloquear api={api} salon={salon} bloqueos={d.bloqueos} citas={d.citas} dia={elegido < hoy ? hoy : elegido} onCerrar={() => setBloquear(false)} onListo={() => { setBloquear(false); setAviso(tx('Horas bloqueadas: las clientas no las ven')); cargar() }} />}
    </div>
  )
}

function Bloquear({ api, salon, bloqueos, citas, dia, onCerrar, onListo }) {
  const [f, setF] = useState({ dia, desde: '13:00', hasta: '14:00', motivo: '' })
  const [error, setError] = useState('')
  async function guardar(e) {
    e.preventDefault()
    if (f.hasta <= f.desde) { setError(tx('La hora final debe ser después de la inicial')); return }
    const de = instante(f.dia, f.desde), a = instante(f.dia, f.hasta)
    if (bloqueos.some((b) => new Date(b.inicio) <= de && new Date(b.fin) >= a)) return setError(tx('Esas horas ya están bloqueadas'))
    const choca = citas.find((c) => ['solicitada', 'aceptada', 'en_curso'].includes(c.estado) && new Date(c.inicio) < a && new Date(c.fin ?? +new Date(c.inicio) + 18e5) > de)
    if (choca) return setError(choca.estado === 'solicitada' ? tx('Tienes una solicitud a las {0}. Respóndela antes de bloquear esas horas.', horaDe(choca.inicio)) : tx('Tienes una cita a las {0}. Elige otras horas o avisa que no puedes atenderla.', horaDe(choca.inicio)))
    const { error: er } = await api.from('bloqueos').insert({ salon_id: salon.id, inicio: instante(f.dia, f.desde).toISOString(), fin: instante(f.dia, f.hasta).toISOString(), motivo: f.motivo })
    if (er) setError(tx('No se pudo bloquear')); else onListo()
  }
  return (
    <Hoja titulo={tx('Bloquear horas')} onCerrar={onCerrar}>
      <form className="pro-form-hoja" onSubmit={guardar}>
        <label>{tx('Día')}<input type="date" value={f.dia} min={hoyISO()} onChange={(e) => setF({ ...f, dia: e.target.value })} /></label>
        <div className="dos"><label>{tx('Desde')}<input type="time" value={f.desde} onChange={(e) => setF({ ...f, desde: e.target.value })} /></label><label>{tx('Hasta')}<input type="time" value={f.hasta} onChange={(e) => setF({ ...f, hasta: e.target.value })} /></label></div>
        <label>{tx('Motivo (solo lo ves tú)')}<input value={f.motivo} maxLength={200} onChange={(e) => setF({ ...f, motivo: e.target.value })} placeholder={tx('Almuerzo, trámite…')} /></label>
        {error && <p className="error">{error}</p>}
        <button className="boton primario grande">{tx('Bloquear')}</button>
      </form>
    </Hoja>
  )
}

// P12 · P13 · Mi negocio y reseñas
function Negocio({ d, indep, api, cargar, setAviso }) {
  const [periodo, ponerPeriodo] = useState(30)
  const setPeriodo = (n) => { vibrar(5); ponerPeriodo(n) }
  const desde = sumarDias(hoyISO(), -periodo)
  const en = d.citas.filter((c) => diaDe(c.inicio) >= desde && diaDe(c.inicio) <= hoyISO())
  const atendidas = en.filter((c) => c.estado === 'completada')
  const respondidas = en.filter((c) => ['aceptada', 'en_curso', 'completada', 'no_show', 'rechazada'].includes(c.estado) || (c.estado === 'cancelada'))
  const aceptacion = respondidas.length ? Math.round((respondidas.filter((c) => c.estado !== 'rechazada').length / respondidas.length) * 100) : null
  // «Hoy» cuenta lo cobrado hoy, aunque la cita fuera de otro día
  const ingresos = (periodo ? atendidas : d.citas.filter((c) => c.pagada && c.pagada_en && diaDe(c.pagada_en) === hoyISO())).reduce((n, c) => n + (c.precio_centavos ?? 0), 0)
  const conteo = {}
  atendidas.forEach((c) => { const k = nombresCita(c); conteo[k] = (conteo[k] ?? 0) + 1 })
  const top = Object.entries(conteo).sort((a, b) => b[1] - a[1])[0]
  const prom = d.resenas.length ? d.resenas.reduce((a, r) => a + r.estrellas, 0) / d.resenas.length : null
  return (
    <section>
      <Deslizante className="pro-periodo">{[[0, tx('Hoy')], [7, tx('Semana')], [30, tx('Mes')], [365, tx('Año')]].map(([n, txt]) => <button key={n} className={periodo === n ? 'sel' : ''} aria-pressed={periodo === n} onClick={() => setPeriodo(n)}>{txt}</button>)}</Deslizante>
      <div className="pro-kpis dos-col">
        {indep && <div><b><Cifra centavos={ingresos} formato={dinero} /></b><span>{periodo ? tx('ingresos') : tx('cobrado hoy')}</span></div>}
        <div><b>{atendidas.length}</b><span>{atendidas.length === 1 ? tx('servicio completado') : tx('servicios completados')}</span></div>
        <div><b>{prom ? prom.toFixed(1) : '—'}</b><span>{tx('calificación (')}{d.resenas.length})</span></div>
        {indep && <div><b>{aceptacion == null ? '—' : `${aceptacion}%`}</b><span>{tx('aceptación')}</span></div>}
      </div>
      {top && <p className="nota">{tx('Lo más pedido: ')}<b>{top[0]}</b> ({top[1]})</p>}
      <h2 className="pro-sub">{tx('Reseñas')}</h2>
      <ResumenTemas resenas={d.resenas} />
      {d.resenas.map((r) => <Resena key={r.id} r={r} indep={indep} api={api} cargar={cargar} setAviso={setAviso} />)}
      {!d.resenas.length && <p className="pro-vacio">{tx('Aún no tienes reseñas.')}</p>}
    </section>
  )
}

function Resena({ r, indep, api, cargar, setAviso }) {
  const [reportada, setReportada] = useState(false)
  async function reportar() {
    if (!window.confirm(tx('¿Reportar esta reseña? For Her la revisa. Una mala calificación por sí sola no es motivo para quitarla.'))) return
    const { error } = await api.from('reportes').insert({ tipo: 'resena', cita_id: r.cita_id, detalle: 'El negocio pide revisar esta reseña.' })
    if (error) setAviso(tx('No se pudo reportar')); else { setReportada(true); setAviso(tx('Reseña reportada. Te respondemos por correo.')) }
  }
  const [txt, setTxt] = useState('')
  async function responder() {
    const { error } = await api.from('resenas').update({ respuesta_salon: txt.trim() }).eq('id', r.id)
    if (error) setAviso(tx('No se pudo responder')); else { setAviso(tx('Respuesta publicada')); cargar() }
  }
  return (
    <div className="pro-resena">
      <div className="pro-fila"><b>{r.autora_nombre || tx('Clienta')}</b><Estrellas v={r.estrellas} /></div>
      <ChipsTema etiquetas={r.etiquetas} />
      {r.comentario && <p>{r.comentario}</p>}
      {r.respuesta_salon ? <p className="pro-respuesta">{tx('Respuesta: ')}{r.respuesta_salon}</p>
        : indep ? <div className="pro-responder"><input value={txt} maxLength={800} onChange={(e) => setTxt(e.target.value)} placeholder={tx('Agradece o responde…')} /><button className="boton" disabled={!txt.trim()} onClick={responder}>{tx('Responder')}</button></div>
          : <small className="nota">{tx('Responde el salón.')}</small>}
      {indep && !reportada && <button type="button" className="cal-comentar" onClick={reportar}>{tx('Reportar esta reseña')}</button>}
    </div>
  )
}

// P16 · P17 · Perfil
function Perfil(p) {
  const { api, sesion, modo, salon, onSalir, onCambio, setAviso } = p
  const [agregar, ponerAgregar] = useState(false)
  const setAgregar = (v) => mover(v ? 'adelante' : 'atras', () => ponerAgregar(v), { scroll: 0 })
  async function salirDelSalon() {
    if (!window.confirm(tx('¿Dejar de ver la agenda de {0}? Tu cuenta sigue existiendo.', salon.nombre))) return
    const { error } = await api.from('vinculos_pro').delete().eq('equipo_id', modo.equipo_id)
    if (error) setAviso(tx('No se pudo desvincular')); else { localStorage.removeItem('fh-pro-modo'); onCambio() }
  }
  if (agregar) return <ComoTrabajas api={api} sesion={sesion} onListo={() => { setAgregar(false); onCambio() }} onSalir={onSalir} onVolver={() => setAgregar(false)} conPerfil={p.modos.some((m) => m.tipo === 'independiente')} />
  return <Cuenta {...p} foto={p.d.foto} onAgregar={() => setAgregar(true)} onDesvincular={salirDelSalon} />
}

// P8 · P9 · P10 · Detalle, cita en curso, terminar y cobrar
function NoPuedo({ cita: c, cambiar, onVolver, onListo }) {
  // La misma pantalla rechaza una solicitud o cancela una cita ya aceptada; siempre con motivo
  const [rechazo] = useState(c?.estado === 'solicitada')
  const [motivo, setMotivo] = useState(rechazo ? '' : 'imprevisto')
  const [ocupado, setOcupado] = useState(false)
  if (!c) return null
  const manual = c.origen === 'manual', quien = c.clienta_nombre || tx('la clienta')
  async function guardar(cambios, ok) { setOcupado(true); const bien = await cambiar(c, cambios, ok); setOcupado(false); if (bien) onListo() }
  return (
    <Hoja titulo={rechazo ? tx('¿Por qué la rechazas?') : tx('¿No puedes atender esta cita?')} onCerrar={onVolver}>
      <div className="pro-detalle">
        <p><b>{nombresCita(c)}</b> · {c.clienta_nombre || tx('Clienta')}<br />{fechaLarga(diaDe(c.inicio))} · {horaDe(c.inicio)}</p>
        <fieldset className="pro-motivos"><legend>{tx('Motivo')}</legend>
          {(rechazo ? motivosRechazo(c) : [['imprevisto', tx('Tuve un imprevisto')], ['no_llego', tx('No llego a tiempo')], ['agenda', tx('Error en mi agenda')]]).map(([k, x]) => <label key={k} className={motivo === k ? 'sel' : ''}><input type="radio" name="motivo" checked={motivo === k} onChange={() => setMotivo(k)} />{x}</label>)}
        </fieldset>
        <p className="nota">{manual ? tx('Esta cita la agregaste tú, así que avísale directamente a {0}.', quien) : rechazo ? tx('{0} verá este motivo y podrá elegir otra opción.', quien) : tx('Le avisaremos a {0} con este motivo y podrá elegir otra opción.', quien)}{tx(' El horario queda libre')}{rechazo ? '.' : tx(': si no vas a atender más hoy, apaga tu disponibilidad.')}</p>
        {rechazo ? <button className="boton primario grande" disabled={ocupado || !motivo} onClick={() => guardar({ estado: 'rechazada', motivo_cancelacion: motivo }, tx('Solicitud rechazada; el horario queda libre'))}>{tx('Rechazar la solicitud')}</button>
          : <button className="boton primario grande" disabled={ocupado} onClick={() => guardar({ estado: 'cancelada', motivo_cancelacion: motivo }, manual ? tx('Cita cancelada') : tx('Cita cancelada. Le avisamos a la clienta.'))}>{tx('Cancelar la cita')}</button>}
        <button className="boton grande" disabled={ocupado} onClick={onVolver}>{rechazo ? tx('Volver sin rechazar') : tx('Conservar la cita')}</button>
        {new Date(c.inicio) < new Date() && <button className="boton texto" disabled={ocupado} onClick={() => guardar({ estado: 'no_show' }, tx('Registrado: la clienta no llegó'))}>{tx('La clienta no llegó')}</button>}
      </div>
    </Hoja>
  )
}

// Iniciarla antes de su hora: una sola pregunta. El espacio anterior se libera solo
function Adelantar({ c, citas, cambiar, onVolver, onListo }) {
  const [ocupado, setOcupado] = useState(false)
  if (!c) return null
  async function si() { setOcupado(true); const bien = await cambiar(c, { estado: 'en_curso' }, tx('Cita iniciada'), true); setOcupado(false); if (bien) onListo() }
  return (
    <Hoja titulo={tx('¿La atiendes ahora?')} onCerrar={onVolver}>
      <div className="pro-detalle"><p>{nombresCita(c)} · {c.clienta_nombre || tx('Clienta')}</p><PreguntaAdelantar {...{ c, ocupado }} cruce={seCruza(c, citas)} clase="pro-responder" onSi={si} onNo={onVolver} /></div>
    </Hoja>
  )
}

function DetalleCita({ c, indep, salon, cambiar, onCerrar, noPuedo, d, finaliza, api, cargar, setAviso }) {
  // Los medios que ella acepta, más el que pidió la clienta si ya no estuviera en la lista. Sale marcado el que la clienta eligió
  const cobrando = indep && !!c && ((c.estado === 'en_curso' && finaliza) || (c.estado === 'completada' && !c.pagada))
  const pedido = c?.metodo_pago ?? c?.metodo_preferido, acepta = mediosDe(salon)
  const medios = !pedido || acepta.includes(pedido) ? acepta : [...acepta, pedido]
  const [metodo, setMetodo] = useState(pedido ?? medios[0])
  const [corrige, setCorrige] = useState(false)   // pago ya registrado: cambiar el medio o quitarlo
  const [reportando, setReportando] = useState(false)
  const conCuenta = !!c?.clienta_id && c.origen !== 'manual', celular = useCelular(api, c)
  if (!c) return null
  const sinCerrar = c.estado === 'aceptada' && porCerrar(c)
  const verDireccion = indep ? c.estado !== 'solicitada' : true
  async function terminar() {
    const cambios = c.estado === 'en_curso' ? { estado: 'completada', pagada: true, metodo_pago: metodo } : { pagada: true, metodo_pago: metodo }
    if (await cambiar(c, cambios, tx('Cobro registrado: {0} · {1}', dinero(c.precio_centavos), METODOS[metodo]))) onCerrar()
  }
  if (reportando) return <Hoja titulo={tx('Reportar un problema')} onCerrar={() => setReportando(false)}><div className="pro-detalle"><p>{c.clienta_nombre || tx('Clienta')} · {fechaLarga(diaDe(c.inicio))} · {horaDe(c.inicio)}</p><FormReporte api={api} cita={c} onVolver={() => setReportando(false)} onListo={(x) => { setAviso(x); onCerrar() }} /></div></Hoja>
  return (
    <Hoja titulo={nombresCita(c)} vt={`cita-${c.id}|titulo`} onCerrar={onCerrar}>
      <div className="pro-detalle">
        <div className="pro-datos-cita">
          <div>
            <EstadoPro e={c.estado} c={c} />
            <p><b>{fechaLarga(diaDe(c.inicio))}</b> · {horaDe(c.inicio)}{c.fin ? `${tx(' a ')}${horaDe(c.fin)}` : ''}</p>
            {antesDe(c, d) && <p className="pro-antes">{antesDe(c, d)}</p>}
            <p>{c.clienta_nombre || tx('Clienta')}{celular && ` · ${celular}`}{c.modalidad !== 'domicilio' && ` · ${tx('En salón')}`}</p>
            {c.modalidad === 'domicilio' && <p>{verDireccion ? (c.direccion_servicio || tx('Dirección por confirmar')) : tx('{0} · verás la dirección exacta al aceptar.', c.direccion_servicio || tx('A domicilio'))}</p>}
          </div>
          <ContactoClienta {...{ celular }} />
        </div>
        {['solicitada', 'aceptada'].includes(c.estado) && !sinCerrar && noAlcanza(d.traslados.get(c.id)) && <p className="pro-antes">{noAlcanza(d.traslados.get(c.id))}</p>}
        {c.nota && <p className="nota"><b>{tx('Detalles de la clienta')}:</b> {c.nota}</p>}
        {/* Al cobrar, el total va grande junto al botón: aquí solo queda el descuento, si hubo */}
        {(indep || c.precio_centavos != null) && (!cobrando || c.descuento_centavos > 0) && (
          <div className="pro-total-det">
            {c.descuento_centavos > 0 && <span>{tx('Subtotal ')}{dinero(c.subtotal_centavos)}{tx(' · descuento −')}{dinero(c.descuento_centavos)}{c.codigo_promocion ? ` (${c.codigo_promocion})` : ''}</span>}
            {!cobrando && <b>{tx('Total ')}{dinero(c.precio_centavos)}</b>}
          </div>
        )}
        {!c.pagada && c.metodo_preferido && !cobrando && ['solicitada', 'aceptada', 'en_curso'].includes(c.estado) && <p>{tx('Prefiere pagar con ')}<b>{METODOS[c.metodo_preferido]}</b></p>}
        {indep && c.estado === 'solicitada' && (
          <div className="pro-responder">
            <button className="boton" onClick={() => noPuedo(c.id)}>{tx('Rechazar')}</button>
            <button className="boton primario" onClick={async () => { if (await cambiar(c, { estado: 'aceptada' }, tx('Cita confirmada'))) onCerrar() }}>{tx('Aceptar')}</button>
          </div>
        )}
        {c.cancelada_por === 'sistema' && <p className="nota">{c.motivo_cancelacion === 'sin_respuesta' ? tx('Pasó la hora sin que respondieras y la cita se canceló sola.') : tx('Pasaron 24 horas sin cerrarla y se canceló sola.')}</p>}
        {sinCerrar && <><p className="nota">{tx('Ya pasó su hora. ¿Qué ocurrió? A las 24 horas se cancela sola.')}</p><CerrarCita {...{ c, indep, cambiar }} onListo={onCerrar} /></>}
        {c.estado === 'aceptada' && <button className={sinCerrar ? 'boton texto' : esTemprano(c) ? 'boton grande' : 'boton primario grande'} disabled={d.citas.some((x) => x.estado === 'en_curso' && x.id !== c.id)} onClick={async () => { if (await cambiar(c, { estado: 'en_curso' }, tx('Cita iniciada'))) onCerrar() }}>{tx('Iniciar servicio')}</button>}
        {c.estado === 'aceptada' && d.citas.some((x) => x.estado === 'en_curso' && x.id !== c.id) && <p className="nota">{tx('Primero termina la cita en curso.')}</p>}
        {/* Una sola fila, debajo de lo principal. En curso ya llegó: la ruta y el calendario solo sirven antes de empezar */}
        {verDireccion && c.estado === 'aceptada' && !sinCerrar && <div className="pro-acciones"><Ruta {...{ c, salon }} className="boton" /><AlCalendario {...{ c, salon }} /></div>}
        {indep && c.estado === 'aceptada' && !sinCerrar && <button className="boton texto" onClick={() => noPuedo(c.id)}>{tx('No puedo atender')}</button>}
        {cobrando && (
          <div className="pro-cobro">
            <b>{c.estado === 'en_curso' ? tx('Finalizar servicio') : tx('Registrar cobro')}</b>
            <span>{tx('¿Cómo te pagó?')}{c.metodo_preferido && !c.pagada && <small>{tx(' Prefería ')}{METODOS[c.metodo_preferido] === 'Yappy' ? tx('Yappy') : METODOS[c.metodo_preferido].toLowerCase()}.</small>}</span>
            <BotonesPago medios={medios} nombres={METODOS} valor={metodo} elegir={(k) => { vibrar(5); setMetodo(k) }} titulo={tx('¿Cómo te pagó?')} />
            {/* El total mide lo mismo que el botón: «Total» al ras de arriba y la cifra al ras de abajo */}
            <div className="pro-cierre">
              <p className={`pro-cierre-total l${Math.min(7, dinero(c.precio_centavos).length)}`}><span>{tx('Total')}</span><strong>{dinero(c.precio_centavos)}</strong></p>
              <button className="boton primario grande pro-cobrar" aria-label={tx('Cobrar {0}', dinero(c.precio_centavos))} onClick={terminar}><span>{tx('Cobrar')}</span></button>
            </div>
          </div>
        )}
        {c.estado === 'en_curso' && !cobrando && <p className="nota">{tx('Cuando termines, toca «Finalizar servicio» en Inicio.')}</p>}
        {c.pagada && !corrige && <p className="nota">{tx('Pagada · ')}{METODOS[c.metodo_pago] ?? ''}{indep && ['aceptada', 'en_curso', 'completada'].includes(c.estado) && <button className="boton texto editar-pago" onClick={() => setCorrige(true)}>{tx('Editar pago')}</button>}</p>}
        {c.pagada && corrige && (
          <div className="pro-cobro">
            <b>{tx('Editar pago')}</b>
            <BotonesPago medios={medios} nombres={METODOS} valor={metodo} elegir={(k) => { vibrar(5); setMetodo(k) }} titulo={tx('¿Cómo te pagó?')} />
            <button className="boton primario grande" disabled={metodo === c.metodo_pago} onClick={async () => { if (await cambiar(c, { metodo_pago: metodo }, tx('Pago actualizado'))) onCerrar() }}>{tx('Guardar')}</button>
            <button className="boton texto" onClick={async () => { if (await cambiar(c, { pagada: false, metodo_pago: null }, tx('Pago quitado: la cita queda pendiente de pago'))) onCerrar() }}>{tx('Quitar pago')}</button>
          </div>
        )}
        {/* Hechos, no opiniones: una nota para atenderla mejor y, si pasó algo grave, el reporte a For Her */}
        {indep && conCuenta && !cobrando && c.estado !== 'solicitada' && <NotaServicio key={c.clienta_id} api={api} salonId={salon.id} clientaId={c.clienta_id} nota={d.notas?.find((x) => x.clienta_id === c.clienta_id)?.nota} onGuardada={(x, bien) => { setAviso(x); if (bien) cargar() }} />}
        {conCuenta && !finaliza && ['aceptada', 'en_curso', 'completada', 'no_show'].includes(c.estado) && <BotonReportar onClick={() => setReportando(true)} />}
      </div>
    </Hoja>
  )
}
