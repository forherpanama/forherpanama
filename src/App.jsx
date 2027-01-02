import { Letras } from './Letras.jsx'
import './listaservicios.css'
import { EstadoCita } from './EstadoCita.jsx'
import { ComoLlegar } from './ComoLlegar.jsx'
import { AgregarCalendario } from './AgregarCalendario.jsx'
import { eventoDeCita } from './calendario.js'
import { citasAlDia, entregarAvisos } from './avisosCliente.js'
import { porCerrar, vencida } from './citaVencida.js'
import { ComentarioOpcional, EstrellasTocar, PedirRevision } from './Calificacion.jsx'
import { buscarNegocios, buscarPorNombre, repartir, modoDe, ofreceEn } from './buscar.js'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Carrusel, FotoPerfil, useGaleria } from './Fotos.jsx'
import { BotonCuenta, CabezaMarca, CuentaCtx, MiFoto, useFotoPropia } from './Cabeza.jsx'
import { Mariposa, MariposaCabeza } from './Marca.jsx'
import { IconoSalon, IconoDomicilio, IconoZona } from './IconosInicio.jsx'
import { IDIOMAS, makeT, servicioNombre } from './i18n.js'
import { listaIdiomas } from './Idiomas.jsx'
import { anchoTexto } from './anchotexto.js'
import { BandejaClienta, tituloCampana, useAvisosClienta } from './AvisosClienta.jsx'
import { Filtrar } from './Filtrar.jsx'
import { BotonReservar, GuiaReservar, Previa, useReservar, verAbierta } from './TarjetaNegocio.jsx'
import Frase from './Frase.jsx'
import { NOTA_MAX, notaDe, textoDetalles } from './detalles.js'
import { ChipsTema, TEMAS, prefijo } from './temas.jsx'
import { LineaFicha, ResumenResenas, Certificacion, InfoFicha, textoFicha } from './FichaPerfil.jsx'
import { backend, backendDisponible, errorSesion, avisarConfirmacion, avisarCancelacion, avisarSolicitud } from './backend.js'
import { useCuentaAlDia } from './cuentaAlDia.js'
import { registrar } from './claveSegura.js'
import { PANAMA_CENTRO, distanciaKm, dinero, precioServ, fechaHora, fechaLarga, cuandoCorto, partesDia, mesDe, instantePanama, hoyPanamaISO, horasLibres, promedio, hora12 } from './util.js'
import { enPanama } from './zonas.js'
import Mapa, { MapaPunto, direccionDelPunto, mapaDisponible } from './Mapa.jsx'
import ElegirHora from './ElegirHora.jsx'
import { useAtras, useCapa } from './atras.js'
import { mover, vibrar, enfocar, BIENVENIDA_MS, Dock, Deslizante, Cifra, Esqueleto, Asa, Celebracion } from './movimiento.jsx'
import { PedirEvento, ListaEventos, DetalleEvento, BarrasEventos, useEventos, eventoVivo } from './Eventos.jsx'
import { IconoPago } from './MedioPago.jsx'
import CampoCelular from './CampoCelular.jsx'
import { BotonesContacto } from './BotonesContacto.jsx'
import { PUBLICO, contactos, conContacto, direccionCompleta, direccionClara, barrioYCasa, celularValido, formatoCelular, linkYappyValido, mediosDe } from './negocio.js'
import './eventos.css'
import { PuertaLegal, recordarAceptacion } from './PuertaLegal.jsx'
import { ruta } from './legal.js'
import { ConfirmaCorreo, TEXTO_CONFIRMA } from './alta/Alta.jsx'
import { destinoCorreo } from './CorreoConfirmado.jsx'
import Promociones, { MisCupones } from './Promos.jsx'
import SeguridadCuenta, { PasoDos } from './SeguridadCuenta.jsx'
import { EntrarPasskey, OfrecerPasskey } from './passkeys.jsx'
import { OtrasEntradas, vuelveDeSocial } from './social.jsx'
import { useRefrescar } from './barraSuperior.js'
import { MisDatos, MisDirecciones, Favoritos, MisResenas, Avisos, Privacidad, Ayuda, BotonFavorito } from './PerfilSecciones.jsx'
import { cadaTanto } from './cadaTanto.js'

const ZONAS = ['cabello', 'rostro', 'manos_pies', 'cuerpo']
// Citas por las que ya se preguntó «Califica tu experiencia» en este teléfono: no se insiste
const PEDIDAS = 'fh_calif_'
const leerPedidas = (uid) => { try { return JSON.parse(localStorage.getItem(PEDIDAS + uid)) ?? [] } catch { return [] } }
const guardarPedidas = (uid, xs) => { try { localStorage.setItem(PEDIDAS + uid, JSON.stringify(xs.slice(-60))) } catch { /* sin almacenamiento */ } }

/* ---------------------------------------------------------------- iconos */
export { Mariposa }

const ICONOS = {
  cabello: 'M12 3c-4.4 0-7 3.2-7 7.5V20h3v-8.5c0-2.2 1.8-4 4-4s4 1.8 4 4V20h3v-9.5C19 6.2 16.4 3 12 3zM9 11.5c1.2-.3 2.4-1.2 3-2.5',
  rostro: 'M5.5 11a6.5 8 0 1 0 13 0a6.5 8 0 1 0-13 0M9.5 9.5h.01M14.5 9.5h.01M9.5 14c1.5 1.2 3.5 1.2 5 0',
  manos_pies: 'M8 13V6.5a1.5 1.5 0 0 1 3 0V11M11 11V4.5a1.5 1.5 0 0 1 3 0V11M14 11V6.5a1.5 1.5 0 0 1 3 0V15a5 5 0 0 1-5 5h-1c-2 0-3.4-1-4.6-2.6L4.6 13.6a1.5 1.5 0 0 1 2.2-2L8 13',
  cuerpo: 'M9.8 4.5a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0-4.4 0M9.5 9h5l2.5 7h-3.5v5M10 21v-5H6.5L9 9',
  lupa: 'M4 11a7 7 0 1 0 14 0a7 7 0 1 0-14 0M20 20l-3.5-3.5',
  check: 'M5 12l5 5 9-10',
  inicio: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  citas: 'M4 5h16v16H4zM4 9h16M8 3v4M16 3v4',
  promos: 'M20 12l-8 8-9-9V3h8zM7 7h.01',
  perfil: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  salon: 'M4 21V9l8-5 8 5v12M9 21v-6h6v6',
  casa: 'M3 11l9-8 9 8M6 9v11h12V9M10 20v-5h4v5',
  ocasion: 'M12 3l2.5 5 5.5.8-4 3.9 1 5.5-5-2.6-5 2.6 1-5.5-4-3.9 5.5-.8z',
  atras: 'M15 6l-6 6 6 6',
  celular: 'M8 2h8a2 2 0 012 2v16a2 2 0 01-2 2H8a2 2 0 01-2-2V4a2 2 0 012-2zM11 18.5h2',
  ubicacion: 'M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11zM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  flecha: 'M9 6l6 6-6 6',
  candado: 'M6 11h12v10H6zM8 11V8a4 4 0 0 1 8 0v3', escudo: 'M12 3l7 2.8v5.4c0 4.6-2.9 8-7 9.8-4.1-1.8-7-5.2-7-9.8V5.8zM9 12l2.2 2.2L15.2 10',
  globo: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3',
  micro: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M9 21h6',
  campana: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4',
  ayuda: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17h.01',
  mapa: 'M9 4L3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14',
  estrella: 'M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z',
}
function Icono({ n, size = 24, fill = 'none' }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill={fill} stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONOS[n]} /></svg>
  )
}

function Estrellas({ valor, size = 16 }) {
  return (
    <span className="estrellas" aria-label={`${valor?.toFixed?.(1) ?? valor} / 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={i <= Math.round(valor) ? 'on' : ''}><Icono n="estrella" size={size} fill="currentColor" /></span>
      ))}
    </span>
  )
}

function Cabecera({ titulo, onVolver, derecha, sinLogo }) {
  return (
    <header className="cabecera">
      {onVolver ? <button className="icon-btn" onClick={onVolver} aria-label="Volver"><Icono n="atras" /></button> : (!sinLogo && null)}
      <h1 data-vt="cabecera|titulo">{titulo}</h1>
      <div className="cabecera-der">{derecha}</div>
    </header>
  )
}

/* ---------------------------------------------------------------- app */
// El correo de cita confirmada abre la app en Mis citas (/?citas)
const DESDE_CORREO = new URLSearchParams(window.location.search).has('citas')

export default function App() {
  const [lang, setLang] = useState(() => localStorage.getItem('fh_lang') || '')
  const t = useMemo(() => makeT(lang || 'es'), [lang])
  const [splash, setSplash] = useState(true)
  const [sesion, setSesion] = useState(undefined) // undefined: comprobando
  const [pantalla, setPantalla] = useState(() => (DESDE_CORREO ? 'app' : vuelveDeSocial() ? 'hola' : 'bienvenida'))
  const [tab, setTab] = useState(DESDE_CORREO ? 'citas' : 'inicio')
  const [modalidad, setModalidad] = useState(() => localStorage.getItem('fh_modalidad') || '')
  const [elegidos, setElegidos] = useState([]) // servicios elegidos en las hojas de zona
  const [verRes, setVerRes] = useState(false)
  const [rebook, setRebook] = useState(null) // { pro, reprogramar }
  const [codigo, setCodigo] = useState('') // código de promoción pendiente de aplicar al reservar
  const [seccionPerfil, setSeccionPerfil] = useState(null)
  const verCupones = seccionPerfil === 'cupones'
  const setVerCupones = (v) => setSeccionPerfil(v ? 'cupones' : null)
  const [salonId, setSalonId] = useState(null)
  const [ubic, setUbic] = useState({ ...PANAMA_CENTRO, aprox: true })
  const [datos, setDatos] = useState({ salones: [], servicios: [], catalogo: [], precios: [], equipo: [], resenas: [], cargado: false })
  const [aviso, setAviso] = useState('')
  const [verZonas, setVerZonas] = useState(false) // true: inicio por zonas (I3A/I3B)
  const [nuevaCita, setNuevaCita] = useState(false) // true: «Agendar nueva cita» abre salón / domicilio / ocasiones aunque haya citas activas
  const [citasActivas, setCitasActivas] = useState([])
  // Horas en las que ya tiene una cita: nadie está en dos lugares a la vez. Las que una dueña anota en su agenda no son suyas
  const misHoras = useMemo(() => citasActivas.filter((c) => c.origen !== 'manual'), [citasActivas])
  const [legalOk, setLegalOk] = useState(null) // cuenta que ya aceptó los términos vigentes
  const [cotizando, setCotizando] = useState(false) // pedir cotizaciones para un evento
  const [eventoId, setEventoId] = useState(null) // evento abierto en Mis citas
  const [pestanaCitas, setPestanaCitas] = useState('proximas')
  const abrirMicro = useRef(false) // se entró tocando «Dilo»: el micrófono se abre solo
  const [frase, setFrase] = useState(false) // «Dilo en una frase» abierta
  const fraseMem = useRef(null) // lo que ya escribió y encontró, para volver tal cual desde un perfil
  const [reparto, setReparto] = useState(null) // { para, luego }: servicios que van en otra cita; vale solo mientras no cambie lo elegido
  const [detalles, setDetalles] = useState({}) // detalles del servicio que dijo en «Dilo»
  const [pedido, setPedido] = useState(null) // { fecha, hora, agenda }: hora elegida en «Dilo en una frase»
  const [vuelta, setVuelta] = useState(0) // cambia en cada toque de la barra: la sección abre desde cero
  const dictar = useRef(null) // «Dilo» de la barra: dentro de la búsqueda enciende o apaga el micrófono
  const [oyendo, setOyendo] = useState(false)
  const [diloInicio, setDiloInicio] = useState(false) // primera pantalla de «Dilo»: ya tiene su micrófono grande y la barra quita el suyo
  const [pista, setPista] = useState(() => !localStorage.getItem('fh_dilo'))
  const sinTerminar = useRef(false)
  // El aviso de «Dilo» sale una sola vez, cuando ya está en la app, y se quita solo
  const enApp = !splash && (!!sesion || pantalla === 'app')
  useEffect(() => {
    if (!pista || !enApp) return
    const id = setTimeout(() => { setPista(false); try { localStorage.setItem('fh_dilo', '1') } catch { /* sin almacenamiento */ } }, 9000)
    return () => clearTimeout(id)
  }, [pista, enApp])
  const [salirA, setSalirA] = useState(null) // pestaña a la que quería ir con una cita sin confirmar
  const altura = useRef(0) // scroll de la lista antes de abrir un salón
  // La app decide dónde queda la pantalla al volver; si no, el navegador la sube al corregir el historial (atras.js)
  useEffect(() => { history.scrollRestoration = 'manual' }, [])
  const marcado = useRef(null) // último negocio que tocó en los resultados: sigue marcado al volver de su perfil
  useEffect(() => { if (!verRes) marcado.current = null }, [verRes])
  // «Atrás» del teléfono: cuántas pantallas la separan de la principal
  const [pasoSalon, setPasoSalon] = useState(0), atrasSalon = useRef(null), regresar = useRef(null)
  const enInicio = tab === 'inicio' ? (frase || (verZonas && !verRes) || (nuevaCita && !verRes) ? 1 : verRes ? 2 : 0) + (cotizando ? 1 : 0) : 1 + ((tab === 'citas' && eventoId) || (tab === 'perfil' && seccionPerfil) ? 1 : 0)
  const fuera = !sesion && pantalla !== 'app'
  useAtras(splash || !lang || sesion === undefined || pantalla === 'hola' ? 0 : fuera ? (['login', 'registro'].includes(pantalla) ? 1 : 0) : enInicio + (salonId ? 1 + pasoSalon : 0), regresar)

  const api = backend(lang || 'es')
  const [fotoPropia, guardarFoto] = useFotoPropia(api, sesion?.user?.id)

  useEffect(() => { if (lang) { localStorage.setItem('fh_lang', lang); document.documentElement.lang = lang } }, [lang])
  // Ya dijo si es en salón o a domicilio: de ahí en adelante no se le vuelve a preguntar
  const [modoElegido, setModoElegido] = useState(false)
  const [desdeFrase, setDesdeFrase] = useState(false) // los resultados se abrieron desde «Dilo»: la flecha regresa a su frase
  useEffect(() => { if (modalidad) localStorage.setItem('fh_modalidad', modalidad) }, [modalidad])

  const cargarSesion = useCallback(async () => {
    if (!api) { setSesion(null); return }
    const { data } = await api.auth.getSession().catch(() => ({ data: null }))
    setSesion(data?.session ?? null)
  }, [api])
  useEffect(() => { cargarSesion() }, [cargarSesion])
  const [cerrada, setCerrada] = useState(false) // la sesión terminó fuera de esta pestaña: se pide entrar y se explica
  const sesionCerrada = () => { setSesion(null); setBandeja(false); setCerrada(true); setPantalla('login') }
  const cerrarSesion = useCuentaAlDia(api, sesion, (nueva) => {
    if (!nueva) { sesionCerrada(); return }
    setBandeja(false); setSalonId(null); setRebook(null); setEventoId(null); setTab('inicio'); setSesion(nueva); setAviso(t('otra_cuenta').replace('{c}', nueva.user.email))
  })
  // La bienvenida dura casi 2 s y espera a saber si hay sesión: la mariposa viaja hasta la primera pantalla
  const inicio = useRef(performance.now())
  const sesionLista = sesion !== undefined
  useEffect(() => {
    if (!sesionLista) return
    const id = setTimeout(() => mover('splash', () => setSplash(false), { clave: 'marca' }), Math.max(0, BIENVENIDA_MS - (performance.now() - inicio.current)))
    return () => clearTimeout(id)
  }, [sesionLista])

  const contacto = useRef(new Map())
  const cargarDatos = useCallback(async () => {
    if (!api) { setDatos((d) => ({ ...d, cargado: true })); return }
    const [s, sv, p, e, r, fo] = await Promise.all([
      api.from('salones').select(PUBLICO),
      api.from('servicios').select('*').order('orden'),
      api.from('servicios_salon').select('*').eq('activo', true).eq('revision', 'aprobado'),
      api.from('equipo').select('*').eq('activo', true),
      api.from('resenas').select('id, salon_id, estrellas, etiquetas, comentario, autora_nombre, respuesta_salon, created_at, cita_id'),
      api.from('fotos_salon').select('salon_id, archivo').eq('uso', 'perfil'),
    ])
    const perfil = Object.fromEntries((fo.data ?? []).map((f) => [f.salon_id, f.archivo]))
    const ofrecidos = new Set((p.data ?? []).map((x) => x.servicio_clave))
    setDatos({
      // Para elegir solo salen los servicios que algún negocio tiene prendidos; «servicios» los trae todos, para las citas que ya existen
      catalogo: (sv.data ?? []).filter((x) => p.error || ofrecidos.has(x.clave)),
      salones: conContacto((s.data ?? []).map((x) => ({ ...x, foto: perfil[x.id] })), contacto.current), servicios: sv.data ?? [], precios: p.data ?? [], equipo: e.data ?? [], resenas: r.data ?? [],
      cargado: true, error: s.error || sv.error,
    })
  }, [api])
  useEffect(() => { cargarDatos() }, [cargarDatos])

  const cargarCitasActivas = useCallback(async () => {
    if (!api || !sesion) { setCitasActivas([]); return }
    const { data } = await api.from('citas').select('*').eq('clienta_id', sesion.user.id).eq('origen', 'app')
      .in('estado', ['solicitada', 'aceptada', 'en_curso']).order('inicio', { ascending: true })
    // La dirección exacta la guarda la base aparte: aquí la ve solo su dueña, la clienta
    const suyas = await conDireccion(api, citasAlDia(api, data ?? []).filter((c) => ['solicitada', 'aceptada', 'en_curso'].includes(c.estado) && !porCerrar(c)))
    setCitasActivas(suyas)
    contacto.current = await contactos(api)
    if (contacto.current.size) setDatos((d) => ({ ...d, salones: conContacto(d.salones, contacto.current) }))
  }, [api, sesion])
  useEffect(() => { cargarCitasActivas() }, [cargarCitasActivas])
  useEffect(() => { if (tab === 'inicio') cargarCitasActivas() }, [tab, cargarCitasActivas])

  // Un negocio rechazó o canceló: la clienta lo ve en la app con un número sobre «Citas» hasta que entra a verlo
  const [novedades, setNovedades] = useState([])
  const verNovedades = useCallback(async () => {
    if (!api || !sesion) { setNovedades([]); return }
    const { data } = await api.from('citas').select('id, estado, cancelada_por').eq('clienta_id', sesion.user.id).eq('origen', 'app').in('estado', ['rechazada', 'cancelada']).gt('inicio', new Date().toISOString())
    const vistas = leerVistas(sesion.user.id), nuevas = (data ?? []).filter((c) => c.estado === 'rechazada' || c.cancelada_por === 'negocio').map((c) => c.id).filter((id) => !vistas.includes(id))
    setNovedades((antes) => (antes.join() === nuevas.join() ? antes : nuevas))
  }, [api, sesion])
  useEffect(() => { verNovedades(); const id = setInterval(() => { if (!document.hidden) verNovedades() }, 45000); return () => clearInterval(id) }, [verNovedades])
  useRefrescar(verNovedades)
  const [bandeja, setBandeja] = useState(false)
  const avisos = useAvisosClienta({ api, sesion, lang: lang || 'es', onAviso: setAviso })
  // Al terminar el servicio la hoja de calificar se abre sola, una vez por cita y nunca a mitad de una reserva
  const [porCalificar, ponerPorCalificar] = useState(null)
  const setPorCalificar = (c) => mover('hoja', () => ponerPorCalificar(c), { clave: 'hoja' })
  const recordada = useRef(false)
  const libre = !!sesion && datos.cargado && legalOk === sesion?.user?.id && !splash && pantalla !== 'hola' && !salonId && !cotizando && !frase && !bandeja && !porCalificar && !salirA && !eventoId
  useEffect(() => {
    if (!libre || !api) return
    const vistas = leerPedidas(sesion.user.id), hace = (n) => Date.now() - new Date(n.creada)
    // Lo recién terminado siempre se pregunta; lo de otros días, solo una cita por visita
    const n = avisos.lista.find((x) => x.tipo === 'cita_completada' && x.cita_id && !vistas.includes(x.cita_id) && (hace(x) < 3 * 36e5 || (!recordada.current && hace(x) < 7 * 864e5)))
    if (!n) return
    let sigue = true
    Promise.all([api.from('citas').select('*').eq('id', n.cita_id).maybeSingle(), api.from('resenas').select('id').eq('cita_id', n.cita_id)]).then(([c, r]) => {
      if (!sigue || c.error || r.error) return
      guardarPedidas(sesion.user.id, [...vistas, n.cita_id]); recordada.current = true
      if (c.data?.estado === 'completada' && !r.data?.length && !document.querySelector('[role="dialog"], [role="alertdialog"]')) { vibrar([60, 40, 60]); setPorCalificar(c.data); if (!n.leida_en) avisos.leer([n.id]) }
    })
    return () => { sigue = false }
  }, [libre, avisos.lista, api, sesion]) // eslint-disable-line react-hooks/exhaustive-deps
  const enCitas = tab === 'citas' && !salonId && pestanaCitas === 'proximas'
  const avisadas = useRef(new Set())
  useEffect(() => {
    if (!sesion || !novedades.length) return
    if (enCitas) { guardarVistas(sesion.user.id, novedades); setNovedades([]); return }
    if (novedades.some((id) => !avisadas.current.has(id))) { novedades.forEach((id) => avisadas.current.add(id)); setAviso(makeT(lang || 'es')('novedad_citas')) }
  }, [novedades, enCitas, sesion, lang])

  useEffect(() => { if (aviso) { const id = setTimeout(() => setAviso(''), 4500); return () => clearTimeout(id) } }, [aviso])

  const pedirUbicacion = () => {
    if (!navigator.geolocation) return
    navigator.geolocation.getCurrentPosition(
      (p) => setUbic({ lat: p.coords.latitude, lng: p.coords.longitude, aprox: false }),
      () => {}, { enableHighAccuracy: false, timeout: 8000 })
  }

  const nombreUsuaria = sesion?.user?.name || sesion?.user?.email?.split('@')[0] || ''
  const primerNombre = nombreUsuaria.trim().split(/\s+/)[0]

  const [eventos, cargarEventos] = useEventos(api, sesion)
  useRefrescar(useCallback(() => Promise.all([cargarDatos(), cargarCitasActivas(), cargarEventos?.()]), [cargarDatos, cargarCitasActivas, cargarEventos]))

  const irLogin = (m = 'login') => mover('adelante', () => setPantalla(m), { scroll: 0 })
  const entrarApp = () => mover('splash', () => setPantalla('app'), { clave: 'marca', scroll: 0 })

  if (splash) return <div className="splash"><Mariposa size={120} color="#fff" gira /><span className="wordmark">for her</span></div>
  if (!lang) return <Idioma t={t} onElegir={(c) => mover('adelante', () => setLang(c))} />

  // Antes de entrar: bienvenida, registro o inicio de sesión
  if (sesion === undefined) return <div className="cargando">{t('cargando')}</div>
  if (!sesion && pantalla !== 'app') {
    if (pantalla === 'registro' || pantalla === 'login')
      return <Auth t={t} api={api} modo={pantalla} aviso={cerrada ? t('sesion_cerrada') : ''} setModo={(m) => mover('fundido', () => setPantalla(m))} onVolver={() => mover('atras', () => { setCerrada(false); setPantalla('bienvenida') })}
        onListo={async () => { await cargarSesion(); setCerrada(false); mover('fundido', () => setPantalla('hola')) }} />
    return <Bienvenida t={t} api={api} lang={lang} onListo={async () => { await cargarSesion(); mover('fundido', () => setPantalla('hola')) }} onCrear={() => irLogin('registro')} onEntrar={() => irLogin()} onExplorar={entrarApp} />
  }
  if (sesion && legalOk !== sesion.user.id) return <PuertaLegal key={sesion.user.id} api={api} sesion={sesion} quien="clienta" lang={lang} onListo={() => setLegalOk(sesion.user.id)}
    onSalir={async () => { await cerrarSesion(); setSesion(null); setPantalla('bienvenida') }} />
  if (pantalla === 'hola') return <Hola t={t} api={api} lang={lang} nombre={primerNombre} onEmpezar={entrarApp} />

  const elegirModalidad = (m) => { vibrar(); mover('adelante', () => { setModalidad(m); setModoElegido(true); setVerZonas(true); setNuevaCita(false) }, { clave: 'marca', scroll: 0 }); pedirUbicacion() }
  // Abrir un salón: el ícono y el nombre de la tarjeta viajan hasta la portada, y al volver regresan a su sitio
  const abrirSalon = (id, antes) => { altura.current = window.scrollY; vibrar(); mover('adelante', () => { setPedido((p) => (p?.agenda ? { ...p, agenda: false } : p)); antes?.(); setSalonId(id) }, { clave: `salon-${id}`, scroll: 0 }) }
  const abrirSeccion = (k) => mover('adelante', () => setSeccionPerfil(k), { clave: ['cabecera', `sec-${k}`], scroll: 0 })
  const cerrarSeccion = () => mover('atras', () => setSeccionPerfil(null), { clave: ['cabecera', `sec-${seccionPerfil}`], scroll: 0 })
  const luego = reparto && reparto.para === elegidos.join() ? reparto.luego : []
  const ctx = { t, lang, api, datos, sesion, modalidad: modalidad || 'salon', setModalidad, ubic, pedirUbicacion, setAviso, cargarDatos }
  // Reservar con una promoción: abre el salón con los servicios de la promoción y el código ya aplicado
  const reservarPromo = (p) => mover('adelante', () => {
    setCodigo(p.codigo); setRebook(null); setVerCupones(false)
    if (p.salon_id) {
      const md = modoDe(datos.salones.find((x) => x.id === p.salon_id), p.solo_domicilio ? 'domicilio' : modalidad)
      const ofrecidos = datos.precios.filter((x) => x.salon_id === p.salon_id && ofreceEn(x, md)).map((x) => x.servicio_clave)
      setElegidos((p.servicios ?? []).filter((k) => ofrecidos.includes(k)))
      if (p.solo_domicilio) setModalidad('domicilio')
      setTab('inicio'); setSalonId(p.salon_id)
    } else {
      setElegidos(p.servicios ?? []); setModoElegido(!!p.solo_domicilio); if (p.solo_domicilio) setModalidad('domicilio')
      setTab('inicio'); setVerZonas(true); setVerRes(false)
      setAviso(t('codigo_para_salon').replace('{c}', p.codigo))
    }
  }, { scroll: 0 })
  // Barra inferior: cada botón abre siempre la pantalla principal de su sección, sin importar dónde se quedó
  const tocarPestana = (k) => (sinTerminar.current ? setSalirA(k) : irAPestana(k))
  regresar.current = () => {
    if (fuera) { mover('atras', () => setPantalla('bienvenida')); return }
    if (tab === 'inicio' && cotizando) mover('atras', () => setCotizando(false), { scroll: 0 })
    else if (salonId) atrasSalon.current?.()
    else if (tab === 'inicio' && !frase && verRes) mover('atras', () => { setVerRes(false); if (desdeFrase) { setDesdeFrase(false); setVerZonas(false); setElegidos([]); setFrase(true) } }, { scroll: 0 })
    else if (tab === 'inicio' && !frase && verZonas) mover('atras', () => { setVerZonas(false); setModoElegido(false) }, { clave: 'marca', scroll: 0 })
    else if (tab === 'citas' && eventoId) mover('atras', () => setEventoId(null), { scroll: 0 })
    else if (tab === 'perfil' && seccionPerfil) cerrarSeccion()
    else irAPestana('inicio')
  }
  const quitarPista = () => { if (pista) { setPista(false); try { localStorage.setItem('fh_dilo', '1') } catch { /* sin almacenamiento */ } } }
  const tocarDilo = () => { quitarPista(); if (enDilo) { dictar.current?.(); return } abrirMicro.current = true; tocarPestana('dilo') }
  const enDilo = tab === 'inicio' && frase && !salonId && !cotizando
  const irAPestana = (k) => mover('fundido', () => {
    if (k === 'dilo') pedirUbicacion()
    setTab(k === 'dilo' ? 'inicio' : k); setVuelta((n) => n + 1); setSalonId(null); setRebook(null); setElegidos([]); setCodigo('')
    setFrase(k === 'dilo'); setPedido(null); setDetalles({}); fraseMem.current = null
    setVerRes(false); setVerZonas(false); setModoElegido(false); setDesdeFrase(false); setNuevaCita(false); setCotizando(false); setEventoId(null); setPestanaCitas('proximas'); setSeccionPerfil(null)
  }, { scroll: 0 })
  const cotizar = () => { pedirUbicacion(); mover('adelante', () => { setTab('inicio'); setEventoId(null); setCotizando(true) }, { scroll: 0 }) }
  const abrirEvento = (id) => mover('adelante', () => { setTab('citas'); setPestanaCitas('eventos'); setEventoId(id) }, { scroll: 0 })
  const eventoDeFrase = (x) => {
    if (x) try { sessionStorage.setItem('fh_evento', JSON.stringify(x)) } catch { /* sin almacenamiento */ }
    cotizar()
  }
  let contenido
  if (cotizando && tab === 'inicio') {
    contenido = <PedirEvento {...ctx} onVolver={() => mover('atras', () => setCotizando(false), { scroll: 0 })} pedirLogin={() => irLogin()}
      onListo={async () => { await cargarEventos(); mover('fundido', () => { setCotizando(false); setNuevaCita(false); setTab('citas'); setPestanaCitas('eventos') }, { scroll: 0 }) }} />
  } else if (tab === 'citas' && eventoId && eventos?.some((x) => x.id === eventoId)) {
    contenido = <DetalleEvento key={eventoId} {...ctx} ev={eventos.find((x) => x.id === eventoId)} cargar={cargarEventos} onVolver={() => mover('atras', () => setEventoId(null), { scroll: 0 })} />
  } else if (salonId) {
    contenido = <SalonPerfil key={`${salonId}-${rebook?.reprogramar?.id ?? ''}`} {...ctx} sesionCerrada={sesionCerrada} luego={rebook ? [] : luego} onBuscarTodos={() => mover('atras', () => { setSalonId(null); setRebook(null); setPedido(null); setFrase(false); setTab('inicio'); setNuevaCita(false); setVerZonas(true); setVerRes(true) }, { scroll: 0 })} salonId={salonId} atras={atrasSalon} onPaso={setPasoSalon} misCitas={misHoras} sinTerminar={sinTerminar} serviciosIniciales={elegidos} detalles={rebook ? {} : detalles} pedido={pedido} proInicial={rebook?.pro ?? ''} reprogramar={rebook?.reprogramar ?? null} codigoInicial={codigo}
      onVolver={() => mover('atras', () => { setSalonId(null); if (frase) { setPedido(null); setCodigo(''); setElegidos([]) } if (rebook) { setRebook(null); setTab('citas') } }, { clave: `salon-${salonId}`, scroll: altura.current })}
      onReservado={async (faltan = []) => { await cargarCitasActivas(); mover('fundido', () => { if (faltan.length) { const hay = (m) => buscarNegocios({ datos, modalidad: m, servicio: faltan, ubic }).completos.length; const m = modalidad || 'salon', o = m === 'salon' ? 'domicilio' : 'salon'; if (!hay(m) && hay(o)) setModalidad(o) } setReparto(null); setSalonId(null); setFrase(false); setPedido(null); setRebook(null); setCodigo(''); setElegidos(faltan); setModoElegido(faltan.length > 0); setDesdeFrase(false); setVerRes(faltan.length > 0); setVerZonas(faltan.length > 0); setTab(faltan.length ? 'inicio' : 'citas'); if (!faltan.length) setPestanaCitas('proximas') }, { scroll: 0 }) }} pedirLogin={() => irLogin()} />
  } else if (tab === 'inicio' && frase) {
    contenido = <Frase {...ctx} dictar={dictar} abrirMicro={abrirMicro} onOyendo={setOyendo} onInicio={setDiloInicio} memoria={fraseMem.current} onMemoria={(m) => { fraseMem.current = m }} onEvento={eventoDeFrase} misCitas={misHoras} onVerCita={() => mover('adelante', () => { setPestanaCitas('proximas'); setTab('citas') }, { scroll: 0 })}
      onAbrir={(c, agenda, det) => abrirSalon(c.salon.id, () => { setRebook(null); setDetalles(det ?? {}); setModalidad(c.modalidad); setElegidos(c.servicios); setCodigo(c.promo?.codigo ?? ''); setPedido({ fecha: c.dia, hora: c.hora, agenda }) })}
      onMapa={(x) => mover('adelante', () => { setElegidos(x.servicios); setDetalles(x.detalles ?? {}); setPedido(x.dias.length === 1 && x.dias[0] <= hoyPanamaISO(27) ? { fecha: x.dias[0], hora: '', agenda: false } : null); setModoElegido(!!x.modalidad); if (x.modalidad) setModalidad(x.modalidad); setDesdeFrase(true); setFrase(false); setNuevaCita(false); setVerZonas(true); setVerRes(true) }, { scroll: 0 })} />
  } else if (tab === 'inicio' && verRes) {
    contenido = <Resultados {...ctx} misHoras={misHoras} modoElegido={modoElegido} servicio={elegidos} luego={luego} onSinLuego={() => setReparto(null)}
      onRepartir={([uno, ...otros]) => mover('fundido', () => { setElegidos(uno.servicios); setReparto({ para: uno.servicios.join(), luego: otros.flatMap((x) => x.servicios) }); if (!uno[modalidad]) setModalidad(uno.salon ? 'salon' : 'domicilio') }, { scroll: 0 })} onAgregar={() => mover('atras', () => { setVerRes(false); setDesdeFrase(false) }, { scroll: 0 })}
      onVolver={() => mover('atras', () => { setVerRes(false); if (desdeFrase) { setDesdeFrase(false); setVerZonas(false); setElegidos([]); setFrase(true) } }, { scroll: 0 })} marcado={marcado} onAbrir={(id, y, agenda) => { abrirSalon(id, () => setPedido((p) => ({ ...p, agenda }))); altura.current = y }} />
  } else if (tab === 'inicio' && !verZonas && !nuevaCita && sesion && (citasActivas.length || eventos?.some(eventoVivo))) {
    contenido = <InicioConCitas {...ctx} nombre={primerNombre} citas={citasActivas} eventos={eventos} onOcasion={cotizar} onEvento={abrirEvento} onElegir={elegirModalidad}
      onVerCitas={(c) => mover('adelante', () => setTab('citas'), { clave: c ? `cita-${c.id}` : [], scroll: 0 })} />
  } else if (tab === 'inicio' && !verZonas) {
    contenido = <InicioSinCita t={t} nombre={primerNombre} onElegir={elegirModalidad} onOcasion={cotizar} />
  } else if (tab === 'inicio') {
    contenido = <Inicio {...ctx} modoElegido={modoElegido} elegidos={elegidos} setElegidos={setElegidos} onVolver={() => mover('atras', () => { setVerZonas(false); setModoElegido(false) }, { clave: 'marca', scroll: 0 })} onVer={() => mover('adelante', () => setVerRes(true), { scroll: 0 })} />
  } else if (tab === 'citas') {
    contenido = <MisCitas {...ctx} iniciales={citasActivas} pestanaInicial={pestanaCitas} onPestana={setPestanaCitas} eventos={eventos} onCotizar={cotizar} onEvento={abrirEvento} onAgendar={() => mover('adelante', () => { setTab('inicio'); setElegidos([]); setCodigo(''); setVerRes(false); setVerZonas(false); setNuevaCita(true) }, { scroll: 0 })} onRepetir={(c) => abrirSalon(c.salon_id, () => { setModalidad(c.modalidad === 'domicilio' ? 'domicilio' : 'salon'); setElegidos(serviciosDe(c)); setRebook({ pro: c.profesional_id ?? '' }) })}
      onReprogramar={(c) => abrirSalon(c.salon_id, () => { setElegidos(serviciosDe(c)); setRebook({ pro: c.profesional_id ?? '', reprogramar: c }) })}
      pedirLogin={() => irLogin()} />
  } else if (tab === 'promos') {
    contenido = <Promociones {...ctx} onReservar={reservarPromo} pedirLogin={() => irLogin()} />
  } else if (tab === 'perfil' && verCupones) {
    contenido = <MisCupones t={t} api={api} sesion={sesion} pedirLogin={() => irLogin()} onCerrar={cerrarSeccion} onReservar={reservarPromo} />
  } else if (tab === 'perfil' && seccionPerfil) {
    const comun = { ...ctx, onVolver: cerrarSeccion, pedirLogin: () => irLogin() }
    contenido = {
      datos: <MisDatos {...comun} />, direcciones: <MisDirecciones {...comun} />,
      favoritos: <Favoritos {...comun} onAbrirSalon={(id) => abrirSalon(id, () => { setSeccionPerfil(null); setTab('inicio') })} />,
      resenas: <MisResenas {...comun} onIrCitas={() => mover('fundido', () => { setSeccionPerfil(null); setTab('citas') }, { scroll: 0 })} />,
      avisos: <Avisos {...comun} />, privacidad: <Privacidad {...comun} onMisDatos={() => mover('fundido', () => setSeccionPerfil('datos'), { scroll: 0 })} />,
      ayuda: <Ayuda {...comun} citasActivas={citasActivas} />, seguridad: <SeguridadCuenta {...comun} />,
    }[seccionPerfil] ?? null
  } else if (tab === 'perfil') {
    contenido = <Perfil {...ctx} nombre={nombreUsuaria} setLang={setLang} onSeccion={abrirSeccion} onCupones={() => abrirSeccion('cupones')}
      onSalir={async () => { await cerrarSesion(); mover('fundido', () => { setSesion(null); setPantalla('bienvenida'); setTab('inicio') }, { clave: 'marca', scroll: 0 }) }}
      onEntrar={() => irLogin()} />
  }

  const cerrarBandeja = () => mover('hoja', () => setBandeja(false), { clave: 'hoja' })
  // Cada aviso lleva a donde se ve: un evento a su cotización; una cita ya atendida o de una fecha que pasó, a Anteriores
  const verAviso = (n) => {
    if (n.evento_id) { cargarEventos?.(); setBandeja(false); abrirEvento(n.datos?.solicitud); return }
    irAPestana('citas'); setBandeja(false); if (n.tipo === 'cita_completada' || new Date(n.datos?.inicio) < new Date()) setPestanaCitas('pasadas')
  }
  const cuenta = { avisos: sesion ? { n: avisos.sinLeer, etiqueta: tituloCampana(avisos.sinLeer, lang), abrir: () => mover('hoja', () => setBandeja(true), { clave: 'hoja' }) } : null, foto: fotoPropia, guardar: guardarFoto, letra: sesion ? (nombreUsuaria || sesion.user.email || '?')[0].toUpperCase() : '', activo: tab === 'perfil' && !salonId, etiqueta: t(sesion ? 'mi_cuenta' : 'inicia_sesion'),
    ir: () => tocarPestana(tab === 'perfil' && !seccionPerfil && !verCupones && !salonId ? 'inicio' : 'perfil') }
  return (
    <CuentaCtx.Provider value={cuenta}>
    <div className="app">
      {!backendDisponible() && <div className="banner">{t('sin_backend')}</div>}
      <main className="contenido" key={vuelta}>{contenido}</main>
      {aviso && <div className="toast" role="status">{aviso}</div>}
      {bandeja && <BandejaClienta avisos={avisos} lang={lang} cerrar={t('cerrar')} onCerrar={cerrarBandeja} onVer={verAviso} />}
      {porCalificar && <Calificar t={t} api={api} sesion={sesion} cita={porCalificar} negocio={datos.salones.find((x) => x.id === porCalificar.salon_id)?.nombre} onCerrar={() => setPorCalificar(null)}
        onListo={async (revisa) => { setPorCalificar(null); setAviso(t(revisa ? 'cal_revisamos' : 'gracias_resena')); await cargarDatos() }} />}
      <Dock activo={enDilo ? '' : tab}
        accion={diloInicio ? null : <>{pista && tab === 'inicio' && !enDilo && !salonId && <button type="button" className="dock-pista" onClick={quitarPista}>{t('dilo_pista')}</button>}
          <button type="button" className={`dock-accion ${enDilo ? 'activo' : ''} ${enDilo && oyendo ? 'oyendo' : ''}`} aria-label={t(enDilo && oyendo ? 'dilo_parar' : 'dilo_nombre')} aria-current={enDilo ? 'page' : undefined} onClick={tocarDilo}><Icono n="micro" size={26} /><span aria-hidden="true">{t(enDilo && oyendo ? 'dilo_parar' : 'dilo')}</span></button></>}
        items={[['inicio', 'inicio', 'inicio'], ['citas', 'citas', 'menu_citas'], ['promos', 'promos', 'promociones']].map(([k, ic, lbl]) => ({ k, txt: t(lbl), ico: <Icono n={ic} />, aviso: k === 'citas' ? novedades.length : 0 }))}
        onElegir={tocarPestana} />
      {salirA && <Pregunta titulo={t(rebook?.reprogramar ? 'sin_cambiar' : 'sin_reservar')} texto={rebook?.reprogramar ? t('sin_cambiar_txt').replace('{f}', fechaHora(rebook.reprogramar.inicio, lang)) : t('sin_reservar_txt')} no={t('seguir_cita')} si={t(rebook?.reprogramar ? 'salir_sin_cambiar' : 'salir_sin_reservar')} onNo={() => setSalirA(null)} onSi={() => { const k = salirA; setSalirA(null); irAPestana(k) }} />}
    </div>
    </CuentaCtx.Provider>
  )
}

// Pregunta corta antes de algo que no se deshace. El foco cae en la opción que no cambia nada
function Pregunta({ titulo, texto, si, no, ocupado, onSi, onNo }) {
  const seguro = useRef(null)
  useEffect(() => { const antes = document.activeElement; seguro.current?.focus(); return () => antes?.focus?.() }, [])
  const cerrar = () => { if (!ocupado) onNo() }
  useCapa(cerrar)
  const tecla = (e) => {
    if (e.key === 'Escape') cerrar()
    if (e.key === 'Tab') { const b = [...e.currentTarget.querySelectorAll('button')], k = b.indexOf(document.activeElement); e.preventDefault(); b[(k + (e.shiftKey ? b.length - 1 : 1)) % b.length]?.focus() }
  }
  return createPortal(
    <div className="velo-aviso" onClick={cerrar} onKeyDown={tecla}>
      <div className="caja-aviso" role="alertdialog" aria-modal="true" aria-labelledby="pregunta" aria-describedby="pregunta-txt" onClick={(e) => e.stopPropagation()}>
        <b id="pregunta">{titulo}</b><p id="pregunta-txt">{texto}</p>
        <button ref={seguro} className="btn primario" disabled={ocupado} onClick={cerrar}>{no}</button>
        <button className="btn cancela" disabled={ocupado} aria-busy={ocupado} onClick={onSi}>{si}</button>
      </div>
    </div>, document.body)
}

/* ---------------------------------------------------------------- primer uso */
function Idioma({ t, onElegir }) {
  const [sel, setSel] = useState(() => {
    const n = (navigator.language || 'es').slice(0, 2)
    return ['es', 'en', 'pt'].includes(n) ? n : 'es'
  })
  return (
    <section className="pantalla centrada">
      <h2>{makeT(sel)('elige_idioma')}</h2>
      <p className="sub">Elige tu idioma · Choose your language · Escolha seu idioma</p>
      <div className="lista-idiomas" role="radiogroup">
        {IDIOMAS.map((i) => (
          <button key={i.code} role="radio" aria-checked={sel === i.code} className={`opcion ${sel === i.code ? 'sel' : ''}`} onClick={() => setSel(i.code)}>
            <span className="bandera" aria-hidden="true">{i.flag}</span>
            <span className="opcion-txt"><b>{i.nombre}</b><small>{i.sub}</small></span>
            <span className="radio" aria-hidden="true" />
          </button>
        ))}
      </div>
      <button className="btn primario" onClick={() => onElegir(sel)}>{makeT(sel)('continuar')}</button>
      <p className="nota">{makeT(sel)('cambiar_luego')}</p>
    </section>
  )
}

function Bienvenida({ t, api, lang, onListo, onCrear, onEntrar, onExplorar }) {
  const [error, setError] = useState('')
  const [paso2, setPaso2] = useState(null)
  if (paso2) return <PasoDos api={api} lang={lang} onListo={onListo} metodos={paso2} onVolver={() => setPaso2(null)} />
  return (
    <section className="pantalla bienvenida">
      <div className="logo-grande"><Mariposa size={110} /><span className="wordmark rosa">for her</span></div>
      <h2>{t('lema')}</h2>
      <p className="sub">{t('bienvenida_sub')}</p>
      <div className="acciones">
        <button className="btn primario" onClick={onCrear}>{t('crear_cuenta')}</button>
        <button className="btn secundario" onClick={onEntrar}>{t('ya_tengo')}</button>
        <EntrarPasskey api={api} lang={lang} clase="btn" onListo={onListo} onDosPasos={setPaso2} onError={setError} />
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn link" onClick={onExplorar}>{t('explorar')}</button>
      </div>
      <p className="nota demo">{t('demo_aviso')}</p>
      <div className="con-aws"><picture><source srcSet="/powered-by-aws.avif" type="image/avif" /><img src="/powered-by-aws.webp" alt="Powered by AWS" width="100" height="36" /></picture></div>
    </section>
  )
}

function Auth({ t, api, modo, aviso = '', setModo, onVolver, onListo }) {
  const registro = modo === 'registro'
  const [f, setF] = useState({ nombre: '', correo: '', pass: '', acepto: false })
  const [error, setError] = useState('')
  const [info, setInfo] = useState(aviso)
  const [enviando, setEnviando] = useState(false)
  const [confirmar, setConfirmar] = useState(false)
  const [paso2, setPaso2] = useState(null)   // cuenta con verificación en 2 pasos

  async function enviar(e) {
    e.preventDefault()
    setError(''); setInfo('')
    if (!api) { setError(t('sin_backend')); return }
    if (registro && !f.acepto) { setError(t('err_terminos')); return }
    setEnviando(true)
    try {
      if (registro) {
        const r = await registrar(api, { email: f.correo.trim(), password: f.pass, name: f.nombre.trim() || f.correo.split('@')[0], callbackURL: destinoCorreo('/') })
        if (r.error) { setError(errorSesion(r.error, t)); return }
        recordarAceptacion()
        if (!r.data?.session) { setConfirmar(true); return }
      } else {
        const r = await api.auth.signIn.email({ email: f.correo.trim(), password: f.pass })
        if (r.error?.code === 'EMAIL_NOT_VERIFIED') { setConfirmar(true); return }
        if (r.error) { setError(errorSesion(r.error, t)); return }
        if (r.data?.twoFactorRedirect) { setPaso2(r.data.twoFactorMethods ?? ['totp']); return }
      }
      await onListo()
    } finally { setEnviando(false) }
  }

  if (paso2) return <PasoDos api={api} lang={localStorage.getItem('fh_lang') ?? 'es'} onListo={onListo} metodos={paso2} onVolver={() => setPaso2(null)} />
  if (confirmar) return <section className="pantalla"><ConfirmaCorreo api={api} correo={f.correo.trim()} pass={f.pass} alDestino={destinoCorreo('/')} x={TEXTO_CONFIRMA[localStorage.getItem('fh_lang')] ?? TEXTO_CONFIRMA.es} onEntrar={(r) => (r?.data?.twoFactorRedirect ? (setConfirmar(false), setPaso2(r.data.twoFactorMethods ?? ['totp'])) : onListo())} onVolver={() => { setConfirmar(false); setModo('registro') }} /></section>
  return (
    <section className="pantalla">
      <Cabecera titulo={registro ? t('crea_tu_cuenta') : t('inicia_sesion')} onVolver={onVolver} />
      <form className="form" onSubmit={enviar}>
        <OtrasEntradas api={api} lang={localStorage.getItem('fh_lang') ?? 'es'} clase="btn" ruta="/" registro={registro} onListo={onListo} onDosPasos={setPaso2} onError={setError} />
        <label>{t('correo')}<input type="email" autoComplete="email" required value={f.correo} onChange={(e) => setF({ ...f, correo: e.target.value })} placeholder="nombre@correo.com" /></label>
        {registro && <label>{t('nombre')}<input autoComplete="given-name" value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} /></label>}
        <label>{t('contrasena')}<input type="password" autoComplete={registro ? 'new-password' : 'current-password'} required minLength={registro ? 12 : 1}
          value={f.pass} onChange={(e) => setF({ ...f, pass: e.target.value })} /><small>{t('contrasena_ayuda')}</small></label>
        {registro && <label className="check"><input type="checkbox" checked={f.acepto} onChange={(e) => setF({ ...f, acepto: e.target.checked })} /><span>{t('acepto_1')} <a href={ruta('terminos', localStorage.getItem('fh_lang'))} target="_blank" rel="noreferrer">{t('acepto_t')}</a> {t('acepto_2')} <a href={ruta('privacidad', localStorage.getItem('fh_lang'))} target="_blank" rel="noreferrer">{t('acepto_p')}</a>.</span></label>}
        {!registro && <a className="btn link olvide" href="/clave/">{t('olvide_clave')}</a>}
        {!registro && <p className="nota">{t('misma_cuenta')}</p>}
        {error && <p className="error" role="alert">{error}</p>}
        {info && <p className="info" role="status">{info}</p>}
        <button className="btn primario" disabled={enviando}>{enviando ? t('cargando') : registro ? t('registrarme') : t('entrar')}</button>
        <button type="button" className="btn link" onClick={() => { setError(''); setModo(registro ? 'login' : 'registro') }}>
          {registro ? t('ya_tienes') : t('no_tienes')} <b>{registro ? t('entrar') : t('crear_cuenta')}</b>
        </button>
      </form>
    </section>
  )
}

function Hola({ t, api, lang, nombre, onEmpezar }) {
  return (
    <section className="pantalla centrada">
      <Mariposa size={130} aletea />
      <p className="saludo">{t('bienvenida_a')}</p>
      <h2 className="nombre-grande">{nombre}!</h2>
      <p className="hola-sub">{t('hola_sub')}</p>
      <ul className="beneficios">
        <li><Icono n="mapa" size={22} />{t('b1')}</li>
        <li><Icono n="citas" size={22} />{t('b2')}</li>
        <li><Icono n="estrella" size={22} />{t('b3')}</li>
      </ul>
      <OfrecerPasskey api={api} lang={lang} boton="btn secundario" />
      <button className="btn primario" onClick={onEmpezar}>{t('empezar')}</button>
    </section>
  )
}

// I2A · Inicio sin cita activa
// Marca en una línea: mariposa, barra y nombre. Va en todas las pantallas de Inicio
const leerVistas = (uid) => { try { return JSON.parse(localStorage.getItem(`fh_vistas_${uid}`)) ?? [] } catch { return [] } }
const guardarVistas = (uid, ids) => { try { localStorage.setItem(`fh_vistas_${uid}`, JSON.stringify([...new Set([...leerVistas(uid), ...ids])].slice(-60))) } catch { /* sin almacenamiento */ } }
async function conDireccion(api, citas) {
  const ids = citas.filter((c) => c.modalidad === 'domicilio').map((c) => c.id)
  if (!ids.length) return citas
  const [{ data }, { data: avisos }] = await Promise.all([api.from('citas_direccion').select('cita_id, direccion, lat, lng').in('cita_id', ids), api.from('citas_llegada').select('cita_id, tarde_min, llega_en').in('cita_id', ids)])
  const camino = new Map((avisos ?? []).map((x) => [x.cita_id, x]))
  const m = new Map((data ?? []).map((x) => [x.cita_id, { direccion_servicio: x.direccion, destino_lat: x.lat, destino_lng: x.lng }]))
  return citas.map((c) => (m.has(c.id) || camino.has(c.id) ? { ...c, ...m.get(c.id), llegada: camino.get(c.id) } : c))
}
const horaDeLlegada = (iso, lang) => hora12(new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'America/Panama', hour: '2-digit', minute: '2-digit' }), lang).join(' ').trim().replace(/\.$/, '') // la frase ya cierra con punto
const MarcaLinea = () => <span className="i2b-marca"><MariposaCabeza size={30} /><i aria-hidden="true" /><span><Letras /></span></span>

// Mismo botón en los dos inicios: sin cita y con citas activas
function BotonEventos({ t, onClick }) {
  return <button className="i2a-ocasion" onClick={onClick}>{t('ocasiones')}<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg></button>
}

function InicioSinCita({ t, nombre, onElegir, onOcasion }) {
  return (
    <section className="i2a">
      <header className="i2b-cab"><MarcaLinea /><BotonCuenta /></header>
      <h2 className="i2a-hola"><b>{nombre ? t('hola_nombre').replace('{n}', nombre) : t('hola_sin')}</b><span>{t('como_servicio')}</span></h2>
      <div className="i2a-opciones" data-grupo>
        <button className="i2a-opcion" onClick={(e) => enfocar(e, () => onElegir('salon'))}>
          <IconoSalon /><b>{t('en_salon')}</b><small>{t('en_salon_sub')}</small>
        </button>
        <div className="i2a-o"><span />{t('o')}<span /></div>
        <button className="i2a-opcion" onClick={(e) => enfocar(e, () => onElegir('domicilio'))}>
          <IconoDomicilio /><b>{t('a_domicilio')}</b><small>{t('a_domicilio_sub')}</small>
        </button>
      </div>
      {/* Opción secundaria: píldora sin borde ni dibujo, solo su flecha, para no competir con las dos principales */}
      <BotonEventos t={t} onClick={onOcasion} />
    </section>
  )
}

function etiquetaCita(c, lang, t) {
  const tz = { timeZone: 'America/Panama' }
  const dia = new Date(c.inicio).toLocaleDateString('en-CA', tz)
  const hora = new Date(c.inicio).toLocaleTimeString('en-GB', { ...tz, hour: '2-digit', minute: '2-digit' })
  return cuandoCorto({ dia, hora }, lang, t)
}

// Un ícono por zona de la cita, no por servicio: manicure y pedicure son una sola uña. Son cuatro zonas como máximo
function ZonasCita({ c, datos, letra }) {
  const zonas = ZONAS.filter((z) => serviciosDe(c).some((k) => datos.servicios.find((s) => s.clave === k)?.zona === z))
  if (!zonas.length) return <span className="i2b-avatar">{letra}</span>
  return <span className="i2b-zonas" aria-hidden="true">{zonas.map((z) => <span key={z} className="i2b-avatar"><IconoZona zona={z} size={22} /></span>)}</span>
}

// I2B · Inicio con cita(s) activa(s)
function InicioConCitas({ t, lang, datos, nombre, citas, eventos, onOcasion, onEvento, onElegir, onVerCitas }) {
  const corto = (nombre || '').trim().split(/\s+/)[0]
  const visibles = citas.slice(0, 3)
  return (
    <section className="i2b">
      <header className="i2b-cab"><MarcaLinea /><BotonCuenta /></header>
      <div className="i2b-hola-caja"><h2 className="i2b-hola" style={{ '--n': anchoTexto(corto ? t('hola_nombre').replace('{n}', corto) : t('hola_sin')) }}>{corto ? t('hola_nombre').replace('{n}', corto) : t('hola_sin')}</h2></div>
      {citas.length > 0 && <div className="i2b-titulo">{t('citas_activas')}</div>}
      {citas.length > 0 && <div className="i2b-barras entra">
        {visibles.map((c) => {
          const s = datos.salones.find((x) => x.id === c.salon_id)
          const pro = datos.equipo.find((e) => e.id === c.profesional_id)
          const quien = c.modalidad === 'domicilio' ? (pro?.nombre || s?.nombre) : s?.nombre
          const enCurso = c.estado === 'en_curso'
          return (
            <button key={c.id} data-vt={`cita-${c.id}|tarjeta`} className={`i2b-barra ${enCurso ? 'curso' : ''}`} onClick={() => onVerCitas(c)}>
              <ZonasCita c={c} datos={datos} letra={(quien || '·').charAt(0)} />
              <span className="i2b-texto">
                <b>{enCurso ? `${quien} · ${t('est_en_curso').toLowerCase()}` : `${etiquetaCita(c, lang, t)} · ${quien ?? ''}`}</b>
                <small>{nombresServicios(c, lang)}{c.modalidad === 'domicilio' ? ` ${t('a_domicilio_corto')}` : ''} · {t(`est_${c.estado}`).toLowerCase()}</small>
              </span>
              <Icono n="flecha" size={18} />
            </button>
          )
        })}
        {citas.length > 3 && <button className="btn link" onClick={() => onVerCitas()}>{t('ver_todas')}</button>}
      </div>}
      <BarrasEventos eventos={eventos} lang={lang} onAbrir={onEvento} />
      <div className="i2b-agendar">
        <div className="i2b-titulo">{t('agendar_nueva')}</div>
        <div className="i2b-caja" data-grupo>
          <button onClick={(e) => enfocar(e, () => onElegir('salon'))}><IconoSalon ancho={64} alto={58} /><b>{t('un_salon')}</b></button>
          <span className="i2b-sep" />
          <button onClick={(e) => enfocar(e, () => onElegir('domicilio'))}><IconoDomicilio alto={58} /><b>{t('una_pro')}</b></button>
        </div>
        <BotonEventos t={t} onClick={onOcasion} />
      </div>
    </section>
  )
}

/* ---------------------------------------------------------------- inicio */
// Con la modalidad ya elegida, solo cuentan los precios de esa modalidad
const soloAdultas = (datos, clave) => !!datos.servicios.find((s) => s.clave === clave)?.solo_adultas
function preciosDesde(datos, clave, modo) {
  const ps = datos.precios.filter((p) => p.servicio_clave === clave && (!modo || ofreceEn(p, modo))).map((p) => p.precio_centavos)
  return ps.length ? Math.min(...ps) : null
}

// Si ya eligió salón o domicilio, un solo camino. Si todavía no (llega de una promoción o de «Dilo»), las dos opciones.
function BotonesVer({ t, modalidad, modoElegido, onVer, separador = false }) {
  const boton = (m, texto) => <button type="button" className={`btn ${modalidad === m ? 'primario' : 'borde'}`} onClick={() => onVer(m)}>{t(texto)}</button>
  if (modoElegido) return <div className="dos-ver">{modalidad === 'domicilio' ? boton('domicilio', 'ver_a_domicilio') : boton('salon', 'ver_salones')}</div>
  return <div className="dos-ver">{boton('salon', 'ver_salones')}{separador && <div className="i2a-o"><span />{t('o')}<span /></div>}{boton('domicilio', 'ver_a_domicilio')}</div>
}

// En los resultados se comparan las dos sin regresar, solo si aún no había elegido
function PestanasModalidad({ t, modalidad, setModalidad }) {
  return (
    <Deslizante className="i4-modo" role="group" aria-label={t('modalidad')}>
      {[['salon', 'salones_corto'], ['domicilio', 'a_domicilio_corto2']].map(([m, k]) => <button key={m} type="button" aria-pressed={modalidad === m} className={modalidad === m ? 'sel' : ''} onClick={() => setModalidad(m)}>{t(k)}</button>)}
    </Deslizante>
  )
}

// I3A / I3B · Inicio por zonas
function Inicio({ t, lang, datos, modalidad, setModalidad, modoElegido, elegidos, setElegidos, onVolver, onVer }) {
  const [zona, setZona] = useState(null)
  const ver = (m) => { vibrar(); setModalidad(m); onVer() }
  const serviciosZona = datos.catalogo.filter((s) => s.zona === zona)
  const alternar = (c) => { vibrar(); setElegidos((xs) => (xs.includes(c) ? xs.filter((x) => x !== c) : [...xs, c])) }
  const abrirZona = (e, z) => { vibrar(); enfocar(e, () => mover('zona', () => setZona(z), { clave: ['hoja', `zona-${z}`] })) }
  const cerrarZona = () => mover('hoja', () => setZona(null), { clave: ['hoja', `zona-${zona}`] })
  const cuantosEn = (z) => datos.servicios.filter((s) => s.zona === z && elegidos.includes(s.clave)).length
  const zonaActiva = (z) => datos.servicios.some((s) => s.zona === z && elegidos.includes(s.clave))

  return (
    <section className="i3">
      <header className="i3-cab"><MarcaLinea /><BotonCuenta /></header>
      <div className="i3-titulo"><button type="button" className="icon-btn" aria-label={t('volver')} onClick={onVolver}><Icono n="atras" /></button><h2 className="i3-pregunta">{t('zona_q')}</h2></div>
      <div className="i3-zonas" data-grupo>
        {ZONAS.map((z) => (
          <button key={z} className={`i3-zona ${zonaActiva(z) ? 'sel' : ''}`} onClick={(e) => abrirZona(e, z)}>
            <span data-vt={`zona-${z}|icono`}><IconoZona zona={z} size={44} /></span>
            <span><b data-vt={`zona-${z}|titulo`}>{t(z)}</b><small>{t(`${z}_sub`)}</small></span>
          </button>
        ))}
      </div>
      <BotonesVer t={t} modalidad={modalidad} modoElegido={modoElegido} onVer={ver} separador />

      {zona && (
        <div className="hoja-fondo" onClick={cerrarZona}>
          <div className="hoja" data-vt="hoja|hoja" role="dialog" aria-label={t(zona)} onClick={(e) => e.stopPropagation()}>
            <Asa onCerrar={cerrarZona} />
            <div className="hoja-cab">
              <span data-vt={`zona-${zona}|icono`}><IconoZona zona={zona} size={30} /></span>
              <h3><span data-vt={`zona-${zona}|titulo`}>{t(zona)}</span></h3>
              <button className="cerrar-x" aria-label={t('cerrar')} onClick={cerrarZona}>×</button>
            </div>
            <div className="hoja-zonas" role="tablist" aria-label={t('zona_q')}>
              {ZONAS.map((z) => (
                <button key={z} role="tab" aria-selected={z === zona} className={z === zona ? 'sel' : ''} onClick={() => { vibrar(5); setZona(z) }}>
                  <IconoZona zona={z} size={24} /><span>{t(z)}</span>
                  {cuantosEn(z) > 0 && <i aria-label={cuantos(cuantosEn(z), t)}>{cuantosEn(z)}</i>}
                </button>
              ))}
            </div>
            <ul className="hoja-servicios">
              {serviciosZona.map((s) => {
                const desde = preciosDesde(datos, s.clave, modoElegido ? modalidad : '')
                const on = elegidos.includes(s.clave)
                return (
                  <li key={s.clave}>
                    <button className={on ? 'sel' : ''} aria-pressed={on} onClick={() => alternar(s.clave)}>
                      <span><b>{servicioNombre(s.clave, lang)}</b><small>{s.duracion_min} {t('min')}{s.solo_adultas && ` · ${t('solo_adultas')}`}</small></span>
                      <span className="desde">{desde != null && `${t('desde')} ${precioServ(desde)}`}</span>
                      <span className="marca">{on && <Icono n="check" size={16} />}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
            {(() => {
              const cruce = { manicura: 'pedicura', pedicura: 'manicura' }
              const sug = Object.entries(cruce).find(([de, a]) => elegidos.includes(de) && !elegidos.includes(a) && serviciosZona.some((x) => x.clave === a))
              if (!sug) return null
              const extra = datos.servicios.find((x) => x.clave === sug[1])
              return (
                <button className="cruce" onClick={() => alternar(sug[1])}>
                  + {t('cruce_mp').replace('{x}', servicioNombre(sug[1], lang).toLowerCase()).replace('{n}', extra?.duracion_min ?? '')}
                </button>
              )
            })()}
            <div className="hoja-pie">
              {elegidos.length > 0 && <p className="hoja-resumen">{t('tus_servicios')} <b>{elegidos.map((c) => servicioNombre(c, lang)).join(' · ')}</b></p>}
              <BotonesVer t={t} modalidad={modalidad} modoElegido={modoElegido} onVer={(m) => { setZona(null); ver(m) }} />
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

/* ---------------------------------------------------------------- resultados */
// Primera hora libre de cada profesional a domicilio, para los servicios elegidos. Solo de las que están a la vista y con pocas consultas
function useProximas({ api, datos, ubic, servicio, mias, lista }) {
  const [vistas, setVistas] = useState(new Map())
  const base = [servicio.join(), ubic.lat, ubic.lng, mias.map((c) => c.id).join()].join('|'), ids = servicio.length ? lista.filter((it) => !it.faltan.length && it.aparte !== 'modalidad').map((it) => it.salon.id).join() : ''
  useEffect(() => {
    if (!api || !ids) return undefined
    let viva = true
    const punto = !ubic.aprox && enPanama(ubic) ? { p_lat: ubic.lat, p_lng: ubic.lng } : {}
    const buscar = async (id) => {
      const salon = datos.salones.find((s) => s.id === id), minutos = servicio.reduce((n, k) => n + (datos.precios.find((p) => p.salon_id === id && p.servicio_clave === k)?.duracion_min ?? 0), 0)
      const dias = Array.from({ length: 14 }, (_, i) => hoyPanamaISO(i)).filter((d) => horasLibres(salon, minutos, d, mias, false).length).slice(0, 3)
      for (const dia of dias) {
        const { data, error } = await api.rpc('horas_tomadas', { p_salon: id, p_dia: dia, p_servicios: servicio, ...punto })
        if (error || !viva) return
        const hora = horasLibres(salon, minutos, dia, [...(data ?? []), ...mias], false)[0]
        if (hora) { setVistas((v) => new Map(v).set(`${base}|${id}`, { dia, hora })); return }
      }
    }
    ids.split(',').map(Number).filter((id) => !vistas.has(`${base}|${id}`)).forEach((id) => { buscar(id).catch(() => { /* queda el horario */ }) })
    return () => { viva = false }
  }, [api, base, ids]) // eslint-disable-line react-hooks/exhaustive-deps
  return useMemo(() => new Map(ids ? ids.split(',').map((id) => [Number(id), vistas.get(`${base}|${id}`)]) : []), [vistas, base, ids])
}

// I4A / I4B · Salones o profesionales cerca de ti
function Resultados({ t, lang, api, datos, modalidad, setModalidad, modoElegido, ubic, pedirUbicacion, servicio, onVolver, onAbrir, luego = [], onSinLuego, onRepartir, onAgregar, marcado, misHoras = [] }) {
  const [sel, ponerSel] = useState(() => marcado.current)
  const setSel = (id) => { marcado.current = id; ponerSel(id) }
  const [orden, setOrden] = useState('') // vacío: nadie ha filtrado; la lista sale por disponibilidad
  const [habla, setHabla] = useState('') // vacío: todos los idiomas
  const [reordenada, setReordenada] = useState(false) // la entrada escalonada solo se ve la primera vez
  const aCasa = modalidad === 'domicilio' // la profesional va hasta la clienta: sin mapa ni distancia

  const otra = modalidad === 'domicilio' ? 'salon' : 'domicilio'
  const { completos } = useMemo(() => buscarNegocios({ datos, modalidad, servicio, ubic, orden: (aCasa && orden === 'distancia' ? '' : orden) || 'disponibilidad', habla, lang }), [aCasa, datos, modalidad, servicio, ubic, orden, habla, lang])
  // La lista lleva solo a quien ofrece todo. Si nadie, se avisa si en la otra modalidad sí hay, o cómo repartirlo en varias citas
  const [texto, setTexto] = useState('')
  const [todos, setTodos] = useState(false) // la lista empieza corta: las mejores opciones y «Ver más»
  const [abreBusca, setAbreBusca] = useState(false) // búsqueda por nombre: ocupa el lugar de la lista mientras está abierta
  const buscando = abreBusca
  // Por nombre, pero sin salir de lo que ya eligió: ni la otra modalidad ni quien no hace ninguno de sus servicios
  const porNombre = useMemo(() => (abreBusca && texto.trim().length > 1 ? buscarPorNombre({ datos, texto, modalidad, servicio, ubic }).filter((x) => !(modoElegido && x.aparte === 'modalidad') && !(servicio.length && x.faltan.length === servicio.length)) : []), [datos, texto, abreBusca, modalidad, modoElegido, servicio, ubic])
  const items = buscando ? porNombre : completos
  const enOtra = useMemo(() => (completos.length || !servicio.length ? 0 : buscarNegocios({ datos, modalidad: otra, servicio, ubic, habla }).completos.length), [datos, otra, servicio, ubic, habla, completos.length])
  const plan = useMemo(() => (datos.cargado && !completos.length && servicio.length ? repartir({ datos, servicio, ubic, habla, lang, modalidad, solo: enOtra > 0, max: enOtra ? 1 : 3 }) : null), [datos, completos.length, enOtra, servicio, ubic, habla, lang, modalidad])
  // Con «Disponibilidad» elegida manda la próxima hora libre de verdad, y se ve en cada tarjeta
  const porHora = orden === 'disponibilidad' && !buscando && servicio.length > 0
  const MUESTRA = 5, corta = !buscando && !todos && items.length > MUESTRA + 1
  const proximas = useProximas({ api, datos, ubic, servicio, mias: misHoras, lista: porHora ? items : aCasa ? (corta ? items.slice(0, MUESTRA) : items) : [] })
  const cuando = (it) => { const x = proximas.get(it.salon.id); return x ? `${x.dia}${x.hora}` : '9' }
  // Lo que se toca, en el mapa o en la lista, se amplía en su mismo sitio: el orden elegido no cambia
  const lista = porHora ? [...items].sort((a, b) => cuando(a).localeCompare(cuando(b))) : items
  const elegido = items.find((it) => it.salon.id === sel)
  const reordenar = (cambio) => mover('orden', () => { setReordenada(true); cambio() }, { clave: 'orden' })
  const elegirEnMapa = (id) => { if (id === sel) return; vibrar(); mover('orden', () => { setReordenada(true); setSel(id) }, { clave: 'orden', scroll: verAbierta }) }
  // Tocar la tarjeta la amplía con sus fotos; otra vez, la cierra. «Reservar» va directo a la fecha y la hora si ofrece todo lo elegido
  const [tocado, tocar] = useReservar()
  const elegirEnLista = (id) => { vibrar(); mover('orden', () => { setReordenada(true); setSel(id === sel ? null : id) }, { clave: 'orden', scroll: id === sel ? null : verAbierta }) }
  const abrir = (it, agenda) => { marcado.current = it.salon.id; if (it.aparte === 'modalidad') setModalidad(otra); onAbrir(it.salon.id, window.scrollY, agenda) }
  const reservar = (it) => tocar(it.salon.id, () => abrir(it, servicio.length > 0 && !it.faltan.length && it.aparte !== 'modalidad'))

  const nombres = (cs) => cs.map((c) => servicioNombre(c, lang)).join(' + ')
  const visibles = corta && !(lista.indexOf(elegido) >= MUESTRA) ? lista.slice(0, MUESTRA) : lista // si tocó en el mapa una de más abajo, se muestran todas
  const abrirBusca = (si) => mover('fundido', () => { setAbreBusca(si); setTexto(''); setSel(null); setReordenada(true) }, { scroll: 0 })
  const hhmm = (h) => String(h || '').slice(0, 5)

  return (
    <section className="i4">
      <header className="i3-cab"><MarcaLinea /><BotonCuenta /></header>
      <div className="i3-titulo i4-cabeza"><button type="button" className="icon-btn" aria-label={t('volver')} onClick={buscando ? () => abrirBusca(false) : onVolver}><Icono n="atras" /></button>
        {modoElegido || buscando ? <h2 className="i4-titulo">{t(modalidad === 'domicilio' ? 'pros_a_domicilio' : 'salones_corto')}</h2> : <PestanasModalidad t={t} modalidad={modalidad} setModalidad={setModalidad} />}</div>
      {/* Lo que pidió, en una línea: confirma que la lista responde a eso y deja cambiarlo */}
      <div className="i4-pedido">
        <p><span>{servicio.length ? nombres(servicio) : t('servicios')}</span><button type="button" onClick={onAgregar} aria-label={t('cambiar_servicios')}>{t(servicio.length ? 'cambiar' : 'agregar')}</button></p>
        {modalidad === 'domicilio' && <p><small>{t('van_a')} {ubic.aprox ? t('ubicacion_aprox_corta') : t('tu_ubicacion')}</small>{ubic.aprox && <button type="button" onClick={pedirUbicacion}>{t('usar_ubicacion')}</button>}</p>}
      </div>
      {buscando && <>
        <form className="i4-buscador" role="search" onSubmit={(e) => { e.preventDefault(); document.activeElement?.blur() }}>
          <Icono n="lupa" size={16} />
          <input type="search" enterKeyHint="search" autoComplete="off" autoFocus value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={t(modalidad === 'domicilio' ? 'busca_pro' : 'busca_salon')} aria-label={t(modalidad === 'domicilio' ? 'busca_pro' : 'busca_salon')} />
          <button type="button" aria-label={t('cerrar_busqueda')} onClick={() => abrirBusca(false)}>✕</button>
        </form>
        {texto.trim().length > 1 && datos.cargado && <p className="i4-hallados" role="status">{porNombre.length ? t(porNombre.length === 1 ? 'hallado_1' : 'hallados_n').replace('{n}', porNombre.length) : t(modalidad === 'domicilio' ? 'sin_nombre_dom' : 'sin_nombre_salon').replace('{x}', texto.trim())}</p>}
      </>}
      {!buscando && <div className="dos-listas con-filtro">
        <Filtrar t={t} sinDistancia={aCasa} orden={aCasa && orden === 'distancia' ? '' : orden} habla={habla} onOrden={(k) => { vibrar(5); reordenar(() => setOrden(k)) }} onHabla={(k) => { vibrar(5); reordenar(() => setHabla(k)) }} />
      </div>}
      {/* En salón, siempre a la vista, también si nadie ofrece todo; solo se quita mientras se busca por nombre */}
      {!buscando && !aCasa && <div className="i4-mapa"><Mapa lang={lang} centro={ubic} radioKm={8} items={items} seleccionado={sel} onSelect={elegirEnMapa} /></div>}
      {!datos.cargado && <Esqueleto n={4} alto={62} />}
      {!buscando && luego.length > 0 && <div className="i4-luego" role="status"><span>{t('reparto_luego')} <b>{nombres(luego)}</b></span><button type="button" onClick={onSinLuego}>{t('quitar')}</button></div>}
      {!buscando && !completos.length && datos.cargado && (
        <div className="i4-nadie" role="status">
          <b>{servicio.length > 1 ? t(modalidad === 'domicilio' ? 'nadie_todo_dom' : 'nadie_todo_salon').replace('{n}', servicio.length) : t('sin_resultados')}</b>
          {habla && <button className="btn borde" onClick={() => { vibrar(5); reordenar(() => setHabla('')) }}>{t('todos_idiomas')}</button>}
          {enOtra > 0 && <button className="btn primario" onClick={() => setModalidad(otra)}>{t(otra === 'domicilio' ? 'todo_en_dom' : 'todo_en_salon').replace('{n}', enOtra)}</button>}
          {plan?.planes.length > 0 && servicio.length > 1 && !(enOtra && plan.sinNadie.length) && <>
            <p>{t(enOtra ? (modalidad === 'domicilio' ? 'reparto_dom' : 'reparto_salon') : 'reparto_txt').replace('{n}', plan.planes[0].length)}</p>
            {plan.planes.map((p, i) => (
              <div key={i} className="reparto">
                <ol>{p.map((g) => <li key={g.servicios.join()}><span><b>{nombres(g.servicios)}</b><small>{[g.salon > 0 && t(g.salon === 1 ? 'rep_salon_1' : 'rep_salon_n').replace('{n}', g.salon), g.domicilio > 0 && t(g.domicilio === 1 ? 'rep_dom_1' : 'rep_dom_n').replace('{n}', g.domicilio)].filter(Boolean).join(' · ')}</small></span></li>)}</ol>
                <button className={`btn ${i || enOtra ? 'borde' : 'primario'}`} onClick={() => { vibrar(); onRepartir(p) }}>{t(p.length > 1 ? 'reparto_empezar' : 'reparto_ver')}</button>
              </div>
            ))}
          </>}
          {plan?.sinNadie.length > 0 && !enOtra && servicio.length > 1 && <p>{t('reparto_nadie').replace('{x}', nombres(plan.sinNadie))}</p>}
        </div>
      )}
      {lista.length > 0 && <GuiaReservar lang={lang} domicilio={modalidad === 'domicilio'} />}
      <ul className={`i4-lista ${reordenada ? '' : 'entra'}`} data-grupo>
        {visibles.map((it) => (
          <li key={it.salon.id} data-vt={`orden|fila-${it.salon.id}`}>
            <div className={`i4-tarjeta ${it === elegido ? 'sel abierta' : ''}`}>
              <button type="button" className="i4-marcar" aria-expanded={it === elegido} onClick={() => elegirEnLista(it.salon.id)}>
              <FotoPerfil src={it.salon.foto} nombre={it.salon.nombre} className="i4-ico" data-vt={`salon-${it.salon.id}|foto`}>{modalidad === 'domicilio' ? <IconoDomicilio alto={24} /> : <IconoSalon ancho={24} alto={24} />}</FotoPerfil>
              <span className="i4-txt">
                <b data-vt={`salon-${it.salon.id}|titulo`}>{it.salon.nombre}{it.salon.es_demo && <i className="ejemplo">{t('ejemplo')}</i>}</b>
                {it.persona && <small>{t('con')} <b>{it.persona}</b></small>}
                {it.aparte && <span className="i4-falta">{it.aparte === 'lejos' ? t('fuera_zona') : t(modalidad === 'domicilio' ? 'solo_salon' : 'solo_domicilio')}</span>}
                <small>{it.distancia != null && `${it.distancia.toFixed(1)} ${t('km')} · `}{it.prom ? `${it.prom.toFixed(1)} ★` : t('nuevo_corto')} · {servicio.length > 1 && !it.faltan.length ? `${t('total')}\u00a0${dinero(it.precioDesde)}` : `${t('desde')}\u00a0${dinero(it.precioDesde)}`}</small>
                {it.faltan.length > 0 && <span className="i4-falta">{servicio.length > 1 && <b>{t('n_de_m').replace('{n}', servicio.length - it.faltan.length).replace('{m}', servicio.length)}</b>}{servicio.length > 1 && ' · '}{t('falta')} {it.faltan.map((c) => servicioNombre(c, lang)).join(', ')}</span>}
                {proximas.get(it.salon.id) ? <span className="i4-proxima">{t('proxima_hora')} <b>{cuandoCorto(proximas.get(it.salon.id), lang, t)}</b></span> : <span>{t('abierto')} · {hhmm(it.salon.hora_apertura)}–{hhmm(it.salon.hora_cierre)}</span>}
              </span>
              </button>
              <BotonReservar lang={lang} nombre={it.salon.nombre} puesta={tocado === it.salon.id} onReservar={() => reservar(it)} />
              {it === elegido && <Previa lang={lang} api={api} salon={it.salon} onPerfil={() => abrir(it, false)} />}
            </div>
          </li>
        ))}
      </ul>
      {!buscando && datos.cargado && <div className="i4-final">
        {visibles.length < lista.length && <button type="button" className="btn borde" onClick={() => { vibrar(5); setReordenada(true); setTodos(true) }}>{t('ver_n_mas').replace('{n}', lista.length - visibles.length)}</button>}
        <button type="button" className="btn primario i4-abre" onClick={() => abrirBusca(true)}><Icono n="lupa" size={20} />{t(modalidad === 'domicilio' ? 'conoces_pro' : 'conoces_salon')}</button>
      </div>}
    </section>
  )
}

/* ---------------------------------------------------------------- salón y reserva */
// Servicios de una cita (una cita puede tener varios)
function serviciosDe(c) { return c.servicios?.length ? c.servicios : [c.servicio_clave] }
function nombresServicios(c, lang) { return serviciosDe(c).map((k) => servicioNombre(k, lang)).join(' + ') }
const cuantos = (n, t) => `${n} ${n === 1 ? t('servicio_1') : t('servicios_n')}`
function duracionTexto(min) { const h = Math.floor(min / 60), m = min % 60; return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min` }

// Pagar con Yappy una cita ya confirmada: abre el link del negocio; si no tiene, copia su número. El negocio la marca pagada
function PagarYappy({ t, s, total, setAviso }) {
  const conLink = linkYappyValido(s.yappy_link)
  if (!conLink && !s.yappy) return null
  const copiar = (x, m) => navigator.clipboard?.writeText(x).then(() => setAviso(m), () => {})
  const monto = (total / 100).toFixed(2)
  return (
    <div className="pagar-yappy">
      {conLink
        ? <a className="btn primario" href={s.yappy_link} target="_blank" rel="noreferrer noopener" onClick={() => copiar(monto, t('monto_copiado').replace('{m}', dinero(total)))}><IconoPago n="yappy" />{t('pagar_yappy').replace('{m}', dinero(total))}</a>
        : <button className="btn primario" onClick={() => copiar(s.yappy, t('yappy_copiado').replace('{n}', s.yappy))}><IconoPago n="yappy" />{t('copiar_yappy').replace('{n}', s.yappy)}</button>}
      <small>{t(conLink ? 'pagar_yappy_txt' : 'copiar_yappy_txt').replace('{m}', dinero(total)).replace('{s}', s.nombre)}</small>
    </div>
  )
}

// I5 · Perfil del salón → I6 · Agenda y confirmación → I7 · Pago
function SalonPerfil({ t, lang, api, datos, sesion, ubic, modalidad, serviciosIniciales = [], detalles = {}, pedido = null, proInicial = '', reprogramar = null, codigoInicial = '', salonId, misCitas = [], luego = [], sinTerminar, atras: atrasRef, onPaso, onVolver, onReservado, onBuscarTodos, setAviso, pedirLogin, sesionCerrada, cargarDatos }) {
  const salon = datos.salones.find((s) => s.id === salonId)
  const modo = reprogramar?.modalidad ?? modoDe(salon, modalidad)
  // Solo lo que ofrece en la modalidad de esta cita
  const precios = datos.precios.filter((p) => p.salon_id === salonId && (reprogramar || ofreceEn(p, modo)))
  const equipo = datos.equipo.filter((e) => e.salon_id === salonId)
  const resenas = datos.resenas.filter((r) => r.salon_id === salonId).sort((a, b) => b.created_at.localeCompare(a.created_at))
  const prom = promedio(resenas)
  const galeria = useGaleria(api, salonId)
  const [elegidos, setElegidos] = useState(() => serviciosIniciales.filter((c) => precios.some((p) => p.servicio_clave === c)))
  // Lo que pidió y este negocio no ofrece: no sigue hasta que ella decida dejarlo para otra cita
  const noOfrece = reprogramar ? [] : serviciosIniciales.filter((c) => !precios.some((p) => p.servicio_clave === c))
  const [acepta, setAcepta] = useState(false)
  const decide = noOfrece.length > 0 && !acepta
  const faltan = [...noOfrece, ...luego.filter((c) => !noOfrece.includes(c) && !elegidos.includes(c))]
  const [paso, ponerPaso] = useState(reprogramar || (pedido?.agenda && !noOfrece.length) ? 'agenda' : 'perfil')
  const setPaso = (p) => mover(p === 'perfil' || (p === 'agenda' && paso === 'pago') ? 'atras' : p === 'listo' ? 'fundido' : 'adelante', () => ponerPaso(p), { scroll: 0 })
  // Mientras falta elegir el pago y confirmar, la barra de abajo pregunta antes de salir
  useEffect(() => { if (sinTerminar) sinTerminar.current = paso === 'pago'; return () => { if (sinTerminar) sinTerminar.current = false } }, [paso, sinTerminar])
  // Cita solicitada: unos segundos para leerla y pasa sola a Citas. Si quedaron servicios por buscar, espera a la clienta
  const [eligeCalendario, setEligeCalendario] = useState(false) // mientras elige su calendario, la pantalla la espera
  const alReservar = useRef(onReservado); alReservar.current = onReservado
  useEffect(() => {
    if (paso !== 'listo' || faltan.length || eligeCalendario) return
    const id = setTimeout(() => alReservar.current?.(), 10000)
    return () => clearTimeout(id)
  }, [paso, faltan.length, eligeCalendario])
  // «Atrás» del teléfono o del navegador: del pago a la hora, de la hora a la ficha y de la ficha a la lista
  // Si entró directo a la agenda («Reservar» en la lista, o al reprogramar), volver regresa a donde estaba y no a la ficha
  const [directo] = useState(paso === 'agenda')
  const nPaso = paso === 'pago' ? (directo ? 1 : 2) : paso === 'agenda' && !directo ? 1 : 0
  useEffect(() => { onPaso?.(nPaso); return () => onPaso?.(0) }, [nPaso]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (atrasRef) atrasRef.current = () => { if (enviando) return; if (paso === 'pago') { setError(''); setPaso('agenda') } else if (paso === 'agenda' && !directo) setPaso('perfil'); else if (paso === 'listo') onReservado?.(faltan); else onVolver() } })
  // Una dueña no se reserva a sí misma: lo que anota a mano va en su agenda
  const [esMio, setEsMio] = useState(false)
  useEffect(() => {
    if (!api || !sesion || !salonId) { setEsMio(false); return }
    let sigue = true
    api.from('salones').select('id, owner_id').eq('id', salonId).eq('owner_id', sesion.user.id).maybeSingle().then(({ data }) => { if (sigue) setEsMio(!!data && data.owner_id === sesion.user.id) })
    return () => { sigue = false }
  }, [api, sesion, salonId])
  const [pestana, ponerPestana] = useState('servicios')
  const setPestana = (p) => mover('fundido', () => ponerPestana(p))
  // Al reprogramar se abre en el día de la cita, no en hoy
  const diaInicial = pedido?.fecha ?? (reprogramar && new Date(reprogramar.inicio) > new Date() ? new Date(reprogramar.inicio).toLocaleDateString('en-CA', { timeZone: 'America/Panama' }) : hoyPanamaISO())
  const [semana, setSemana] = useState(() => Math.max(0, Math.floor((Date.parse(diaInicial) - Date.parse(hoyPanamaISO())) / 6048e5)))
  const [fecha, setFecha] = useState(diaInicial)
  const [hora, setHora] = useState(pedido?.hora ?? '')
  const [pro, setPro] = useState(proInicial ? String(proInicial) : '')
  const [barrio, setBarrio] = useState('')
  const [casa, setCasa] = useState('') // calle y casa, edificio o apartamento
  const direccion = [barrio.trim(), casa.trim()].filter(Boolean).join(', ')
  const [puntos, setPuntos] = useState({}) // punto en el mapa que marcó, por dirección guardada o 'nueva'
  const [hayMapa, setHayMapa] = useState(mapaDisponible)
  const [faltaHora, setFaltaHora] = useState(false) // tocó el botón sin elegir la hora
  const ponerDireccion = (x) => { const i = x.indexOf(','); setBarrio(i < 0 ? x : x.slice(0, i)); setCasa(i < 0 ? '' : x.slice(i + 1).trim()) }
  const [dirs, setDirs] = useState([]) // direcciones guardadas de la clienta, la principal primero
  const [dirId, setDirId] = useState('nueva')
  const [guardarDir, setGuardarDir] = useState(false)
  const [etiquetaDir, setEtiquetaDir] = useState('') // con qué nombre se guarda la nueva; vacío = el propuesto
  const [todasDirs, setTodasDirs] = useState(false)
  const [cambiaDir, setCambiaDir] = useState(false) // tocó «Cambiar»: salen las demás opciones de lugar
  const [abreNota, setAbreNota] = useState(false) // tocó «Agregar un detalle»
  const [nota, setNota] = useState(reprogramar?.nota ?? '') // lo que quiere contarle al negocio
  const dichos = (en) => textoDetalles(detalles, elegidos, en)
  const [metodo, setMetodo] = useState(reprogramar?.metodo_preferido ?? '')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [ocupados, setOcupados] = useState([])
  const mias = useMemo(() => misCitas.filter((c) => c.id !== reprogramar?.id).map(({ id, salon_id, inicio, fin }) => ({ id, salon_id, inicio, fin, mia: true })), [misCitas, reprogramar]) // sus otras citas: esas horas no se pueden elegir
  const [buscaDia, setBuscaDia] = useState(!pedido?.hora) // al abrir la agenda busca el primer día con espacio, desde el que pidió; se apaga al elegir
  const [codigo, setCodigo] = useState(codigoInicial)
  const [codigoTxt, setCodigoTxt] = useState(codigoInicial)
  const [promo, setPromo] = useState(null)
  const [verCodigo, setVerCodigo] = useState(false)
  const cajaCodigo = useRef(null)
  // Dónde sería la cita: con eso la base quita las horas a las que la profesional no llegaría. A unos 100 m, para no consultar por cada ajuste
  const dirElegida = dirs.find((d) => d.id === dirId), suPunto = puntos[dirElegida?.id ?? 'nueva'] ?? (dirElegida?.lat != null ? dirElegida : ubic.aprox || !enPanama(ubic) ? null : ubic)
  const [aLat, aLng] = modo === 'domicilio' && suPunto ? [suPunto.lat, suPunto.lng].map((x) => Math.round(x * 1000) / 1000) : [null, null]
  const horaPuesta = useRef(hora); horaPuesta.current = hora
  const cerrarCodigo = () => { setCodigo(''); setCodigoTxt(''); setPromo(null); setVerCodigo(false) }
  const pidiendoCodigo = paso === 'agenda' && !promo?.valido && (verCodigo || !!codigoTxt)
  // Tocar afuera: si está vacío o el código no sirve, se cierra; si escribió uno sin aplicar, se revisa para no perder el descuento
  useEffect(() => {
    if (!pidiendoCodigo) return
    const afuera = (e) => {
      if (cajaCodigo.current?.contains(e.target)) return
      if (codigoTxt.trim() && !promo) setCodigo(codigoTxt.trim().toUpperCase()); else cerrarCodigo()
    }
    const id = setTimeout(() => document.addEventListener('click', afuera))
    return () => { clearTimeout(id); document.removeEventListener('click', afuera) }
  }, [pidiendoCodigo, codigoTxt, promo]) // eslint-disable-line react-hooks/exhaustive-deps
  // Embudo del reporte de valor: vista del perfil e inicio de reserva (sin datos personales)
  useEffect(() => { if (api && salonId) api.rpc('registrar_visita', { p_salon: salonId, p_tipo: 'perfil' }).then(() => {}) }, [api, salonId])
  useEffect(() => { if (api && salonId && paso === 'agenda') api.rpc('registrar_visita', { p_salon: salonId, p_tipo: 'reserva' }).then(() => {}) }, [api, salonId, paso])
  const dias28 = Array.from({ length: 28 }, (_, i) => hoyPanamaISO(i))
  const cargarOcupados = useCallback(async () => {
    if (!api || !salonId) return
    // En un salón la hora está libre si alguien del equipo hace esos servicios y no tiene otra cita
    const { data } = await api.rpc('horas_tomadas', { p_salon: salonId, p_dia: fecha, p_servicios: elegidos, p_pro: pro ? Number(pro) : null, p_reprograma: reprogramar?.id ?? null, ...(aLat != null && { p_lat: aLat, p_lng: aLng }) })
    const lista = data ?? []
    if (buscaDia) {
      const sal = datos.salones.find((x) => x.id === salonId), i = dias28.indexOf(fecha)
      const min = datos.precios.filter((p) => p.salon_id === salonId && elegidos.includes(p.servicio_clave)).reduce((n, p) => n + p.duracion_min, 0)
      // Si este día no tiene espacio, pasa al siguiente que lo tenga por horario; el efecto vuelve a revisar sus citas
      if (sal && min && i >= 0 && !horasLibres(sal, min, fecha, [...lista, ...mias], !!reprogramar).length) {
        const sig = dias28.findIndex((d, k) => k > i && horasLibres(sal, min, d, [], false).length)
        if (sig > 0) { setFecha(dias28[sig]); setSemana(Math.floor(sig / 7)); return }
      }
      setBuscaDia(false)
    }
    setOcupados(lista)
    // Cambió la dirección y a la hora elegida ya no llegaría: se dice y se elige otra
    const puesta = horaPuesta.current && modo === 'domicilio' && instantePanama(fecha, horaPuesta.current).getTime()
    if (puesta && lista.some((o) => o.exacto && new Date(o.inicio).getTime() === puesta)) { setHora(''); setError(t('hora_no_llega')) }
  }, [api, salonId, fecha, buscaDia, datos, elegidos, reprogramar, pro, mias, aLat, aLng]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (paso === 'agenda') cargarOcupados() }, [paso, cargarOcupados])
  useEffect(() => { if (paso === 'agenda') return cadaTanto(cargarOcupados, 30000) }, [paso, cargarOcupados])
  // El código se valida en el servidor cada vez que cambian los servicios, la fecha o la hora
  useEffect(() => {
    if (!api || !codigo || !salonId || paso === 'listo') { if (!codigo) setPromo(null); return }
    const sal = datos.salones.find((x) => x.id === salonId)
    const modoP = modoDe(sal, modalidad)
    api.rpc('validar_codigo', { p_codigo: codigo, p_salon: salonId, p_servicios: elegidos, p_inicio: hora ? instantePanama(fecha, hora).toISOString() : null, p_modalidad: modoP })
      .then(({ data }) => setPromo(data ?? { valido: false, motivo: t('err_general') }))
  }, [api, codigo, salonId, elegidos, fecha, hora, paso])
  const [quienes, setQuienes] = useState(null)
  useEffect(() => {
    if (!api || !salonId || !elegidos.length) { setQuienes(null); return }
    let vivo = true
    api.rpc('equipo_que_hace', { p_salon: salonId, p_servicios: elegidos }).then(({ data, error: e }) => { if (vivo && !e && data) { setQuienes(data); setPro((x) => (x && !data.includes(Number(x)) ? '' : x)) } })
    return () => { vivo = false }
  }, [api, salonId, elegidos])
  const uid = sesion?.user?.id
  const dirPropuesta = useRef(false), guardarPropuesto = useRef(false)
  // El registro no pide el celular: si falta en su cuenta, se pide aquí una sola vez. null = no hay nada que pedir
  const [celular, setCelular] = useState(null)
  const [celGuardado, setCelGuardado] = useState('') // el de su cuenta: sale en una línea y se corrige ahí mismo
  const perfilNuevo = useRef(false)
  useEffect(() => {
    if (!api || !uid || paso !== 'agenda') return
    let vivo = true
    api.from('perfiles').select('telefono').eq('usuario_id', uid).maybeSingle().then(({ data, error: e }) => {
      if (!vivo || e) return
      perfilNuevo.current = !data
      setCelGuardado(celularValido(data?.telefono) ? formatoCelular(data.telefono) : '')
      setCelular((x) => (celularValido(data?.telefono) ? null : x ?? formatoCelular(data?.telefono)))
    })
    return () => { vivo = false }
  }, [api, uid, paso])
  useEffect(() => {
    if (!api || !uid || paso !== 'agenda') return
    let vivo = true
    api.from('direcciones').select('*').eq('usuario_id', uid).order('principal', { ascending: false }).order('created_at').then(({ data }) => {
      if (!vivo) return
      const lista = data ?? [], antes = reprogramar?.modalidad === 'domicilio' ? reprogramar.direccion_servicio ?? '' : ''
      setDirs(lista)
      if (!lista.length && !guardarPropuesto.current) { guardarPropuesto.current = true; setGuardarDir(true) } // la primera queda guardada, salvo que quite la marca
      // Se propone la principal; al reprogramar, la misma de la cita. Lo que ya escribió no se toca
      if (direccion || dirPropuesta.current) return
      dirPropuesta.current = true
      const igual = antes && lista.find((d) => direccionCompleta(d) === antes)
      if (antes && !igual) { setDirId('nueva'); ponerDireccion(antes); if (reprogramar.destino_lat != null) setPuntos((x) => ({ ...x, nueva: { lat: reprogramar.destino_lat, lng: reprogramar.destino_lng } })) } else setDirId((igual || lista[0])?.id ?? 'nueva')
    })
    return () => { vivo = false }
  }, [api, uid, paso]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!salon) return null

  const guardada = dirs.find((d) => d.id === dirId)
  // El punto: el que marcó; si no, el de la dirección guardada o, en una nueva, donde está ahora
  const clavePunto = guardada?.id ?? 'nueva'
  const punto = puntos[clavePunto] ?? (guardada ? (guardada.lat != null && guardada.lng != null ? { lat: guardada.lat, lng: guardada.lng } : null) : ubic.aprox || !enPanama(ubic) ? null : { lat: ubic.lat, lng: ubic.lng })
  // Al marcar el punto se proponen barrio y calle. Lo que escribió la clienta no se toca: solo se llena lo vacío o lo propuesto antes
  const propuesta = useRef({ barrio: '', calle: '', numero: '' })
  const ultimoPunto = useRef(0)
  const [propuso, setPropuso] = useState(false)
  const [lugarAviso, setLugarAviso] = useState('') // '' | 'ubicando' | por qué no se pudo
  async function ponerPunto(p, clave = clavePunto) {
    vibrar(5); setError('')
    if (!enPanama(p)) { setLugarAviso('fuera_panama'); return }
    setLugarAviso(''); setPuntos((x) => ({ ...x, [clave]: p }))
    const turno = ++ultimoPunto.current
    if (clave !== 'nueva') return
    const d = await direccionDelPunto(p, lang)
    if (turno !== ultimoPunto.current) return // ya marcó otro punto
    const antes = propuesta.current
    const nueva = d ?? { barrio: '', calle: '', numero: '' }
    propuesta.current = nueva
    setBarrio((x) => (!x.trim() || x === antes.barrio ? nueva.barrio : x))
    setCasa((x) => (!x.trim() || x === antes.calle ? nueva.calle : x))
    setPropuso(Boolean(d))
  }
  // La calle sola no basta para llegar: falta la casa o el edificio
  const soloCalle = !guardada && !propuesta.current.numero && casa.trim() !== '' && casa.trim() === propuesta.current.calle
  // Al elegir un lugar se cierran las opciones y queda a la vista solo el elegido
  const usarDir = (id) => { setError(''); setLugarAviso(''); setCambiaDir(false); setDirId(id) }
  // Donde está ahora es una dirección nueva: no mueve el punto de una guardada
  const puntoAqui = () => {
    if (!navigator.geolocation) { setLugarAviso('sin_ubicacion'); return }
    setLugarAviso('ubicando')
    navigator.geolocation.getCurrentPosition((p) => { usarDir('nueva'); ponerPunto({ lat: p.coords.latitude, lng: p.coords.longitude }, 'nueva') }, () => setLugarAviso('sin_ubicacion'), { enableHighAccuracy: true, timeout: 8000 })
  }
  // Una guardada con su punto ya está completa: el mapa solo sale si falta marcarlo o si la dirección es nueva
  const conMapa = hayMapa && !(guardada && guardada.lat != null && guardada.lng != null)
  const nombreDir = (x) => (t(`etq_${x}`) === `etq_${x}` ? x : t(`etq_${x}`))
  const etiqueta = etiquetaDir || (dirs.some((d) => d.etiqueta === 'Casa') ? 'Otra' : 'Casa')
  const dirsVistas = todasDirs || dirs.length <= 3 ? dirs : dirs.filter((d, n) => n < 3 || d.id === dirId)
  const lugarServicio = guardada ? direccionCompleta(guardada) : direccion
  const nombres = (cs) => cs.map((c) => servicioNombre(c, lang)).join(' + ')
  const lineas = elegidos.map((c) => precios.find((p) => p.servicio_clave === c)).filter(Boolean)
  const descuento = promo?.valido ? promo.descuento_centavos : 0
  const total = lineas.reduce((n, p) => n + p.precio_centavos, 0)
  const minutos = lineas.reduce((n, p) => n + p.duracion_min, 0)
  const alternar = (c) => { vibrar(); setElegidos((xs) => (xs.includes(c) ? xs.filter((x) => x !== c) : [...xs, c])); setHora('') }
  const dias = [0, 1, 2, 3, 4, 5, 6].map((i) => hoyPanamaISO(semana * 7 + i))
  // Oculta los horarios que se cruzan con citas activas de otras clientas (y, al reprogramar, no con la propia)
  const slots = horasLibres(salon, minutos, fecha, [...ocupados, ...mias], !!reprogramar)
    .filter((h) => !reprogramar || instantePanama(fecha, h).getTime() !== new Date(reprogramar.inicio).getTime()) // la hora que ya tiene no es un cambio
  // «12:30 a 2:15 p. m.»: el periodo se repite solo si cambia entre el inicio y el fin
  const rango = (() => {
    if (!hora) return ''
    const f = Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3)) + minutos
    const [a, pa] = hora12(hora, lang), [b, pb] = hora12(`${String(Math.floor(f / 60) % 24).padStart(2, '0')}:${String(f % 60).padStart(2, '0')}`, lang)
    return `${a}${pa !== pb ? ` ${pa}` : ''} ${t('hora_a')} ${b} ${pb}`.trim()
  })()
  // Sus otras citas de ese día: se le dice cuáles son y por qué esas horas no se pueden elegir
  const delDia = mias.filter((c) => new Date(c.inicio).toLocaleDateString('en-CA', { timeZone: 'America/Panama' }) === fecha)
  const avisoChoca = delDia.length ? <p className="choca" role="status">{delDia.map((c) => t('ya_a_esa_hora').replace('{n}', datos.salones.find((x) => x.id === c.salon_id)?.nombre ?? '').replace('{h}', fechaHora(c.inicio, lang)).replace('..', '.')).join(' ')}</p> : null
  const medios = mediosDe(salon), medio = medios.includes(metodo) ? metodo : medios.length === 1 ? medios[0] : ''
  const indep = salon.tipo === 'independiente', ficha = textoFicha(lang)
  // Quien trabaja sola no tiene equipo que elegir: la cita es con ella
  const conEquipo = !indep && equipo.length > 1
  // Solo se puede elegir a quien hace todo lo que pidió
  const pueden = !conEquipo || !elegidos.length || !quienes ? null : new Set(quienes)
  const estilista = equipo.find((e) => String(e.id) === pro)
  const distancia = salon.tipo === 'independiente' ? null : distanciaKm(ubic, salon) // ella va hasta la clienta: su barrio no es una distancia

  // De la agenda al pago: aquí todavía no se crea nada
  // Sin hora, el botón lleva a la barra de horas y dice qué falta, en vez de quedarse apagado
  function pedirHora() {
    vibrar(5); setError(''); setFaltaHora(true)
    requestAnimationFrame(() => {
      const zona = document.querySelector('.elige-hora')
      zona?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
      zona?.querySelector('[role="slider"]')?.focus({ preventScroll: true })
    })
  }
  async function continuar() {
    setError('')
    if (esMio) { setError(t('es_tuyo')); return }
    if (codigoTxt.trim() && !promo) { setCodigo(codigoTxt.trim().toUpperCase()); return } // primero se revisa el código, para que vea el total correcto
    if (!sesion) { setAviso(t('inicia_para_reservar')); pedirLogin(); return }
    // Con solo «Panamá» la profesional no puede llegar. Si la guardada está incompleta, se abre para terminarla
    if (modo === 'domicilio' && !(guardada ? direccionClara(lugarServicio) : barrioYCasa(barrio, casa) && !soloCalle)) {
      if (guardada) { ponerDireccion([guardada.direccion, guardada.detalle].filter(Boolean).join(', ')); setPuntos((x) => ({ ...x, nueva: punto })); setDirId('nueva') }
      setError(t(soloCalle ? 'falta_casa' : 'falta_direccion')); return
    }
    if (modo === 'domicilio' && hayMapa && !punto) { setError(t('falta_punto')); return }
    if (celular !== null) {
      if (!celularValido(celular)) { setError(t(celular.trim() ? 'celular_mal' : 'falta_celular')); document.querySelector('.celular-cita input')?.focus(); return }
      setEnviando(true)
      const { error: e } = await api.from('perfiles').upsert({ usuario_id: uid, telefono: celular.trim(), ...(perfilNuevo.current ? { nombre: (sesion.user.name ?? '').slice(0, 60) } : {}) }, { onConflict: 'usuario_id' })
      setEnviando(false)
      if (e) { setError(t('err_general')); return }
      setCelGuardado(celular); setCelular(null)
    }
    setPaso('pago')
  }
  // La cita se crea una sola vez, al final y con su medio de pago
  async function confirmar() {
    setError('')
    if (!medio) { setError(t('elige_pago')); return }
    setEnviando(true)
    const { data: creada, error: e } = await api.from('citas').insert({
      ...(reprogramar ? { reprogramada_de: reprogramar.id } : {}),
      salon_id: salon.id, servicio_clave: elegidos[0], servicios: elegidos, inicio: instantePanama(fecha, hora).toISOString(),
      profesional_id: pro ? Number(pro) : null, modalidad: modo,
      direccion_servicio: modo === 'domicilio' ? lugarServicio : null,
      ...(modo === 'domicilio' && punto ? { destino_lat: punto.lat, destino_lng: punto.lng } : {}),
      nota: notaDe(detalles, elegidos, nota),
      clienta_nombre: sesion.user?.name || '', idioma: lang || 'es',
      codigo_promocion: promo?.valido ? promo.codigo : null, metodo_preferido: medio,
    }).select('id').maybeSingle()
    if (e && /cuenta está suspendida/i.test(e.message ?? '')) { setEnviando(false); setError(t('cuenta_suspendida')); return }
    if (e && /negocio es tuyo/i.test(e.message ?? '')) { setEnviando(false); setError(t('es_tuyo')); return }
    if (e && /otra cita a esa hora/i.test(e.message ?? '')) { setEnviando(false); setHora(''); setPaso('agenda'); setError(t('ya_a_esa_hora_corto')); return }
    if (e && /un evento a esa hora/i.test(e.message ?? '')) { setEnviando(false); setHora(''); setPaso('agenda'); setError(t('evento_a_esa_hora')); return }
    if (e && /recibiendo solicitudes/i.test(e.message ?? '')) { setEnviando(false); setError(t('no_recibe')); cargarDatos(); return }
    if (e && /no hace ese servicio/i.test(e.message ?? '')) { setEnviando(false); setPro(''); setError(t('ella_no_lo_hace')); setPaso('agenda'); return }
    if (e && /no ofrece/i.test(e.message ?? '')) { setEnviando(false); setError(t('ya_no_ofrece')); cargarDatos(); return }
    if (e && /falta tu celular/i.test(e.message ?? '')) { setEnviando(false); setCelular(''); setPaso('agenda'); setError(t('falta_celular')); return }
    if (e && /falta la dirección/i.test(e.message ?? '')) { setEnviando(false); setPaso('agenda'); setError(t('falta_direccion')); return }
    if (e && /medio de pago/i.test(e.message ?? '')) { setEnviando(false); setMetodo(''); setError(t('elige_pago')); cargarDatos(); return }
    if (e && !(await api.auth.getSession().catch(() => null))?.data?.session) { setEnviando(false); sesionCerrada(); return }
    if (e) { setEnviando(false); const ocupado = e.code === 'WRITE_CONFLICT' || /ocupado/i.test(e.message ?? ''); setError(ocupado ? t('horario_ocupado') : /código/i.test(e.message ?? '') ? e.message.replace(/^.*Código no válido: /, '') : t('err_general')); if (ocupado) { setHora(''); setPaso('agenda') } return }
    if (reprogramar) {
      const { error: e2 } = await api.from('citas').update({ estado: 'cancelada' }).eq('id', reprogramar.id)
      if (e2) setAviso(t('no_reprogramada')); else if (creada) avisarCancelacion(api, creada.id)
    } else if (creada) avisarSolicitud(api, creada.id)
    if (modo === 'domicilio' && !guardada && guardarDir) {
      const { error: e3 } = await api.from('direcciones').insert({ etiqueta, direccion: lugarServicio, lat: punto?.lat ?? null, lng: punto?.lng ?? null, principal: !dirs.length })
      if (e3) setAviso(t('dir_no_guardada'))
    }
    // Una dirección guardada sin punto lo aprende de esta cita
    if (modo === 'domicilio' && guardada && guardada.lat == null && punto) await api.from('direcciones').update({ lat: punto.lat, lng: punto.lng }).eq('id', guardada.id)
    try { sessionStorage.setItem('fh_cita_nueva', `${salon.id}|${instantePanama(fecha, hora).getTime()}`) } catch { /* sin almacenamiento */ }
    entregarAvisos(api)
    setEnviando(false)
    setPaso('listo')
  }

  const boton = (activo, texto, icono, accion, nombre) => (
    <button className="confirma" disabled={!activo || enviando} aria-busy={enviando} onClick={accion} aria-label={nombre}>
      <span className="confirma-tecla"><span className="confirma-aro"><Icono n={icono} size={30} /></span></span>
      <span className="confirma-placa">{enviando ? t('cargando') : texto}</span>
    </button>
  )
  const detalle = (
    <>
      <ul className="lineas">
        {lineas.map((p) => <li key={p.servicio_clave}><span>{servicioNombre(p.servicio_clave, lang)}</span><span>{precioServ(p.precio_centavos)}</span></li>)}
        {descuento > 0 && <li className="rebaja"><span>{promo.codigo}</span><span>−{dinero(descuento)}</span></li>}
      </ul>
      <b data-hora={hora} className={hora ? 'cuando' : 'cuando falta'}>{partesDia(fecha, lang).join(' ')} · {hora ? rango : t('elige_hora')}{estilista ? ` · ${estilista.nombre}` : ''}</b>
      {elegidos.some((c) => soloAdultas(datos, c)) && <small className="otra-cita">{t('solo_adultas')}</small>}
      {faltan.length > 0 && <small className="otra-cita">{t('en_otra_cita')} {nombres(faltan)}</small>}
    </>
  )
  const politica = <details className="politica-linea"><summary>{t('cancela_gratis')} <u>{t('ver_politica')}</u></summary><p><b>{t('politica_titulo')}</b> {t('politica_txt')}</p></details>

  // I7 · Pago: último paso antes de reservar
  if (paso === 'pago') return (
    <section className="paso reservando">
      <Cabecera titulo={t('como_pagar')} onVolver={() => { setError(''); setPaso('agenda') }} />
      <p className="pago-guia">{t('pago_guia')}</p>
      <Deslizante className="medios" role="radiogroup" aria-label={t('como_pagar')} style={{ '--n': medios.length }}>
        {medios.map((k) => (
          <button key={k} type="button" role="radio" aria-checked={medio === k} className={medio === k ? 'sel' : ''} onClick={() => { vibrar(5); setError(''); setMetodo(k) }}>
            <IconoPago n={k} /><span aria-label={t(`mp_${k}`)}>{medios.length > 3 && ['transferencia', 'ach_xpress'].includes(k) ? t(`mb_${k}`) : t(`mp_${k}`)}</span>
          </button>
        ))}
      </Deslizante>
      {/* Lo que aplica a cada medio de pago. La política de cancelación va aparte, en «Ver política» */}
      <div className="medio-puntos" role="status" style={{ '--x': `${((medios.indexOf(medio) + 0.5) / medios.length) * 100}%` }}>{medio && <ul key={medio}>{t(`mc_${medio}`).replace('{q}', t(salon.tipo === 'independiente' ? 'q_pro' : 'q_salon')).split('|').map((x) => <li key={x}>{x}</li>)}</ul>}</div>
      <div className="cierre">
        {avisoChoca}
        {error && <p className="error" role="alert">{error}</p>}
        <div className="cierre-par">
          <div className="caja resumen" aria-label={t('resumen')} role="group">
            {detalle}
            <p className="lugar-texto">{salon.nombre}{modo === 'domicilio' ? ` · ${guardada ? guardada.direccion : lugarServicio}` : ` · ${salon.direccion || salon.zona_texto}`}</p>
            <div className="cierre-total"><span>{t('total')}</span><span className="cierre-cifra"><Cifra centavos={total - descuento} formato={dinero} /></span></div>
          </div>
          {boton(!!medio, medio ? t('confirmar') : t('elige_pago_corto'), 'check', confirmar, medio ? t('confirmar_cita') : t('elige_pago'))}
        </div>
        {politica}
      </div>
    </section>
  )

  // I7b · Cita solicitada
  if (paso === 'listo') return (
    <section className="paso cita-lista">
      <Celebracion titulo={t(reprogramar ? 'celebra_cambio' : 'celebra')} detalles={[fechaLarga(instantePanama(fecha, hora), lang), salon.nombre]}><div className="logo-grande"><Mariposa size={120} aletea /><span className="wordmark rosa">for her</span></div></Celebracion>
      <div className="exito solicitada" role="status">
        <span className="solicitada-ico"><Icono n="check" size={28} /></span>
        <b>{reprogramar ? t('reprogramada') : t('cita_solicitada')}</b>
        <small>{lineas.map((p) => servicioNombre(p.servicio_clave, lang)).join(' + ')}<br />{partesDia(fecha, lang).join(' ')} · {rango} · {salon.nombre}</small>
        <small>{t(modo === 'domicilio' ? 'pro_confirmara' : 'salon_confirmara')}</small>
      </div>
      <div className="pago-elegido"><span className="medio-ico"><IconoPago n={medio} /></span><p><b>{t('pagaras_con').replace('{m}', t(`mp_${medio}`))}</b><small>{t(`mn_${medio}`)}</small></p></div>
      <div className="fila-total"><span>{t('total')}</span><span>{dinero(total - descuento)}</span></div>
      <AgregarCalendario t={t} className="btn secundario" onAbierta={setEligeCalendario} evento={eventoDeCita({ t, salon, servicios: nombres(elegidos), inicio: instantePanama(fecha, hora), fin: instantePanama(fecha, hora).getTime() + minutos * 60000, modalidad: modo, direccion: lugarServicio, sitio: window.location.origin })} />
      {!faltan.length && !eligeCalendario && <p className="cita-lista-va">{t('a_mis_citas')}<i aria-hidden="true" /></p>}
      {faltan.length > 0 && <div className="pie-paso">
        <button className="btn primario" onClick={() => onReservado(faltan)}>{t('buscar_falta').replace('{x}', nombres(faltan))}</button>
        <button className="btn link" onClick={() => onReservado()}>{t('listo_reserve')}</button>
      </div>}
    </section>
  )

  // I6 · Agenda y confirmación
  if (paso === 'agenda') return (
    <section className={`paso reservando agenda ${delDia.length || (modo === 'domicilio' && (!guardada || conMapa || cambiaDir)) ? 'apretada' : ''}`}>
      <Cabecera titulo={t('elige_fecha_hora')} onVolver={() => (directo ? onVolver() : setPaso('perfil'))} />
      {reprogramar && <p className="cita-actual" role="note"><Icono n="citas" size={20} /><span><b>{t('cita_actual').replace('{f}', fechaHora(reprogramar.inicio, lang))}</b>{t('cita_actual_txt')}</span></p>}
      <div className="fila-titulo">
        <b>{t('fecha')}</b>
        <span className="navegar-semana">
          <button type="button" aria-label={t('semana_ant')} disabled={semana === 0} onClick={() => { setBuscaDia(false); setSemana(semana - 1); setFecha(hoyPanamaISO((semana - 1) * 7)); setHora('') }}>‹</button>
          <span className="mes">{mesDe(dias.includes(fecha) ? fecha : dias[0], lang)}</span>
          <button type="button" aria-label={t('semana_sig')} disabled={semana >= 3} onClick={() => { setBuscaDia(false); setSemana(semana + 1); setFecha(hoyPanamaISO((semana + 1) * 7)); setHora('') }}>›</button>
        </span>
      </div>
      <Deslizante className="dias" role="listbox" aria-label={t('fecha')}>
        {dias.map((d) => {
          const [sem, num] = partesDia(d, lang)
          return (
            <button key={d} role="option" aria-selected={fecha === d} className={fecha === d ? 'sel' : ''} onClick={() => { vibrar(5); setBuscaDia(false); setFecha(d); setHora('') }}>
              <span>{sem}</span><b>{num}</b>
            </button>
          )
        })}
      </Deslizante>
      {!buscaDia && <ElegirHora {...{ t, lang, salon, minutos, fecha, slots, hora }} falta={faltaHora && !hora} varios={elegidos.length > 1} key={fecha} ocupados={[...(reprogramar ? ocupados.filter((o) => !o.propia) : ocupados), ...mias]} onHora={setHora} />}
      {modo === 'domicilio' && (
        <div className="lugar-servicio" role="group" aria-label={t('direccion_servicio')}>
          {guardada && !cambiaDir && (
            <div className="lugar-elegido"><Icono n="ubicacion" size={20} /><span>{lugarServicio}</span>
              <button type="button" onClick={() => { vibrar(5); setCambiaDir(true) }} aria-label={`${t('cambiar')}: ${t('direccion_servicio')}`}>{t('cambiar')}</button></div>
          )}
          {guardada && cambiaDir && (
            <div className="lugar-dirs">
              <button type="button" className="lugar-aqui-lista" disabled={lugarAviso === 'ubicando'} onClick={puntoAqui}><Icono n="ubicacion" size={20} /><span><b>{t(lugarAviso === 'ubicando' ? 'ubicando' : 'usar_aqui')}</b></span></button>
              <div role="radiogroup" aria-label={t('mis_dirs')}>
                {dirsVistas.map((d) => {
                  const suya = d.etiqueta !== 'Otra' // «Otra» no dice nada: se lee la dirección
                  return (
                    <button key={d.id} type="button" role="radio" aria-checked={dirId === d.id} className={dirId === d.id ? 'sel' : ''} onClick={() => { vibrar(5); usarDir(d.id) }}>
                      <Icono n={dirId === d.id ? 'check' : 'ubicacion'} size={20} /><span><b>{suya ? nombreDir(d.etiqueta) : d.direccion}</b><small>{[suya && d.direccion, d.detalle].filter(Boolean).join(' · ')}</small></span>
                    </button>
                  )
                })}
              </div>
              {dirsVistas.length < dirs.length && <button type="button" onClick={() => setTodasDirs(true)}><span><b>{t('ver_dirs').replace('{n}', dirs.length)}</b></span></button>}
              <button type="button" className="lugar-otra" onClick={() => { vibrar(5); usarDir('nueva') }}><span><b>{t('dir_otra')}</b></span></button>
            </div>
          )}
          {!guardada && dirs.length > 0 && <button type="button" className="btn link mini lugar-guardadas" onClick={() => { vibrar(5); usarDir(dirs[0].id); setCambiaDir(true) }}>{t('mis_dirs')}</button>}
          {!guardada && <button type="button" className="btn secundario lugar-aqui" disabled={lugarAviso === 'ubicando'} onClick={puntoAqui}><Icono n="ubicacion" size={20} />{t(lugarAviso === 'ubicando' ? 'ubicando' : 'usar_aqui')}</button>}
          {conMapa && <MapaPunto key={clavePunto} {...{ lang, punto }} centro={ubic} nombre={t('punto_mapa')} onPunto={(p) => ponerPunto(p)} onSinMapa={() => setHayMapa(false)} />}
          {lugarAviso && lugarAviso !== 'ubicando' ? <p className="error" role="alert">{t(lugarAviso)}</p>
            : conMapa && <p className="lugar-punto">{t(!punto ? 'falta_punto' : propuso && !guardada ? 'punto_revisa' : 'punto_ayuda')}</p>}
          {!guardada && <>
            <p className="lugar-o">{t('dir_a_mano')}</p>
            <input className="caja-input lugar-barrio" value={barrio} maxLength={60} onChange={(e) => { setError(''); setBarrio(e.target.value) }} placeholder={t('dir_barrio')} aria-label={t('dir_barrio')} autoComplete="address-level3" />
            <input className="caja-input lugar-casa" value={casa} maxLength={98} onChange={(e) => { setError(''); setCasa(e.target.value) }} placeholder={t('dir_casa')} aria-label={t('dir_casa')} autoComplete="street-address" />
            {uid && barrioYCasa(barrio, casa) && !soloCalle && <label className="lugar-guardar"><input type="checkbox" checked={guardarDir} onChange={(e) => setGuardarDir(e.target.checked)} />{t('dir_guardar')}</label>}
            {uid && guardarDir && barrioYCasa(barrio, casa) && !soloCalle && (
              <div className="lugar-chips" role="radiogroup" aria-label={t('dir_nombre')}>
                {['Casa', 'Oficina', 'Otra'].map((x) => <button key={x} type="button" role="radio" aria-checked={etiqueta === x} className={etiqueta === x ? 'sel' : ''} onClick={() => { vibrar(5); setEtiquetaDir(x) }}>{nombreDir(x)}</button>)}
              </div>
            )}
          </>}
        </div>
      )}
      <div className="tus-datos">
        {uid && celular === null && celGuardado && (
          <div className="celular-guardado"><Icono n="celular" size={20} /><span>{celGuardado}</span>
            <button type="button" onClick={() => { vibrar(5); setCelular(celGuardado); requestAnimationFrame(() => document.querySelector('.celular-cita input')?.focus()) }} aria-label={`${t('cambiar')}: ${t('tu_celular')}`}>{t('cambiar')}</button></div>
        )}
        {uid && celular !== null && (
          <label className="celular-cita"><b>{t('tu_celular')}</b>
            <CampoCelular className="caja-input" value={celular} onChange={(v) => { setError(''); setCelular(v) }} />
            <small>{t('celular_nota')}</small>
          </label>
        )}
        {abreNota || nota || dichos(lang).length > 0 ? (
          <label className="detalles-cita"><b>{t('detalles_cita')}</b>
            {dichos(lang).length > 0 && <p>{dichos(lang).join(' · ')}</p>}
            <input className="caja-input" value={nota} maxLength={NOTA_MAX} autoFocus={abreNota} onChange={(e) => { setAbreNota(true); setNota(e.target.value) }} placeholder={t('detalles_ph')} autoComplete="off" /></label>
        ) : <button type="button" className="agrega-detalle" onClick={() => { vibrar(5); setAbreNota(true) }}>{t('mas_detalle')}</button>}
      </div>
      <div className={`cierre ${modo === 'domicilio' ? 'suelto' : ''}`}>
        {avisoChoca}
        {error && <p className="error" role="alert">{error}</p>}
        <div className="cierre-par">
          <div className="caja resumen" aria-label={t('resumen')} role="group">
            {detalle}
            {modo !== 'domicilio' && (
              <div className="fila-donde"><span>{salon.direccion || salon.zona_texto}</span>
                <ComoLlegar t={t} salon={salon} /></div>
            )}
            {promo && !promo.valido && <small className="error" role="alert">{promo.motivo}</small>}
            <div className="cierre-total">
              {promo?.valido ? <button className="btn link mini" onClick={cerrarCodigo}>{t('quitar')} {promo.codigo}</button>
                : !verCodigo && !codigoTxt ? <button className="btn link mini" onClick={() => setVerCodigo(true)}>{t('mas_codigo')}</button>
                : (
                  <form ref={cajaCodigo} className="fila-codigo" onSubmit={(e) => { e.preventDefault(); setCodigo(codigoTxt.trim().toUpperCase()) }} onKeyDown={(e) => { if (e.key === 'Escape') cerrarCodigo() }}>
                    <button type="button" className="cierra-codigo" aria-label={t('codigo_cerrar')} onClick={cerrarCodigo}>×</button>
                    <input autoFocus={verCodigo} value={codigoTxt} onChange={(e) => { setPromo(null); setCodigo(''); setCodigoTxt(e.target.value.toUpperCase()) }} placeholder={t('codigo_promo')} aria-label={t('codigo_promo')} autoComplete="off" />
                    <button className="btn mini secundario" disabled={!codigoTxt.trim()}>{t('aplicar')}</button>
                  </form>
                )}
              <span className="cierre-cifra"><Cifra centavos={total - descuento} formato={dinero} /></span>
            </div>
          </div>
          {boton(!!hora || slots.length > 0, hora ? t('continuar') : t('elige_hora'), 'flecha', hora ? continuar : pedirHora, hora ? t('continuar') : t('elige_hora'))}
        </div>
        {politica}
      </div>
    </section>
  )

  // I5 · Perfil del salón
  return (
    <section className="perfil-salon">
      <div className="portada" data-vt={`salon-${salon.id}|foto`} style={{ background: `linear-gradient(135deg, ${salon.color}, #2B1B2E)` }}>
        <button className="icon-btn volver-portada" onClick={onVolver} aria-label={t('volver')}><Icono n="atras" /></button>
        <BotonFavorito api={api} lang={lang} sesion={sesion} salonId={salon.id} pedirLogin={pedirLogin} setAviso={setAviso} />
        {galeria?.length ? <Carrusel fotos={galeria} nombre={salon.nombre} /> : <Mariposa size={70} color="#fff" />}
      </div>
      <div className="salon-cab">
        {salon.foto && <FotoPerfil src={salon.foto} nombre={salon.nombre} className="perfil-logo" />}
        <div>
          <h2 className="perfil-nombre" data-vt={`salon-${salon.id}|titulo`}>{salon.nombre}{salon.es_demo && <i className="ejemplo">{t('ejemplo')}</i>}</h2>
          <LineaFicha {...{ t, lang, resenas, distancia, onPestana: setPestana }} />
        </div>
      </div>
      <Deslizante className="pestanas" role="tablist">
        {['servicios', conEquipo && 'equipo', 'resenas', 'certificacion', 'info'].filter(Boolean).map((k) => (
          <button key={k} role="tab" aria-selected={pestana === k} className={pestana === k ? 'sel' : ''} onClick={() => setPestana(k)}>{t(k)}</button>
        ))}
      </Deslizante>

      {!salon.activo && <p className="i4-aviso" role="status">{t('no_recibe')}</p>}
      {pestana === 'servicios' && noOfrece.length > 0 && (
        <div className="i4-nadie" role="status">
          <b>{t(acepta ? 'aqui_no_ok' : 'aqui_no').replace('{x}', nombres(noOfrece))}</b>
          {!acepta && <button className="btn primario" onClick={onBuscarTodos}>{t('ver_quien_todo')}</button>}
          {!acepta && elegidos.length > 0 && <button className="btn borde" onClick={() => { vibrar(); setAcepta(true) }}>{t('seguir_sin').replace('{x}', nombres(elegidos))}</button>}
        </div>
      )}
      {pestana === 'servicios' && (
        <ul className="filas-servicio">
          {[...precios].sort((a, b) => Number(serviciosIniciales.includes(b.servicio_clave)) - Number(serviciosIniciales.includes(a.servicio_clave))).map((p) => {
            const on = elegidos.includes(p.servicio_clave)
            return (
              <li key={p.servicio_clave}>
                <span><b>{servicioNombre(p.servicio_clave, lang)}</b><small>{p.duracion_min} {t('min')}{soloAdultas(datos, p.servicio_clave) && ` · ${t('solo_adultas')}`}</small></span>
                <span className="precio-mas">
                  <b>{precioServ(p.precio_centavos)}</b>
                  <button className={`mas ${on ? 'sel' : ''}`} aria-pressed={on} aria-label={`${on ? t('quitar') : t('agregar')} ${servicioNombre(p.servicio_clave, lang)}`} onClick={() => alternar(p.servicio_clave)}>
                    {on ? <Icono n="check" size={16} /> : '+'}
                  </button>
                </span>
              </li>
            )
          })}
        </ul>
      )}
      {pestana === 'equipo' && <div className="equipo-intro"><b>{ficha('equipo_q')}</b><small>{ficha('equipo_txt')}</small></div>}
      {pestana === 'equipo' && (
        <ul className="filas-equipo">
          {[{ id: '', nombre: t('sin_preferencia'), especialidad: '' }, ...equipo].map((e) => (
            <li key={e.id || 'x'}>
              <button className={pro === String(e.id) ? 'sel' : ''} aria-pressed={pro === String(e.id)} disabled={!!e.id && !!pueden && !pueden.has(e.id)} onClick={() => setPro(String(e.id))}>
                <span className="avatar">{e.id ? e.nombre[0] : <Mariposa size={24} />}</span>
                <span><b>{e.nombre}</b>{e.id && pueden && !pueden.has(e.id) ? <small>{t(elegidos.length > 1 ? 'no_hace_todo' : 'no_lo_hace')}</small> : e.especialidad && <small>{e.especialidad}</small>}</span>
                <span className="radio" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {pestana === 'resenas' && <ResumenResenas {...{ t, lang, resenas }} />}
      {pestana === 'resenas' && (
        <ul className="resenas">
          {!resenas.length && <li className="nota">{t('sin_resenas')}</li>}
          {resenas.map((r) => (
            <li key={r.id}>
              <p className="fila"><Estrellas valor={r.estrellas} size={14} /> <b>{r.autora_nombre || '—'}</b></p>
              <ChipsTema etiquetas={r.etiquetas} t={t} mejorar={t('por_mejorar')} />
              {r.comentario && <p>{r.comentario}</p>}
              {r.respuesta_salon && <p className="respuesta"><b>{salon.nombre}:</b> {r.respuesta_salon}</p>}
            </li>
          ))}
        </ul>
      )}
      {pestana === 'certificacion' && <Certificacion {...{ api, lang, salon, precios }} />}
      {pestana === 'info' && <InfoFicha {...{ t, lang, salon, distancia }} />}

      <div className="barra-total">
        <div><small>{cuantos(elegidos.length, t)}</small><b><Cifra centavos={total} formato={dinero} /></b></div>
        <button className="btn primario" disabled={!elegidos.length || !salon.activo || decide} onClick={() => (esMio ? setAviso(t('es_tuyo')) : setPaso('agenda'))}>{t('elegir_fecha_hora')}</button>
      </div>
      {!elegidos.length && <p className="nota centro">{t('elige_servicio')}</p>}
    </section>
  )
}

// C1 · Mis citas / C2 · Detalle de la cita
function MisCitas({ t, lang, api, datos, sesion, iniciales = [], pestanaInicial = 'proximas', onPestana, eventos, onCotizar, onEvento, onAgendar, onRepetir, onReprogramar, pedirLogin, setAviso, cargarDatos }) {
  const [citas, setCitas] = useState(iniciales) // las activas ya están en memoria: la pantalla abre llena
  const [completo, setCompleto] = useState(false)
  const [pestana, ponerPestana] = useState(pestanaInicial)
  const setPestana = (p) => mover('fundido', () => ponerPestana(p))
  const [abierta, setAbierta] = useState(null)
  const [calificando, ponerCalificando] = useState(null)
  const setCalificando = (c) => mover('hoja', () => ponerCalificando(c), { clave: 'hoja' })

  const cargar = useCallback(async () => {
    if (!api || !sesion) { setCitas([]); return }
    const { data } = await api.from('citas').select('*').eq('clienta_id', sesion.user.id).eq('origen', 'app').order('inicio', { ascending: false })
    setCitas(await conDireccion(api, citasAlDia(api, data ?? []))); setCompleto(true)
  }, [api, sesion])
  useEffect(() => { cargar(); return cadaTanto(cargar, 25000) }, [cargar])
  useRefrescar(cargar)
  // El nombre que ella le puso a cada dirección guardada: «Tu casa · …». «Otra» no dice nada
  const [dirs, setDirs] = useState([])
  const uid = sesion?.user.id
  useEffect(() => { if (api && uid) api.from('direcciones').select('etiqueta, direccion, detalle, indicaciones').eq('usuario_id', uid).then(({ data }) => setDirs(data ?? [])) }, [api, uid])
  const nombreLugar = (donde) => { const k = dirs.find((d) => direccionCompleta(d) === donde)?.etiqueta; return ['Casa', 'Oficina'].includes(k) && t(`tu_${k}`) }
  const activas = ['solicitada', 'aceptada', 'en_curso']
  // Recién reservada: la lista baja hasta ella y la resalta un momento
  const [nueva, setNueva] = useState(null)
  // La lista puede llegar un instante antes que la cita: se sigue buscando hasta que aparece
  const claveNueva = useRef(null)
  useEffect(() => {
    try { claveNueva.current = sessionStorage.getItem('fh_cita_nueva') } catch { /* sin almacenamiento */ }
    const c = completo && claveNueva.current && (citas ?? []).find((x) => activas.includes(x.estado) && `${x.salon_id}|${new Date(x.inicio).getTime()}` === claveNueva.current)
    if (c) { claveNueva.current = null; try { sessionStorage.removeItem('fh_cita_nueva') } catch { /* sin almacenamiento */ } setNueva(c.id) }
  }, [completo, citas]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!nueva) return
    const a = setTimeout(() => document.querySelector('.c1-cita.nueva')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 350)
    const b = setTimeout(() => setNueva(null), 6000)
    return () => { clearTimeout(a); clearTimeout(b) }
  }, [nueva])

  if (!sesion) return (
    <section><CabezaMarca titulo={t('mis_citas')} sola /><p className="nota">{t('inicia_para_reservar')}</p>
      <button className="btn primario" onClick={pedirLogin}>{t('inicia_sesion')}</button></section>
  )

  // Si el negocio rechaza o cancela una cita que venía, se queda en Próximas para que la clienta la vea y busque otra
  const avisada = (c) => (c.estado === 'rechazada' || (c.estado === 'cancelada' && c.cancelada_por === 'negocio')) && new Date(c.inicio) > new Date()
  const calificadas = new Set(datos.resenas.map((r) => r.cita_id))
  // Recién finalizada: se queda a la vista el resto del día o hasta que la clienta califique
  const dia = (f) => new Date(f).toLocaleDateString('en-CA', { timeZone: 'America/Panama' })
  const finalizadaHoy = (c) => c.estado === 'completada' && !calificadas.has(c.id) && dia(c.fin) === dia(Date.now())
  const esProxima = (c) => (activas.includes(c.estado) && !porCerrar(c)) || avisada(c) || finalizadaHoy(c)
  const lista = (citas ?? []).filter((c) => (pestana === 'proximas') === esProxima(c))
  // Al bajar, siempre en orden: Próximas de la más cercana a la más lejana; Pasadas de la más reciente a la más antigua
  const tiempo = (c) => new Date(c.inicio).getTime()
  // La recién finalizada va al final de Próximas: primero lo que viene
  lista.sort((a, b) => (pestana === 'proximas' ? finalizadaHoy(a) - finalizadaHoy(b) || tiempo(a) - tiempo(b) : tiempo(b) - tiempo(a)) || b.id - a.id)

  async function elegirPago(c, k) {
    vibrar(5)
    const { error } = await api.from('citas').update({ metodo_preferido: k }).eq('id', c.id)
    if (error) setAviso(t('err_general')); else setAviso(t('pagaras_con').replace('{m}', t(`mp_${k}`)))
    cargar()
  }
  const [porCancelar, setPorCancelar] = useState(null) // cita que quiere cancelar: primero se le pregunta
  const [cancelando, setCancelando] = useState(false)
  async function cancelar(c) {
    setCancelando(true)
    const { error } = await api.from('citas').update({ estado: 'cancelada' }).eq('id', c.id)
    if (error) setAviso(t('err_general')); else { avisarCancelacion(api, c.id); setAviso(t('cita_cancelada_ok')) }
    setCancelando(false); setPorCancelar(null)
    cargar()
  }

  return (
    <section className="c1">
      <CabezaMarca titulo={t('mis_citas')} sola />
      <div className="chips-fila">
        {['proximas', 'pasadas', 'eventos'].map((k) => (
          <button key={k} className={pestana === k ? 'chip-oscuro' : 'chip-claro'} aria-pressed={pestana === k}
            onClick={() => { setPestana(k); onPestana(k) }}>{t(k)}</button>
        ))}
      </div>
      {pestana === 'eventos' && <ListaEventos {...{ eventos, lang, onAbrir: onEvento, onNuevo: onCotizar }} />}
      {pestana !== 'eventos' && !completo && !lista.length && <Esqueleto n={2} alto={190} />}
      {/* Aquí se consultan las citas; se agenda desde Inicio. El botón solo sale si no hay ninguna próxima */}
      {pestana === 'pasadas' && completo && !lista.length && <p className="nota">{t('sin_pasadas')}</p>}
      {pestana === 'proximas' && completo && !lista.length && <div className="c1-vacia"><Icono n="citas" size={44} /><p>{t('sin_proximas')}</p><button type="button" className="btn primario" onClick={onAgendar}>{t('agendar_nueva')}</button></div>}
      {pestana !== 'eventos' && <ul className="c1-lista" data-n={pestana === 'proximas' ? Math.min(lista.length, 3) : 0}>
        {lista.map((c, i) => {
          const s = datos.salones.find((x) => x.id === c.salon_id)
          const pro = datos.equipo.find((e) => e.id === c.profesional_id)
          const aCasa = c.modalidad === 'domicilio'
          // Dónde es la cita: la dirección de la clienta o la del salón. La de una independiente que atendía en su local se ve cuando ya aceptó
          const donde = aCasa ? c.direccion_servicio : s && (s.tipo !== 'independiente' || ['aceptada', 'en_curso'].includes(c.estado)) ? s.direccion || s.zona_texto : ''
          const proxima = pestana === 'proximas'
          const abiertaEsta = abierta === c.id
          return (
            <li key={c.id} data-vt={`cita-${c.id}|tarjeta`} className={`c1-cita ${nueva === c.id ? 'nueva' : ''}`}>
              <div className="c1-tipo"><b>{aCasa ? <IconoDomicilio alto={26} /> : <IconoSalon ancho={25} alto={23} />}{t(aCasa ? 'lugar_dom' : 'cinta_salon')}</b>
                <span className={`c1-estado e-${porCerrar(c) ? 'no_show' : c.estado} ${vencida(c) ? 'fin' : ''}`}>{t(`est_${vencida(c) ?? c.estado}`)}</span>
              </div>
              <div className="c1-datos">
                <div>
                  <b className="c1-cuando">{etiquetaCita(c, lang, t)}</b>
                  <p className="c1-linea">{[s?.nombre, pro?.nombre].filter(Boolean).join(' · ')}</p>
                  {donde && <p className="c1-linea">{[aCasa && nombreLugar(donde), donde].filter(Boolean).join(' · ')}</p>}
                  {donde && proxima && !aCasa && activas.includes(c.estado) && !mapaDisponible() && <ComoLlegar t={t} salon={s} />}
                </div>
                {proxima && ['aceptada', 'en_curso'].includes(c.estado) && s && <BotonesContacto t={t} salon={s} mensaje={t('wa_mensaje').replace('{f}', fechaHora(c.inicio, lang))} />}
              </div>
              {proxima && s && !avisada(c) && !aCasa && (
                <div className="c1-mapa"><Mapa lang={lang} centro={{ lat: s.lat, lng: s.lng }} radioKm={0} items={[{ salon: s, precioDesde: c.precio_centavos }]} seleccionado={s.id} onSelect={() => {}} sinYo />{mapaDisponible() && <ComoLlegar t={t} salon={s} className="ver-mapa sobre-mapa" />}</div>
              )}
              {proxima && s && !avisada(c) && aCasa && <EstadoCita t={t} c={c} llega={c.llegada ? horaDeLlegada(c.llegada.llega_en, lang) : ''} />}
              {c.estado === 'cancelada' && c.cancelada_por === 'negocio' && <p className="i4-aviso" role="status">{t(`cancelo_${['imprevisto', 'no_llego', 'agenda'].includes(c.motivo_cancelacion) ? c.motivo_cancelacion : 'negocio'}`).replace('{n}', s?.nombre ?? '')}</p>}
              {vencida(c) && <p className="i4-aviso" role="status">{t(porCerrar(c) ? 'nota_por_cerrar' : `cancelo_${c.motivo_cancelacion}`).replace('{n}', s?.nombre ?? '')}</p>}
              {c.estado === 'rechazada' && <p className="i4-aviso" role="status">{t(`rechazo_${c.motivo_cancelacion ?? 'otro'}`).replace('{n}', s?.nombre ?? '')}</p>}
              {!c.pagada && c.metodo_preferido === 'yappy' && ['aceptada', 'en_curso', 'completada'].includes(c.estado) && s && <PagarYappy {...{ t, s, setAviso }} total={c.precio_centavos} />}
              <div className="c2-detalle">
                <ul className="lineas">
                  {serviciosDe(c).map((k) => {
                    const p = datos.precios.find((x) => x.salon_id === c.salon_id && x.servicio_clave === k)
                    return <li key={k}><span>{servicioNombre(k, lang)}</span><span>{p ? precioServ(p.precio_centavos) : ''}</span></li>
                  })}
                </ul>
                {c.descuento_centavos > 0 && <ul className="lineas descuento"><li><span>{t('promo_aplicada')} · {c.codigo_promocion}</span><span>−{dinero(c.descuento_centavos)}</span></li></ul>}
                <div className="fila-total"><span>{t('total')}</span><span>{dinero(c.precio_centavos)}</span></div>
                {c.nota && <small>{t('detalles_cita')}: {c.nota}</small>}
                {!['cancelada', 'rechazada', 'no_show'].includes(c.estado) || c.pagada ? <small>{c.pagada ? t('pagada') : c.metodo_preferido && activas.includes(c.estado) ? t('pagaras_con').replace('{m}', t(`mp_${c.metodo_preferido}`)) : t('pendiente_pago')}</small> : null}
              </div>
              {!c.pagada && !c.metodo_preferido && activas.includes(c.estado) && !porCerrar(c) && s && (
                <div className="falta-pago" role="group" aria-label={t('como_pagar')}><b>{t('falta_pago')}</b>
                  <div>{mediosDe(s).map((k) => <button key={k} onClick={() => elegirPago(c, k)}><IconoPago n={k} />{t(`mp_${k}`)}</button>)}</div></div>
              )}
              <div className="c1-acciones">
                {s && ['solicitada', 'aceptada'].includes(c.estado) && new Date(c.inicio) > new Date() && <AgregarCalendario t={t} soloIcono className="btn mini c1-cal" evento={eventoDeCita({ t, salon: s, servicios: serviciosDe(c).map((k) => servicioNombre(k, lang)).join(' + '), inicio: c.inicio, fin: c.fin, modalidad: c.modalidad, direccion: c.direccion_servicio ?? '', estado: c.estado, sitio: window.location.origin })} />}
                {['solicitada', 'aceptada'].includes(c.estado) && !porCerrar(c) && <>
                  <button className="btn mini suave" onClick={() => onReprogramar(c)}>{t('reprogramar')}</button>
                  <button className="btn mini cancela" onClick={() => setPorCancelar(c)}>{t('cancelar_cita')}</button>
                </>}
                {c.estado === 'completada' && !calificadas.has(c.id) && <button className="btn mini primario" onClick={() => setCalificando(c)}>{t('calificar')}</button>}
                {c.estado === 'completada' && calificadas.has(c.id) && <span className="chip">{t('ya_calificada')}</span>}
                {avisada(c) && <button className="btn mini primario" onClick={onAgendar}>{t('buscar_otra')}</button>}
                {(!activas.includes(c.estado) || porCerrar(c)) && <button className="btn mini secundario" onClick={() => onRepetir(c)}>{t('repetir')}</button>}
              </div>
            </li>
          )
        })}
      </ul>}
      {porCancelar && <Pregunta titulo={t('cancelar_q')} texto={t(porCancelar.estado === 'aceptada' ? 'cancelar_txt' : 'cancelar_txt_sol').replace('{n}', datos.salones.find((x) => x.id === porCancelar.salon_id)?.nombre ?? '').replace('{f}', fechaHora(porCancelar.inicio, lang))} no={t('cancelar_no')} si={t('cancelar_si')} ocupado={cancelando} onNo={() => setPorCancelar(null)} onSi={() => cancelar(porCancelar)} />}
      {calificando && <Calificar t={t} api={api} sesion={sesion} cita={calificando} negocio={datos.salones.find((x) => x.id === calificando.salon_id)?.nombre} onCerrar={() => setCalificando(null)}
        onListo={async (revisa) => { setCalificando(null); setAviso(t(revisa ? 'cal_revisamos' : 'gracias_resena')); await cargarDatos(); cargar() }} />}
    </section>
  )
}
function Calificar({ t, api, sesion, cita, negocio, onCerrar, onListo }) {
  const [estrellas, setEstrellas] = useState(0)
  const [etq, setEtq] = useState([])
  const [comentario, setComentario] = useState('')
  const [revisar, setRevisar] = useState(false)
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)

  async function enviar() {
    setOcupado(true)
    const { error: e } = await api.from('resenas').insert({
      cita_id: cita.id, salon_id: cita.salon_id, estrellas, etiquetas: etq, comentario: comentario.trim(),
      autora_nombre: (sesion.user?.name || '').split(' ')[0],
    })
    if (e) { setOcupado(false); setError(e.code === 'WRITE_CONFLICT' ? t('ya_calificada') : t('err_general')); return }
    if (revisar && estrellas <= 2) await api.from('reportes').insert({ tipo: 'salon', cita_id: cita.id, detalle: comentario.trim() || `Calificó con ${estrellas} de 5 y pidió que For Her lo revise.` })
    entregarAvisos(api); onListo(revisar && estrellas <= 2)
  }

  return (
    <div className="hoja-fondo" onClick={onCerrar}>
      <div className="hoja cal-centro" data-vt="hoja|hoja" role="dialog" aria-label={t('como_te_fue')} onClick={(e) => e.stopPropagation()}>
        <Asa onCerrar={onCerrar} />
        <div className="hoja-cab"><h3>{t('como_te_fue')}</h3><button className="cerrar-x" aria-label={t('cerrar')} onClick={onCerrar}>×</button></div>
        {negocio && <p className="cal-negocio">{negocio}</p>}
        <EstrellasTocar valor={estrellas} onCambio={(n) => { if (prefijo(n) !== prefijo(estrellas)) setEtq([]); setEstrellas(n) }} nombre={t('calificar')} palabras={[1, 2, 3, 4, 5].map((n) => t(`s${n}`))} />
        {estrellas > 0 && <p className="cal-tema" id="cal-tema">{t(estrellas >= 4 ? 'tema_bien' : 'tema_mejorar')}</p>}
        {estrellas > 0 && (
          <div className="fila envolver cal-etiquetas" role="group" aria-labelledby="cal-tema">
            {TEMAS.map(([k]) => prefijo(estrellas) + k).map((e) => (
              <button key={e} className={`chip btn-chip ${etq.includes(e) ? 'sel' : ''}`} aria-pressed={etq.includes(e)}
                onClick={() => setEtq(etq.includes(e) ? etq.filter((x) => x !== e) : [...etq, e])}>{t(e)}</button>
            ))}
          </div>
        )}
        {estrellas > 0 && <ComentarioOpcional valor={comentario} onCambio={setComentario} abrir={t('cal_comentar')} ph={t('comentario_ph')} />}
        {estrellas > 0 && estrellas <= 2 && <PedirRevision valor={revisar} onCambio={setRevisar} texto={t('cal_revisar')} />}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn primario" disabled={!estrellas || ocupado} onClick={enviar}>{t('enviar')}</button>
      </div>
    </div>
  )
}

/* ---------------------------------------------------------------- perfil */
// U1 · Perfil
function Perfil({ t, lang, sesion, nombre, setAviso, setLang, onSalir, onEntrar, onCupones, onSeccion }) {
  const [idiomas, setIdiomas] = useState(false)
  const ir = (k) => () => onSeccion(k)
  const filas = [
    ['perfil', 'mis_datos', ir('datos')], ['casa', 'mis_direcciones', ir('direcciones')], ['estrella', 'favoritos', ir('favoritos')],
    ['estrella', 'mis_resenas', ir('resenas')], ['promos', 'cupones', onCupones], ['escudo', 'seguridad', ir('seguridad')], ['candado', 'privacidad', ir('privacidad')],
    ['globo', 'idioma', () => setIdiomas(!idiomas), IDIOMAS.find((i) => i.code === lang)?.nombre],
    ['campana', 'avisos', ir('avisos')], ['ayuda', 'ayuda', ir('ayuda')],
  ]
  return (
    <section className="u1">
      <CabezaMarca titulo={t('mi_cuenta')} />
      <div className="u1-quien">
        {sesion ? <MiFoto t={t} letra={(nombre || sesion.user.email || '?')[0].toUpperCase()} setAviso={setAviso}><b>{nombre}</b><small>{sesion.user.email}</small></MiFoto>
          : <><span className="avatar grande">?</span><div><small>{t('invitada')}</small></div></>}
      </div>
      <ul className="u1-lista">
        {filas.map(([ic, k, fn, sub]) => (
          <li key={k}>
            <button onClick={fn} aria-expanded={k === 'idioma' ? idiomas : undefined}>
              <Icono n={ic} size={22} />
              <span><b data-vt={`sec-${{ mis_datos: 'datos', mis_direcciones: 'direcciones', mis_resenas: 'resenas' }[k] ?? k}|titulo`}>{t(k)}</b><small>{sub ?? t(`${k}_sub`)}</small></span>
              <Icono n="flecha" size={18} />
            </button>
            {k === 'idioma' && idiomas && (
              <div className="lista-idiomas">
                {IDIOMAS.map((i) => (
                  <button key={i.code} className={`opcion ${lang === i.code ? 'sel' : ''}`} aria-pressed={lang === i.code} onClick={() => setLang(i.code)}>
                    <span className="bandera" aria-hidden="true">{i.flag}</span><span className="opcion-txt"><b>{i.nombre}</b></span><span className="radio" aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}
          </li>
        ))}
        {sesion && (<>
        </>)}
      </ul>
      {sesion ? <button className="btn link izq" onClick={onSalir}>{t('cerrar_sesion')}</button>
        : <button className="btn primario" onClick={onEntrar}>{t('inicia_sesion')}</button>}
      <p className="nota demo">{t('demo_aviso')}</p>
    </section>
  )
}
