// Idioma de quien atiende: tres casillas a la vista, con español marcado al empezar. Aparece quien hable al menos uno de los marcados
import { IDIOMAS } from './i18n.js'
import './filtroidioma.css'

export function FiltroIdioma({ t, valor, onCambio }) {
  // Siempre queda al menos uno marcado
  const cambiar = (k) => { const v = valor.includes(k) ? valor.filter((x) => x !== k) : [...valor, k]; if (v.length) onCambio(v) }
  return (
    <div className="fi" role="group" aria-label={t('que_hable')}>
      <div className="fi-caja">
        {IDIOMAS.map((i) => {
          const si = valor.includes(i.code), unico = si && valor.length === 1
          return <label key={i.code} title={i.nombre}><input type="checkbox" aria-label={i.nombre} checked={si} aria-disabled={unico || undefined} onChange={() => cambiar(i.code)} /><span className="fi-largo" lang={i.code}>{i.nombre}</span><span className="fi-corto">{i.code.toUpperCase()}</span></label>
        })}
      </div>
    </div>
  )
}
