// Motor de movimiento de For Her y For Her Pro.
// 1 Crossfade · 2 Shared element · 3 Magnification · 4 Blur (estilos en movimiento.css)
// Usa la View Transitions API del navegador; donde no existe, la app cambia de pantalla sin animar.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { tx } from './idiomaPro.js'
import { useCapa } from './atras.js'

export const sinMovimiento = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

// Tiempo que se ve la bienvenida: la vuelta de la mariposa más una pausa breve
export const BIENVENIDA_MS = 1900

// Vibración corta (Android; iPhone no la permite en la web y simplemente no hace nada)
// La profesional puede apagarla en Mi cuenta › Preferencias
const SIN_VIBRAR = 'fh-sin-vibrar'
export const vibracionActiva = () => { try { return !localStorage.getItem(SIN_VIBRAR) } catch { return true } }
export function ponerVibracion(si) { try { if (si) localStorage.removeItem(SIN_VIBRAR); else localStorage.setItem(SIN_VIBRAR, '1') } catch { /* sin almacenamiento */ } }
export function vibrar(patron = 8) { if (!vibracionActiva()) return; try { navigator.vibrate?.(patron) } catch { /* sin soporte */ } }

// Elementos compartidos: data-vt="clave|nombre". Solo se nombran los de la clave que se está moviendo,
// así ningún nombre se repite. Si hay varios iguales, gana el último (una hoja va después de su tarjeta).
let marcados = []
function limpiar() { marcados.forEach((e) => { e.style.viewTransitionName = '' }); marcados = [] }
function marcar(claves) {
  limpiar()
  const porNombre = new Map()
  document.querySelectorAll('[data-vt]').forEach((e) => {
    const [clave, nombre] = e.dataset.vt.split('|')
    if (claves.includes(clave)) porNombre.set(nombre, e)
  })
  porNombre.forEach((e, nombre) => { e.style.viewTransitionName = nombre; marcados.push(e) })
}

let actual = null
// tipo: fundido (pestañas) · adelante / atras (entrar y salir de un detalle) · hoja · orden · exito · splash
export function mover(tipo, cambio, { clave = [], scroll = null } = {}) {
  const aplicar = () => { flushSync(cambio); if (scroll != null) window.scrollTo(0, scroll) }
  if (!document.startViewTransition || sinMovimiento()) { aplicar(); return }
  const claves = [].concat(clave)
  marcar(claves)
  document.documentElement.dataset.mov = tipo
  const vt = document.startViewTransition(() => { limpiar(); aplicar(); marcar(claves) })
  actual = vt
  vt.ready.catch(() => {}) // otra transición la reemplazó: el cambio de pantalla ya se aplicó
  vt.finished.catch(() => {}).finally(() => {
    if (actual !== vt) return
    limpiar(); delete document.documentElement.dataset.mov; actual = null
  })
}

// 4 · Blur al tocar: lo elegido queda nítido y lo demás se difumina un instante antes de abrir.
// El difuminado sigue puesto durante la transición, así se nota también con un toque rápido.
const ENFOQUE_MS = 190
export function enfocar(e, seguir) {
  const el = e?.currentTarget
  const grupo = el?.closest('[data-grupo]')
  if (!grupo || sinMovimiento()) { seguir(); return }
  if ('foco' in grupo.dataset) return // ya hay un toque en curso
  const pieza = [...grupo.children].find((x) => x.contains(el))
  grupo.dataset.foco = ''; pieza.dataset.enfocada = ''
  setTimeout(() => {
    seguir()
    setTimeout(() => { delete grupo.dataset.foco; delete pieza.dataset.enfocada }, 620)
  }, ENFOQUE_MS)
}

// 3 · Magnification: el ícono más cercano al dedo crece y sus vecinos lo acompañan (curva gaussiana).
// Se puede deslizar el dedo por el menú y soltar sobre la pestaña que se quiere abrir.
const SIGMA = 46
const AUMENTO = 0.42
export function Dock({ items, activo, onElegir, etiqueta = tx('Menú'), accion = null }) {
  const nav = useRef(null)
  const gesto = useRef(null)
  const ignorarClic = useRef(false)
  const indice = items.findIndex((i) => i.k === activo)
  const botones = () => [...nav.current.querySelectorAll('button')]

  const cercano = (x) => {
    let mejor = 0, dist = Infinity
    botones().forEach((b, i) => { const r = b.getBoundingClientRect(); const d = Math.abs(x - (r.left + r.width / 2)); if (d < dist) { dist = d; mejor = i } })
    return mejor
  }
  function agrandar(x) {
    if (sinMovimiento()) return
    nav.current.classList.add('vivo')
    botones().forEach((b) => {
      const r = b.getBoundingClientRect()
      const s = AUMENTO * Math.exp(-((x - (r.left + r.width / 2)) ** 2) / (2 * SIGMA * SIGMA))
      b.firstElementChild.style.transform = `translateY(${-s * 20}px) scale(${1 + s})`
    })
  }
  function soltar() {
    nav.current?.classList.remove('vivo')
    if (nav.current) botones().forEach((b) => { b.firstElementChild.style.transform = '' })
    gesto.current = null
  }
  const barra = (
    <nav ref={nav} className={`dock ${accion ? 'con-accion' : ''}`} aria-label={etiqueta} style={{ '--n': items.length, '--i': Math.max(indice, 0) }}
      onPointerDown={(e) => { gesto.current = { x: e.clientX, desde: cercano(e.clientX), en: cercano(e.clientX), movio: false }; agrandar(e.clientX) }}
      onPointerMove={(e) => {
        const g = gesto.current
        if (!g && e.pointerType !== 'mouse') return
        agrandar(e.clientX)
        if (!g) return
        if (Math.abs(e.clientX - g.x) > 14) g.movio = true
        const i = cercano(e.clientX)
        if (g.movio && i !== g.en) { g.en = i; vibrar(5) }
      }}
      onPointerUp={(e) => {
        const g = gesto.current
        const r = nav.current.getBoundingClientRect()
        const dentro = e.clientY > r.top - 50
        soltar()
        if (g?.movio && dentro && g.en !== g.desde) {
          ignorarClic.current = true
          setTimeout(() => { ignorarClic.current = false }, 80)
          onElegir(items[g.en].k)
        }
      }}
      onPointerCancel={soltar} onPointerLeave={soltar}>
      {items.map((i) => (
        <button key={i.k} aria-description={i.aviso > 0 ? String(i.aviso) : undefined} className={i.k === activo ? 'activo' : ''} aria-current={i.k === activo ? 'page' : undefined}
          onClick={() => { if (ignorarClic.current) return; vibrar(6); onElegir(i.k) }}>
          <span className="dock-ico">{i.ico}{i.aviso > 0 && <em key={i.aviso} aria-hidden="true">{i.aviso}</em>}</span>
          <span className="dock-txt">{i.txt}</span>
        </button>
      ))}
    </nav>
  )
  return accion ? <>{barra}{accion}</> : barra
}

// Selección que se desliza de una opción a otra (días, pestañas, salón/domicilio). Sigue al hijo con clase "sel".
export function Deslizante({ className = '', children, ...resto }) {
  const caja = useRef(null)
  const marca = useRef(null)
  const colocar = () => {
    const s = caja.current?.querySelector(':scope > .sel'), m = marca.current
    if (!m) return
    if (!s) { m.style.opacity = 0; m.dataset.listo = ''; return }
    if (!m.dataset.listo) m.style.transition = 'none' // la primera vez aparece en su sitio
    m.style.opacity = 1
    m.style.width = `${s.offsetWidth}px`; m.style.height = `${s.offsetHeight}px`
    m.style.transform = `translate(${s.offsetLeft}px, ${s.offsetTop}px)`
    if (!m.dataset.listo) { void m.offsetWidth; m.style.transition = ''; m.dataset.listo = '1' }
  }
  useLayoutEffect(colocar)
  useEffect(() => {
    const ro = new ResizeObserver(colocar)
    ro.observe(caja.current)
    document.fonts?.ready.then(colocar)
    return () => ro.disconnect()
  }, [])
  return <div ref={caja} className={`${className} deslizante`} {...resto}><i ref={marca} className="desliza" aria-hidden="true" />{children}</div>
}

// Totales que suben o bajan hasta el nuevo valor en vez de saltar
export function Cifra({ centavos, formato }) {
  const [ver, setVer] = useState(centavos)
  const antes = useRef(centavos)
  useEffect(() => {
    const de = antes.current, a = centavos
    antes.current = a
    if (de === a || de == null || a == null || sinMovimiento()) { setVer(a); return }
    let id
    const t0 = performance.now()
    const paso = (ahora) => {
      const p = Math.min((ahora - t0) / 380, 1)
      setVer(p === 1 ? a : Math.round((de + (a - de) * (1 - (1 - p) ** 3)) / 100) * 100)
      if (p < 1) id = requestAnimationFrame(paso)
    }
    id = requestAnimationFrame(paso)
    return () => { cancelAnimationFrame(id); setVer(a) }
  }, [centavos])
  return <span className="cifra">{formato(ver)}</span>
}

// Siluetas mientras cargan los datos
export function Esqueleto({ n = 3, alto = 72 }) {
  return <div className="esqueletos" role="status" aria-label={tx('Cargando')}>{Array.from({ length: n }, (_, i) => <i key={i} style={{ height: alto }} />)}</div>
}

// Agarradera de las hojas: se arrastra hacia abajo para cerrar
export function Asa({ onCerrar }) {
  useCapa(onCerrar) // toda hoja lleva su asa: «atrás» también la cierra
  const g = useRef(null)
  const hoja = (e) => e.currentTarget.parentElement
  function fin(e) {
    if (!g.current) return
    const h = hoja(e), dy = Math.max(0, e.clientY - g.current.y)
    const rapido = dy / Math.max(1, performance.now() - g.current.t) > 0.6
    g.current = null
    if (dy > 110 || (rapido && dy > 30)) { vibrar(8); onCerrar(); return }
    h.style.transition = 'transform .32s var(--resorte)'; h.style.transform = ''
  }
  return (
    <div className="asa" aria-hidden="true"
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); g.current = { y: e.clientY, t: performance.now() }; hoja(e).style.transition = 'none' }}
      onPointerMove={(e) => { if (g.current) hoja(e).style.transform = `translateY(${Math.max(0, e.clientY - g.current.y)}px)` }}
      onPointerUp={fin} onPointerCancel={fin}><i /></div>
  )
}

// Momento de éxito: el fondo se desenfoca y solo queda nítida la confirmación
export function Celebracion({ titulo, sub, children }) {
  const [fase, setFase] = useState('ver') // ver · sale · fin
  useEffect(() => { vibrar([12, 60, 24]); const id = setTimeout(() => setFase('sale'), 2300); return () => clearTimeout(id) }, [])
  // Primero se va el mensaje y después el fondo: así nunca se enciman dos textos
  useEffect(() => { if (fase !== 'sale') return; const id = setTimeout(() => setFase('fin'), 420); return () => clearTimeout(id) }, [fase])
  if (fase === 'fin') return null
  return (
    <div className={`celebracion${fase === 'sale' ? ' sale' : ''}`} onClick={() => setFase('sale')}>
      <div className="celebracion-caja">
        <span className="celebracion-marca">{children}
          <svg viewBox="0 0 24 24" className="check-dibujo" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
        </span>
        <b>{titulo}</b>{sub && <small>{sub}</small>}
      </div>
    </div>
  )
}
