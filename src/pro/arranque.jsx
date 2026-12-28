import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../salon/salon.css'
import '../passkeys.css'
import './pro.css'
import '../movimiento.css'
import '../respuesta.css'
import '../barraSuperior.js'
import Pro from './Pro.jsx'
import { colorMarca } from '../Marca.jsx'
import { BarraDemo, FranjaPrueba } from '../BarraDemo.jsx'
import { CorreoConfirmado } from '../CorreoConfirmado.jsx'
import { tx } from '../idiomaPro.js'

colorMarca('#5B2E8C')

createRoot(document.getElementById('root')).render(<StrictMode><FranjaPrueba /><CorreoConfirmado /><BarraDemo unirme="/pro/?unirme" texto={tx('Unirme')} /><Pro /></StrictMode>)
