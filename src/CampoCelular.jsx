import { useLayoutEffect, useRef } from 'react'
import { formatoCelular } from './negocio.js'

// Celular de WhatsApp: no deja escribir letras y pone el guion solo. El cursor se queda donde la clienta está corrigiendo
export default function CampoCelular({ value, onChange, fijo = false, ...resto }) {
  const caja = useRef(null), sitio = useRef(null)
  useLayoutEffect(() => {
    if (sitio.current == null) return
    let p = 0
    for (let n = sitio.current; n > 0 && p < value.length; p++) if (/[\d+]/.test(value[p])) n--
    sitio.current = null
    caja.current.setSelectionRange(p, p)
  })
  const cambiar = (e) => {
    const { value: v, selectionStart: c } = e.target, nuevo = formatoCelular(v, fijo)
    sitio.current = c < v.length ? v.slice(0, c).replace(/[^\d+]/g, '').length : nuevo.length
    onChange(nuevo)
  }
  return <input type="tel" inputMode="tel" autoComplete="tel" placeholder="6000-0000" {...resto} ref={caja} maxLength={20} value={value} onChange={cambiar} />
}
