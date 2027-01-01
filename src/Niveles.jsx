// Los cuatro escudos de For Her en cada servicio: a color los alcanzados, en gris los que faltan. Solo los ve el negocio.
import { Escudo } from './Escudo.jsx'
import { tx } from './idiomaPro.js'
import './niveles.css'

const NIVELES = [tx('Asociada'), tx('Certificada'), tx('Experta'), tx('Maestra')]
// «n» es cuántos niveles alcanzó el servicio. Hoy llega a 1, Asociada: la independiente, con el certificado de ese servicio
// aprobado; el salón, con sus documentos aprobados. Los otros tres se encenderán con la evaluación de For Her.
export function Niveles({ n }) {
  const texto = n ? tx('Nivel {0}: {1} de 4', NIVELES[n - 1], n) : tx('Sin nivel todavía')
  return <span className="niveles" role="img" aria-label={texto} title={texto}>{NIVELES.map((k, i) => <i key={k} className={i < n ? 'si' : ''}><Escudo n={i} s={15} /></i>)}</span>
}
