// Agenda del día y de la semana: la "torre de control" del salón
import { useEffect, useMemo, useState } from 'react'
import { fechaCorta, itemsServ, TODOS, ZONAS, Ico, Kpi, Modal, Estado, dinero, nombresCita, nombreServ, diaDe, horaDe, minDelDia, motivoError, hoyISO, sumarDias, diaSemana, fechaLarga, instante, aMin, aHHMM, DIAS, ACTIVAS } from './comun.jsx'
import { ListaServicios } from '../ListaServicios.jsx'
import CitaDetalle, { hace, tareasDe } from './Cita.jsx'
import { acomodar } from './acomodar.js'
import { calcularValor, sugerencias } from './Valor.jsx'
import { porCerrar } from '../citaVencida.js'
import { tx } from '../idiomaPro.js'

const ALTO = 26 // px por media hora
const CARRILES_SEMANA = 2 // citas a la misma hora que caben en la columna de un día

export default function Agenda(ctx) {
  const { d, salon, ir } = ctx
  const [vista, setVista] = useState('dia')
  const [fecha, setFecha] = useState(hoyISO())
  const [abierta, setAbierta] = useState(null)
  const [nueva, setNueva] = useState(false)
  const [bloquear, setBloquear] = useState(false)

  const equipo = d.equipo.filter((e) => e.activo)
  const visibles = (dia) => d.citas.filter((c) => diaDe(c.inicio) === dia && (c.cancelada_por === 'sistema' || !['cancelada', 'rechazada'].includes(c.estado)))
  const activas = visibles(fecha).filter((c) => ACTIVAS.includes(c.estado) && !porCerrar(c)).length
  const lunes = sumarDias(fecha, -((diaSemana(fecha) + 6) % 7))
  const semana = [0, 1, 2, 3, 4, 5, 6].map((i) => sumarDias(lunes, i))
  const tramo = (c) => { const ini = minDelDia(c.inicio); return { ini, fin: Math.min(1440, c.fin ? ini + Math.round((new Date(c.fin) - new Date(c.inicio)) / 60000) : ini + 30) } }
  // El horario del salón, y más si hay citas antes de abrir o después de cerrar
  const aLaVista = (vista === 'dia' ? [fecha] : semana).flatMap(visibles).map(tramo)
  const apertura = Math.floor(Math.min(aMin(salon.hora_apertura) ?? 540, ...aLaVista.map((x) => x.ini)) / 60) * 60
  const cierre = Math.ceil(Math.max(aMin(salon.hora_cierre) ?? 1080, ...aLaVista.map((x) => x.fin)) / 30) * 30
  const filas = []
  for (let m = apertura; m < cierre; m += 30) filas.push(m)

  const ahora = Date.now()
  const sinCerrar = d.citas.filter((c) => c.estado === 'aceptada' && porCerrar(c))
  const noLlegaron = d.citas.filter((c) => c.estado === 'aceptada' && !porCerrar(c) && new Date(c.inicio).getTime() < ahora - 15 * 60000 && diaDe(c.inicio) === hoyISO())
  const solicitudes = d.citas.filter((c) => c.estado === 'solicitada').sort((a, b) => a.inicio.localeCompare(b.inicio))
  const eventosNuevos = d.eventos.filter((e) => e.estado === 'nueva' && e.fecha >= hoyISO())
  const mes = calcularValor(d, `${hoyISO().slice(0, 7)}-01`, sumarDias(hoyISO(), 1))
  const sugs = useMemo(() => sugerencias(d, salon), [d, salon])

  // Cada estilista ve en su columna solo lo que le toca de la cita, a su hora
  const partes = (dia, proId) => visibles(dia).flatMap((c) => {
    const xs = tareasDe(d, c).filter((t) => (t.equipo_id ?? null) === proId)
    return xs.length ? [{ c, servicios: xs.map((t) => t.servicio_clave), inicio: xs[0].inicio, fin: xs.at(-1).fin }] : []
  })
  const lugar = ({ ini, fin }) => ({ top: ((ini - apertura) / 30) * ALTO, height: Math.max(((fin - ini) / 30) * ALTO - 3, 22) })
  const Bloque = ({ x: { c, ini, fin, carril, carriles, apretada, servicios, inicio = c.inicio } }) => {
    const { top, height } = lugar({ ini, fin }), juntas = carriles > 1, que = servicios ? servicios.map(nombreServ).join(' + ') : nombresCita(c), ancho = `(100% - ${apretada ? 36 : 4}px) / ${carriles}`
    return (
      <button className={`bloque-cita es-${c.estado} ${c.origen === 'manual' ? 'manual' : ''} ${juntas ? 'junta' : height < 34 ? 'corta' : ''}`} onClick={() => setAbierta(c)}
        style={{ top, height, ...(juntas && { left: `calc(2px + ${ancho} * ${carril})`, right: 'auto', width: `calc(${ancho} - 2px)` }) }}>
        {juntas ? <><b>{horaDe(inicio)}</b><b>{que}</b></> : <b>{horaDe(inicio)} · {que}</b>}
        <span className={juntas && height < 46 ? 'solo-lector' : undefined}>{c.clienta_nombre || tx('Clienta')} · {c.modalidad === 'domicilio' ? 'domicilio' : tx('salón')}</span>
        <Estado e={c.estado} c={c} />
      </button>
    )
  }
  // Las que no caben en la columna de la semana: abren ese día, donde se ven todas
  const Resto = ({ x, dia }) => (
    <button className={`mas-citas ${x.items.some((y) => y.c.estado === 'solicitada') ? 'es-solicitada' : ''}`} style={lugar(x)} aria-label={tx('Ver {0} citas más de este día', x.items.length)}
      onClick={() => { setFecha(dia); setVista('dia') }}>+{x.items.length}</button>
  )
  const bloqueosDe = (dia, proId) => d.bloqueos.filter((b) => diaDe(b.inicio) <= dia && diaDe(b.fin) >= dia && (b.profesional_id == null || b.profesional_id === proId))
  const Bloqueo = ({ b, dia }) => {
    const ini = diaDe(b.inicio) < dia ? apertura : minDelDia(b.inicio)
    const fin = diaDe(b.fin) > dia ? cierre : minDelDia(b.fin)
    return <div className="bloqueado" style={{ top: ((ini - apertura) / 30) * ALTO, height: ((fin - ini) / 30) * ALTO - 3 }} title={b.motivo}>{tx('Bloqueado · ')}{b.motivo || 'agenda'}</div>
  }

  return (
    <section className="vista">
      <header className="vista-cab">
        <div>
          <h1>{vista === 'dia' ? tx('Agenda · {0}', fechaLarga(fecha)) : tx('Semana del {0}', fechaLarga(lunes))}</h1>
          <p className="nota">{fecha === hoyISO() ? tx('Hoy') : ''} {activas === 1 ? tx('1 cita activa este día') : <>{activas}{tx(' citas activas este día')}</>}</p>
        </div>
        <div className="herramientas">
          <div className="segmento">
            <button className={vista === 'dia' ? 'sel' : ''} onClick={() => setVista('dia')}>{tx('Día')}</button>
            <button className={vista === 'semana' ? 'sel' : ''} onClick={() => setVista('semana')}>{tx('Semana')}</button>
          </div>
          <div className="segmento">
            <button aria-label={tx('Anterior')} onClick={() => setFecha(sumarDias(fecha, vista === 'dia' ? -1 : -7))}><Ico n="izq" /></button>
            <button onClick={() => setFecha(hoyISO())}>{tx('Hoy')}</button>
            <button aria-label={tx('Siguiente')} onClick={() => setFecha(sumarDias(fecha, vista === 'dia' ? 1 : 7))}><Ico n="der" /></button>
          </div>
          <input type="date" value={fecha} onChange={(e) => e.target.value && setFecha(e.target.value)} aria-label={tx('Ir a fecha')} />
          <button className="boton" onClick={() => setBloquear(true)}>{tx('Bloquear agenda')}</button>
          <button className="boton primario" onClick={() => setNueva(true)}><Ico n="mas" />{tx('Cita manual')}</button>
        </div>
      </header>

      <div className="agenda-layout">
        <div className="calendario">
          {vista === 'dia' ? (
            <div className="grilla" style={{ '--cols': equipo.length + 1 }}>
              <div className="grilla-cab"><span />{[...equipo, { id: null, nombre: tx('Sin asignar') }].map((e) => <b key={e.id ?? 'x'}>{e.nombre}</b>)}</div>
              <div className="grilla-cuerpo" style={{ height: filas.length * ALTO }}>
                <div className="horas-col">{filas.map((m) => <span key={m} style={{ height: ALTO }}>{m % 60 === 0 ? aHHMM(m) : ''}</span>)}</div>
                {[...equipo, { id: null }].map((e) => (
                  <div key={e.id ?? 'x'} className="col">
                    {filas.map((m) => <div key={m} className={`celda ${m % 60 === 0 ? 'hora' : ''}`} style={{ height: ALTO }} />)}
                    {bloqueosDe(fecha, e.id).filter((b) => e.id != null || b.profesional_id == null).map((b) => <Bloqueo key={b.id} b={b} dia={fecha} />)}
                    {acomodar(partes(fecha, e.id).map((x) => ({ ...x, ...tramo(x) }))).citas.map((x) => <Bloque key={x.c.id} x={x} />)}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="grilla" style={{ '--cols': 7 }}>
              <div className="grilla-cab"><span />{semana.map((dia) => (
                <b key={dia} className={dia === hoyISO() ? 'hoy' : ''}><button className="enlace" onClick={() => { setFecha(dia); setVista('dia') }}>{DIAS[diaSemana(dia)]} {Number(dia.slice(8))}</button></b>
              ))}</div>
              <div className="grilla-cuerpo" style={{ height: filas.length * ALTO }}>
                <div className="horas-col">{filas.map((m) => <span key={m} style={{ height: ALTO }}>{m % 60 === 0 ? aHHMM(m) : ''}</span>)}</div>
                {semana.map((dia) => { const { citas, resto } = acomodar(visibles(dia).map((c) => ({ c, ...tramo(c) })), CARRILES_SEMANA); return (
                  <div key={dia} className="col">
                    {filas.map((m) => <div key={m} className={`celda ${m % 60 === 0 ? 'hora' : ''}`} style={{ height: ALTO }} />)}
                    {bloqueosDe(dia, null).filter((b) => b.profesional_id == null).map((b) => <Bloqueo key={b.id} b={b} dia={dia} />)}
                    {citas.map((x) => <Bloque key={x.c.id} x={x} />)}
                    {resto.map((x) => <Resto key={x.ini} x={x} dia={dia} />)}
                  </div>
                ) })}
              </div>
            </div>
          )}
          <p className="nota leyenda">
            <span className="punto es-solicitada" />{tx('Por confirmar ')}<span className="punto es-aceptada" />{tx('Confirmada ')}<span className="punto es-en_curso" />{tx('En curso')}<span className="punto es-completada" />{tx('Atendida ')}<span className="punto es-no_show" />{tx('No show (borde punteado) · Las citas manuales tienen borde gris.')}</p>
        </div>

        <aside className="columna-lateral">
          <div className="tarjeta">
            <h2>{tx('Solicitudes y avisos')}</h2>
            {!solicitudes.length && !noLlegaron.length && !sinCerrar.length && !eventosNuevos.length && <p className="nota">{tx('Todo al día.')}</p>}
            {solicitudes.slice(0, 4).map((c) => (
              <div key={c.id} className="aviso"><div><b>{nombresCita(c)} · {horaDe(c.inicio)}</b><small>{fechaLarga(diaDe(c.inicio))} · {c.modalidad === 'domicilio' ? tx('a domicilio') : tx('en salón')}</small></div>
                <button className="boton chico primario" onClick={() => setAbierta(c)}>{tx('Asignar')}</button></div>
            ))}
            {solicitudes.length > 4 && <button className="boton texto" onClick={() => ir('solicitudes')}>{tx('Ver las ')}{solicitudes.length}{tx(' solicitudes')}</button>}
            {sinCerrar.map((c) => (
              <div key={c.id} className="aviso alerta"><div><b>{nombresCita(c)} · {horaDe(c.inicio)}</b><small>{fechaLarga(diaDe(c.inicio))} · {tx('ciérrala o se cancelará sola')}</small></div>
                <button className="boton chico" onClick={() => setAbierta(c)}>{tx('Cerrar')}</button></div>
            ))}
            {noLlegaron.map((c) => (
              <div key={c.id} className="aviso alerta"><div><b>{nombresCita(c)} · {horaDe(c.inicio)}</b><small>{tx('No llegó (15 min de tolerancia)')}</small></div>
                <button className="boton chico" onClick={() => setAbierta(c)}>{tx('Resolver')}</button></div>
            ))}
            {eventosNuevos.slice(0, 2).map((e) => (
              <div key={e.id} className="aviso"><div><b>{e.titulo || tx('Evento')} · {fechaCorta(`${e.fecha}T12:00:00-05:00`)}</b><small>{e.personas}{tx(' personas · pide cotización')}</small></div>
                <button className="boton chico" onClick={() => ir('eventos')}>{tx('Cotizar')}</button></div>
            ))}
          </div>
          <div className="tarjeta">
            <h2>{tx('Lo que For Her te trajo este mes')}</h2>
            <div className="kpis mini">
              <Kpi valor={mes.citasApp} txt={tx('Citas por For Her')} />
              <Kpi valor={mes.nuevas} txt={tx('Clientas nuevas')} />
              <Kpi valor={dinero(mes.ingresosApp)} txt={tx('Ingresos generados')} />
              <Kpi valor={`${mes.tasaNoShow}%`} txt={tx('Tasa de no show')} />
            </div>
            <button className="boton texto" onClick={() => ir('valor')}>{tx('Ver reporte de valor')}</button>
          </div>
          <div className="tarjeta">
            <h2>{tx('Sugerencias para tu salón')}</h2>
            {sugs.map((s, i) => <div key={i} className="sugerencia"><b>{s.titulo}</b><small>{s.texto}</small>{s.ir && <button className="boton texto" onClick={() => ir(s.ir)}>{s.accion}</button>}</div>)}
            <p className="nota">{tx('Salen de tus propias citas, reseñas y visitas a tu perfil.')}</p>
          </div>
        </aside>
      </div>

      {abierta && <CitaDetalle {...ctx} cita={d.citas.find((c) => c.id === abierta.id) ?? abierta} onCerrar={() => setAbierta(null)} />}
      {nueva && <CitaManual {...ctx} fecha={fecha} onCerrar={() => setNueva(false)} />}
      {bloquear && <Bloquear {...ctx} fecha={fecha} onCerrar={() => setBloquear(false)} />}
    </section>
  )
}

function CitaManual({ api, d, salon, fecha: f0, onCerrar, recargar, setAviso }) {
  const activos = d.servicios.filter((s) => s.activo)
  const [f, setF] = useState({ nombre: '', telefono: '', servicios: [], fecha: f0 < hoyISO() ? hoyISO() : f0, hora: '', pro: '', codigo: '' })
  const [error, setError] = useState('')
  const apertura = aMin(salon.hora_apertura) ?? 540, cierre = aMin(salon.hora_cierre) ?? 1080
  const horas = []; for (let m = apertura; m < cierre; m += 30) horas.push(aHHMM(m))
  // Solo se ofrecen las horas en que alguien del equipo está libre y hace esos servicios
  const [tomadas, setTomadas] = useState([])
  const pedido = f.servicios.length && f.servicios.length <= 6 && f.fecha ? JSON.stringify({ p_salon: salon.id, p_dia: f.fecha, p_servicios: f.servicios, p_pro: f.pro ? Number(f.pro) : null }) : ''
  useEffect(() => {
    let vigente = true
    if (!pedido) { setTomadas([]); return }
    api.rpc('horas_tomadas', JSON.parse(pedido)).then(({ data }) => { if (vigente) setTomadas((Array.isArray(data) ? data : []).filter((x) => x.exacto).map((x) => horaDe(x.inicio))) })
    return () => { vigente = false }
  }, [api, pedido])
  const libres = horas.filter((h) => instante(f.fecha || hoyISO(), h) > new Date() && !tomadas.includes(h)), hora = libres.includes(f.hora) ? f.hora : ''
  const total = f.servicios.reduce((n, k) => n + (activos.find((s) => s.servicio_clave === k)?.precio_centavos ?? 0), 0)
  async function guardar(e) {
    e.preventDefault(); setError('')
    if (!f.servicios.length || !hora || !f.nombre.trim()) { setError(tx('Completa nombre, servicios y hora.')); return }
    const { error: er } = await api.from('citas').insert({
      salon_id: salon.id, servicio_clave: f.servicios[0], servicios: f.servicios, inicio: instante(f.fecha, hora).toISOString(),
      modalidad: 'salon', clienta_nombre: f.nombre.trim(),
      profesional_id: f.pro ? Number(f.pro) : null, nota: f.telefono ? tx('Tel: {0}', f.telefono) : null, codigo_promocion: f.codigo.trim() || null,
    })
    if (er) { setError(er.code === 'WRITE_CONFLICT' || /ocupado|duplicate|23505/i.test(er.message ?? er.code ?? '') ? (f.codigo.trim() ? tx('No se pudo crear. Revisa el código promocional o prueba otra hora.') : tx('A esa hora no hay quien haga esos servicios. Prueba otra hora.')) : /no hace ese/i.test(er.message ?? '') ? tx('Esa colaboradora no hace alguno de los servicios.') : /código/i.test(er.message ?? '') ? er.message : tx('No se pudo crear: {0}', er.message ?? er.code)); return }
    setAviso(tx('Cita manual creada')); await recargar(); onCerrar()
  }
  return (
    <Modal titulo={tx('Cita manual')} onCerrar={onCerrar}>
      <form className="formulario" onSubmit={guardar}>
        <p className="nota">{tx('Para clientas que reservan por teléfono, WhatsApp o llegan sin cita. Queda confirmada y no cuenta como cita traída por For Her.')}</p>
        <div className="dos"><label>{tx('Nombre de la clienta')}<input value={f.nombre} maxLength={80} onChange={(e) => setF({ ...f, nombre: e.target.value })} required /></label>
          <label>{tx('Teléfono (opcional)')}<input value={f.telefono} onChange={(e) => setF({ ...f, telefono: e.target.value })} /></label></div>
        <fieldset><legend>{tx('Servicios')}{f.servicios.length ? tx(' · {0} elegidos', f.servicios.length) : ''}</legend><ListaServicios textos={TODOS} items={itemsServ(d, activos, true)} zonas={Object.entries(ZONAS)} valor={f.servicios}
          onElegir={(k) => setF({ ...f, servicios: f.servicios.includes(k) ? f.servicios.filter((x) => x !== k) : [...f.servicios, k] })} /></fieldset>
        <div className="tres">
          <label>{tx('Fecha')}<input type="date" min={hoyISO()} value={f.fecha} onChange={(e) => setF({ ...f, fecha: e.target.value })} /></label>
          <label>{tx('Hora')}<select value={hora} disabled={!libres.length} onChange={(e) => setF({ ...f, hora: e.target.value })}><option value="">{libres.length ? tx('Elegir') : tx('Sin horas')}</option>{libres.map((h) => <option key={h}>{h}</option>)}</select></label>
          <label>{tx('Colaboradora')}<select value={f.pro} onChange={(e) => setF({ ...f, pro: e.target.value })}><option value="">{tx('La que esté libre')}</option>{d.equipo.filter((e) => e.activo && f.servicios.every((k) => hace(d, e, k))).map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}</select></label>
        </div>
        {!libres.length && <p className="nota" role="status">{tx('Ese día no hay horas libres para esos servicios. Prueba otra fecha o revisa los horarios en Equipo.')}</p>}
        <label>{tx('Código promocional (opcional)')}<input value={f.codigo} onChange={(e) => setF({ ...f, codigo: e.target.value.toUpperCase() })} placeholder={tx('De un cupón, promoción o tarjeta de regalo')} /></label>
        <p className="total-linea">{tx('Subtotal ')}<b>{dinero(total)}</b></p>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="acciones"><button className="boton primario">{tx('Crear cita')}</button><button type="button" className="boton" onClick={onCerrar}>{tx('Cancelar')}</button></div>
      </form>
    </Modal>
  )
}

export function Bloquear({ api, d, salon, fecha: f0, onCerrar, recargar, setAviso, pro: pro0 = '', desde: de0 = '', hasta: ha0 = '', motivo: mo0 = '' }) {
  const [f, setF] = useState({ fecha: f0, desde: de0 || (salon.hora_apertura ?? '09:00').slice(0, 5), hasta: ha0 || (salon.hora_cierre ?? '18:00').slice(0, 5), pro: pro0, motivo: mo0 })
  async function guardar(e) {
    e.preventDefault()
    const { error } = await api.from('bloqueos').insert({ salon_id: salon.id, profesional_id: f.pro ? Number(f.pro) : null, inicio: instante(f.fecha, f.desde).toISOString(), fin: instante(f.fecha, f.hasta).toISOString(), motivo: f.motivo })
    if (error) { setAviso(tx('No se pudo bloquear: ') + (error.message ?? '')); return }
    setAviso(tx('Agenda bloqueada')); await recargar(); onCerrar()
  }
  return (
    <Modal titulo={tx('Bloquear agenda')} onCerrar={onCerrar}>
      <form className="formulario" onSubmit={guardar}>
        <p className="nota">{tx('Si bloqueas todo el salón, esas horas dejan de mostrarse a las clientas en la app.')}</p>
        <div className="tres"><label>{tx('Fecha')}<input type="date" value={f.fecha} onChange={(e) => setF({ ...f, fecha: e.target.value })} /></label>
          <label>{tx('Desde')}<input type="time" value={f.desde} onChange={(e) => setF({ ...f, desde: e.target.value })} /></label>
          <label>{tx('Hasta')}<input type="time" value={f.hasta} onChange={(e) => setF({ ...f, hasta: e.target.value })} /></label></div>
        <div className="dos"><label>{tx('¿Quién?')}<select value={f.pro} onChange={(e) => setF({ ...f, pro: e.target.value })}><option value="">{tx('Todo el salón')}</option>{d.equipo.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}</select></label>
          <label>{tx('Motivo')}<input value={f.motivo} maxLength={200} onChange={(e) => setF({ ...f, motivo: e.target.value })} placeholder={tx('Vacaciones, evento, capacitación…')} /></label></div>
        <div className="acciones"><button className="boton primario">{tx('Bloquear')}</button><button type="button" className="boton" onClick={onCerrar}>{tx('Cancelar')}</button></div>
      </form>
    </Modal>
  )
}
