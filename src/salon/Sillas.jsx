// Puestos en vivo (sillas, mesas y camillas): la línea del día de cada uno, qué clienta lo ocupa y qué le están haciendo
import { useEffect, useMemo, useRef, useState } from 'react'
import { Ico, Modal, aHHMM, hoyISO, minDelDia, nombreServ } from './comun.jsx'
import CitaDetalle from './Cita.jsx'
import DibujoSilla from './DibujoSilla.jsx'
import { nivelFalta, pasoActual, sillasDe, sillasEnVivo } from './sillas.js'
import { tx } from '../idiomaPro.js'
import './sillas.css'

const ESTADO = { ocupada: tx('Ocupada'), reservada: tx('Reservada'), pend: tx('Por confirmar'), libre: tx('Libre'), bloqueada: tx('Bloqueada') }
const FALTA = [tx('Tiempo cumplido'), tx('Falta poco'), tx('Falta algo'), tx('Falta mucho')]
const LIBRE = { silla: tx('Silla libre'), mesa: tx('Mesa libre'), pedicure: tx('Silla de pedicure libre'), camilla: tx('Camilla libre') }
const BLOQUEADA = { silla: tx('Silla bloqueada'), mesa: tx('Mesa bloqueada'), pedicure: tx('Silla de pedicure bloqueada'), camilla: tx('Camilla bloqueada') }
const RELOJ_MS = 10000
const horaExacta = () => minDelDia(new Date().toISOString())
const duracion = (min) => (min < 60 ? tx('{0} min', min) : min % 60 ? tx('{0} h {1} min', Math.floor(min / 60), min % 60) : tx('{0} h', min / 60))
const quien = (b) => b.cita.clienta_nombre || tx('Clienta')
// En la línea del día el espacio es poco: «Mariela S.»
const corto = (b) => { const [nombre, apellido] = quien(b).trim().split(/\s+/); return apellido ? `${nombre} ${apellido[0]}.` : nombre }
const servicios = (b) => b.pasos.map((p) => nombreServ(p.clave)).join(' + ')
const avance = (b, ahora) => (b.estado === 'curso' ? Math.min(1, Math.max(0, (ahora - b.ini) / (b.fin - b.ini))) : 0)
const tarde = (b, ahora) => b.estado === 'conf' && b.cita.estado === 'aceptada' && b.ini < ahora

function useAhora() {
  const [ahora, setAhora] = useState(horaExacta)
  useEffect(() => { const id = setInterval(() => setAhora(horaExacta()), RELOJ_MS); return () => clearInterval(id) }, [])
  return ahora
}

const Etiqueta = ({ e }) => <span className={`estado silla-${e}`}>{ESTADO[e]}</span>

function Medidor({ b, ahora }) {
  const min = Math.ceil(b.fin - ahora), nivel = nivelFalta(min)
  return (
    <span className={`medidor falta-${nivel}`}>
      <Etiqueta e="ocupada" />
      <span className="barras" aria-hidden="true"><i /><i /><i /></span>
      <small><span className="palabra">{FALTA[nivel]}</span>{nivel > 0 && <span>{duracion(min)}</span>}</small>
    </span>
  )
}

function Bloque({ b, ahora, pos, carriles, abrir }) {
  const alto = 100 / carriles
  return (
    <button className={`turno t-${b.estado}`} style={{ ...pos(b), top: `${b.carril * alto}%`, height: `${alto}%` }} onClick={() => abrir(b.cita)}
      aria-label={tx('{0}, {1}, de {2} a {3}. Ver cita', quien(b), servicios(b), aHHMM(b.ini), aHHMM(b.fin))}>
      <b>{corto(b)}</b><span>{servicios(b)}</span>
      {b.estado === 'curso' && <i style={{ width: `${avance(b, ahora) * 100}%` }} />}
    </button>
  )
}

function Linea({ dia, ahora, sel, elegir, abrir }) {
  const { inicio, fin, sillas } = dia, pct = (m) => `${((m - inicio) / (fin - inicio)) * 100}%`
  const pos = (x) => ({ left: pct(x.ini), width: `${((x.fin - x.ini) / (fin - inicio)) * 100}%` })
  const horas = Array.from({ length: (fin - inicio) / 60 + 1 }, (_, i) => inicio + i * 60)
  // En pantallas angostas la línea se desplaza: abre donde va el día
  const caja = useRef(null), abierta = useRef(ahora)
  useEffect(() => { const c = caja.current; c.scrollLeft = (c.scrollWidth - c.clientWidth) * Math.min(1, Math.max(0, (abierta.current - inicio) / (fin - inicio))) }, [inicio, fin])
  return (
    <div ref={caja} className="tarjeta linea-dia"><div className="linea-cuerpo" style={{ '--horas': horas.length - 1 }}>
      <div className="linea-horas" aria-hidden="true">{horas.map((h) => <span key={h} style={{ left: pct(h) }}>{aHHMM(h)}</span>)}
        {ahora >= inicio && ahora <= fin && <b style={{ left: pct(ahora) }}>{aHHMM(ahora)}</b>}</div>
      {sillas.map((s, i) => (
        <div key={s.id} className={`fila-silla ${sel === s.id ? 'sel' : ''}`} style={{ '--i': i }}>
          <button className="quien-silla" aria-pressed={sel === s.id} onClick={() => elegir(s.id)}>
            <DibujoSilla tipo={s.tipo} estado={s.estado} ancho={68} />
            <span><b>{s.nombre}</b><small>{s.personas}</small>{s.actual ? <Medidor b={s.actual} ahora={ahora} /> : <Etiqueta e={s.estado} />}</span>
          </button>
          <div className="pista">
            {s.bloqueos.map((b) => <div key={b.id} className="turno-bloqueado" style={pos(b)} title={b.motivo}>{b.motivo || tx('Bloqueada')}</div>)}
            {s.bloques.map((b) => <Bloque key={`${b.cita.id}-${b.ini}`} {...{ b, ahora, pos, abrir }} carriles={s.carriles} />)}
          </div>
        </div>
      ))}
      {ahora >= inicio && ahora <= fin && <div className="linea-ahora" aria-hidden="true"><div style={{ left: pct(ahora) }} /></div>}
    </div></div>
  )
}

function textoAhora(s, ahora) {
  const { actual: a, sigue } = s
  if (a) {
    const paso = pasoActual(a, ahora), pasada = ahora - a.fin
    return [`${nombreServ(paso.clave)} · ${quien(a)}`, pasada > 0 ? tx('Debía terminar a las {0}', aHHMM(a.fin)) : tx('Termina a las {0}', aHHMM(a.fin))]
  }
  if (['reservada', 'pend'].includes(s.estado)) return [tx('Esperando a {0}', quien(sigue)), tarde(sigue, ahora) ? tx('Debía empezar a las {0}', aHHMM(sigue.ini)) : tx('Llega en {0}', duracion(Math.max(0, sigue.ini - ahora)))]
  if (s.estado === 'bloqueada') return [BLOQUEADA[s.tipo], s.bloqueos.find((b) => b.ini <= ahora && ahora < b.fin)?.motivo ?? '']
  return [LIBRE[s.tipo], sigue ? tx('Libre hasta las {0}', aHHMM(sigue.ini)) : tx('Sin más citas hoy')]
}

function Paso({ p, n, b, ahora }) {
  const hecho = b.estado === 'hecha' || (b.estado === 'curso' && ahora >= p.fin && p !== b.pasos.at(-1)), activo = b.estado === 'curso' && !hecho && (ahora >= p.ini || p === b.pasos[0])
  const nota = hecho ? tx('Terminado') : activo ? tx('En curso, quedan {0} min', Math.max(0, p.fin - ahora)) : tx('Empieza a las {0}', aHHMM(p.ini))
  return <li className={hecho ? 'hecho' : activo ? 'activo' : ''}><i>{n}</i><span><b>{nombreServ(p.clave)}</b><small>{nota}</small></span><small>{tx('{0} min', p.fin - p.ini)}</small></li>
}

function Detalle({ s, ahora, abrir }) {
  const [titulo, nota] = textoAhora(s, ahora), b = s.actual ?? (['reservada', 'pend'].includes(s.estado) ? s.sigue : null)
  const despues = b === s.sigue ? s.bloques.find((x) => x !== b && x.ini >= b?.fin && ['conf', 'pend'].includes(x.estado)) : s.sigue
  // Al elegir otro puesto en una pantalla angosta, acerca el detalle; si ya se ve, no mueve nada
  const grande = useRef(null), visto = useRef(s.id)
  useEffect(() => { if (visto.current !== s.id) { visto.current = s.id; grande.current.scrollIntoView({ block: 'nearest' }) } }, [s.id])
  return (
    <div className="detalle-silla" key={s.id}>
      <section ref={grande} className="tarjeta silla-grande" aria-live="polite">
        <DibujoSilla tipo={s.tipo} estado={s.estado} />
        <div><h2>{s.nombre}</h2>{!s.actual && <Etiqueta e={s.estado} />}<b>{titulo}</b>
          {s.actual && <Medidor b={s.actual} ahora={ahora} />}
          <p className="nota">{nota}</p></div>
      </section>
      <section className="tarjeta">
        {b ? <>
          <div className="ficha-clienta"><span className="avatar">{quien(b)[0]}</span><div><b>{quien(b)}</b><small>{aHHMM(b.ini)} · {tx('{0} min', b.fin - b.ini)}</small></div>
            <button className="boton chico" onClick={() => abrir(b.cita)}>{tx('Ver cita')}</button></div>
          <ol className="pasos-silla">{b.pasos.map((p, i) => <Paso key={p.clave} {...{ p, b, ahora }} n={i + 1} />)}</ol>
        </> : <p className="nota">{tx('Aquí verás a la clienta y sus servicios cuando el puesto tenga una cita.')}</p>}
      </section>
      <section className="sigue-silla"><small>{tx('Lo que sigue')}</small><b>{despues ? `${aHHMM(despues.ini)} · ${quien(despues)}` : tx('Sin más citas hoy')}</b>
        {despues && <p>{servicios(despues)}{despues.estado === 'pend' ? tx(' · por confirmar') : ''}</p>}</section>
    </div>
  )
}

export default function Sillas(ctx) {
  const { d, salon } = ctx, ahora = useAhora(), hoy = hoyISO()
  const [elegida, setElegida] = useState(null), [cita, setCita] = useState(null), [organizar, setOrganizar] = useState(false)
  const dia = useMemo(() => sillasEnVivo(d, salon, hoy, ahora), [d, salon, hoy, ahora])
  const activa = dia.sillas.find((s) => s.id === elegida) ?? dia.sillas.find((s) => s.estado === 'ocupada') ?? dia.sillas[0]
  const cuenta = (e) => dia.sillas.filter((s) => s.estado === e).length
  return (
    <section className="vista vista-sillas">
      <header className="vista-cab">
        <div><h1>{tx('Puestos en vivo')}</h1>
          <p className="nota">{tx('Ocupados: {0} · Reservados: {1} · Por confirmar: {2} · Libres: {3}', cuenta('ocupada'), cuenta('reservada'), cuenta('pend'), cuenta('libre'))}</p></div>
        <div className="herramientas"><b className="reloj-sillas">{aHHMM(ahora)}</b><button className="boton" onClick={() => setOrganizar(true)}>{tx('Organizar puestos')}</button></div>
      </header>
      {!activa ? <div className="tarjeta vacio"><p className="nota">{tx('Agrega a tu equipo o crea tus puestos para verlos aquí.')}</p></div> : <>
        <div className="puestos">
          <Linea {...{ dia, ahora }} sel={activa.id} elegir={setElegida} abrir={setCita} />
          <Detalle s={activa} ahora={ahora} abrir={setCita} />
        </div>
        {!d.sillas.length && <p className="nota">{tx('Mostramos un puesto por cada persona de tu equipo. Cámbialo en «Organizar puestos».')}</p>}
      </>}
      {cita && <CitaDetalle {...ctx} cita={d.citas.find((c) => c.id === cita.id) ?? cita} onCerrar={() => setCita(null)} />}
      {organizar && <Organizar {...ctx} onCerrar={() => setOrganizar(false)} />}
    </section>
  )
}

function Organizar({ api, d, salon, onCerrar, recargar, setAviso }) {
  const [lista, setLista] = useState(() => sillasDe(d).map((s) => ({ clave: String(s.id), id: d.sillas.length ? s.id : null, nombre: s.nombre })))
  const [puesto, setPuesto] = useState(() => Object.fromEntries(sillasDe(d).flatMap((s) => s.equipo.map((e) => [e, String(s.id)]))))
  const [error, setError] = useState(''), [ocupado, setOcupado] = useState(false)
  const equipo = d.equipo.filter((e) => e.activo && e.rol !== 'recepcion')
  const cambiar = (clave, nombre) => setLista(lista.map((s) => (s.clave === clave ? { ...s, nombre } : s)))
  const agregar = () => setLista([...lista, { clave: `n${Date.now()}`, id: null, nombre: tx('Puesto {0}', lista.length + 1) }])
  async function guardar(e) {
    e.preventDefault(); setError('')
    const nombres = lista.map((s) => s.nombre.trim().toLowerCase())
    if (nombres.some((n) => !n) || new Set(nombres).size < nombres.length) { setError(tx('Cada puesto necesita un nombre distinto.')); return }
    setOcupado(true)
    const { error: er } = await api.rpc('guardar_sillas', { p_salon: salon.id, p_sillas: lista.map((s) => ({ id: s.id, nombre: s.nombre.trim(), equipo: d.equipo.filter((p) => puesto[p.id] === s.clave).map((p) => p.id) })) })
    setOcupado(false)
    if (er) { setError(tx('No se pudieron guardar los puestos. Intenta de nuevo.')); return }
    setAviso(tx('Puestos guardados')); await recargar(); onCerrar()
  }
  return (
    <Modal titulo={tx('Organizar puestos')} onCerrar={onCerrar}>
      <form className="formulario" onSubmit={guardar}>
        <fieldset><legend>{tx('Tus puestos')}</legend>
          {lista.map((s) => <div key={s.clave} className="fila"><input aria-label={tx('Nombre del puesto')} maxLength={30} value={s.nombre} onChange={(e) => cambiar(s.clave, e.target.value)} />
            <button type="button" className="icono" aria-label={tx('Quitar {0}', s.nombre)} onClick={() => setLista(lista.filter((x) => x !== s))}><Ico n="cerrar" /></button></div>)}
          {lista.length < 40 && <button type="button" className="boton texto" onClick={agregar}><Ico n="mas" />{tx('Agregar puesto')}</button>}
        </fieldset>
        {equipo.length > 0 && <fieldset><legend>{tx('¿Quién trabaja en cada puesto?')}</legend>
          {equipo.map((p) => <label key={p.id}>{p.nombre}<select value={lista.some((s) => s.clave === puesto[p.id]) ? puesto[p.id] : ''} onChange={(e) => setPuesto({ ...puesto, [p.id]: e.target.value })}>
            <option value="">{tx('Sin puesto')}</option>{lista.map((s) => <option key={s.clave} value={s.clave}>{s.nombre}</option>)}</select></label>)}
        </fieldset>}
        <p className="nota">{tx('Dos personas pueden compartir un puesto si trabajan por turnos.')}</p>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="acciones"><button className="boton primario" disabled={ocupado}>{tx('Guardar')}</button><button type="button" className="boton" onClick={onCerrar}>{tx('Cancelar')}</button></div>
      </form>
    </Modal>
  )
}
