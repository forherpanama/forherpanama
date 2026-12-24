// Elegir la hora de la cita sobre la línea del día: el turno, con su duración real, se toca o se desliza
// y se acomoda en la media hora libre más cercana, saltando lo ocupado. Lo ocupado y lo que ya pasó salen sombreados;
// los huecos donde la cita no cabe salen punteados y con su explicación.
import { useRef } from 'react'
import { hora12, instantePanama } from './util.js'
import { vibrar } from './movimiento.jsx'

const min = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5))
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

export default function ElegirHora(p) {
  const { t, slots } = p
  return (
    <div className="elige-hora">
      <div className="fila-titulo elegir-hora"><b>{t('hora')}</b>{slots.length > 0 && <small>{slots.length === 1 ? t('hora_libre') : t('horas_libres').replace('{n}', slots.length)}</small>}</div>
      {slots.length ? <LineaDia {...p} /> : <p className="nota">{t('sin_horarios')}</p>}
    </div>
  )
}

const dura = (m) => [m >= 60 && `${Math.floor(m / 60)} h`, m % 60 > 0 && `${m % 60} min`].filter(Boolean).join(' ')

function LineaDia({ t, lang, salon, minutos, varios, fecha, slots, ocupados, hora, onHora }) {
  const pista = useRef(null)
  const abre = min(salon.hora_apertura), cierra = min(salon.hora_cierre), largo = cierra - abre
  const i = slots.indexOf(hora), pct = (m) => `${Math.max(0, Math.min(100, ((m - abre) / largo) * 100))}%`
  const poner = (h) => { if (h && h !== hora) { vibrar(5); onHora(h) } }
  const llevar = (e) => {
    const r = pista.current.getBoundingClientRect(), m = abre + ((e.clientX - r.left) / r.width) * largo - minutos / 2
    poner(slots.reduce((a, b) => (Math.abs(min(b) - m) < Math.abs(min(a) - m) ? b : a)))
  }
  const cero = instantePanama(fecha, '00:00').getTime(), aMin = (x) => (new Date(x).getTime() - cero) / 60000
  const tapado = ocupados.map((o) => [aMin(o.inicio), o.fin ? aMin(o.fin) : aMin(o.inicio) + 30])
  const ya = (Date.now() - cero) / 60000; if (ya > abre) tapado.push([abre, Math.min(ya, cierra)])
  // Huecos libres donde esta cita no cabe completa
  const cortos = []; let desde = abre
  for (const [a, b] of [...tapado, [cierra, cierra]].sort((x, y) => x[0] - y[0])) {
    const z = Math.min(a, cierra)
    if (z - desde >= 15 && !slots.some((s) => min(s) < z && min(s) + minutos > desde)) cortos.push([desde, z])
    desde = Math.max(desde, b)
  }
  const enHora = (m) => hora12(hhmm(Math.ceil(m)), lang).join(' ')
  const marcas = []; const salto = largo > 600 ? 180 : 120
  for (let m = Math.ceil(abre / 60) * 60; m <= cierra; m += salto) marcas.push(m)
  const [hh, ap] = hora ? hora12(hora, lang) : ['', '']
  const tecla = (e) => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); poner(slots[i < 0 ? 0 : i + d]) } }
  return (
    <div className="linea-dia">
      <div className="linea-mando">
        <button aria-label={t('hora_antes')} disabled={i === 0} onClick={() => poner(slots[i < 0 ? 0 : i - 1])}>−</button>
        <output>{hora ? <><b>{hh}</b> {ap}</> : t('desliza_hora')}</output>
        <button aria-label={t('hora_despues')} disabled={i === slots.length - 1} onClick={() => poner(slots[i < 0 ? 0 : i + 1])}>+</button>
      </div>
      <div className="linea-pista" ref={pista} role="slider" tabIndex={0} aria-label={t('hora')} aria-valuemin={0} aria-valuemax={slots.length - 1} aria-valuenow={Math.max(i, 0)} aria-valuetext={hora ? `${hh} ${ap}` : t('elige_hora')} onKeyDown={tecla}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); llevar(e) }} onPointerMove={(e) => { if (e.buttons || e.pressure > 0) llevar(e) }}>
        {tapado.filter(([a, b]) => b > abre && a < cierra).map(([a, b], k) => <i key={k} className="linea-ocupado" style={{ left: pct(a), right: `calc(100% - ${pct(b)})` }} />)}
        {cortos.map(([a, b]) => <i key={`c${a}`} className="linea-corto" style={{ left: pct(a), right: `calc(100% - ${pct(b)})` }} />)}
        {hora && <span className="linea-turno" style={{ left: pct(min(hora)), width: `${(minutos / largo) * 100}%` }}><u /></span>}
      </div>
      <div className="linea-marcas" aria-hidden="true">{marcas.map((m) => <span key={m} style={{ left: pct(m) }}>{lang === 'pt' ? `${m / 60}h` : hora12(hhmm(m), lang).join(' ').replace(':00', '')}</span>)}</div>
      {tapado.length > 0 && <p className="linea-leyenda"><i className="linea-ocupado" />{t('ocupado')}{cortos.length > 0 && <><i className="linea-corto" />{t('no_cabe')}</>}</p>}
      {cortos.length > 0 && <p className="linea-porque">{cortos.slice(0, 2).map(([a, b]) => t('hueco_corto').replace('{a}', enHora(a)).replace('{b}', enHora(b)).replace('{libre}', dura(Math.floor(b - a)))).join(' ')} {t('cita_dura').replace('{n}', dura(minutos))} {t(varios ? 'corto_varios' : 'corto_dia')}</p>}
    </div>
  )
}
