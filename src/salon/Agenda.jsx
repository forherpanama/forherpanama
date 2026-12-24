// Agenda del día y de la semana: la "torre de control" del salón
import { useMemo, useState } from 'react'
import { fechaCorta, itemsServ, ZONAS, Ico, Kpi, Modal, Estado, dinero, nombresCita, nombreServ, diaDe, horaDe, minDelDia, hoyISO, sumarDias, diaSemana, fechaLarga, instante, aMin, aHHMM, DIAS, ACTIVAS } from './comun.jsx'
import { ListaServicios } from '../ListaServicios.jsx'
import CitaDetalle, { hace, tareasDe } from './Cita.jsx'
import { calcularValor, sugerencias } from './Valor.jsx'

const ALTO = 26 // px por media hora

export default function Agenda(ctx) {
  const { d, salon, ir } = ctx
  const [vista, setVista] = useState('dia')
  const [fecha, setFecha] = useState(hoyISO())
  const [abierta, setAbierta] = useState(null)
  const [nueva, setNueva] = useState(false)
  const [bloquear, setBloquear] = useState(false)

  const apertura = aMin(salon.hora_apertura) ?? 540
  const cierre = aMin(salon.hora_cierre) ?? 1080
  const filas = []
  for (let m = apertura; m < cierre; m += 30) filas.push(m)
  const equipo = d.equipo.filter((e) => e.activo)
  const visibles = (dia) => d.citas.filter((c) => diaDe(c.inicio) === dia && !['cancelada', 'rechazada'].includes(c.estado))
  const lunes = sumarDias(fecha, -((diaSemana(fecha) + 6) % 7))
  const semana = [0, 1, 2, 3, 4, 5, 6].map((i) => sumarDias(lunes, i))

  const ahora = Date.now()
  const noLlegaron = d.citas.filter((c) => c.estado === 'aceptada' && new Date(c.inicio).getTime() < ahora - 15 * 60000 && diaDe(c.inicio) === hoyISO())
  const solicitudes = d.citas.filter((c) => c.estado === 'solicitada').sort((a, b) => a.inicio.localeCompare(b.inicio))
  const eventosNuevos = d.eventos.filter((e) => e.estado === 'nueva')
  const mes = calcularValor(d, `${hoyISO().slice(0, 7)}-01`, sumarDias(hoyISO(), 1))
  const sugs = useMemo(() => sugerencias(d, salon), [d, salon])

  // Cada estilista ve en su columna solo lo que le toca de la cita, a su hora
  const partes = (dia, proId) => visibles(dia).flatMap((c) => {
    const xs = tareasDe(d, c).filter((t) => (t.equipo_id ?? null) === proId)
    return xs.length ? [{ c, servicios: xs.map((t) => t.servicio_clave), inicio: xs[0].inicio, fin: xs.at(-1).fin }] : []
  })
  const Bloque = ({ c, top, alto, servicios, inicio = c.inicio }) => (
    <button className={`bloque-cita es-${c.estado} ${c.origen === 'manual' ? 'manual' : ''}`} style={{ top, height: Math.max(alto, 22) }} onClick={() => setAbierta(c)}>
      <b>{horaDe(inicio)} · {servicios ? servicios.map(nombreServ).join(' + ') : nombresCita(c)}</b>
      <span>{c.clienta_nombre || 'Clienta'} · {c.modalidad === 'domicilio' ? 'domicilio' : 'salón'}</span>
      <Estado e={c.estado} />
    </button>
  )
  const posicion = (c) => {
    const ini = minDelDia(c.inicio), fin = c.fin ? minDelDia(c.fin) : ini + 30
    return { top: ((ini - apertura) / 30) * ALTO, alto: ((fin - ini) / 30) * ALTO - 3 }
  }
  const bloqueosDe = (dia, proId) => d.bloqueos.filter((b) => diaDe(b.inicio) <= dia && diaDe(b.fin) >= dia && (b.profesional_id == null || b.profesional_id === proId))
  const Bloqueo = ({ b, dia }) => {
    const ini = diaDe(b.inicio) < dia ? apertura : minDelDia(b.inicio)
    const fin = diaDe(b.fin) > dia ? cierre : minDelDia(b.fin)
    return <div className="bloqueado" style={{ top: ((ini - apertura) / 30) * ALTO, height: ((fin - ini) / 30) * ALTO - 3 }} title={b.motivo}>Bloqueado · {b.motivo || 'agenda'}</div>
  }

  return (
    <section className="vista">
      <header className="vista-cab">
        <div>
          <h1>{vista === 'dia' ? `Agenda · ${fechaLarga(fecha)}` : `Semana del ${fechaLarga(lunes)}`}</h1>
          <p className="nota">{fecha === hoyISO() ? 'Hoy' : ''} {visibles(fecha).filter((c) => ACTIVAS.includes(c.estado)).length} citas activas este día</p>
        </div>
        <div className="herramientas">
          <div className="segmento">
            <button className={vista === 'dia' ? 'sel' : ''} onClick={() => setVista('dia')}>Día</button>
            <button className={vista === 'semana' ? 'sel' : ''} onClick={() => setVista('semana')}>Semana</button>
          </div>
          <div className="segmento">
            <button aria-label="Anterior" onClick={() => setFecha(sumarDias(fecha, vista === 'dia' ? -1 : -7))}><Ico n="izq" /></button>
            <button onClick={() => setFecha(hoyISO())}>Hoy</button>
            <button aria-label="Siguiente" onClick={() => setFecha(sumarDias(fecha, vista === 'dia' ? 1 : 7))}><Ico n="der" /></button>
          </div>
          <input type="date" value={fecha} onChange={(e) => e.target.value && setFecha(e.target.value)} aria-label="Ir a fecha" />
          <button className="boton" onClick={() => setBloquear(true)}>Bloquear agenda</button>
          <button className="boton primario" onClick={() => setNueva(true)}><Ico n="mas" />Cita manual</button>
        </div>
      </header>

      <div className="agenda-layout">
        <div className="calendario">
          {vista === 'dia' ? (
            <div className="grilla" style={{ '--cols': equipo.length + 1 }}>
              <div className="grilla-cab"><span />{[...equipo, { id: null, nombre: 'Sin asignar' }].map((e) => <b key={e.id ?? 'x'}>{e.nombre}</b>)}</div>
              <div className="grilla-cuerpo" style={{ height: filas.length * ALTO }}>
                <div className="horas-col">{filas.map((m) => <span key={m} style={{ height: ALTO }}>{m % 60 === 0 ? aHHMM(m) : ''}</span>)}</div>
                {[...equipo, { id: null }].map((e) => (
                  <div key={e.id ?? 'x'} className="col">
                    {filas.map((m) => <div key={m} className={`celda ${m % 60 === 0 ? 'hora' : ''}`} style={{ height: ALTO }} />)}
                    {bloqueosDe(fecha, e.id).filter((b) => e.id != null || b.profesional_id == null).map((b) => <Bloqueo key={b.id} b={b} dia={fecha} />)}
                    {partes(fecha, e.id).map((x) => { const p = posicion(x); return <Bloque key={x.c.id} c={x.c} servicios={x.servicios} inicio={x.inicio} top={p.top} alto={p.alto} /> })}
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
                {semana.map((dia) => (
                  <div key={dia} className="col">
                    {filas.map((m) => <div key={m} className={`celda ${m % 60 === 0 ? 'hora' : ''}`} style={{ height: ALTO }} />)}
                    {bloqueosDe(dia, null).filter((b) => b.profesional_id == null).map((b) => <Bloqueo key={b.id} b={b} dia={dia} />)}
                    {visibles(dia).map((c) => { const p = posicion(c); return <Bloque key={c.id} c={c} top={p.top} alto={p.alto} /> })}
                  </div>
                ))}
              </div>
            </div>
          )}
          <p className="nota leyenda">
            <span className="punto es-solicitada" />Por confirmar <span className="punto es-aceptada" />Confirmada <span className="punto es-en_curso" />En curso
            <span className="punto es-completada" />Atendida <span className="punto es-no_show" />No show (borde punteado) · Las citas manuales tienen borde gris.
          </p>
        </div>

        <aside className="columna-lateral">
          <div className="tarjeta">
            <h2>Solicitudes y avisos</h2>
            {!solicitudes.length && !noLlegaron.length && !eventosNuevos.length && <p className="nota">Todo al día.</p>}
            {solicitudes.slice(0, 4).map((c) => (
              <div key={c.id} className="aviso"><div><b>{nombresCita(c)} · {horaDe(c.inicio)}</b><small>{fechaLarga(diaDe(c.inicio))} · {c.modalidad === 'domicilio' ? 'a domicilio' : 'en salón'}</small></div>
                <button className="boton chico primario" onClick={() => setAbierta(c)}>Asignar</button></div>
            ))}
            {solicitudes.length > 4 && <button className="boton texto" onClick={() => ir('solicitudes')}>Ver las {solicitudes.length} solicitudes</button>}
            {noLlegaron.map((c) => (
              <div key={c.id} className="aviso alerta"><div><b>{nombresCita(c)} · {horaDe(c.inicio)}</b><small>No llegó (15 min de tolerancia)</small></div>
                <button className="boton chico" onClick={() => setAbierta(c)}>Resolver</button></div>
            ))}
            {eventosNuevos.slice(0, 2).map((e) => (
              <div key={e.id} className="aviso"><div><b>{e.titulo || 'Evento'} · {fechaCorta(`${e.fecha}T12:00:00-05:00`)}</b><small>{e.personas} personas · pide cotización</small></div>
                <button className="boton chico" onClick={() => ir('eventos')}>Cotizar</button></div>
            ))}
          </div>
          <div className="tarjeta">
            <h2>Lo que For Her te trajo este mes</h2>
            <div className="kpis mini">
              <Kpi valor={mes.citasApp} txt="Citas por For Her" />
              <Kpi valor={mes.nuevas} txt="Clientas nuevas" />
              <Kpi valor={dinero(mes.ingresosApp)} txt="Ingresos generados" />
              <Kpi valor={`${mes.tasaNoShow}%`} txt="Tasa de no show" />
            </div>
            <button className="boton texto" onClick={() => ir('valor')}>Ver reporte de valor</button>
          </div>
          <div className="tarjeta">
            <h2>Sugerencias para tu salón</h2>
            {sugs.map((s, i) => <div key={i} className="sugerencia"><b>{s.titulo}</b><small>{s.texto}</small>{s.ir && <button className="boton texto" onClick={() => ir(s.ir)}>{s.accion}</button>}</div>)}
            <p className="nota">Salen de tus propias citas, reseñas y visitas a tu perfil.</p>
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
  const [f, setF] = useState({ nombre: '', telefono: '', servicios: [], fecha: f0 < hoyISO() ? hoyISO() : f0, hora: '', pro: '', modalidad: 'salon', direccion: '', codigo: '' })
  const [error, setError] = useState('')
  const apertura = aMin(salon.hora_apertura) ?? 540, cierre = aMin(salon.hora_cierre) ?? 1080
  const horas = []; for (let m = apertura; m < cierre; m += 30) horas.push(aHHMM(m))
  const total = f.servicios.reduce((n, k) => n + (activos.find((s) => s.servicio_clave === k)?.precio_centavos ?? 0), 0)
  async function guardar(e) {
    e.preventDefault(); setError('')
    if (!f.servicios.length || !f.hora || !f.nombre.trim()) { setError('Completa nombre, servicios y hora.'); return }
    const { error: er } = await api.from('citas').insert({
      salon_id: salon.id, servicio_clave: f.servicios[0], servicios: f.servicios, inicio: instante(f.fecha, f.hora).toISOString(),
      modalidad: f.modalidad, direccion_servicio: f.modalidad === 'domicilio' ? f.direccion : null, clienta_nombre: f.nombre.trim(),
      profesional_id: f.pro ? Number(f.pro) : null, nota: f.telefono ? `Tel: ${f.telefono}` : null, codigo_promocion: f.codigo.trim() || null,
    })
    if (er) { setError(/ocupado|duplicate|23505/i.test(er.message ?? er.code ?? '') ? 'A esa hora no hay quien haga esos servicios. Prueba otra hora.' : /no hace ese/i.test(er.message ?? '') ? 'Esa colaboradora no hace alguno de los servicios.' : /código/i.test(er.message ?? '') ? er.message : `No se pudo crear: ${er.message ?? er.code}`); return }
    setAviso('Cita manual creada'); await recargar(); onCerrar()
  }
  return (
    <Modal titulo="Cita manual" onCerrar={onCerrar}>
      <form className="formulario" onSubmit={guardar}>
        <p className="nota">Para clientas que reservan por teléfono, WhatsApp o llegan sin cita. Queda confirmada y no cuenta como cita traída por For Her.</p>
        <div className="dos"><label>Nombre de la clienta<input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} required /></label>
          <label>Teléfono (opcional)<input value={f.telefono} onChange={(e) => setF({ ...f, telefono: e.target.value })} /></label></div>
        <fieldset><legend>Servicios{f.servicios.length ? ` · ${f.servicios.length} elegidos` : ''}</legend><ListaServicios items={itemsServ(d, activos, true)} zonas={Object.entries(ZONAS)} valor={f.servicios}
          onElegir={(k) => setF({ ...f, servicios: f.servicios.includes(k) ? f.servicios.filter((x) => x !== k) : [...f.servicios, k] })} /></fieldset>
        <div className="tres">
          <label>Fecha<input type="date" min={hoyISO()} value={f.fecha} onChange={(e) => setF({ ...f, fecha: e.target.value })} /></label>
          <label>Hora<select value={f.hora} onChange={(e) => setF({ ...f, hora: e.target.value })}><option value="">Elegir</option>{horas.map((h) => <option key={h}>{h}</option>)}</select></label>
          <label>Colaboradora<select value={f.pro} onChange={(e) => setF({ ...f, pro: e.target.value })}><option value="">La que esté libre</option>{d.equipo.filter((e) => e.activo && f.servicios.every((k) => hace(d, e, k))).map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}</select></label>
        </div>
        {salon.ofrece_domicilio && (
          <div className="dos"><label>Lugar<select value={f.modalidad} onChange={(e) => setF({ ...f, modalidad: e.target.value })}><option value="salon">En salón</option><option value="domicilio">A domicilio</option></select></label>
            {f.modalidad === 'domicilio' && <label>Dirección<input value={f.direccion} onChange={(e) => setF({ ...f, direccion: e.target.value })} /></label>}</div>
        )}
        <label>Código promocional (opcional)<input value={f.codigo} onChange={(e) => setF({ ...f, codigo: e.target.value.toUpperCase() })} placeholder="De un cupón, promoción o tarjeta de regalo" /></label>
        <p className="total-linea">Subtotal <b>{dinero(total)}</b></p>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="acciones"><button className="boton primario">Crear cita</button><button type="button" className="boton" onClick={onCerrar}>Cancelar</button></div>
      </form>
    </Modal>
  )
}

export function Bloquear({ api, d, salon, fecha: f0, onCerrar, recargar, setAviso, pro: pro0 = '', desde: de0 = '', hasta: ha0 = '', motivo: mo0 = '' }) {
  const [f, setF] = useState({ fecha: f0, desde: de0 || (salon.hora_apertura ?? '09:00').slice(0, 5), hasta: ha0 || (salon.hora_cierre ?? '18:00').slice(0, 5), pro: pro0, motivo: mo0 })
  async function guardar(e) {
    e.preventDefault()
    const { error } = await api.from('bloqueos').insert({ salon_id: salon.id, profesional_id: f.pro ? Number(f.pro) : null, inicio: instante(f.fecha, f.desde).toISOString(), fin: instante(f.fecha, f.hasta).toISOString(), motivo: f.motivo })
    if (error) { setAviso('No se pudo bloquear: ' + (error.message ?? '')); return }
    setAviso('Agenda bloqueada'); await recargar(); onCerrar()
  }
  return (
    <Modal titulo="Bloquear agenda" onCerrar={onCerrar}>
      <form className="formulario" onSubmit={guardar}>
        <p className="nota">Si bloqueas todo el salón, esas horas dejan de mostrarse a las clientas en la app.</p>
        <div className="tres"><label>Fecha<input type="date" value={f.fecha} onChange={(e) => setF({ ...f, fecha: e.target.value })} /></label>
          <label>Desde<input type="time" value={f.desde} onChange={(e) => setF({ ...f, desde: e.target.value })} /></label>
          <label>Hasta<input type="time" value={f.hasta} onChange={(e) => setF({ ...f, hasta: e.target.value })} /></label></div>
        <div className="dos"><label>¿Quién?<select value={f.pro} onChange={(e) => setF({ ...f, pro: e.target.value })}><option value="">Todo el salón</option>{d.equipo.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}</select></label>
          <label>Motivo<input value={f.motivo} onChange={(e) => setF({ ...f, motivo: e.target.value })} placeholder="Vacaciones, evento, capacitación…" /></label></div>
        <div className="acciones"><button className="boton primario">Bloquear</button><button type="button" className="boton" onClick={onCerrar}>Cancelar</button></div>
      </form>
    </Modal>
  )
}
