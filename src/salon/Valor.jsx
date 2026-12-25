// Reporte de valor: lo que For Her le trajo al salón (justifica el plan)
import { useMemo, useState } from 'react'
import { Ico, Kpi, dinero, nombreServ, serviciosDe, diaDe, hoyISO, sumarDias, inicioMes, diaSemana, minDelDia, aMin, DIAS, ACTIVAS } from './comun.jsx'
import { GRATIS, esFundadora, finFundadora, regla } from './periodo.js'
import { tx, LOCALE } from '../idiomaPro.js'

const RESERVADA = ['solicitada', 'aceptada', 'en_curso', 'completada', 'no_show']
const clave = (c) => (c.origen === 'manual' ? `m:${(c.clienta_nombre || '').trim().toLowerCase()}` : c.clienta_id)

// Métricas del salón entre dos fechas (desde incluida, hasta excluida), en hora de Panamá
export function calcularValor(d, desde, hasta) {
  const enRango = (iso) => { const x = diaDe(iso); return x >= desde && x < hasta }
  const citas = d.citas.filter((c) => enRango(c.inicio))
  const app = citas.filter((c) => c.origen !== 'manual')
  const primeraApp = new Map()
  for (const c of [...d.citas].filter((c) => c.origen !== 'manual' && RESERVADA.includes(c.estado)).sort((a, b) => a.inicio.localeCompare(b.inicio))) {
    if (!primeraApp.has(c.clienta_id)) primeraApp.set(c.clienta_id, c)
  }
  const nuevasIds = new Set([...primeraApp.values()].filter((c) => enRango(c.inicio)).map((c) => c.clienta_id))
  const completadas = citas.filter((c) => c.estado === 'completada')
  const noShows = citas.filter((c) => c.estado === 'no_show')
  const atendibles = completadas.length + noShows.length
  const resenas = d.resenas.filter((r) => enRango(r.created_at))
  const visitas = d.visitas.filter((v) => enRango(v.created_at))
  const suma = (xs) => xs.reduce((n, c) => n + (c.precio_centavos || 0), 0)
  const grupo = (f) => { const xs = completadas.filter(f); return { clientas: new Set(xs.map(clave)).size, ingresos: suma(xs) } }
  const topServ = {}
  for (const c of app.filter((c) => nuevasIds.has(c.clienta_id) && RESERVADA.includes(c.estado))) for (const k of serviciosDe(c)) topServ[k] = (topServ[k] || 0) + 1
  return {
    citasApp: app.filter((c) => RESERVADA.includes(c.estado)).length,
    nuevas: nuevasIds.size,
    ingresosApp: suma(completadas.filter((c) => c.origen !== 'manual')),
    ingresosTotal: suma(completadas),
    tasaNoShow: atendibles ? Math.round((noShows.length / atendibles) * 100) : 0,
    cargosNoShow: noShows.reduce((n, c) => n + (c.cargo_no_show_centavos || 0), 0),
    promedio: resenas.length ? resenas.reduce((n, r) => n + r.estrellas, 0) / resenas.length : null,
    nResenas: resenas.length,
    embudo: {
      perfil: visitas.filter((v) => v.tipo === 'perfil').length,
      reserva: visitas.filter((v) => v.tipo === 'reserva').length,
      reservaron: app.filter((c) => RESERVADA.includes(c.estado)).length,
      asistieron: app.filter((c) => c.estado === 'completada').length,
    },
    tabla: {
      nuevas: grupo((c) => c.origen !== 'manual' && nuevasIds.has(c.clienta_id)),
      recurrentes: grupo((c) => c.origen !== 'manual' && !nuevasIds.has(c.clienta_id)),
      propias: grupo((c) => c.origen === 'manual'),
    },
    top: Object.entries(topServ).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => nombreServ(k)),
  }
}

// Clientas nuevas por For Her cuya primera cita ya fue atendida
export function nuevasAtendidas(d) {
  const primera = new Map()
  for (const c of [...d.citas].filter((c) => c.origen !== 'manual' && RESERVADA.includes(c.estado)).sort((a, b) => a.inicio.localeCompare(b.inicio))) if (!primera.has(c.clienta_id)) primera.set(c.clienta_id, c)
  return [...primera.values()].filter((c) => c.estado === 'completada').length
}

// Sugerencias a partir de la agenda, las reseñas y el catálogo del propio salón
export function sugerencias(d, salon) {
  const out = []
  // 1) Franja con menos reservas en los próximos 14 días
  const ap = aMin(salon.hora_apertura) ?? 540
  const conteo = {}
  for (let i = 1; i <= 14; i++) { const dia = sumarDias(hoyISO(), i); const w = diaSemana(dia); if (w === 0) continue; conteo[`${w}-m`] ??= 0; conteo[`${w}-t`] ??= 0 }
  for (const c of d.citas.filter((c) => ACTIVAS.includes(c.estado) && diaDe(c.inicio) > hoyISO() && diaDe(c.inicio) <= sumarDias(hoyISO(), 14))) {
    const k = `${diaSemana(diaDe(c.inicio))}-${minDelDia(c.inicio) < 720 ? 'm' : 't'}`
    if (k in conteo) conteo[k]++
  }
  const vacia = Object.entries(conteo).sort((a, b) => a[1] - b[1])[0]
  if (vacia) {
    const [w, parte] = vacia[0].split('-')
    out.push({ titulo: tx('{0} {1} casi vacío', DIAS[w], parte === 'm' ? tx('de {0}:00 a 12:00', String(Math.floor(ap / 60)).padStart(2, '0')) : tx('por la tarde')), texto: tx('{0} citas en las próximas dos semanas. Una oferta relámpago para clientas cercanas puede llenarlo (créala en Promociones).', vacia[1]) })
  }
  // 2) Reseñas que mencionan espera
  const espera = d.resenas.filter((r) => /esper|tarde|demor/i.test(r.comentario ?? '')).length
  if (espera) out.push({ titulo: tx('Tus reseñas mencionan «esperé»'), texto: tx('{0} reseña{1}; revisa los tiempos y la preparación de tus servicios.', espera, espera === 1 ? '' : 's'), ir: 'resenas', accion: tx('Ver reseñas') })
  // 3) Servicios sin colaboradora
  const sinQuien = d.servicios.filter((s) => s.activo && !(s.profesionales ?? []).length && !d.equipo.some((e) => e.activo && (e.especialidades ?? []).includes(s.servicio_clave)))
  if (sinQuien.length && d.equipo.some((e) => (e.especialidades ?? []).length)) out.push({ titulo: tx('{0} servicio{1} sin quién los haga', sinQuien.length, sinQuien.length === 1 ? '' : 's'), texto: tx('Por ejemplo «{0}». Asigna una colaboradora para no rechazar citas.', nombreServ(sinQuien[0].servicio_clave)), ir: 'servicios', accion: tx('Asignar') })
  // 4) Clientas que no han vuelto
  const ultima = new Map()
  for (const c of d.citas.filter((c) => c.estado === 'completada')) { const k = clave(c); if (!ultima.has(k) || ultima.get(k) < c.inicio) ultima.set(k, c.inicio) }
  const tibias = [...ultima.values()].filter((iso) => diaDe(iso) < sumarDias(hoyISO(), -35)).length
  if (tibias) out.push({ titulo: tx('{0} clienta{1} sin volver en 5 semanas', tibias, tibias === 1 ? '' : 's'), texto: tx('Un recordatorio a tiempo trae de vuelta a muchas clientas.'), ir: 'clientas', accion: tx('Ver clientas') })
  // 5) Solicitudes sin responder
  const pend = d.citas.filter((c) => c.estado === 'solicitada').length
  if (pend) out.push({ titulo: tx('{0} solicitud{1} sin responder', pend, pend === 1 ? '' : 'es'), texto: tx('Responder rápido evita que la clienta busque otro salón.'), ir: 'solicitudes', accion: tx('Responder') })
  if (!out.length) out.push({ titulo: tx('Todo en orden'), texto: tx('Cuando haya más citas y reseñas, aquí verás ideas para crecer.') })
  return out.slice(0, 3)
}

const PERIODOS = [['mes', tx('Este mes')], ['anterior', tx('Mes anterior')], ['seis', tx('Últimos 6 meses')], ['todo', tx('Todo el tiempo')]]

export default function Valor({ d, salon, setAviso, ir }) {
  const [periodo, setPeriodo] = useState('mes')
  const rango = {
    mes: [`${inicioMes(0)}-01`, sumarDias(hoyISO(), 1)],
    anterior: [`${inicioMes(-1)}-01`, `${inicioMes(0)}-01`],
    seis: [`${inicioMes(-5)}-01`, sumarDias(hoyISO(), 1)],
    todo: ['2000-01-01', '2100-01-01'],
  }[periodo]
  const v = useMemo(() => calcularValor(d, ...rango), [d, periodo])
  const meses = [-5, -4, -3, -2, -1, 0].map((k) => {
    const m = inicioMes(k); const fin = k === 0 ? sumarDias(hoyISO(), 1) : `${inicioMes(k + 1)}-01`
    return { m, n: calcularValor(d, `${m}-01`, fin).citasApp }
  })
  const max = Math.max(1, ...meses.map((x) => x.n))
  const mesTxt = (m) => new Date(`${m}-15T12:00:00-05:00`).toLocaleDateString(LOCALE, { month: 'short' })
  const creada = diaDe(salon.created_at)
  const gratisUsadas = useMemo(() => nuevasAtendidas(d), [d])
  const fechaTxt = (iso) => new Date(`${iso}T12:00:00-05:00`).toLocaleDateString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Panama' })
  const sugs = sugerencias(d, salon)

  function compartir() {
    const txt = tx('For Her · {0} · {1}\nCitas por For Her: {2}\nClientas nuevas: {3}\nIngresos generados: {4}\nTasa de no show: {5}%\nPromedio de reseñas: {6}', salon.nombre, PERIODOS.find((p) => p[0] === periodo)[1], v.citasApp, v.nuevas, dinero(v.ingresosApp), v.tasaNoShow, v.promedio ? v.promedio.toFixed(1) : '—')
    navigator.clipboard?.writeText(txt).then(() => setAviso(tx('Resumen copiado: pégalo en WhatsApp o en un correo')))
  }
  const E = v.embudo, pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '—')

  return (
    <section className="vista reporte">
      <header className="vista-cab">
        <div><h1>{tx('Reporte de valor · lo que For Her te trajo')}</h1><p className="nota">{salon.nombre}</p></div>
        <div className="herramientas no-imprimir">
          <div className="segmento">{PERIODOS.map(([k, txt]) => <button key={k} className={periodo === k ? 'sel' : ''} onClick={() => setPeriodo(k)}>{txt}</button>)}</div>
          <button className="boton" onClick={() => window.print()}><Ico n="imprimir" />{tx('Descargar PDF')}</button>
          <button className="boton" onClick={compartir}>{tx('Compartir resumen')}</button>
        </div>
      </header>

      <div className="kpis">
        <Kpi valor={v.citasApp} txt={tx('Citas por For Her')} />
        <Kpi valor={v.nuevas} txt={tx('Clientas nuevas')} />
        <Kpi valor={dinero(v.ingresosApp)} txt={tx('Ingresos generados')} nota={tx('citas de For Her atendidas')} />
        <Kpi valor={`${v.tasaNoShow}%`} txt={tx('Tasa de no show')} />
        <Kpi valor={dinero(v.cargosNoShow)} txt={tx('Cargos por no show')} />
        <Kpi valor={v.promedio ? v.promedio.toFixed(1) : '—'} txt={tx('Promedio de reseñas')} nota={tx('{0} reseñas', v.nResenas)} />
      </div>

      <div className="rejilla-2">
        <div className="tarjeta">
          <h2>{tx('Citas por For Her · últimos 6 meses')}</h2>
          <svg viewBox="0 0 600 220" className="barras" role="img" aria-label={tx('Citas por For Her por mes')}>
            {meses.map((x, i) => {
              const h = (x.n / max) * 150
              return (
                <g key={x.m}>
                  <rect x={30 + i * 95} y={180 - h} width="60" height={Math.max(h, 1)} rx="8" fill={i === 5 ? '#D9047F' : '#F3B5D3'} />
                  <text x={60 + i * 95} y={172 - h} textAnchor="middle" fontSize="15" fontWeight="700" fill="#2B1B2E">{x.n}</text>
                  <text x={60 + i * 95} y={205} textAnchor="middle" fontSize="14" fill="#6E5E6B">{mesTxt(x.m)}</text>
                </g>
              )
            })}
          </svg>
        </div>
        <div className="tarjeta">
          <h2>{tx('Del perfil a la cita')}</h2>
          <div className="embudo">
            {[[tx('Vieron tu perfil'), E.perfil, ''], [tx('Empezaron una reserva'), E.reserva, pct(E.reserva, E.perfil)], [tx('Reservaron'), E.reservaron, pct(E.reservaron, E.reserva)], [tx('Asistieron'), E.asistieron, pct(E.asistieron, E.reservaron)]].map(([txt, n, p], i) => (
              <div key={txt} className="paso-embudo" style={{ '--ancho': `${100 - i * 15}%` }}><span>{txt}</span><b>{n}</b><small>{p}</small></div>
            ))}
          </div>
        </div>
      </div>

      <div className="rejilla-2">
        <div className="tarjeta">
          <h2>{tx('Clientas nuevas y recurrentes')}</h2>
          <table className="tabla">
            <thead><tr><th>{tx('Tipo')}</th><th>{tx('Clientas')}</th><th>{tx('Ingresos')}</th></tr></thead>
            <tbody>
              <tr><td>{tx('Nuevas por For Her')}</td><td>{v.tabla.nuevas.clientas}</td><td>{dinero(v.tabla.nuevas.ingresos)}</td></tr>
              <tr><td>{tx('Recurrentes por For Her')}</td><td>{v.tabla.recurrentes.clientas}</td><td>{dinero(v.tabla.recurrentes.ingresos)}</td></tr>
              <tr><td>{tx('Propias del salón (citas manuales)')}</td><td>{v.tabla.propias.clientas}</td><td>{dinero(v.tabla.propias.ingresos)}</td></tr>
            </tbody>
          </table>
          <p className="nota"><b>{tx('Servicios que más traen clientas:')}</b> {v.top.length ? v.top.map((s, i) => `${i + 1}. ${s}`).join(' · ') : tx('aún sin datos')}</p>
        </div>
        <div className="tarjeta plan">
          <h2>{tx('Tu plan y el resultado')}</h2>
          <p><b>{tx('Plan Básico · $0 para siempre')}</b></p>
          <p>{esFundadora(creada)
            ? (hoyISO() < finFundadora ? tx('Eres fundadora: sin comisión hasta el {0}. Después', fechaTxt(sumarDias(finFundadora, -1))) : tx('Eres fundadora. Tu periodo sin comisión terminó el {0}. Ahora', fechaTxt(sumarDias(finFundadora, -1))))
            : gratisUsadas < GRATIS ? tx('Tus primeras {0} clientas nuevas no pagan comisión: llevas {1} de {2}. Después', GRATIS, gratisUsadas, GRATIS) : tx('Ya recibiste tus {0} clientas nuevas sin comisión. Ahora', GRATIS)}{tx(' solo se cobra la primera cita de cada clienta nueva que For Her te trae: ')}{regla(creada).pct}{tx(' %, una sola vez y con un máximo de $')}{regla(creada).tope}.</p>
          <p className="nota">{tx('Eventos especiales: 10 % de la cotización aceptada, solo si el evento se realizó.')}</p>
          <p>{tx('Clientas nuevas que llegaron por For Her en este periodo: ')}<b>{v.nuevas}</b></p>
          <p className="nota">{tx('Comparación con tu zona: se mostrará cuando haya al menos 10 salones similares, con datos agregados.')}</p>
        </div>
      </div>

      <div className="tarjeta">
        <h2>{tx('Sugerencias para tu salón')}</h2>
        <div className="sugerencias">{sugs.map((s, i) => <div key={i} className="sugerencia"><b>{s.titulo}</b><small>{s.texto}</small>{s.ir && <button className="boton texto no-imprimir" onClick={() => ir(s.ir)}>{s.accion}</button>}</div>)}</div>
      </div>
      <p className="nota">{tx('La atribución cuenta como «nueva por For Her» solo la primera cita de una clienta que llegó por la app. Las citas manuales no se atribuyen a For Her.')}</p>
    </section>
  )
}
