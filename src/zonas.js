// Centro aproximado de cada barrio o ciudad. Sirve para ubicar a la profesional sin publicar dónde vive.
import { tx } from './idiomaPro.js'
export const LUGARES = [
  [tx('Ciudad de Panamá'), [['Albrook', 8.975, -79.552], ['Ancón', 8.958, -79.548], ['Bella Vista', 8.983, -79.526], ['Betania', 9.012, -79.525], ['Brisas del Golf', 9.062, -79.455], ['Calidonia', 8.970, -79.535], ['Casco Antiguo', 8.952, -79.535], ['Cerro Viento', 9.055, -79.480], ['Clayton', 9.003, -79.570], ['Condado del Rey', 9.033, -79.530], ['Costa del Este', 9.014, -79.468], ['El Cangrejo', 8.990, -79.527], ['Juan Díaz', 9.040, -79.440], ['Las Cumbres', 9.085, -79.530], ['Marbella', 8.979, -79.521], ['Obarrio', 8.988, -79.520], ['Parque Lefevre', 9.012, -79.488], ['Pedregal', 9.068, -79.430], ['Pueblo Nuevo', 9.010, -79.513], ['Punta Pacífica', 8.981, -79.508], ['Punta Paitilla', 8.976, -79.517], ['Río Abajo', 9.020, -79.492], ['San Francisco', 8.994, -79.502], ['San Miguelito', 9.050, -79.500], ['Tocumen', 9.080, -79.385], ['Villa Lucre', 9.055, -79.470]]],
  [tx('Panamá Oeste'), [['Arraiján', 8.951, -79.661], ['Coronado', 8.535, -79.890], ['La Chorrera', 8.880, -79.783], ['Vista Alegre', 8.930, -79.700]]],
  [tx('Resto del país'), [['Bocas del Toro', 9.340, -82.241], ['Boquete', 8.780, -82.441], ['Chitré', 7.966, -80.429], ['Colón', 9.359, -79.900], ['David', 8.427, -82.431], ['Las Tablas', 7.765, -80.275], ['Penonomé', 8.518, -80.357], ['Santiago', 8.100, -80.983]]],
]
const TODOS = LUGARES.flatMap(([, l]) => l)
export const lugar = (nombre) => { const x = TODOS.find(([n]) => n === nombre); return x ? { lat: x[1], lng: x[2] } : null }
/** El barrio de la lista que queda más cerca de un punto */
export const barrioCercano = ({ lat, lng }) => TODOS.reduce((m, x) => { const d = Math.hypot(x[1] - lat, (x[2] - lng) * Math.cos(lat * Math.PI / 180)); return d < m[1] ? [x[0], d] : m }, ['', Infinity])[0]
export const enPanama = (p) => p.lat >= 7 && p.lat <= 9.8 && p.lng >= -83.1 && p.lng <= -77.1
