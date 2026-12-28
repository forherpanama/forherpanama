// Elegir la hora de la cita sobre la línea del día. La escala es la misma para todos los negocios (7 a. m. a 10 p. m., y más
// si alguno abre antes o cierra después), así un horario corto o largo se lee igual. El tirador marca la hora de inicio y la
// banda clara detrás, lo que dura la cita. Cerrado y pasado van en gris, lo ocupado con rayas y los huecos cortos con puntos.
import { useRef } from 'react'
import { hora12, instantePanama } from './util.js'
import { vibrar } from './movimiento.jsx'

const min = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5))
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

export default function ElegirHora(p) {
  const { t, slots, hora, falta } = p
  const espera = slots.length > 0 && !hora // resaltada hasta que elija: no se propone una hora, para que nadie reserve una sin querer
  return (
    <div className={`elige-hora ${espera ? 'espera' : ''} ${falta ? 'pide' : ''}`}>
      <div className="fila-titulo elegir-hora"><b>{t(espera ? 'elige_tu_hora' : 'hora')}</b>{slots.length > 0 && <small>{slots.length === 1 ? t('hora_libre') : t('horas_libres').replace('{n}', slots.length)}</small>}</div>
      {falta && slots.length > 0 && <p className="error" role="alert">{t('falta_hora')}</p>}
      {slots.length ? <LineaDia {...p} /> : <p className="nota">{t('sin_horarios')}</p>}
    </div>
  )
}

const dura = (m) => [m >= 60 && `${Math.floor(m / 60)} h`, m % 60 > 0 && `${m % 60} min`].filter(Boolean).join(' ')

function LineaDia({ t, lang, salon, minutos, varios, fecha, slots, ocupados, hora, onHora }) {
  const pista = useRef(null)
  const abre = min(salon.hora_apertura), cierra = min(salon.hora_cierre)
  const ini = Math.min(420, Math.floor(abre / 60) * 60), tope = Math.max(1320, Math.ceil(cierra / 60) * 60), largo = tope - ini
  const i = slots.indexOf(hora), pct = (m) => `${Math.max(0, Math.min(100, ((m - ini) / largo) * 100))}%`
  const poner = (h) => { if (h && h !== hora) { vibrar(5); onHora(h) } }
  const llevar = (e) => {
    const r = pista.current.getBoundingClientRect(), m = ini + ((e.clientX - r.left - 10) / r.width) * largo // el dedo toma el tirador por el centro
    poner(slots.reduce((a, b) => (Math.abs(min(b) - m) < Math.abs(min(a) - m) ? b : a)))
  }
  const cero = instantePanama(fecha, '00:00').getTime(), aMin = (x) => (new Date(x).getTime() - cero) / 60000
  const tapado = ocupados.map((o) => [aMin(o.inicio), o.fin ? aMin(o.fin) : aMin(o.inicio) + 30, !!o.mia]).filter(([a, b]) => b > abre && a < cierra)
  const ya = (Date.now() - cero) / 60000, paso = Math.min(ya, cierra) // lo que ya pasó hoy
  const cerrado = [[ini, Math.max(abre, Math.min(paso, cierra))], [cierra, tope]].filter(([a, b]) => b > a)
  // Huecos libres donde esta cita no cabe completa
  const cortos = []; let desde = Math.max(abre, paso)
  for (const [a, b] of [...tapado, [cierra, cierra]].sort((x, y) => x[0] - y[0])) {
    const z = Math.min(a, cierra)
    if (z - desde >= 15 && !slots.some((s) => min(s) < z && min(s) + minutos > desde)) cortos.push([desde, z])
    desde = Math.max(desde, b)
  }
  const enHora = (m) => hora12(hhmm(Math.ceil(m)), lang).join(' ')
  const marcas = [], salto = [180, 240, 360].find((x) => largo % x === 0 && largo / x <= 5) ?? 240 // etiquetas que no se encimen
  for (let m = ini; m <= tope; m += salto) marcas.push(m)
  const ultima = min(slots.at(-1)), alFinal = ultima + minutos + 30 > cierra // la última hora la fija el cierre, no otra cita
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
        {cerrado.map(([a, b]) => <i key={`x${a}`} className="linea-cerrado" style={{ left: pct(a), right: `calc(100% - ${pct(b)})` }} />)}
        {hora && <span className="linea-dura" style={{ left: pct(min(hora)), right: `calc(100% - ${pct(min(hora) + minutos)})` }} />}
        {tapado.map(([a, b, mia], k) => <i key={k} className={mia ? 'linea-mia' : 'linea-ocupado'} style={{ left: pct(a), right: `calc(100% - ${pct(b)})` }} />)}
        {cortos.map(([a, b]) => <i key={`c${a}`} className="linea-corto" style={{ left: pct(a), right: `calc(100% - ${pct(b)})` }} />)}
        {!hora && <span className="linea-guia" aria-hidden="true" style={{ left: `min(${pct(min(slots[0]))}, 100% - 20px)` }}><u /></span>}
        {hora && <span className="linea-turno" style={{ left: `min(${pct(min(hora))}, 100% - 20px)` }}><u /></span>}
      </div>
      <div className="linea-marcas" aria-hidden="true">{marcas.map((m) => <span key={m} className={m === ini ? 'izq' : m === tope ? 'der' : undefined} style={{ left: pct(m) }}>{lang === 'pt' ? `${m / 60}h` : hora12(hhmm(m), lang).join(' ').replace(':00', '')}</span>)}</div>
      <p className="linea-leyenda">
        {hora && <span><i className="linea-dura" />{t('tu_cita')}</span>}
        {tapado.some((x) => !x[2]) && <span><i className="linea-ocupado" />{t('ocupado')}</span>}
        {tapado.some((x) => x[2]) && <span><i className="linea-mia" />{t('tu_otra_cita')}</span>}
        {cortos.length > 0 && <span><i className="linea-corto" />{t('no_cabe')}</span>}
        {cerrado.length > 0 && <span><i className="linea-cerrado" />{t(ya > abre ? 'cerrado_paso' : 'cerrado')}</span>}
      </p>
      {alFinal && <p className="linea-porque">{t('ultima_hora').replace('{h}', enHora(ultima)).replace('{n}', dura(minutos)).replace('{c}', enHora(cierra))}</p>}
      {cortos.length > 0 && <p className="linea-porque">{cortos.slice(0, 2).map(([a, b]) => t('hueco_corto').replace('{a}', enHora(a)).replace('{b}', enHora(b)).replace('{libre}', dura(Math.floor(b - a)))).join(' ')} {t('cita_dura').replace('{n}', dura(minutos))} {t(varios ? 'corto_varios' : 'corto_dia')}</p>}
    </div>
  )
}
