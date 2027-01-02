// Eventos especiales en la app de clientas: pedir cotizaciones (4 pasos), compararlas, elegir y seguir el evento.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { servicioNombre } from './i18n.js'
import { textoEventos } from './eventosTexto.js'
import { TIPOS, SUGERIDOS, ROLES, MAX_NEGOCIOS, totalPersonas, serviciosPedidos, estimado } from './eventos.js'
import CampoCelular from './CampoCelular.jsx'
import { celularValido, enlaceTelefono, esFijo } from './negocio.js'
import { buscarNegocios } from './buscar.js'
import { entregarAvisos } from './avisosCliente.js'
import { dinero, hoyPanamaISO } from './util.js'
import { mover, vibrar, Asa, Esqueleto } from './movimiento.jsx'
import { FotoPerfil } from './Fotos.jsx'
import { MariposaCabeza } from './Marca.jsx'
import { ListaServicios } from './ListaServicios.jsx'
import { cadaTanto } from './cadaTanto.js'

const BORRADOR = 'fh_evento'
const ZONAS = ['cabello', 'rostro', 'manos_pies', 'cuerpo']
const LOC = { es: 'es-PA', en: 'en-US', pt: 'pt-BR' }
export const fechaEvento = (iso, lang, largo) => new Date(`${iso}T12:00:00-05:00`).toLocaleDateString(LOC[lang] ?? 'es-PA', { timeZone: 'America/Panama', weekday: largo ? 'long' : 'short', day: 'numeric', month: largo ? 'long' : 'short' }).replace(/^./, (x) => x.toUpperCase())
export const horaEvento = (h, lang) => new Date(`2027-01-01T${String(h).slice(0, 5)}:00-05:00`).toLocaleTimeString(LOC[lang] ?? 'es-PA', { timeZone: 'America/Panama', hour: 'numeric', minute: '2-digit' })
const enFrase = (x, lang) => (lang === 'en' ? x : x.replace(/^./, (y) => y.toLowerCase()))
const activa = (c) => ['cotizada', 'confirmada', 'realizada'].includes(c.estado)
const vencida = (c) => c.estado === 'cotizada' && c.valida_hasta < hoyPanamaISO()

const P = { atras: 'M15 6l-6 6 6 6', mas: 'M12 5v14M5 12h14', menos: 'M5 12h14', check: 'M5 12l5 5 9-10', der: 'M9 6l6 6-6 6', basura: 'M5 7h14M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3', estrella: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z' }
const I = ({ n, s = 20 }) => <svg viewBox="0 0 24 24" width={s} height={s} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[n]} /></svg>

const nombresRol = (e, g) => (g.cantidad === 1 ? e(g.rol) : `${g.cantidad} ${e(g.rol, { n: g.cantidad }).toLowerCase()}`)
const nombresServ = (ks, lang) => (ks ?? []).map((k) => servicioNombre(k, lang)).join(' + ')

export function useEventos(api, sesion) {
  const [eventos, setEventos] = useState(null)
  const cargar = useCallback(async () => {
    if (!api || !sesion) { setEventos([]); return }
    const { data, error } = await api.rpc('mis_eventos', {})
    if (!error) setEventos(data ?? [])
  }, [api, sesion])
  useEffect(() => { cargar(); return cadaTanto(cargar, 30000) }, [cargar])
  return [eventos, cargar]
}
export const eventoVivo = (ev) => ev.estado !== 'cancelada' && ev.fecha >= hoyPanamaISO() && !ev.cotizaciones.some((c) => c.estado === 'realizada')

function estadoEvento(ev, e) {
  if (ev.estado === 'cancelada') return ['cancelada', e('e_cancelada')]
  if (ev.cotizaciones.some((c) => c.estado === 'realizada')) return ['realizada', e('e_realizado')]
  if (ev.estado === 'elegida') return ['elegida', e('e_elegida')]
  if (ev.fecha < hoyPanamaISO()) return ['cancelada', e('e_vencido')]
  const n = ev.cotizaciones.filter((c) => c.estado === 'cotizada' && !vencida(c)).length
  return n ? ['cotizada', e('e_cotizado', { n })] : ['abierta', e('e_esperando')]
}
const nombreEvento = (ev, e) => ev.titulo || e(ev.tipo)

function Cab({ titulo, onVolver, e }) {
  return <header className="cabecera"><button className="icon-btn" onClick={onVolver} aria-label={e('atras')}><I n="atras" /></button><h1>{titulo}</h1><div className="cabecera-der"><MariposaCabeza size={30} /></div></header>
}

/* ------------------------------------------------------------ pedir cotizaciones */
const vacio = () => ({ paso: 1, tipo: '', titulo: '', fecha: '', hora: '', lugar: 'salon', zona: '', direccion: '', grupos: [], prueba: false, presupuesto: '', notas: '', contacto: '', contacto_nombre: '', negocios: [] })
// Lo escrito se conserva, pero se vuelve a empezar por el paso 1, salvo al regresar de iniciar sesión
const leerBorrador = () => { try { const b = { ...vacio(), ...JSON.parse(sessionStorage.getItem(BORRADOR) || '{}') }; return { ...b, paso: b.tras_login ? 4 : 1, tras_login: false } } catch { return vacio() } }

export function PedirEvento({ t, lang, api, sesion, datos, ubic, modalidad, setAviso, onVolver, onListo, pedirLogin }) {
  const e = useMemo(() => textoEventos(lang), [lang])
  const [f, setF] = useState(leerBorrador)
  const [error, setError] = useState('')
  const [abierto, setAbierto] = useState(null) // índice del grupo al que se le eligen servicios
  const [enviando, setEnviando] = useState(false)
  useEffect(() => { try { sessionStorage.setItem(BORRADOR, JSON.stringify(f)) } catch { /* sin almacenamiento */ } }, [f])
  useEffect(() => {
    if (!api || !sesion) return
    const uid = sesion.user.id
    Promise.all([api.from('perfiles').select('*').eq('usuario_id', uid).maybeSingle(), api.from('direcciones').select('*').eq('usuario_id', uid).order('principal', { ascending: false })]).then(([p, d]) => {
      const dir = d.data?.[0]
      setF((x) => ({ ...x, contacto: x.contacto || p.data?.telefono || '', contacto_nombre: x.contacto_nombre || [p.data?.nombre, p.data?.apellido].filter(Boolean).join(' ') || sesion.user.name || '',
        direccion: x.direccion || [dir?.direccion, dir?.detalle].filter(Boolean).join(', '), zona: x.zona || p.data?.zona || '' }))
    }).catch(() => {})
  }, [api, sesion])

  const poner = (c) => { setError(''); setF((x) => ({ ...x, ...c })) }
  const grupo = (i, c) => poner({ grupos: f.grupos.map((g, j) => (j === i ? { ...g, ...c } : g)) })
  const elegirTipo = (tipo) => { vibrar(5); poner({ tipo, grupos: SUGERIDOS[tipo].map(([rol, cantidad, servicios]) => ({ rol, cantidad, servicios: servicios.filter((k) => datos.servicios.some((s) => s.clave === k)) })), negocios: [] }) }
  const pedidos = serviciosPedidos(f.grupos)
  const minFecha = hoyPanamaISO(2)

  function falta(p) {
    if (p === 1) { if (!f.tipo) return e('que_celebras'); if (!f.fecha || f.fecha < minFecha) return e('falta', { x: e('f_fecha') }); if (!f.hora) return e('falta', { x: e('f_hora') }) }
    if (p === 1 && f.lugar === 'domicilio') { if (f.zona.trim().length < 2) return e('falta', { x: e('f_zona') }); if (f.direccion.trim().length < 3) return e('falta', { x: e('f_dir') }) }
    if (p === 2 && (!f.grupos.length || f.grupos.some((g) => !g.servicios.length))) return e('falta', { x: e('f_serv') })
    if (p === 3 && !celularValido(f.contacto)) return f.contacto ? e('celular_mal') : e('falta', { x: e('f_contacto') })
    return ''
  }
  const seguir = () => { const x = falta(f.paso); if (x) { setError(x); return } mover('adelante', () => poner({ paso: f.paso + 1 }), { scroll: 0 }) }
  const volver = () => (f.paso === 1 ? onVolver() : mover('atras', () => poner({ paso: f.paso - 1 }), { scroll: 0 }))

  async function enviar() {
    if (!sesion) { try { sessionStorage.setItem(BORRADOR, JSON.stringify({ ...f, tras_login: true })) } catch { /* sin almacenamiento */ } pedirLogin(); return }
    for (const p of [1, 2, 3]) { const x = falta(p); if (x) { poner({ paso: p }); setError(x); return } }
    setEnviando(true)
    const { error: er } = await api.rpc('pedir_cotizaciones', {
      p_evento: { tipo: f.tipo, titulo: f.titulo.trim(), fecha: f.fecha, hora: f.hora, lugar: f.lugar, zona: f.lugar === 'domicilio' ? f.zona : '', direccion: f.direccion, grupos: f.grupos, prueba: f.prueba, presupuesto_centavos: Number(f.presupuesto) > 0 ? Math.round(Number(f.presupuesto) * 100) : null, notas: f.notas, contacto: f.contacto.trim(), contacto_nombre: f.contacto_nombre, idioma: lang },
      p_negocios: f.negocios,
    })
    setEnviando(false)
    if (er) { setError(er.code === 'P0001' && lang === 'es' ? er.message : e('err')); return }
    entregarAvisos(api); sessionStorage.removeItem(BORRADOR); vibrar([10, 40, 16]); setAviso(`${e('enviado')}. ${e('enviado_nota')}`); onListo()
  }

  return (
    <section className="ev">
      <Cab titulo={e('cotiza')} onVolver={volver} e={e} />
      <div className="ev-avance" role="progressbar" aria-valuemin={1} aria-valuemax={4} aria-valuenow={f.paso} aria-label={e('paso', { a: f.paso, b: 4 })}>{[1, 2, 3, 4].map((n) => <i key={n} className={n <= f.paso ? 'on' : ''} />)}</div>

      {f.paso === 1 && <>
        <h2>{e('que_celebras')}</h2>
        <div className="ev-tipos">{TIPOS.map((k) => <button key={k} className={f.tipo === k ? 'sel' : ''} aria-pressed={f.tipo === k} onClick={() => elegirTipo(k)}>{e(k)}</button>)}</div>
        <div className="form-perfil">
          <label>{e('nombre')}<input value={f.titulo} maxLength={60} placeholder={e('nombre_ej')} onChange={(x) => poner({ titulo: x.target.value })} /></label>
          <label>{e('fecha')}<input type="date" min={minFecha} value={f.fecha} onChange={(x) => poner({ fecha: x.target.value })} /></label>
          <label>{e('lista')}<input type="time" value={f.hora} onChange={(x) => poner({ hora: x.target.value })} /><small>{e('lista_nota')}</small></label>
        </div>
        <h2>{e('donde')}</h2>
        <div className="segmentado" role="group" aria-label={e('donde')}>{['salon', 'domicilio'].map((k) => <button key={k} className={f.lugar === k ? 'sel' : ''} aria-pressed={f.lugar === k} onClick={() => poner({ lugar: k, negocios: [] })}>{e(k)}</button>)}</div>
        {f.lugar === 'domicilio' && <div className="form-perfil">
          <label>{e('zona')}<input value={f.zona} maxLength={60} placeholder={e('zona_ej')} onChange={(x) => poner({ zona: x.target.value })} /></label>
          <label>{e('direccion')}<input value={f.direccion} maxLength={200} placeholder={e('direccion_ej')} onChange={(x) => poner({ direccion: x.target.value })} /><small>{e('direccion_nota')}</small></label>
        </div>}
      </>}

      {f.paso === 2 && <>
        <div><h2>{e('quienes')}</h2><p className="nota">{e('quienes_nota')}</p></div>
        <ul className="ev-grupos">{f.grupos.map((g, i) => (
          <li key={i}>
            <div className="ev-grupo-cab">
              <label><span className="ev-oculto">{e('quienes')}</span><select value={g.rol} onChange={(x) => grupo(i, { rol: x.target.value })}>{[...new Set([...(ROLES[f.tipo] ?? ROLES.otro), g.rol])].map((r) => <option key={r} value={r}>{e(r, { n: g.cantidad })}</option>)}</select></label>
              <span className="ev-pasos"><button aria-label={e('menos')} disabled={g.cantidad <= 1} onClick={() => { vibrar(5); grupo(i, { cantidad: g.cantidad - 1 }) }}><I n="menos" s={16} /></button><b aria-live="polite">{g.cantidad}</b><button aria-label={e('mas')} disabled={g.cantidad >= 50} onClick={() => { vibrar(5); grupo(i, { cantidad: g.cantidad + 1 }) }}><I n="mas" s={16} /></button></span>
              {f.grupos.length > 1 && <button className="icon-btn" aria-label={`${e('quitar')}: ${e(g.rol)}`} onClick={() => poner({ grupos: f.grupos.filter((_, j) => j !== i) })}><I n="basura" s={18} /></button>}
            </div>
            <button className={`ev-serv ${g.servicios.length ? '' : 'vacio'}`} onClick={() => mover('hoja', () => setAbierto(i), { clave: ['hoja'] })}><span>{g.servicios.length ? nombresServ(g.servicios, lang) : e('elegir_serv')}</span><I n="der" s={16} /></button>
          </li>))}</ul>
        <button className="btn secundario" disabled={f.grupos.length >= 10} onClick={() => poner({ grupos: [...f.grupos, { rol: (ROLES[f.tipo] ?? ROLES.otro).find((r) => !f.grupos.some((g) => g.rol === r)) ?? 'invitada', cantidad: 1, servicios: [] }] })}>{e('agregar')}</button>
        <p className="ev-total"><b>{totalPersonas(f.grupos)}</b> {e('personas', { n: totalPersonas(f.grupos) })}</p>
      </>}

      {f.paso === 3 && <>
        <h2>{e('detalles')}</h2>
        <div className="form-perfil">
          <label className="check"><input type="checkbox" checked={f.prueba} onChange={(x) => poner({ prueba: x.target.checked })} /><span>{e('prueba')}<small>{e('prueba_nota')}</small></span></label>
          <label>{e('presupuesto')}<input inputMode="decimal" value={f.presupuesto} onChange={(x) => poner({ presupuesto: x.target.value.replace(/[^\d.]/g, '').slice(0, 8) })} /></label>
          <label>{e('notas')}<textarea rows={3} maxLength={500} placeholder={e('notas_ej')} value={f.notas} onChange={(x) => poner({ notas: x.target.value })} /></label>
          <label>{e('contacto_nombre')}<input value={f.contacto_nombre} maxLength={80} autoComplete="name" onChange={(x) => poner({ contacto_nombre: x.target.value })} /></label>
          <label>{e('contacto')}<CampoCelular value={f.contacto} onChange={(v) => poner({ contacto: v })} /><small>{e('contacto_nota')}</small></label>
        </div>
      </>}

      {f.paso === 4 && <Negocios {...{ e, lang, datos, ubic, evento: f, pedidos, elegidos: f.negocios, max: MAX_NEGOCIOS, onCambio: (negocios) => poner({ negocios }) }} />}

      <div className={`ev-pie ${f.paso === 4 ? 'fijo' : ''}`}>
        {error && <p className="ev-error" role="alert">{error}</p>}
        {f.paso === 4 && !sesion && <p className="nota">{e('entra')}</p>}
        {f.paso < 4 ? <button className="btn primario" onClick={seguir}>{e('sigue')}</button>
          : <button className="btn primario" disabled={enviando || (sesion && !f.negocios.length)} onClick={enviar}>{!sesion ? e('entrar') : enviando ? e('enviando') : `${e('enviar')}${f.negocios.length ? ` · ${f.negocios.length}` : ''}`}</button>}
      </div>
      {abierto != null && <ElegirServicios {...{ t, e, lang, datos, g: f.grupos[abierto] }} onCambio={(servicios) => poner({ grupos: f.grupos.map((g, j) => (j === abierto ? { ...g, servicios } : g)), negocios: [] })} onCerrar={() => mover('hoja', () => setAbierto(null), { clave: ['hoja'] })} />}
    </section>
  )
}

function ElegirServicios({ t, e, lang, datos, g, onCambio, onCerrar }) {
  const alternar = (k) => { if (g.servicios.includes(k)) onCambio(g.servicios.filter((x) => x !== k)); else if (g.servicios.length < 6) onCambio([...g.servicios, k]) }
  return (
    <div className="hoja-fondo" onClick={onCerrar}><div className="hoja" data-vt="hoja|hoja" role="dialog" aria-label={e('elegir_serv')} onClick={(x) => x.stopPropagation()}>
      <Asa onCerrar={onCerrar} />
      <div className="hoja-cab"><h3>{nombresRol(e, g)}</h3><button className="cerrar-x" aria-label={t('cerrar')} onClick={onCerrar}>×</button></div>
      <ListaServicios textos={[t('abrir_todos'), t('cerrar_todos')]} items={datos.catalogo.filter((s) => !s.solo_adultas).map((s) => ({ clave: s.clave, zona: s.zona, nombre: servicioNombre(s.clave, lang) }))} zonas={ZONAS.map((z) => [z, t(z)])} valor={g.servicios} onElegir={alternar} tope={6} />
      <div className="hoja-pie"><button className="btn primario" disabled={!g.servicios.length} onClick={onCerrar}>{g.servicios.length ? e('listo') : e('falta_serv')}</button></div>
    </div></div>
  )
}

function Negocios({ e, lang, datos, ubic, evento, pedidos, elegidos, ya = [], max, onCambio }) {
  const lista = useMemo(() => {
    const { completos, parciales } = buscarNegocios({ datos, modalidad: evento.lugar, servicio: pedidos, ubic, lang })
    return [...completos, ...parciales].filter((x) => !ya.includes(x.salon.id)).slice(0, 15)
  }, [datos, evento.lugar, pedidos.join(), ubic, lang, ya.join()])
  const alternar = (id) => { vibrar(5); onCambio(elegidos.includes(id) ? elegidos.filter((x) => x !== id) : elegidos.length < max ? [...elegidos, id] : elegidos) }
  return <>
    <div><h2>{e('a_quien')}</h2><p className="nota">{e('a_quien_nota')}</p></div>
    {!lista.length && <p className="ev-aviso">{e('nadie', { donde: e(evento.lugar).toLowerCase() })}</p>}
    <ul className="ev-negocios">{lista.map(({ salon: s, prom, nRes, distancia, faltan }) => {
      const on = elegidos.includes(s.id), precios = datos.precios.filter((p) => p.salon_id === s.id)
      return <li key={s.id}><button className={on ? 'sel' : ''} aria-pressed={on} disabled={!on && elegidos.length >= max} onClick={() => alternar(s.id)}>
        <FotoPerfil src={s.foto} nombre={s.nombre} className="ev-foto"><b>{s.nombre[0]}</b></FotoPerfil>
        <span><b>{s.nombre}</b><small>{prom ? `${prom.toFixed(1)} ★ (${nRes})` : e('nuevo')} {distancia != null && ` · ${distancia.toFixed(1)} km`}</small><small className={faltan.length ? 'parte' : 'todo'}>{faltan.length ? e('parte', { a: pedidos.length - faltan.length, b: pedidos.length }) : e('todo')}</small><small>{e('estimado', { x: dinero(estimado(evento.grupos, precios)) })}</small></span>
        <i className="ev-marca">{on && <I n="check" s={16} />}</i></button></li> })}</ul>
    {lista.length > 0 && <p className="nota">{e('estimado_nota')}</p>}
  </>
}

/* ------------------------------------------------------------ mis eventos */
export function BarrasEventos({ eventos, lang, onAbrir }) {
  const e = textoEventos(lang), xs = (eventos ?? []).filter(eventoVivo).slice(0, 3)
  if (!xs.length) return null
  return <><div className="i2b-titulo">{e('activos')}</div><div className="i2b-barras">{xs.map((ev) => { const [k, txt] = estadoEvento(ev, e); return (
    <button key={ev.id} className={`i2b-barra ${k === 'cotizada' ? 'curso' : ''}`} onClick={() => onAbrir(ev.id)}><span className="i2b-avatar"><I n="estrella" s={18} /></span>
      <span className="i2b-texto"><b>{nombreEvento(ev, e)} · {fechaEvento(ev.fecha, lang)}</b><small>{txt}</small></span><I n="der" s={18} /></button>) })}</div></>
}

export function ListaEventos({ eventos, lang, onNuevo, onAbrir }) {
  const e = textoEventos(lang)
  if (!eventos) return <Esqueleto n={2} alto={110} />
  const xs = [...eventos].sort((a, b) => eventoVivo(b) - eventoVivo(a) || (eventoVivo(a) ? a.fecha.localeCompare(b.fecha) : b.fecha.localeCompare(a.fecha)))
  return <>
    <button className="btn secundario" onClick={onNuevo}>{e('nuevo_ev')}</button>
    {!xs.length && <p className="nota">{e('vacio')}</p>}
    <ul className="ev-lista">{xs.map((ev) => { const [k, txt] = estadoEvento(ev, e); return (
      <li key={ev.id}><button onClick={() => onAbrir(ev.id)}><span className="ev-fila"><b>{nombreEvento(ev, e)}</b><em className={`ev-estado x-${k}`}>{txt}</em></span>
        <small>{fechaEvento(ev.fecha, lang)} · {e('listas_a', { h: horaEvento(ev.hora, lang) })}</small><small>{ev.personas} {e('personas', { n: ev.personas })} · {e(ev.lugar)}</small></button></li>) })}</ul>
  </>
}

export function DetalleEvento({ t, lang, api, ev, datos, ubic, setAviso, cargar, onVolver }) {
  const e = useMemo(() => textoEventos(lang), [lang])
  const [ver, setVer] = useState(null)
  const [confirma, setConfirma] = useState(null) // cotización por elegir, o 'cancelar'
  const [mas, setMas] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  if (!ev) return null
  const [k, estado] = estadoEvento(ev, e)
  const elegida = ev.cotizaciones.find((c) => ['confirmada', 'realizada'].includes(c.estado))
  const abierta = ev.estado === 'abierta' && ev.fecha > hoyPanamaISO()
  const cancelo = abierta && ev.cotizaciones.find((c) => c.estado === 'cancelada' && c.cancelado_por === 'negocio')
  const conPrecio = ev.cotizaciones.filter((c) => c.estado === 'cotizada' && !vencida(c))
  const baja = conPrecio.length > 1 ? Math.min(...conPrecio.map((c) => c.total_centavos)) : null
  const pendientes = ev.cotizaciones.filter((c) => ['nueva', 'cotizada', 'no_elegida'].includes(c.estado)).length
  const pedidos = serviciosPedidos(ev.grupos)

  async function hacer(fn, args, ok) {
    setOcupado(true); const { error } = await api.rpc(fn, args); setOcupado(false)
    if (/compromiso a esa hora/i.test(error?.message ?? '')) { setConfirma(null); setAviso(e('pro_ocupada')); return }
    if (/cita o evento a esa hora/i.test(error?.message ?? '')) { setConfirma(null); setAviso(e('tu_ocupada')); return }
    if (error) { setAviso(error.code === 'P0001' && lang === 'es' ? error.message : e('err')); return }
    entregarAvisos(api); vibrar([10, 40, 16]); setConfirma(null); setVer(null); setMas(null); if (ok) setAviso(ok); await cargar()
  }
  async function compartir(c) {
    const texto = [`${nombreEvento(ev, e)} · ${fechaEvento(ev.fecha, lang, true)}`, c.negocio, ...c.cronograma.map((p) => `${horaEvento(p.hora, lang)}  ${textoPaso(p, e, lang)}`)].join('\n')
    try { if (navigator.share) await navigator.share({ text: texto }); else { await navigator.clipboard.writeText(texto); setAviso(e('compartido')) } } catch { /* cerró el menú */ }
  }

  if (mas) return (
    <section className="ev"><Cab titulo={nombreEvento(ev, e)} onVolver={() => mover('atras', () => setMas(null), { scroll: 0 })} e={e} />
      <Negocios {...{ e, lang, datos, ubic, evento: ev, pedidos, elegidos: mas, ya: ev.cotizaciones.map((c) => c.salon_id), max: MAX_NEGOCIOS - pendientes, onCambio: setMas }} />
      <div className="ev-pie fijo"><button className="btn primario" disabled={!mas.length || ocupado} onClick={() => hacer('pedir_a_mas', { p_solicitud: ev.id, p_negocios: mas }, e('enviado'))}>{e('enviar')}{mas.length > 0 && ` · ${mas.length}`}</button></div></section>
  )
  return (
    <section className="ev">
      <Cab titulo={nombreEvento(ev, e)} onVolver={onVolver} e={e} />
      <div className="ev-tarjeta"><span className="ev-fila"><b>{fechaEvento(ev.fecha, lang, true)}</b><em className={`ev-estado x-${k}`}>{estado}</em></span>
        <small>{e(ev.tipo)} · {e('listas_a', { h: horaEvento(ev.hora, lang) })} · {ev.personas} {e('personas', { n: ev.personas })}</small><small>{e(ev.lugar)}{ev.direccion && `: ${ev.direccion}`}</small></div>
      {cancelo && <p className="ev-aviso" role="status">{e('negocio_cancelo', { n: cancelo.negocio })}</p>}

      {elegida ? <Confirmado {...{ e, lang, ev, c: elegida, compartir }} /> : <>
        <div><h2>{e('cotizaciones')}</h2><p className="nota">{conPrecio.length ? e('comparar') : e('sin_correo')}</p></div>
        <ul className="ev-cotizaciones">{[...ev.cotizaciones].sort((a, b) => (activa(b) && !vencida(b)) - (activa(a) && !vencida(a)) || (a.total_centavos ?? 0) - (b.total_centavos ?? 0)).map((c) => {
          const lista = (c.estado === 'cotizada' || (abierta && c.estado === 'no_elegida' && c.total_centavos)) && c.valida_hasta >= hoyPanamaISO()
          return <li key={c.id} className={lista ? '' : 'apagada'}>
            <span className="ev-fila"><b>{c.negocio}</b>{lista && <strong>{dinero(c.total_centavos)}</strong>}</span>
            {lista ? <><small>{c.estilistas} {e('estilistas', { n: c.estilistas })} · {c.hora_inicio && `${e('empieza', { h: horaEvento(c.hora_inicio, lang) })} · `}{c.anticipo_centavos ? `${e('anticipo')} ${dinero(c.anticipo_centavos)}` : e('sin_anticipo')}</small>
              <small>{e('vale', { f: enFrase(fechaEvento(c.valida_hasta, lang), lang) })}{baja === c.total_centavos && <em className="ev-baja">{e('mas_baja')}</em>}</small>
              <span className="ev-botones"><button className="btn mini secundario" onClick={() => mover('hoja', () => setVer(c), { clave: ['hoja'] })}>{e('ver')}</button>{abierta && <button className="btn mini primario" onClick={() => setConfirma(c)}>{e('elegir')}</button>}</span></>
              : <small>{e(vencida(c) || (c.total_centavos && c.valida_hasta < hoyPanamaISO()) ? 'q_vencida' : `q_${c.estado}`)}</small>}
          </li> })}</ul>
        {abierta && pendientes < MAX_NEGOCIOS && <button className="btn secundario" onClick={() => mover('adelante', () => setMas([]), { scroll: 0 })}>{e('pedir_mas')}</button>}
      </>}

      <details className="ev-pedido"><summary>{e('tu_pedido')}</summary><ul className="lineas">{ev.grupos.map((g, i) => <li key={i}><span>{nombresRol(e, g)}</span><span>{nombresServ(g.servicios, lang)}</span></li>)}</ul>{ev.notas && <p className="nota">{ev.notas}</p>}</details>
      {eventoVivo(ev) && <button className="btn link" onClick={() => setConfirma('cancelar')}>{e('cancelar')}</button>}

      {ver && <div className="hoja-fondo" onClick={() => setVer(null)}><div className="hoja" data-vt="hoja|hoja" role="dialog" aria-label={ver.negocio} onClick={(x) => x.stopPropagation()}><Asa onCerrar={() => setVer(null)} />
        <div className="hoja-cab"><h3>{ver.negocio}</h3><button className="cerrar-x" aria-label={t('cerrar')} onClick={() => setVer(null)}>×</button></div>
        <Cotizacion {...{ e, lang, c: ver }} />
        <Pasos {...{ e, lang, c: ver }} />
        <div className="hoja-pie">{ver.telefono && <a className="btn secundario" href={enlaceTelefono(ver.telefono)} target="_blank" rel="noreferrer">{e(esFijo(ver.telefono) ? 'llamar' : 'escribir')}</a>}{abierta && <button className="btn primario" onClick={() => { setConfirma(ver); setVer(null) }}>{e('elegir_esta')}</button>}</div></div></div>}

      {confirma && <div className="hoja-fondo" onClick={() => setConfirma(null)}><div className="hoja" role="alertdialog" aria-label={e('titulo')} onClick={(x) => x.stopPropagation()}><Asa onCerrar={() => setConfirma(null)} />
        {confirma === 'cancelar' ? <><h3>{e('cancelar_q')}</h3><p>{e('cancelar_nota')}</p><button className="btn primario" disabled={ocupado} onClick={() => hacer('cancelar_evento', { p_solicitud: ev.id }, e('e_cancelada'))}>{e('cancelar_si')}</button><button className="btn secundario" onClick={() => setConfirma(null)}>{e('conservar')}</button></>
          : <><h3>{e('seguro', { n: confirma.negocio })}</h3><p className="ev-grande">{dinero(confirma.total_centavos)}<small>{confirma.anticipo_centavos ? `${e('anticipo')} ${dinero(confirma.anticipo_centavos)}` : e('sin_anticipo')}</small></p>{confirma.condiciones && <p className="nota"><b>{e('condiciones')}:</b> {confirma.condiciones}</p>}<p>{e('seguro_nota', { n: confirma.negocio })}</p>
            <button className="btn primario" disabled={ocupado} onClick={() => hacer('elegir_cotizacion', { p_evento: confirma.id }, e('e_elegida'))}>{e('si')}</button><button className="btn secundario" onClick={() => setConfirma(null)}>{e('no')}</button></>}
      </div></div>}
    </section>
  )
}

const nombreLinea = (l, e) => (l.rol ? nombresRol(e, l) : l.persona || l.servicio)
export function textoPaso(p, e, lang) {
  if (p.que !== 'turno') return e(p.que)
  const uno = p.de === p.a
  const quien = !p.de ? e(p.rol) : `${e(p.rol, { n: uno ? 1 : 2 })} ${uno ? p.de : `${p.de} ${e('a_y')} ${p.a}`}`
  return `${quien}: ${nombresServ(p.servicios, lang)}`
}

function Cotizacion({ e, lang, c }) {
  return <div className="ev-cot">
    {c.mensaje && <p className="ev-mensaje"><b>{e('mensaje')}</b>{c.mensaje}</p>}
    <ul className="lineas">{(c.lineas ?? []).map((l, i) => <li key={i}><span>{nombreLinea(l, e)}{l.servicios?.length > 0 && <small>{nombresServ(l.servicios, lang)}</small>}</span><span>{dinero(Math.round(Number(l.precio || 0) * 100))}</span></li>)}</ul>
    <div className="fila-total"><span>{e('total')}</span><span>{dinero(c.total_centavos)}</span></div>
    {c.anticipo_centavos > 0 && <ul className="lineas"><li><span>{e('anticipo')}</span><span>{dinero(c.anticipo_centavos)}</span></li><li><span>{e('saldo')}</span><span>{dinero(c.total_centavos - c.anticipo_centavos)}</span></li></ul>}
    {c.condiciones && <p className="nota"><b>{e('condiciones')}:</b> {c.condiciones}</p>}
  </div>
}
function Pasos({ e, lang, c }) {
  if (!c.cronograma?.length) return null
  return <div><h2>{e('cronograma')}</h2><ol className="ev-cronograma">{c.cronograma.map((p, i) => <li key={i} className={p.que}><b>{horaEvento(p.hora, lang)}</b><span>{textoPaso(p, e, lang)}</span></li>)}</ol></div>
}
function Confirmado({ e, lang, ev, c, compartir }) {
  return <>
    <div className="ev-elegido"><small>{e('e_elegida')}</small><b>{c.negocio}</b>{c.prueba_fecha && <span>{e('prueba_el', { f: fechaEvento(c.prueba_fecha, lang) })}</span>}
      {c.anticipo_centavos > 0 && <span className="ev-anticipo">{c.anticipo_recibido ? <><I n="check" s={16} />{e('pagado')}</> : <><b>{e('por_pagar', { x: dinero(c.anticipo_centavos) })}</b><small>{e('paga', { y: c.yappy ? e('yappy', { y: c.yappy }) : '' })}</small></>}</span>}</div>
    <Pasos {...{ e, lang, c }} />
    <div className="ev-acciones">{c.cronograma?.length > 0 && <button className="btn secundario" onClick={() => compartir(c)}>{e('compartir')}</button>}
      {c.telefono && <a className="btn primario" href={enlaceTelefono(c.telefono, `${nombreEvento(ev, e)} · ${fechaEvento(ev.fecha, lang)}`)} target="_blank" rel="noreferrer">{e(esFijo(c.telefono) ? 'llamar' : 'escribir')}</a>}</div>
    <Cotizacion {...{ e, lang, c }} />
  </>
}
