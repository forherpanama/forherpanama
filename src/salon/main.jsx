import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './salon.css'
import '../passkeys.css'
import '../respuesta.css'
import Salon from './Salon.jsx'
import { BarraDemo, FranjaPrueba } from '../BarraDemo.jsx'

createRoot(document.getElementById('root')).render(<StrictMode><FranjaPrueba /><BarraDemo unirme="/salon?unirme" texto="Sumar mi salón" /><Salon /></StrictMode>)
