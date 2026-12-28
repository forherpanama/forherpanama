import { useEffect, useRef, useState } from 'react'
import * as maplibregl from 'maplibre-gl'
import { separarPines } from './separarPines.js'
import 'maplibre-gl/dist/maplibre-gl.css'
// Vite empaqueta el worker de MapLibre como archivo propio y le damos su URL
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'

maplibregl.setWorkerUrl(workerUrl)

// Mapa con Amazon Location Service (Maps API v2, estilo Standard) dibujado con MapLibre GL JS.
// La API key solo permite pedir el mapa y la dirección de un punto, desde los dominios de la app (ver README).
const REGION = 'us-east-2'
const API_KEY = import.meta.env.AMAZON_LOCATION_API_KEY
const estilo = (lang) =>
  `https://maps.geo.${REGION}.amazonaws.com/v2/styles/Standard/descriptor?key=${API_KEY}&color-scheme=Light`
    + (lang ? `&language=${lang}` : '')

// Círculo del radio de búsqueda como polígono GeoJSON
function circulo(centro, radioKm, pasos = 64) {
  const coords = []
  const dLat = radioKm / 110.574
  const dLng = radioKm / (111.32 * Math.cos((centro.lat * Math.PI) / 180))
  for (let i = 0; i <= pasos; i++) {
    const a = (i / pasos) * 2 * Math.PI
    coords.push([centro.lng + dLng * Math.cos(a), centro.lat + dLat * Math.sin(a)])
  }
  return { type: 'Feature', geometry: { type: 'Polygon', coordinates: [coords] } }
}

export const mapaDisponible = () => Boolean(API_KEY)

// Barrio y calle del punto marcado, para proponerlos. Si falla o no hay datos devuelve null y la dirección se escribe a mano.
// IntendedUse «Storage»: la dirección se guarda con la cita, y las condiciones de Amazon Location piden declararlo.
export async function direccionDelPunto({ lat, lng }, lang = 'es') {
  if (!API_KEY) return null
  try {
    const r = await fetch(`https://places.geo.${REGION}.amazonaws.com/v2/reverse-geocode?key=${API_KEY}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(6000),
      body: JSON.stringify({ QueryPosition: [lng, lat], Language: lang, IntendedUse: 'Storage' }),
    })
    if (!r.ok) return null
    const a = (await r.json()).ResultItems?.[0]?.Address
    const limpio = (x) => (x ?? '').replace(/\s*,\s*/g, ' ').trim()
    const barrio = limpio(a?.District || a?.SubDistrict || a?.Locality).slice(0, 60)
    const numero = limpio(a?.AddressNumber)
    const calle = [limpio(a?.Street), numero].filter(Boolean).join(' ').slice(0, 98)
    return barrio || calle ? { barrio, calle, numero } : null
  } catch { return null }
}

// Un pin por resultado: cuadrado para salón, ovalado para profesional a domicilio. Todos blancos; solo el elegido va en fucsia.
export default function Mapa({ centro, radioKm, items, onSelect, seleccionado, lang = 'es', sinYo = false }) {
  const div = useRef(null)
  const mapa = useRef(null)
  const marcadores = useRef([])
  const listo = useRef(false)
  const encuadre = useRef('') // resultados ya encuadrados: al elegir un pin no se pierde el zoom de la clienta
  const [sinMapa, setSinMapa] = useState(false)
  const separar = () => {
    const m = mapa.current, mk = marcadores.current
    if (!m || mk.length < 2) return
    const { clientWidth: ancho, clientHeight: alto } = m.getContainer()
    const cajas = mk.map((k) => { const { x, y } = m.project(k.getLngLat()), el = k.getElement(); return { x, y, w: el.offsetWidth, h: el.offsetHeight, fija: !el.classList.contains('pin') || el.classList.contains('pin-activo') } })
    separarPines(cajas, ancho, alto).forEach((d, i) => mk[i].setOffset(d))
  }

  useEffect(() => {
    if (mapa.current || !API_KEY) return
    let m
    try {
      m = new maplibregl.Map({
        container: div.current,
        style: estilo(lang),
        center: [centro.lng, centro.lat],
        zoom: 12,
        attributionControl: { compact: true },
        // El mapa pequeño de una cita solo ubica el salón: al bajar la página no debe moverse ni perder el pin. Queda + y −
        ...(sinYo ? { scrollZoom: false, dragPan: false, dragRotate: false, touchZoomRotate: false, touchPitch: false, doubleClickZoom: false, boxZoom: false, keyboard: false } : {}),
      })
    } catch { setSinMapa(true); return } // equipo sin WebGL: la lista de resultados sigue funcionando
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right')
    m.on('load', () => {
      m.addSource('radio', { type: 'geojson', data: circulo(centro, radioKm) })
      m.addLayer({ id: 'radio-relleno', type: 'fill', source: 'radio', paint: { 'fill-color': getComputedStyle(document.documentElement).getPropertyValue('--fucsia').trim() || '#D9047F', 'fill-opacity': 0.06 } })
      m.addLayer({ id: 'radio-borde', type: 'line', source: 'radio', paint: { 'line-color': getComputedStyle(document.documentElement).getPropertyValue('--fucsia').trim() || '#D9047F', 'line-width': 1 } })
      listo.current = true
      m.fire('fh:dibujar')
    })
    m.on('zoom', separar); m.on('moveend', separar)
    mapa.current = m
    return () => { m.remove(); mapa.current = null; listo.current = false }
  }, [])

  useEffect(() => {
    const m = mapa.current
    if (!m) return
    const dibujar = () => {
      m.getSource('radio')?.setData(circulo(centro, radioKm))
      marcadores.current.forEach((mk) => mk.remove())
      marcadores.current = []

      const yo = document.createElement('div')
      yo.className = 'pin-yo'
      yo.setAttribute('aria-label', 'Tu ubicación')
      if (!sinYo) marcadores.current.push(new maplibregl.Marker({ element: yo }).setLngLat([centro.lng, centro.lat]).addTo(m))

      const limites = new maplibregl.LngLatBounds([centro.lng, centro.lat], [centro.lng, centro.lat])
      for (const it of items) {
        const esPro = it.salon.tipo === 'independiente'
        const el = document.createElement('button')
        el.type = 'button'
        el.className = `pin ${esPro ? 'pin-pro' : 'pin-salon'} ${seleccionado === it.salon.id ? 'pin-activo' : ''}`
        el.textContent = it.precioDesde ? `$${Math.round(it.precioDesde / 100)}` : ''
        el.setAttribute('aria-label', `${it.salon.nombre}, desde $${Math.round(it.precioDesde / 100)}`)
        el.setAttribute('aria-pressed', String(seleccionado === it.salon.id))
        el.addEventListener('click', (e) => { e.stopPropagation(); onSelect?.(it.salon.id) })
        marcadores.current.push(new maplibregl.Marker({ element: el }).setLngLat([it.salon.lng, it.salon.lat]).addTo(m))
        limites.extend([it.salon.lng, it.salon.lat])
      }
      const clave = [centro.lat, centro.lng, ...items.map((it) => it.salon.id).sort()].join()
      if (clave === encuadre.current) {
        // Elegido desde la lista con el mapa movido: se trae a la vista sin cambiar el zoom
        const s = items.find((it) => it.salon.id === seleccionado)?.salon
        if (s && !m.getBounds().contains([s.lng, s.lat])) m.easeTo({ center: [s.lng, s.lat] })
        separar()
        return
      }
      encuadre.current = clave
      if (items.length) m.fitBounds(limites, { padding: 48, maxZoom: 14, duration: 0 })
      else m.jumpTo({ center: [centro.lng, centro.lat], zoom: 12 })
      separar()
    }
    if (listo.current) dibujar()
    else m.once('fh:dibujar', dibujar)
  }, [centro.lat, centro.lng, radioKm, items, seleccionado])

  if (!API_KEY || sinMapa) return null
  return <div ref={div} className="mapa" role="region" aria-label="Mapa de resultados (Amazon Location Service)" />
}

// Punto donde atienden a la clienta: toca el mapa o mueve el punto. Sin mapa en el equipo avisa con onSinMapa y queda el texto.
export function MapaPunto({ centro, punto, onPunto, onSinMapa, nombre, lang = 'es' }) {
  const div = useRef(null)
  const mapa = useRef(null)
  const pin = useRef(null)
  const elegir = useRef(onPunto)
  const [sinMapa, setSinMapa] = useState(false)
  useEffect(() => { elegir.current = onPunto })
  useEffect(() => {
    if (mapa.current || !API_KEY) return
    let m
    const donde = punto ?? centro
    try {
      m = new maplibregl.Map({ container: div.current, style: estilo(lang), center: [donde.lng, donde.lat], zoom: punto ? 16 : 12, attributionControl: { compact: true }, scrollZoom: false })
    } catch { setSinMapa(true); onSinMapa?.(); return }
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right')
    m.on('click', (e) => elegir.current({ lat: e.lngLat.lat, lng: e.lngLat.lng }))
    mapa.current = m
    return () => { m.remove(); mapa.current = null; pin.current = null }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const m = mapa.current
    if (!m) return
    if (!punto) { pin.current?.remove(); pin.current = null; return }
    const aqui = [punto.lng, punto.lat]
    if (!pin.current) {
      const el = document.createElement('div')
      el.className = 'pin-punto'
      pin.current = new maplibregl.Marker({ element: el, anchor: 'bottom', draggable: true }).setLngLat(aqui).addTo(m)
      pin.current.on('dragend', () => { const p = pin.current.getLngLat(); elegir.current({ lat: p.lat, lng: p.lng }) })
    } else pin.current.setLngLat(aqui)
    // Si lo tocó en el mapa, el punto cae donde tocó y el mapa no se mueve; solo se acerca si estaba lejos o fuera de la vista
    if (m.getZoom() < 14 || !m.getBounds().contains(aqui)) m.easeTo({ center: aqui, zoom: Math.max(m.getZoom(), 16) })
  }, [punto?.lat, punto?.lng]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!API_KEY || sinMapa) return null
  return <div ref={div} className="mapa mapa-punto" role="region" aria-label={nombre} />
}
