// Barra de arriba de For Her y For Her Pro, y deslizar hacia abajo para actualizar.
//   La barra va atada al dedo: sube y se desvanece lo mismo que baja la página, y regresa igual al subir.
//   Si el dedo se detiene a mitad de camino, termina sola y suave hacia el lado más cercano.
//   Las pantallas con flecha de volver la conservan siempre, para no dejar a nadie sin salida.
//   Al halar desde arriba, la mariposa cierra las alas y las letras de la marca se borran con el dedo; al soltar, aletea y
//   las letras se vuelven a escribir mientras llegan los datos (Letras.jsx).
import { useEffect } from 'react'
import { sinMovimiento, vibrar } from './movimiento.jsx'

const raiz = document.documentElement
const BARRAS = '.i2b-cab, .i3-cab, .contenido .cabecera:not(:has(> .icon-btn)), .pro-cab'
const suave = (x) => x * x * (3 - 2 * x)
let antes = 0, sale = 0, alto = 62, reposo = 0

function pintar(asienta) {
  const p = Math.min(1, sale / alto)
  raiz.toggleAttribute('data-asienta', !!asienta)
  raiz.toggleAttribute('data-oculta', p > .6)
  document.querySelectorAll(BARRAS).forEach((b) => {
    const fija = b.contains(document.activeElement) && document.activeElement.matches('input, textarea, select')
    b.style.transform = fija || !sale || sinMovimiento() ? '' : `translateY(${-sale}px)`
    b.style.opacity = fija || !p ? '' : String(1 - suave(p))
  })
  // Los títulos con flecha de For Her Pro suben con la barra y ocupan su lugar
  document.querySelectorAll('.pro-sec > header').forEach((h) => { h.style.top = sale ? `calc(${67 - Math.min(sale, 67)}px + env(safe-area-inset-top))` : '' })
}
function alDeslizar() {
  const y = Math.min(Math.max(window.scrollY, 0), Math.max(0, raiz.scrollHeight - window.innerHeight))   // el rebote del iPhone no cuenta
  raiz.toggleAttribute('data-bajo', y > 6)
  alto = document.querySelector(BARRAS)?.offsetHeight || 62
  sale = Math.min(Math.max(sale + y - antes, 0), alto, y); antes = y
  pintar(false)
  clearTimeout(reposo)
  if (sale > 0 && sale < alto) reposo = setTimeout(() => { if (jalon) return; sale = sale > alto / 2 && antes >= alto ? alto : 0; pintar(true) }, 160)
}
window.addEventListener('scroll', alDeslizar, { passive: true })

/* ---------- Deslizar para actualizar ---------- */
const recargas = new Set()
// La pantalla visible dice cómo traer sus datos de nuevo
export function useRefrescar(fn) { useEffect(() => { recargas.add(fn); return () => { recargas.delete(fn) } }, [fn]) }

const META = 74, TOPE = 118
let jalon = null, ocupado = false
const cuerpo = () => document.querySelector('.app > .contenido') ?? document.querySelector('.pro-main')
const alas = () => document.querySelector(BARRAS)?.querySelector('svg[data-vt^="marca"]')
const libre = (e) => {
  if (ocupado || !recargas.size || window.scrollY > 0 || !document.querySelector(BARRAS)) return false
  if (document.querySelector('.hoja-fondo, .pro-hoja-fondo, .velo-aviso, .celebracion, .barra-total, [role=dialog]')) return false
  for (let x = e.target; x && x !== document.body; x = x.parentElement) if (x.scrollTop > 0 || x === document.activeElement || x.matches?.('[role=slider], .maplibregl-map, .asa')) return false
  return true
}
// Letras de la marca: 1 = escritas, 0 = borradas. Se escriben de la primera a la última y se borran al revés
let avance = 1, turno = 0
function escribir(p) {
  avance = p; raiz.toggleAttribute('data-letras', p < 1)
  document.querySelectorAll('.letras').forEach((s) => { const xs = s.querySelectorAll('.letras-trazo'); xs.forEach((x, k) => { x.style.strokeDashoffset = 1 - Math.min(1, Math.max(0, p * xs.length - k)) }) })
}
function escribirHasta(meta, ms) {
  const yo = ++turno, de = avance; let t0
  return new Promise((r) => {
    const paso = (t) => {
      if (yo !== turno) return r(false)
      t0 ??= t; const x = Math.min(1, (t - t0) / ms); escribir(de + (meta - de) * x)
      if (x < 1) requestAnimationFrame(paso); else r(true)
    }
    requestAnimationFrame(paso)
  })
}
async function reescribir() {
  while (ocupado) {
    if (!await escribirHasta(1, 1250)) return
    await new Promise((r) => setTimeout(r, 430))
    if (!ocupado || !await escribirHasta(0, 520)) return
  }
}
function mostrar(d) {
  if (d && !sinMovimiento()) { turno++; escribir(1 - Math.min(1, Math.max(0, d - 8) / (META - 8))) }
  const c = cuerpo(); if (!c) return
  c.style.transform = d ? `translateY(${d}px)` : ''
  const a = alas(); if (a) a.style.transform = d ? `scaleX(${1 - .72 * suave(Math.min(1, d / META))})` : ''
}
function soltar() {
  const c = cuerpo(), a = alas()
  raiz.setAttribute('data-suelta', ''); raiz.removeAttribute('data-jala'); mostrar(0)
  if (avance < 1) escribirHasta(1, 420)
  setTimeout(() => { raiz.removeAttribute('data-suelta'); if (c) c.style.transform = ''; if (a) a.style.transform = '' }, 460)
}
window.addEventListener('touchstart', (e) => { jalon = e.touches.length === 1 && libre(e) ? { x: e.touches[0].clientX, y: e.touches[0].clientY, d: 0, va: false } : null }, { passive: true })
window.addEventListener('touchmove', (e) => {
  if (!jalon) return
  const dx = e.touches[0].clientX - jalon.x, dy = e.touches[0].clientY - jalon.y
  if (!jalon.va) {
    if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) { jalon = null; return }   // un carrusel
    if (dy < -4 || window.scrollY > 0) { jalon = null; return }
    if (dy < 6) { if (dy > 0 && e.cancelable) e.preventDefault(); return }
    jalon.va = true; raiz.removeAttribute('data-suelta'); raiz.setAttribute('data-jala', '')
  }
  if (e.cancelable) e.preventDefault()
  const d = TOPE * (1 - Math.exp(-Math.max(0, dy - 6) / 150))   // cada vez opone más resistencia
  if (d >= META && jalon.d < META) vibrar(8)
  jalon.d = d; mostrar(d)
}, { passive: false })
async function terminar(e) {
  const j = jalon; jalon = null
  if (!j?.va) return
  if (e.type === 'touchcancel' || j.d < META) { soltar(); return }
  ocupado = true; raiz.setAttribute('data-suelta', ''); raiz.setAttribute('data-refresca', ''); raiz.setAttribute('aria-busy', 'true')
  const c = cuerpo(); if (c) c.style.transform = 'translateY(30px)'
  const a = alas(); if (a) a.style.transform = ''
  if (avance < 1) reescribir()
  const espera = (ms) => new Promise((r) => setTimeout(r, ms))
  await Promise.all([Promise.race([Promise.allSettled([...recargas].map((f) => f())), espera(9000)]), espera(1680)]) // 1,68 s: un aleteo completo, para que las alas no se corten a la mitad
  raiz.removeAttribute('data-refresca'); raiz.removeAttribute('aria-busy'); ocupado = false; soltar()
}
window.addEventListener('touchend', terminar); window.addEventListener('touchcancel', terminar)
