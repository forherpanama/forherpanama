// Una sola caja para ordenar la lista y elegir el idioma de quien atiende. Las dos cosas se combinan: «Precio · English».
// `rapidas`: búsquedas rápidas de «Dilo» (Mejor oferta, Lo más pronto, Sorpréndeme), en la misma caja para no sumar botones.
// `sinDistancia`: a domicilio nadie se ordena por distancia, porque la profesional va hasta la clienta.
// Sin idioma elegido salen todos; volver a tocar el idioma marcado lo quita.
import { IDIOMAS } from './i18n.js'

const ORDENES = ['disponibilidad', 'estrellas', 'precio', 'distancia']

export function Filtrar({ t, orden, habla, onOrden, onHabla, rapidas = [], rapida = '', onRapida, sinDistancia = false }) {
  const elegir = (v) => { if (v.startsWith('r:')) onRapida(v.slice(2)); else if (!v.startsWith('h:')) onOrden(v); else { const k = v.slice(2); onHabla(k === habla ? '' : k) } }
  const puesto = [rapida ? rapidas.find(([k]) => k === rapida)?.[1] : orden && t(orden), habla && IDIOMAS.find((i) => i.code === habla)?.nombre].filter(Boolean).join(' · ')
  return (
    <div className="filtrar">
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M3 7h18M7 12h10M10.5 17h3" /></svg>
      <label className="orden lista-uno"><span aria-hidden="true">{puesto || t('filtrar')}</span>
        <select aria-label={puesto ? `${t('filtrar')}: ${puesto}` : t('filtrar')} value={rapida ? `r:${rapida}` : orden} onChange={(e) => elegir(e.target.value)}>
          <option value="" hidden>{t('filtrar')}</option>
          <optgroup label={t('ordenar_por')}>{ORDENES.filter((k) => !(sinDistancia && k === 'distancia')).map((k) => <option key={k} value={k}>{t(k)}</option>)}</optgroup>
          {rapidas.length > 0 && <optgroup label={t('filtro_rapido')}>{rapidas.map(([k, x]) => <option key={k} value={`r:${k}`}>{x}</option>)}</optgroup>}
          <optgroup label={t('idioma')}>
            <option value="h:">{habla ? '' : '✓ '}{t('todos_idiomas')}</option>
            {IDIOMAS.map((i) => <option key={i.code} value={`h:${i.code}`}>{habla === i.code ? '✓ ' : ''}{i.nombre}</option>)}
          </optgroup>
        </select></label>
    </div>
  )
}
