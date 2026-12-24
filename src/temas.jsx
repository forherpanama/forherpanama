// Los seis temas de una reseña, siempre con una sola palabra. Con 4 o 5 estrellas cuentan a favor (etq_…); con 1, 2 o 3, por mejorar (mej_…)
import './calificacion.css'

export const TEMAS = [['puntual', 'Puntualidad'], ['trato', 'Trato'], ['limpieza', 'Limpieza'], ['resultado', 'Resultado'], ['precio', 'Precio'], ['ambiente', 'Ambiente']]
export const prefijo = (estrellas) => (estrellas >= 4 ? 'etq_' : 'mej_')
export const porMejorar = (e) => e.startsWith('mej_')
export const nombreTema = (e) => TEMAS.find(([k]) => k === e.slice(4))?.[1] ?? e

// Cuántas veces se marcó cada tema: { puntual: [a favor, por mejorar] }
export function contarTemas(resenas) {
  const n = Object.fromEntries(TEMAS.map(([k]) => [k, [0, 0]]))
  for (const r of resenas) for (const e of r.etiquetas ?? []) if (n[e.slice(4)]) n[e.slice(4)][porMejorar(e) ? 1 : 0] += 1
  return n
}

export function ChipsTema({ etiquetas, t = nombreTema, mejorar = 'Por mejorar' }) {
  if (!etiquetas?.length) return null
  const mal = etiquetas.filter(porMejorar), bien = etiquetas.filter((e) => !porMejorar(e))
  return <div className="chips tema-chips">{bien.map((e) => <span key={e} className="chip">{t(e)}</span>)}{mal.length > 0 && <small>{mejorar}:</small>}{mal.map((e) => <span key={e} className="chip mejorar">{t(e)}</span>)}</div>
}

// Lo que las clientas destacan y lo que piden mejorar, para el propio negocio
export function ResumenTemas({ resenas, titulo = 'Lo que dicen tus clientas' }) {
  const n = contarTemas(resenas), filas = TEMAS.map(([k, x]) => [k, x, ...n[k]]).filter(([, , a, b]) => a + b)
  if (!filas.length) return null
  const tope = Math.max(...filas.map(([, , a, b]) => a + b))
  return (
    <div className="temas">
      <div className="temas-cab"><b>{titulo}</b><small><i className="bien" />A favor<i className="mal" />Por mejorar</small></div>
      <ul>{filas.map(([k, x, a, b]) => <li key={k} aria-label={`${x}: ${a} a favor, ${b} por mejorar`}><span>{x}</span><div aria-hidden="true"><i className="bien" style={{ width: `${(a / tope) * 100}%` }} /><i className="mal" style={{ width: `${(b / tope) * 100}%` }} /></div><b>{a}</b><b className={b ? 'mal' : ''}>{b}</b></li>)}</ul>
    </div>
  )
}
