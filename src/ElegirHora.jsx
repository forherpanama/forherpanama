// Elegir la hora de la cita. Tres formas en comparación, solo en la vista previa (A, B, C); en producción va una sola.
//  A · Por horas: mañana, tarde o noche, la hora y, si hace falta, «y media». Todo a la vista.
//  B · Línea del día: el turno se desliza sobre el horario del negocio, con lo ocupado sombreado.
//  C · Tres sugeridas y «Otra hora» en una lista.
import { useRef, useState } from 'react'
import { hora12, instantePanama, sugerirHoras } from './util.js'
import { vibrar } from './movimiento.jsx'

const PRUEBA = typeof window !== 'undefined' && /^(preview-|localhost)/.test(window.location.hostname)
const ELEGIDA = 'A'
const min = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5))
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
const parte = (m) => (m < 720 ? 'manana' : m < 1080 ? 'tarde' : 'noche')

export default function ElegirHora(p) {
  const [forma, setForma] = useState(() => { try { return (PRUEBA && localStorage.getItem('fh_hora')) || ELEGIDA } catch { return ELEGIDA } })
  const cambiar = (k) => { setForma(k); try { localStorage.setItem('fh_hora', k) } catch { /* sin almacenamiento */ } }
  const { t, slots } = p
  const Forma = { A: PorHoras, B: LineaDia, C: Sugeridas }[forma] ?? PorHoras
  return (
    <div className="elige-hora">
      <div className="fila-titulo elegir-hora"><b>{t('hora')}</b>{slots.length > 0 && <small>{slots.length === 1 ? t('hora_libre') : t('horas_libres').replace('{n}', slots.length)}</small>}</div>
      {slots.length ? <Forma {...p} key={forma} /> : <p className="nota">{t('sin_horarios')}</p>}
      {PRUEBA && <div className="comparar" role="group" aria-label="Comparar formas de elegir la hora"><span>Solo en prueba:</span>{['A', 'B', 'C'].map((k) => <button key={k} aria-pressed={forma === k} className={forma === k ? 'sel' : ''} onClick={() => cambiar(k)}>{k}</button>)}</div>}
    </div>
  )
}

function PorHoras({ t, lang, salon, minutos, slots, hora, onHora }) {
  const abre = min(salon.hora_apertura), cierra = min(salon.hora_cierre), todas = []
  for (let m = abre; m + minutos <= cierra; m += 30) todas.push(m)
  const partes = ['manana', 'tarde', 'noche'].filter((k) => todas.some((m) => parte(m) === k))
  const libre = (m) => slots.includes(hhmm(m))
  const [vista, setVista] = useState(null)
  const actual = vista ?? parte(min(hora || slots[0]))
  const horas = [...new Set(todas.filter((m) => parte(m) === actual).map((m) => Math.floor(m / 60)))]
  const elegida = hora ? Math.floor(min(hora) / 60) : null
  // Los inicios de cada hora según cuándo abre el negocio (:00 y :30, o :15 y :45)
  const inicios = (h) => todas.filter((m) => Math.floor(m / 60) === h)
  const tocar = (m) => { vibrar(5); onHora(hhmm(m)) }
  return (
    <>
      {partes.length > 1 && (
        <div className="partes" role="tablist" aria-label={t('hora')} style={{ '--n': partes.length }}>
          {partes.map((k) => <button key={k} role="tab" aria-selected={actual === k} className={actual === k ? 'sel' : ''} disabled={!slots.some((h) => parte(min(h)) === k)} onClick={() => { vibrar(5); setVista(k) }}>{t(k)}</button>)}
        </div>
      )}
      <div className="reloj-horas" role="group" aria-label={t(actual)} style={{ '--n': Math.max(4, Math.min(6, horas.length)) }}>
        {horas.map((h) => {
          const l = inicios(h).filter(libre), sel = elegida === h, [hh, ap] = hora12(hhmm(h * 60), lang)
          return <button key={h} disabled={!l.length} aria-pressed={sel} aria-label={`${hh.replace(':00', '')} ${ap}`.trim()} className={sel ? 'sel' : ''} onClick={() => { if (!sel) tocar(l[0]) }}>{hh.replace(':00', '')}</button>
        })}
      </div>
      <div className="reloj-medias" role="group" aria-label={t('hora_exacta')}>
        {elegida != null && horas.includes(elegida) ? inicios(elegida).map((m) => <button key={m} disabled={!libre(m)} aria-pressed={hora === hhmm(m)} className={hora === hhmm(m) ? 'sel' : ''} onClick={() => tocar(m)}>{hora12(hhmm(m), lang).join(' ').trim()}</button>)
          : <p className="nota">{t('toca_hora')}</p>}
      </div>
    </>
  )
}

function LineaDia({ t, lang, salon, minutos, fecha, slots, ocupados, hora, onHora }) {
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
        {hora && <span className="linea-turno" style={{ left: pct(min(hora)), width: `${(minutos / largo) * 100}%` }}><u /></span>}
      </div>
      <div className="linea-marcas" aria-hidden="true">{marcas.map((m) => <span key={m} style={{ left: pct(m) }}>{lang === 'pt' ? `${m / 60}h` : hora12(hhmm(m), lang).join(' ').replace(':00', '')}</span>)}</div>
      {tapado.length > 0 && <p className="linea-leyenda"><i className="linea-ocupado" />{t('ocupado')}</p>}
    </div>
  )
}

function Sugeridas({ t, lang, slots, hora, onHora }) {
  const sugeridas = sugerirHoras(slots), otras = slots.filter((h) => !sugeridas.some(([x]) => x === h))
  return (
    <>
      <div className="horas" role="group" aria-label={t('hora')}>
        {sugeridas.map(([h, k]) => {
          const [hh, ap] = hora12(h, lang)
          return <button key={h} aria-pressed={hora === h} className={hora === h ? 'sel' : ''} onClick={() => { vibrar(5); onHora(h) }}><small>{t(k)}</small><b>{hh}</b>{ap && <small>{ap}</small>}</button>
        })}
      </div>
      {otras.length > 0 && (
        <div className={`otra-hora${otras.includes(hora) ? ' sel' : ''}`}>
          <select aria-label={t('otra_hora')} value={otras.includes(hora) ? hora : ''} onChange={(e) => { vibrar(5); onHora(e.target.value) }}>
            <option value="">{t('otra_hora')}</option>
            {['manana', 'tarde', 'noche'].map((k) => [k, otras.filter((h) => parte(min(h)) === k)]).map(([k, l]) => l.length > 0 && (
              <optgroup key={k} label={t(k)}>{l.map((h) => <option key={h} value={h}>{hora12(h, lang).join(' ').trim()}</option>)}</optgroup>
            ))}
          </select>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 9l7 7 7-7" /></svg>
        </div>
      )}
    </>
  )
}
