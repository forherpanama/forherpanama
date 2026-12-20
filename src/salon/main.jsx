import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './salon.css'
import Salon from './Salon.jsx'

createRoot(document.getElementById('root')).render(<StrictMode><Salon /></StrictMode>)
