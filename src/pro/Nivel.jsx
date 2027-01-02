// Al tocar un escudo: qué nivel es, si este servicio ya lo tiene y qué le falta. Las reglas son las publicadas en la página de negocios.
import { Escudo } from '../Escudo.jsx'
import { NIVELES } from '../Niveles.jsx'
import { nombreServ } from '../salon/comun.jsx'
import { Hoja } from './Hoja.jsx'
import { tx } from '../idiomaPro.js'

const QUE_ES = [tx('El punto de partida.'), tx('Técnica, higiene y servicio.'), tx('Confirmada por sus clientas.'), tx('Referente, visitada en persona.')]
const REGLAS = [
  [tx('Certificado aprobado por For Her')],
  [tx('Portafolio o prueba práctica'), tx('{0} de 100 puntos', 70)],
  [tx('Prueba práctica'), tx('{0} de 100 puntos', 80), tx('6 meses en For Her'), tx('30 reseñas con 4,5 o más')],
  [tx('Prueba observada y auditoría'), tx('{0} de 100 puntos', 90), tx('12 meses en For Her'), tx('100 reseñas con 4,7 o más')],
]

// «estado» es lo que le pasa hoy al certificado: aprobado, revision, subir o corregir
export function Nivel({ s, i, n, estado, onCerrar, onSubir }) {
  const ya = i < n
  const reglas = i && !ya ? [tx('Nivel {0}', NIVELES[i - 1]), ...REGLAS[i]] : REGLAS[i]
  const hecha = (k) => ya || (i > 0 && k === 0 && n >= i)
  return (
    <Hoja titulo={NIVELES[i]} onCerrar={onCerrar}>
      <div className="pro-form-hoja pro-nivel">
        <div className="pro-nivel-cab">
          <i className={ya ? 'si' : ''}><Escudo n={i} s={52} /></i>
          <div><b>{nombreServ(s.servicio_clave)}</b><em className={ya ? 'si' : ''}>{ya ? tx('Ya lo tienes') : tx('Por alcanzar')}</em><small>{QUE_ES[i]}</small></div>
        </div>
        <h3>{ya ? tx('Lo que cumpliste') : tx('Lo que te falta')}</h3>
        <ul>{reglas.map((r, k) => <li key={r} className={hecha(k) ? 'si' : ''}>{r}{hecha(k) && !ya && <small>{tx('Listo')}</small>}</li>)}</ul>
        {ya && i === n - 1 && i < 3 && <p className="nota">{tx('Tu próximo nivel: {0}.', NIVELES[i + 1])}</p>}
        {!ya && i > 0 && <p className="nota">{tx('Esta evaluación todavía no está abierta.')}</p>}
        {!ya && !i && estado === 'revision' && <p className="nota">{tx('Tu certificado está en revisión. Cuando se apruebe, este escudo se enciende.')}</p>}
        {!ya && !i && ['subir', 'corregir'].includes(estado) && <button className="boton primario grande" onClick={onSubir}>{estado === 'corregir' ? tx('Corregir certificado') : tx('Subir certificado')}</button>}
      </div>
    </Hoja>
  )
}
