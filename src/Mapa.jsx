import { useEffect, useRef, useState } from 'react'
import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
// Vite empaqueta el worker de MapLibre como archivo propio y le damos su URL
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'

maplibregl.setWorkerUrl(workerUrl)

// Mapa con Amazon Location Service (Maps API v2, estilo Standard) dibujado con MapLibre GL JS.
// La API key solo permite pedir mosaicos de mapa, desde los dominios de la app (ver README).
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

// Un pin por resultado: cuadrado para salón, círculo para profesional a domicilio.
export default function Mapa({ centro, radioKm, items, onSelect, seleccionado, lang = 'es', sinYo = false }) {
  const div = useRef(null)
  const mapa = useRef(null)
  const marcadores = useRef([])
  const listo = useRef(false)
  const encuadre = useRef('') // resultados ya encuadrados: al elegir un pin no se pierde el zoom de la clienta
  const [sinMapa, setSinMapa] = useState(false)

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
        el.addEventListener('click', (e) => { e.stopPropagation(); onSelect?.(it.salon.id) })
        marcadores.current.push(new maplibregl.Marker({ element: el }).setLngLat([it.salon.lng, it.salon.lat]).addTo(m))
        limites.extend([it.salon.lng, it.salon.lat])
      }
      const clave = [centro.lat, centro.lng, ...items.map((it) => it.salon.id).sort()].join()
      if (clave === encuadre.current) {
        // Elegido desde la lista con el mapa movido: se trae a la vista sin cambiar el zoom
        const s = items.find((it) => it.salon.id === seleccionado)?.salon
        if (s && !m.getBounds().contains([s.lng, s.lat])) m.easeTo({ center: [s.lng, s.lat] })
        return
      }
      encuadre.current = clave
      if (items.length) m.fitBounds(limites, { padding: 48, maxZoom: 14, duration: 0 })
      else m.jumpTo({ center: [centro.lng, centro.lat], zoom: 12 })
    }
    if (listo.current) dibujar()
    else m.once('fh:dibujar', dibujar)
  }, [centro.lat, centro.lng, radioKm, items, seleccionado])

  if (!API_KEY || sinMapa) return null
  return <div ref={div} className="mapa" role="region" aria-label="Mapa de resultados (Amazon Location Service)" />
}
