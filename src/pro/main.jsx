import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../salon/salon.css'
import '../passkeys.css'
import './pro.css'
import '../movimiento.css'
import '../respuesta.css'
import '../barraSuperior.js'
import Pro from './Pro.jsx'
import { BarraDemo, FranjaPrueba } from '../BarraDemo.jsx'

createRoot(document.getElementById('root')).render(<StrictMode><FranjaPrueba /><BarraDemo unirme="/pro/?unirme" texto="Unirme" /><Pro /></StrictMode>)
