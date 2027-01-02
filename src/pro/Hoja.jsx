// Hoja inferior compartida por las pantallas de For Her Pro
import { useEffect, useRef } from 'react'
import { Asa } from '../movimiento.jsx'
import { Ico } from '../salon/comun.jsx'
import { tx } from '../idiomaPro.js'

export function Hoja({ titulo, vt, extra, onCerrar, children }) {
  // La tecla Escape también cierra
  const cerrar = useRef(onCerrar)
  useEffect(() => { cerrar.current = onCerrar })
  useEffect(() => { const f = (e) => { if (e.key === 'Escape') cerrar.current?.() }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f) }, [])
  return (
    <div className="pro-hoja-fondo" onMouseDown={onCerrar}>
      <div className="pro-hoja" data-vt="hoja|hoja" role="dialog" aria-label={titulo} onMouseDown={(e) => e.stopPropagation()}>
        <Asa onCerrar={onCerrar} />
        <header><h2 data-vt={vt}>{titulo}</h2>{extra}<button className="icono" aria-label={tx('Cerrar')} onClick={onCerrar}><Ico n="cerrar" /></button></header>
        {children}
      </div>
    </div>
  )
}
