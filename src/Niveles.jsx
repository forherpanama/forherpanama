// Los cuatro escudos de For Her en cada servicio: a color los alcanzados, en gris los que faltan. Solo los ve el negocio.
import { Escudo } from './Escudo.jsx'
import { tx } from './idiomaPro.js'
import './niveles.css'

export const NIVELES = [tx('Asociada'), tx('Certificada'), tx('Experta'), tx('Maestra')]
// «n» es cuántos niveles alcanzó el servicio. Hoy llega a 1, Asociada: la independiente, con el certificado de ese servicio
// aprobado; el salón, con sus documentos aprobados. Los otros tres se encenderán con la evaluación de For Her.
// Con «onTocar», cada escudo es un botón y avisa cuál se tocó (0 a 3).
export function Niveles({ n, onTocar }) {
  const texto = n ? tx('Nivel {0}: {1} de 4', NIVELES[n - 1], n) : tx('Sin nivel todavía')
  const escudo = (i) => <i key={i} className={`n${i} ${i < n ? 'si' : ''}`}><Escudo n={i} s={15} /></i>
  if (!onTocar) return <span className="niveles" role="img" aria-label={texto} title={texto}>{NIVELES.map((_, i) => escudo(i))}</span>
  return (
    <span className="niveles tocables" role="group" aria-label={texto}>{NIVELES.map((k, i) => (
      <button key={k} type="button" title={k} aria-label={`${k}: ${i < n ? tx('ya lo tienes') : tx('por alcanzar')}`} onClick={() => onTocar(i)}>{escudo(i)}</button>))}</span>
  )
}
