// Lista de servicios agrupada por zona. Reemplaza las nubes de botones: una zona abierta a la vez y una fila por servicio.
import { useState } from 'react'
import { vibrar } from './movimiento.jsx'
import { IconoZona } from './IconosInicio.jsx'
import './listaservicios.css'

// items: [{ clave, nombre, zona, detalle }] · zonas: [[clave, nombre]] · valor: claves elegidas (sin valor: solo elegir uno)
export function ListaServicios({ items, zonas, valor, onElegir, tope }) {
  const grupos = zonas.map(([z, nombre]) => [z, nombre, items.filter((s) => s.zona === z)]).filter((g) => g[2].length)
  const sueltos = items.filter((s) => !zonas.some(([z]) => z === s.zona))
  if (sueltos.length) grupos.push(['otros', '+', sueltos])
  const [abierta, setAbierta] = useState(() => (grupos.find((g) => g[2].some((s) => valor?.includes(s.clave))) ?? grupos[0])?.[0])
  const lleno = tope && valor?.length >= tope
  return (
    <div className="ls">
      {grupos.map(([z, nombre, xs]) => {
        const n = valor ? xs.filter((s) => valor.includes(s.clave)).length : 0
        const on = abierta === z
        return (
          <div key={z} className={`ls-zona ${on ? 'abierta' : ''}`}>
            <button type="button" className="ls-cab" aria-expanded={on} onClick={() => { vibrar(5); setAbierta(on ? null : z) }}>
              {z !== 'otros' && <span className="ls-icono"><IconoZona zona={z} size={26} /></span>}<b>{nombre}</b>{n > 0 ? <i>{n}</i> : <small>{xs.length}</small>}<Punta />
            </button>
            {on && <ul>{xs.map((s) => { const sel = valor?.includes(s.clave); return (
              <li key={s.clave}><button type="button" className={sel ? 'sel' : ''} aria-pressed={valor ? !!sel : undefined} disabled={!!(lleno && !sel)} onClick={() => { vibrar(5); onElegir(s.clave) }}>
                <span>{s.nombre}</span>{s.detalle && <small>{s.detalle}</small>}
                {valor && <span className="ls-marca" aria-hidden="true">{sel && <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}</span>}
              </button></li>) })}</ul>}
          </div>
        )
      })}
    </div>
  )
}

const Punta = () => <svg className="ls-punta" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
