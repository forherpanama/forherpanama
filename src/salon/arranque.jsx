import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './salon.css'
import '../passkeys.css'
import '../respuesta.css'
import Salon from './Salon.jsx'
import { BarraDemo, FranjaPrueba } from '../BarraDemo.jsx'
import { CorreoConfirmado } from '../CorreoConfirmado.jsx'
import { tx } from '../idiomaPro.js'

createRoot(document.getElementById('root')).render(<StrictMode><FranjaPrueba /><CorreoConfirmado /><BarraDemo unirme="/salon?unirme" texto={tx('Sumar mi salón')} /><Salon /></StrictMode>)
