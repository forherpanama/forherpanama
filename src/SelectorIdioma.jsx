// Idioma de For Her Pro y del panel del salón. Se guarda en este dispositivo.
import { IDIOMAS_PRO, LANG, cambiarIdioma, tx } from './idiomaPro.js'

export function SelectorIdioma({ etiqueta = false }) {
  const lista = <select value={LANG} aria-label={etiqueta ? undefined : 'Idioma / Language'} onChange={(e) => cambiarIdioma(e.target.value)}>{IDIOMAS_PRO.map(([k, nombre]) => <option key={k} value={k}>{nombre}</option>)}</select>
  return etiqueta ? <label className="selector-idioma con-etiqueta">{tx('Idioma de la app')}{lista}</label> : <span className="selector-idioma">{lista}</span>
}
