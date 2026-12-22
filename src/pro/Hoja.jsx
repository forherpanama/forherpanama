// Hoja inferior compartida por las pantallas de For Her Pro
import { Asa } from '../movimiento.jsx'
import { Ico } from '../salon/comun.jsx'

export function Hoja({ titulo, vt, onCerrar, children }) {
  return (
    <div className="pro-hoja-fondo" onMouseDown={onCerrar}>
      <div className="pro-hoja" data-vt="hoja|hoja" role="dialog" aria-label={titulo} onMouseDown={(e) => e.stopPropagation()}>
        <Asa onCerrar={onCerrar} />
        <header><h2 data-vt={vt}>{titulo}</h2><button className="icono" aria-label="Cerrar" onClick={onCerrar}><Ico n="cerrar" /></button></header>
        {children}
      </div>
    </div>
  )
}
