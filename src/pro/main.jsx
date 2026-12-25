// Primero el idioma: los textos fijos de cada módulo se leen al cargarlo
import { prepararIdioma } from '../idiomaPro.js'

await prepararIdioma()
await import('./arranque.jsx')
