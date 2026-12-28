// «Atrás» del teléfono o del navegador: retrocede una pantalla o cierra la ventana abierta, en vez de salir de la app.
// Cada nivel que la persona abre suma una entrada en el historial; al volver con la flecha se quitan las que sobran.
import { useEffect, useRef } from 'react'

const sid = Math.random().toString(36).slice(2) // las entradas de una carga anterior no cuentan
const capas = [] // ventanas abiertas encima, en orden
let base = 0, atrasBase = null, pos = 0, corrigiendo = false, reloj = 0, seguro = 0

const nivel = (n) => ({ ...history.state, fh: n, sid })
function ajustar(espera = 0) {
  clearTimeout(reloj)
  reloj = setTimeout(() => {
    if (corrigiendo) return // termina la corrección anterior y vuelve a revisar
    const meta = base + capas.length
    while (pos < meta) history.pushState(nivel(++pos), '')
    if (pos > meta) {
      const n = meta - pos
      corrigiendo = true; pos = meta; history.go(n)
      clearTimeout(seguro); seguro = setTimeout(() => { if (corrigiendo) { corrigiendo = false; ajustar() } }, 800)
    }
  }, espera)
}
function alVolver() {
  const e = history.state, propia = e?.sid === sid
  if (corrigiendo) { corrigiendo = false; clearTimeout(seguro); pos = propia ? e.fh : 0; ajustar(); return }
  if (!e?.sid) { history.replaceState(nivel(pos), ''); return } // enlace a una sección (#ajustes) del panel: es de esta carga, no se deshace
  if (!propia) { history.back(); return }
  const antes = pos
  pos = e.fh
  if (pos < antes && pos < base + capas.length) {
    const cerrar = capas.at(-1)?.current ?? atrasBase?.current
    cerrar?.()
  }
  ajustar(450) // cuando la pantalla ya cambió, el historial queda igual a lo que se ve
}
if (typeof window !== 'undefined') { history.replaceState(nivel(0), ''); window.addEventListener('popstate', alVolver) }

// Cuántas pantallas hay entre esta y la principal, y cómo se regresa una
export function useAtras(profundidad, regresar) {
  useEffect(() => { atrasBase = regresar; base = profundidad; ajustar() }, [profundidad, regresar])
  useEffect(() => () => { base = 0; atrasBase = null; ajustar() }, [])
}
// Una ventana que se abre encima: «atrás» la cierra
export function useCapa(cerrar) {
  const ref = useRef(cerrar)
  useEffect(() => { ref.current = cerrar })
  useEffect(() => { capas.push(ref); ajustar(); return () => { capas.splice(capas.indexOf(ref), 1); ajustar() } }, [])
}
