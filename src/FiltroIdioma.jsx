// Idioma de quien atiende: español marcado al empezar, y se pueden marcar varios. Aparece quien hable al menos uno
import { useEffect, useId, useRef, useState } from 'react'
import { IDIOMAS } from './i18n.js'
import './filtroidioma.css'

export function FiltroIdioma({ t, valor, onCambio }) {
  const [abierto, setAbierto] = useState(false)
  const caja = useRef(null), boton = useRef(null), id = useId()
  const marcados = IDIOMAS.filter((i) => valor.includes(i.code))
  useEffect(() => {
    if (!abierto) return
    const fuera = (e) => { if (!caja.current?.contains(e.target)) setAbierto(false) }
    const tecla = (e) => { if (e.key === 'Escape') { setAbierto(false); boton.current?.focus() } }
    document.addEventListener('pointerdown', fuera); document.addEventListener('keydown', tecla)
    return () => { document.removeEventListener('pointerdown', fuera); document.removeEventListener('keydown', tecla) }
  }, [abierto])
  // Siempre queda al menos uno marcado
  const cambiar = (k) => { const v = valor.includes(k) ? valor.filter((x) => x !== k) : [...valor, k]; if (v.length) onCambio(v) }
  return (
    <div className="fi" ref={caja}>
      <span id={`${id}t`}>{t('que_hable')}</span>
      <button type="button" ref={boton} id={`${id}b`} className="lista-uno" aria-expanded={abierto} aria-controls={`${id}l`} aria-labelledby={`${id}t ${id}b`} onClick={() => setAbierto(!abierto)}>
        {marcados[0].nombre}{marcados.length > 1 && ` +${marcados.length - 1}`}
      </button>
      {abierto && (
        <div className="fi-lista" id={`${id}l`} role="group" aria-labelledby={`${id}t`}>
          {IDIOMAS.map((i) => {
            const si = valor.includes(i.code), unico = si && valor.length === 1
            return <label key={i.code} className={unico ? 'fi-unico' : undefined}><input type="checkbox" checked={si} aria-disabled={unico || undefined} onChange={() => cambiar(i.code)} /><span lang={i.code}>{i.nombre}</span></label>
          })}
          <small>{t('al_menos_uno')}</small>
        </div>
      )}
    </div>
  )
}
