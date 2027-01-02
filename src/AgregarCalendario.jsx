// «Agregar a mi calendario»: la clienta elige el suyo. Dibujo propio; los nombres de las apps van en texto
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { vibrar, Asa } from './movimiento.jsx'
import { archivoIcs, enGoogle, enOutlook } from './calendario.js'

const Calendario = ({ s = 22 }) => <svg viewBox="0 0 24 24" width={s} height={s} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M3.5 9.8h17M8 3v4M16 3v4M12 12.6v5M9.5 15.1h5" /></svg>
export const deApple = () => /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent)

export function abrirArchivo(evento) {
  const url = URL.createObjectURL(new Blob([archivoIcs(evento)], { type: 'text/calendar;charset=utf-8' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: 'cita-for-her.ics' })
  document.body.append(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}

export function AgregarCalendario({ t, evento, className = 'btn mini secundario', onAbierta, soloIcono = false }) {
  const [abierta, ponerAbierta] = useState(false)
  const setAbierta = (v) => { ponerAbierta(v); onAbierta?.(v) }
  const cerrar = () => setAbierta(false)
  return <>
    <button type="button" className={`al-calendario ${className}`} aria-label={soloIcono ? t('al_calendario') : undefined} onClick={() => { vibrar(5); setAbierta(true) }}><Calendario />{!soloIcono && t('al_calendario')}</button>
    {abierta && createPortal(
      <div className="hoja-fondo" onClick={cerrar} onKeyDown={(e) => e.key === 'Escape' && cerrar()}>
        <div className="hoja hoja-mapa" role="dialog" aria-modal="true" aria-label={t('al_calendario')} onClick={(e) => e.stopPropagation()}>
          <Asa onCerrar={cerrar} />
          <div className="hoja-cab"><h3>{t('al_calendario')}</h3><button className="cerrar-x" autoFocus aria-label={t('cerrar')} onClick={cerrar}>×</button></div>
          <p>{t('cal_aviso')}</p>
          <ul>
            {[['Google Calendar', enGoogle], ['Outlook', enOutlook]].map(([n, enlace]) => <li key={n}><a href={enlace(evento)} target="_blank" rel="noreferrer" onClick={cerrar}><i><Calendario /></i>{n}</a></li>)}
            <li><button type="button" onClick={() => { abrirArchivo(evento); cerrar() }}><i><Calendario /></i>{t(deApple() ? 'cal_apple' : 'cal_otro')}</button></li>
          </ul>
        </div>
      </div>, document.body)}
  </>
}
