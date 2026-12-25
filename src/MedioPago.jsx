// Medios de pago: íconos y botones, iguales en For Her y en For Her Pro
import './medios.css'
import { Deslizante } from './movimiento.jsx'
import { tx } from './idiomaPro.js'

// Iconos propios de los medios de pago
const TRAZOS_PAGO = {
  yappy: 'M9 2.5h6a2.5 2.5 0 0 1 2.5 2.5v14a2.5 2.5 0 0 1-2.5 2.5H9A2.5 2.5 0 0 1 6.5 19V5A2.5 2.5 0 0 1 9 2.5zM9.8 11.5l1.8 1.8 3-3.2M11 18.6h2',
  efectivo: 'M4.5 6h15a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zM14.8 12a2.8 2.8 0 1 1-5.6 0 2.8 2.8 0 0 1 5.6 0M5.8 12h.01M18.2 12h.01',
  tarjeta_local: 'M5 5h14a2.5 2.5 0 0 1 2.5 2.5v9A2.5 2.5 0 0 1 19 19H5a2.5 2.5 0 0 1-2.5-2.5v-9A2.5 2.5 0 0 1 5 5zM2.5 9.8h19M6 15h4',
  transferencia: 'M3 9.5L12 4l9 5.5zM5.5 10v7M10 10v7M14 10v7M18.5 10v7M3 20h18',
  ach_xpress: 'M13 2.5L5 13.5h6l-1 8 8-11h-6z',
}
export const IconoPago = ({ n }) => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={TRAZOS_PAGO[n]} /></svg>

// Un toque elige. Con más de tres medios, los nombres largos se abrevian
const CORTO = { transferencia: tx('Banco'), ach_xpress: 'ACH' }
export const BotonesPago = ({ medios, nombres, valor, elegir, titulo }) => (
  <Deslizante className="medios" role="radiogroup" aria-label={titulo} style={{ '--n': medios.length }}>
    {medios.map((k) => (
      <button key={k} type="button" role="radio" aria-checked={valor === k} className={valor === k ? 'sel' : ''} onClick={() => elegir(k)}>
        <IconoPago n={k} /><span aria-label={nombres[k]}>{(medios.length > 3 && CORTO[k]) || nombres[k]}</span>
      </button>))}
  </Deslizante>)
