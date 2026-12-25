// Idiomas en los que atiende un negocio: los mismos tres de la app
import { IDIOMAS } from './i18n.js'
import { tx } from './idiomaPro.js'

export const nombreIdioma = (c) => IDIOMAS.find((i) => i.code === c)?.nombre ?? c
export const listaIdiomas = (xs) => IDIOMAS.filter((i) => (xs ?? ['es']).includes(i.code)).map((i) => i.nombre).join(', ')

export function ElegirIdiomas({ valor, onCambio, className = 'check' }) {
  const alternar = (c) => onCambio(IDIOMAS.map((i) => i.code).filter((x) => (x === c ? !valor.includes(c) : valor.includes(x))))
  return IDIOMAS.map((i) => <label key={i.code} className={className}><input type="checkbox" checked={valor.includes(i.code)} onChange={() => alternar(i.code)} />{{ es: tx('Español'), en: tx('Inglés'), pt: tx('Portugués') }[i.code]}</label>)
}
