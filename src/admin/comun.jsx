// Piezas comunes de la plataforma de administración
import { useCallback, useEffect, useState } from 'react'
import { entregarAvisos } from '../avisosCliente.js'
import { Modal, dinero } from '../salon/comun.jsx'
import { LOCALE, tx } from '../idiomaPro.js'

export { METODOS } from '../negocio.js'
export const TIPOS_CUENTA = { clienta: tx('Clienta'), salon: tx('Dueña de salón'), independiente: tx('Independiente'), estilista: tx('Estilista de salón'), administracion: tx('Administración') }
export const cuando = (x) => new Date(x).toLocaleString(LOCALE, { timeZone: 'America/Panama', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false })
export const fecha = (x) => new Date(x).toLocaleDateString(LOCALE, { timeZone: 'America/Panama', day: 'numeric', month: 'short', year: 'numeric' })
export const noAtendidas = (c) => c.sin_respuesta + c.rechazadas + c.canceladas_negocio
export const plano = (x) => String(x ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export function useDatos(api, fn, args = {}, cada = 0) {
  const clave = JSON.stringify(args)
  const [d, setD] = useState(null)
  const [error, setError] = useState(false)
  const cargar = useCallback(async () => {
    const { data, error: e } = await api.rpc(fn, JSON.parse(clave))
    setError(!!e); if (!e) setD(data)
  }, [api, fn, clave])
  useEffect(() => { cargar(); if (!cada) return; const id = setInterval(cargar, cada); return () => clearInterval(id) }, [cargar, cada])
  return [d, cargar, error]
}

export function Cargando({ error, reintentar }) {
  return error ? <div className="tarjeta vacio"><p>{tx('No se pudo cargar.')}</p><button className="boton" onClick={reintentar}>{tx('Intentar otra vez')}</button></div> : <p className="nota" role="status">{tx('Cargando…')}</p>
}
export function Cabecera({ titulo, nota, children }) {
  return <div className="vista-cab"><div><h1>{titulo}</h1>{nota && <p className="nota">{nota}</p>}</div>{children && <div className="herramientas">{children}</div>}</div>
}
export function Periodo({ dias, setDias, opciones = [[7, tx('7 días')], [30, tx('30 días')], [90, tx('90 días')]] }) {
  return <div className="segmento" role="group" aria-label={tx('Periodo')}>{opciones.map(([n, x]) => <button key={n} className={dias === n ? 'sel' : ''} aria-pressed={dias === n} onClick={() => setDias(n)}>{x}</button>)}</div>
}
export function Buscar({ valor, onCambio, txt }) {
  return <label className="buscador"><span className="oculto">{txt}</span><input type="search" value={valor} onChange={(e) => onCambio(e.target.value)} placeholder={txt} /></label>
}

const SITUACION = { disponible: tx('Disponible'), apagado: tx('Ocupado'), suspendido: tx('Suspendido'), revision: tx('Por aprobar') }
export const situacion = (s) => (s.alta === 'en_revision' ? 'revision' : !s.verificado ? 'suspendido' : s.activo ? 'disponible' : 'apagado')
export function Situacion({ s }) { const k = situacion(s); return <span className={`estado adm-${k}`}>{SITUACION[k]}</span> }

export function valorPromo(p) {
  if (p.descuento_tipo === 'porcentaje') return `${p.valor} %`
  if (p.descuento_tipo === 'saldo') return tx('Saldo {0}', dinero(p.saldo))
  return p.descuento_tipo === 'monto' ? `−${dinero(p.valor)}` : `A ${dinero(p.valor)}`
}

// Interruptor con texto: se entiende sin depender del color
export function Interruptor({ on, si, no, nombre, onCambio, disabled }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={nombre} disabled={disabled} className={`adm-sw ${on ? 'on' : ''}`} onClick={onCambio}><i aria-hidden="true" /><span>{on ? si : no}</span></button>
}

// Confirmación con motivo, para lo que afecta a otra persona
export function Motivo({ titulo, texto, boton, onListo, onCerrar }) {
  const [m, setM] = useState('')
  const [ocupado, setOcupado] = useState(false)
  return (
    <Modal titulo={titulo} onCerrar={onCerrar} ancho={460}>
      <p>{texto}</p>
      <form className="adm-form" onSubmit={async (e) => { e.preventDefault(); setOcupado(true); await onListo(m.trim()); setOcupado(false) }}>
        <label>{tx('Motivo')}<textarea required minLength={5} maxLength={300} rows={3} value={m} onChange={(e) => setM(e.target.value)} autoFocus /></label>
        <div className="acciones"><button className="boton primario" disabled={ocupado}>{boton}</button><button type="button" className="boton" onClick={onCerrar}>{tx('Volver')}</button></div>
      </form>
    </Modal>
  )
}

// Archivo guardado como data URL: la foto se muestra; el PDF se abre en otra pestaña
export function verArchivo(archivo) {
  if (archivo.startsWith('data:image/jpeg;')) return { img: archivo }
  const bytes = Uint8Array.from(atob(archivo.split(',')[1]), (c) => c.charCodeAt(0))
  return { pdf: URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' })) }
}

export async function accion(ctx, nombre, id, datos, ok) {
  const { error } = await ctx.api.rpc('admin_accion', { p_accion: nombre, p_id: String(id), p_datos: datos ?? {} })
  ctx.setAviso(error ? (error.code === 'P0001' ? error.message : tx('No se pudo guardar. Intenta otra vez.')) : ok)
  if (!error) entregarAvisos(ctx.api)   // la dueña recibe su aviso al momento, sin tener que abrir su panel
  return !error
}
