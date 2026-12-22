import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './salon.css'
import Salon from './Salon.jsx'
import { BarraDemo } from '../BarraDemo.jsx'

createRoot(document.getElementById('root')).render(<StrictMode><BarraDemo unirme="/salon?unirme" texto="Sumar mi salón" /><Salon /></StrictMode>)
