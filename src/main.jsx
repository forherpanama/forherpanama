import './barraSuperior.js'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import { FranjaPrueba } from './BarraDemo.jsx'
import { CorreoConfirmado } from './CorreoConfirmado.jsx'
import './styles.css'
import './passkeys.css'
import './movimiento.css'
import './respuesta.css'
import './inicio.css'
import './agenda.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <FranjaPrueba /><CorreoConfirmado /><App />
  </StrictMode>,
)
