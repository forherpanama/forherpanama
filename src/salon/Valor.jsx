// Reporte de valor: lo que For Her le trajo al salón (justifica el plan)
import { useMemo, useState } from 'react'
import { Ico, Kpi, dinero, nombreServ, serviciosDe, diaDe, hoyISO, sumarDias, inicioMes, diaSemana, minDelDia, aMin, DIAS, ACTIVAS } from './comun.jsx'
import { GRATIS, esFundadora, finFundadora, regla } from './periodo.js'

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
    out.push({ titulo: `${DIAS[w]} ${parte === 'm' ? `de ${String(Math.floor(ap / 60)).padStart(2, '0')}:00 a 12:00` : 'por la tarde'} casi vacío`, texto: `${vacia[1]} citas en las próximas dos semanas. Una oferta relámpago para clientas cercanas puede llenarlo (créala en Promociones).` })
  }
  // 2) Reseñas que mencionan espera
  const espera = d.resenas.filter((r) => /esper|tarde|demor/i.test(r.comentario ?? '')).length
  if (espera) out.push({ titulo: `Tus reseñas mencionan «esperé»`, texto: `${espera} reseña${espera === 1 ? '' : 's'}; revisa los tiempos y la preparación de tus servicios.`, ir: 'resenas', accion: 'Ver reseñas' })
  // 3) Servicios sin colaboradora
  const sinQuien = d.servicios.filter((s) => s.activo && !(s.profesionales ?? []).length && !d.equipo.some((e) => e.activo && (e.especialidades ?? []).includes(s.servicio_clave)))
  if (sinQuien.length && d.equipo.some((e) => (e.especialidades ?? []).length)) out.push({ titulo: `${sinQuien.length} servicio${sinQuien.length === 1 ? '' : 's'} sin quién los haga`, texto: `Por ejemplo «${nombreServ(sinQuien[0].servicio_clave)}». Asigna una colaboradora para no rechazar citas.`, ir: 'servicios', accion: 'Asignar' })
  // 4) Clientas que no han vuelto
  const ultima = new Map()
  for (const c of d.citas.filter((c) => c.estado === 'completada')) { const k = clave(c); if (!ultima.has(k) || ultima.get(k) < c.inicio) ultima.set(k, c.inicio) }
  const tibias = [...ultima.values()].filter((iso) => diaDe(iso) < sumarDias(hoyISO(), -35)).length
  if (tibias) out.push({ titulo: `${tibias} clienta${tibias === 1 ? '' : 's'} sin volver en 5 semanas`, texto: 'Un recordatorio a tiempo trae de vuelta a muchas clientas.', ir: 'clientas', accion: 'Ver clientas' })
  // 5) Solicitudes sin responder
  const pend = d.citas.filter((c) => c.estado === 'solicitada').length
  if (pend) out.push({ titulo: `${pend} solicitud${pend === 1 ? '' : 'es'} sin responder`, texto: 'Responder rápido evita que la clienta busque otro salón.', ir: 'solicitudes', accion: 'Responder' })
  if (!out.length) out.push({ titulo: 'Todo en orden', texto: 'Cuando haya más citas y reseñas, aquí verás ideas para crecer.' })
  return out.slice(0, 3)
}

const PERIODOS = [['mes', 'Este mes'], ['anterior', 'Mes anterior'], ['seis', 'Últimos 6 meses'], ['todo', 'Todo el tiempo']]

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
  const mesTxt = (m) => new Date(`${m}-15T12:00:00-05:00`).toLocaleDateString('es-PA', { month: 'short' })
  const creada = diaDe(salon.created_at)
  const gratisUsadas = useMemo(() => nuevasAtendidas(d), [d])
  const fechaTxt = (iso) => new Date(`${iso}T12:00:00-05:00`).toLocaleDateString('es-PA', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Panama' })
  const sugs = sugerencias(d, salon)

  function compartir() {
    const txt = `For Her · ${salon.nombre} · ${PERIODOS.find((p) => p[0] === periodo)[1]}\nCitas por For Her: ${v.citasApp}\nClientas nuevas: ${v.nuevas}\nIngresos generados: ${dinero(v.ingresosApp)}\nTasa de no show: ${v.tasaNoShow}%\nPromedio de reseñas: ${v.promedio ? v.promedio.toFixed(1) : '—'}`
    navigator.clipboard?.writeText(txt).then(() => setAviso('Resumen copiado: pégalo en WhatsApp o en un correo'))
  }
  const E = v.embudo, pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '—')

  return (
    <section className="vista reporte">
      <header className="vista-cab">
        <div><h1>Reporte de valor · lo que For Her te trajo</h1><p className="nota">{salon.nombre}</p></div>
        <div className="herramientas no-imprimir">
          <div className="segmento">{PERIODOS.map(([k, txt]) => <button key={k} className={periodo === k ? 'sel' : ''} onClick={() => setPeriodo(k)}>{txt}</button>)}</div>
          <button className="boton" onClick={() => window.print()}><Ico n="imprimir" />Descargar PDF</button>
          <button className="boton" onClick={compartir}>Compartir resumen</button>
        </div>
      </header>

      <div className="kpis">
        <Kpi valor={v.citasApp} txt="Citas por For Her" />
        <Kpi valor={v.nuevas} txt="Clientas nuevas" />
        <Kpi valor={dinero(v.ingresosApp)} txt="Ingresos generados" nota="citas de For Her atendidas" />
        <Kpi valor={`${v.tasaNoShow}%`} txt="Tasa de no show" />
        <Kpi valor={dinero(v.cargosNoShow)} txt="Cargos por no show" />
        <Kpi valor={v.promedio ? v.promedio.toFixed(1) : '—'} txt="Promedio de reseñas" nota={`${v.nResenas} reseñas`} />
      </div>

      <div className="rejilla-2">
        <div className="tarjeta">
          <h2>Citas por For Her · últimos 6 meses</h2>
          <svg viewBox="0 0 600 220" className="barras" role="img" aria-label="Citas por For Her por mes">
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
          <h2>Del perfil a la cita</h2>
          <div className="embudo">
            {[['Vieron tu perfil', E.perfil, ''], ['Empezaron una reserva', E.reserva, pct(E.reserva, E.perfil)], ['Reservaron', E.reservaron, pct(E.reservaron, E.reserva)], ['Asistieron', E.asistieron, pct(E.asistieron, E.reservaron)]].map(([txt, n, p], i) => (
              <div key={txt} className="paso-embudo" style={{ '--ancho': `${100 - i * 15}%` }}><span>{txt}</span><b>{n}</b><small>{p}</small></div>
            ))}
          </div>
        </div>
      </div>

      <div className="rejilla-2">
        <div className="tarjeta">
          <h2>Clientas nuevas y recurrentes</h2>
          <table className="tabla">
            <thead><tr><th>Tipo</th><th>Clientas</th><th>Ingresos</th></tr></thead>
            <tbody>
              <tr><td>Nuevas por For Her</td><td>{v.tabla.nuevas.clientas}</td><td>{dinero(v.tabla.nuevas.ingresos)}</td></tr>
              <tr><td>Recurrentes por For Her</td><td>{v.tabla.recurrentes.clientas}</td><td>{dinero(v.tabla.recurrentes.ingresos)}</td></tr>
              <tr><td>Propias del salón (citas manuales)</td><td>{v.tabla.propias.clientas}</td><td>{dinero(v.tabla.propias.ingresos)}</td></tr>
            </tbody>
          </table>
          <p className="nota"><b>Servicios que más traen clientas:</b> {v.top.length ? v.top.map((s, i) => `${i + 1}. ${s}`).join(' · ') : 'aún sin datos'}</p>
        </div>
        <div className="tarjeta plan">
          <h2>Tu plan y el resultado</h2>
          <p><b>Plan Básico · $0 para siempre</b></p>
          <p>{esFundadora(creada)
            ? (hoyISO() < finFundadora ? `Eres fundadora: sin comisión hasta el ${fechaTxt(sumarDias(finFundadora, -1))}. Después` : `Eres fundadora. Tu periodo sin comisión terminó el ${fechaTxt(sumarDias(finFundadora, -1))}. Ahora`)
            : gratisUsadas < GRATIS ? `Tus primeras ${GRATIS} clientas nuevas no pagan comisión: llevas ${gratisUsadas} de ${GRATIS}. Después` : `Ya recibiste tus ${GRATIS} clientas nuevas sin comisión. Ahora`} solo se cobra la primera cita de cada clienta nueva que For Her te trae: {regla(creada).pct} %, una sola vez y con un máximo de ${regla(creada).tope}.</p>
          <p className="nota">Eventos especiales: 10 % de la cotización aceptada, solo si el evento se realizó.</p>
          <p>Clientas nuevas que llegaron por For Her en este periodo: <b>{v.nuevas}</b></p>
          <p className="nota">Comparación con tu zona: se mostrará cuando haya al menos 10 salones similares, con datos agregados.</p>
        </div>
      </div>

      <div className="tarjeta">
        <h2>Sugerencias para tu salón</h2>
        <div className="sugerencias">{sugs.map((s, i) => <div key={i} className="sugerencia"><b>{s.titulo}</b><small>{s.texto}</small>{s.ir && <button className="boton texto no-imprimir" onClick={() => ir(s.ir)}>{s.accion}</button>}</div>)}</div>
      </div>
      <p className="nota">La atribución cuenta como «nueva por For Her» solo la primera cita de una clienta que llegó por la app. Las citas manuales no se atribuyen a For Her.</p>
    </section>
  )
}
