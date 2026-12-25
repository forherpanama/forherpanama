// «Ver mapa»: la clienta elige con qué app llegar. Dibujos propios; los nombres de las apps van en texto
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { vibrar, Asa } from './movimiento.jsx'

const Mapita = ({ s = 20 }) => <svg viewBox="0 0 24 24" width={s} height={s} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 20.5l-5 -2V6.8l4-1.6M8 20.5l8-2.5M8 20.5v-7M16 18l5 2.2V9.5l-1.5-.6M16 18v-3" /><path d="M13.5 12.5s4-3.4 4-6a4 4 0 0 0-8 0c0 2.6 4 6 4 6z" /><circle cx="13.5" cy="6.6" r=".9" fill="currentColor" /></svg>
const Flecha = ({ s = 22 }) => <svg viewBox="0 0 24 24" width={s} height={s} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20.5 3.5L3.8 10.4l6.9 2.9 2.9 6.9z" /></svg>
const deApple = () => /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent)

// En el orden en que más se usan en Panamá. Apple Maps solo en equipos de Apple
function appsPara(salon) {
  const p = `${salon.lat},${salon.lng}`
  return [['Waze', `https://waze.com/ul?ll=${p}&navigate=yes`], ['Google Maps', `https://www.google.com/maps/dir/?api=1&destination=${p}`], deApple() && ['Apple Maps', `https://maps.apple.com/?daddr=${p}`]].filter(Boolean)
}

// En la cita el mapa ya está a la vista: un toque abre la ruta en la app que prefiera
export function LlegarDirecto({ t, salon }) {
  if (salon?.lat == null) return null
  return <div className="llegar" role="group" aria-label={t('como_llegar')}>{appsPara(salon).map(([n, u]) => <a key={n} href={u} target="_blank" rel="noreferrer" aria-label={`${t('abrir_en')} ${n}`} onClick={() => vibrar(5)}><Flecha s={17} />{n}</a>)}</div>
}

export function ComoLlegar({ t, salon, className = 'ver-mapa' }) {
  const [abierta, setAbierta] = useState(false)
  if (salon?.lat == null) return null
  const apps = appsPara(salon)
  const cerrar = () => setAbierta(false)
  return <>
    <button type="button" className={className} onClick={() => { vibrar(5); setAbierta(true) }}><Mapita />{t('ver_mapa')}</button>
    {abierta && createPortal(
      <div className="hoja-fondo" onClick={cerrar} onKeyDown={(e) => e.key === 'Escape' && cerrar()}>
        <div className="hoja hoja-mapa" role="dialog" aria-modal="true" aria-label={t('como_llegar')} onClick={(e) => e.stopPropagation()}>
          <Asa onCerrar={cerrar} />
          <div className="hoja-cab"><h3>{t('como_llegar')}</h3><button className="cerrar-x" autoFocus aria-label={t('cerrar')} onClick={cerrar}>×</button></div>
          <p><b>{salon.nombre}</b>{salon.direccion || salon.zona_texto}</p>
          <ul>{apps.map(([n, u]) => <li key={n}><a href={u} target="_blank" rel="noreferrer" onClick={cerrar}><i><Flecha /></i>{t('abrir_en')} {n}</a></li>)}</ul>
        </div>
      </div>, document.body)}
  </>
}
