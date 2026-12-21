import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../salon/salon.css'
import './pro.css'
import '../movimiento.css'
import Pro from './Pro.jsx'

createRoot(document.getElementById('root')).render(<StrictMode><Pro /></StrictMode>)
