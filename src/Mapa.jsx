import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

// Mapa con la ubicación de la clienta, el radio de búsqueda y un pin por resultado:
// cuadrado para salón, círculo para profesional a domicilio.
export default function Mapa({ centro, radioKm, items, onSelect, seleccionado }) {
  const div = useRef(null)
  const mapa = useRef(null)
  const capa = useRef(null)

  useEffect(() => {
    if (mapa.current) return
    const m = L.map(div.current, { zoomControl: false, attributionControl: true }).setView([centro.lat, centro.lng], 13)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    }).addTo(m)
    L.control.zoom({ position: 'bottomright' }).addTo(m)
    capa.current = L.layerGroup().addTo(m)
    mapa.current = m
    return () => { m.remove(); mapa.current = null }
  }, [])

  useEffect(() => {
    const m = mapa.current
    if (!m) return
    capa.current.clearLayers()
    L.circle([centro.lat, centro.lng], { radius: radioKm * 1000, color: '#D9047F', weight: 1, fillOpacity: 0.06 }).addTo(capa.current)
    L.circleMarker([centro.lat, centro.lng], { radius: 7, color: '#fff', weight: 3, fillColor: '#2B1B2E', fillOpacity: 1 })
      .addTo(capa.current)
    const puntos = [[centro.lat, centro.lng]]
    for (const it of items) {
      const esPro = it.salon.tipo === 'independiente'
      const activo = seleccionado === it.salon.id
      const icon = L.divIcon({
        className: '',
        html: `<div class="pin ${esPro ? 'pin-pro' : 'pin-salon'} ${activo ? 'pin-activo' : ''}">${it.precioDesde ? '$' + Math.round(it.precioDesde / 100) : ''}</div>`,
        iconSize: [44, 28],
        iconAnchor: [22, 14],
      })
      L.marker([it.salon.lat, it.salon.lng], { icon, keyboard: true, title: it.salon.nombre })
        .on('click', () => onSelect?.(it.salon.id))
        .addTo(capa.current)
      puntos.push([it.salon.lat, it.salon.lng])
    }
    if (puntos.length > 1) m.fitBounds(puntos, { padding: [40, 40], maxZoom: 14 })
    else m.setView([centro.lat, centro.lng], 13)
  }, [centro.lat, centro.lng, radioKm, items, seleccionado])

  return <div ref={div} className="mapa" role="region" aria-label="Mapa de resultados" />
}
