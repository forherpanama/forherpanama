// La dueña entrega aquí los documentos que For Her revisa antes de activar su cuenta (For Her Pro y panel del salón).
import { useCallback, useEffect, useState } from 'react'
import { avisarEquipo } from './alta/Alta.jsx'
import { conCertificado, DOCUMENTOS, documentosDe, leerArchivo, porEntregar } from './documentos.js'
import { tx } from './idiomaPro.js'
import { EstadoDocumento } from './EstadoDocumento.jsx'

const CAMBIO = 'fh-documentos'   // avisa a la franja del panel cuando se entrega uno
export function useDocumentos(api, salon) {
  const [filas, setFilas] = useState(null)
  const [error, setError] = useState(false)
  const cargar = useCallback(async () => {
    const r = await api.from('documentos_negocio').select('tipo, estado, nota, subido_en').eq('salon_id', salon.id)
    setError(!!r.error); if (!r.error) setFilas(r.data)
    return r.data ?? null
  }, [api, salon.id])
  useEffect(() => { cargar(); window.addEventListener(CAMBIO, cargar); return () => window.removeEventListener(CAMBIO, cargar) }, [cargar])
  return { filas, error, cargar, faltan: filas ? porEntregar(salon.tipo, filas) : [] }
}

const ESTADO = { en_revision: tx('En revisión'), aprobado: tx('Aprobado'), rechazado: tx('Falta corregir') }

// Un certificado por servicio, con el mismo estado y botón que los documentos.
export function CertificadosPro({ api, salon, d, cargar, setAviso, nombreServ }) {
  const [ocupado, setOcupado] = useState('')
  const [mal, setMal] = useState({})
  async function subir(clave, archivo) {
    if (!archivo) return
    setMal({}); setOcupado(clave)
    try {
      const datos = await leerArchivo(archivo), falla = tx('No se pudo subir. Revisa tu conexión e intenta otra vez.')
      if (d.certificados.some((c) => c.servicio_clave === clave)) { const { error } = await api.from('certificados').delete().eq('salon_id', salon.id).eq('servicio_clave', clave); if (error) throw new Error(falla) }
      const { error } = await api.from('certificados').insert({ salon_id: salon.id, servicio_clave: clave, nombre: archivo.name.slice(0, 120), archivo: datos })
      if (error) { await cargar(); throw new Error(falla) }
      avisarEquipo(api, salon.id, 'certificado')
      setAviso(tx('{0}: certificado enviado a For Her', nombreServ(clave))); await cargar()
    } catch (e) { setMal({ [clave]: e.message }) }
    setOcupado('')
  }
  return <div className="docs">
    <p className="nota">{salon.alta === 'en_revision' ? tx('Con uno aprobado ya podemos activar tu cuenta. Cada servicio aparece en la app cuando aprobamos el suyo.') : tx('Cada servicio aparece en la app cuando aprobamos su certificado.')}</p>
    <ul>{d.servicios.map((s) => {
      const clave = s.servicio_clave, nombre = nombreServ(clave), tiene = conCertificado(d.certificados, clave, d.servicios), estado = (s.revision ?? 'aprobado') === 'en_revision' && !tiene ? null : s.revision ?? 'aprobado'
      return <li key={clave}>
        <div><b>{nombre}</b><small>{estado ? <><EstadoDocumento estado={estado}>{ESTADO[estado]}</EstadoDocumento>{s.revision_nota && ` ${s.revision_nota}`}</> : tx('Falta su certificado')}</small>
          {mal[clave] && <small className="error" role="alert">{mal[clave]}</small>}</div>
        {estado !== 'aprobado' && <label className="boton doc-subir" aria-disabled={!!ocupado}>{ocupado === clave ? tx('Subiendo…') : estado ? tx('Cambiar') : tx('Subir')}
          <input type="file" accept="image/*,application/pdf" disabled={!!ocupado} aria-label={tx('Subir foto o PDF: {0}', nombre)} onChange={(e) => { const a = e.target.files[0]; e.target.value = ''; subir(clave, a) }} /></label>}
      </li> })}</ul>
    {!d.servicios.length && <p className="nota">{tx('Agrega tus servicios y aquí subes el certificado de cada uno.')}</p>}
  </div>
}

export function Documentos({ api, salon, setAviso }) {
  const { filas, error, cargar } = useDocumentos(api, salon)
  const [ocupado, setOcupado] = useState('')
  const [mal, setMal] = useState({})
  if (salon.es_demo) return null
  if (!filas) return error ? <p className="nota">{tx('No se pudieron cargar tus documentos.')} <button type="button" className="boton texto" onClick={cargar}>{tx('Intentar otra vez')}</button></p> : <p className="nota" role="status">{tx('Cargando…')}</p>

  async function subir(tipo, archivo) {
    if (!archivo) return
    setMal({}); setOcupado(tipo)
    try {
      const datos = await leerArchivo(archivo)
      const { error: e } = await api.rpc('entregar_documento', { p_salon: salon.id, p_tipo: tipo, p_archivo: datos })
      if (e) throw new Error(['P0001', 'DEMO'].includes(e.code) ? e.message : tx('No se pudo subir. Revisa tu conexión e intenta otra vez.'))
      const nuevas = await cargar(); window.dispatchEvent(new Event(CAMBIO))
      const listo = nuevas && !porEntregar(salon.tipo, nuevas).length
      if (listo) avisarEquipo(api, salon.id, 'documentos')   // un solo correo al equipo, cuando ya puede revisarlos todos
      setAviso(listo ? tx('Recibimos tus documentos. Te avisamos al revisarlos.') : tx('{0}: recibido', DOCUMENTOS[tipo]))
    } catch (e) { setMal({ [tipo]: e.message }) }
    setOcupado('')
  }

  return <div className="docs">
    <p className="nota">{!porEntregar(salon.tipo, filas).length ? tx('Ya entregaste los documentos obligatorios.') : salon.alta === 'en_revision' ? tx('For Her revisa estos documentos y después activa tu cuenta.') : salon.verificado !== false && tx('Tu cuenta sigue activa. Entrega estos documentos para completar tu verificación.')} {tx('Solo los ve el equipo de For Her.')}</p>
    <ul>{documentosDe(salon.tipo).map(([tipo, obligatorio]) => {
      const d = filas.find((x) => x.tipo === tipo)
      return <li key={tipo}>
        <div><b>{DOCUMENTOS[tipo]}</b><small>{d ? <><EstadoDocumento estado={d.estado}>{ESTADO[d.estado]}</EstadoDocumento>{d.nota && ` ${d.nota}`}</> : tipo === 'ruc_aviso' ? tx('O la constancia de que está en trámite') : obligatorio ? tx('Obligatorio') : tx('Si lo tienes')}</small>
          {mal[tipo] && <small className="error" role="alert">{mal[tipo]}</small>}</div>
        {d?.estado !== 'aprobado' && <label className={`boton doc-subir ${!d && obligatorio ? 'primario' : ''}`} aria-disabled={!!ocupado}>{ocupado === tipo ? tx('Subiendo…') : d ? tx('Cambiar') : tx('Subir')}
          <input type="file" accept="image/*,application/pdf" disabled={!!ocupado} aria-label={tx('Subir foto o PDF: {0}', DOCUMENTOS[tipo])} onChange={(e) => { const a = e.target.files[0]; e.target.value = ''; subir(tipo, a) }} /></label>}
      </li> })}</ul>
  </div>
}
