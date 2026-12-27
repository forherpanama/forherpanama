// Documentos de un negocio: administración los abre, los aprueba o los devuelve con una explicación.
import { useState } from 'react'
import { entregarAvisos } from '../avisosCliente.js'
import { DOCUMENTOS, documentosDe } from '../documentos.js'
import { EstadoDocumento } from '../EstadoDocumento.jsx'
import { fecha, verArchivo } from './comun.jsx'

const ESTADO = { en_revision: 'En revisión', aprobado: 'Aprobado', rechazado: 'Rechazado', sin_entregar: 'Sin entregar' }

export function DocumentosNegocio({ api, setAviso, negocio, alCambiar }) {
  return <ul className="adm-docs">{documentosDe(negocio.tipo).map(([tipo, obligatorio]) => {
    const d = negocio.documentos.find((x) => x.tipo === tipo)
    return d || obligatorio ? <Documento key={`${tipo}-${d?.subido_en}-${d?.estado}`} {...{ api, setAviso, negocio, tipo, d, alCambiar }} /> : null
  })}</ul>
}

function Documento({ api, setAviso, negocio, tipo, d, alCambiar }) {
  const [ver, setVer] = useState(null)
  const [devolver, setDevolver] = useState(false)
  const [nota, setNota] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const estado = d?.estado ?? 'sin_entregar'
  const porRevisar = d?.estado === 'en_revision'
  async function abrir() {
    setOcupado(true)
    const { data, error } = await api.rpc('admin_documento', { p_salon: negocio.id, p_tipo: tipo })
    setOcupado(false)
    if (error) { setAviso(error.code === 'P0001' ? error.message : 'No se pudo abrir el documento'); return }
    setVer({ ...verArchivo(data.archivo), subido: data.subido_en })
  }
  async function decidir(aprobar) {
    setOcupado(true)
    const { error } = await api.rpc('revisar_documento', { p_salon: negocio.id, p_tipo: tipo, p_subido: ver.subido, p_aprobar: aprobar, p_nota: nota })
    setOcupado(false)
    if (error) { setAviso(error.code === 'P0001' ? error.message : 'No se pudo guardar. Intenta otra vez.'); if (error.code === 'P0001') { setVer(null); alCambiar() } return }
    setAviso(aprobar ? 'Documento aprobado' : 'Devuelto: verá tu explicación'); if (!aprobar) entregarAvisos(api); alCambiar()
  }
  return <li>
    <div className="adm-doc"><span><b>{DOCUMENTOS[tipo]}</b>{d && <small>{fecha(porRevisar ? d.subido_en : d.revisado_en)}{d.nota && ` · ${d.nota}`}</small>}</span>
      <EstadoDocumento estado={estado}>{ESTADO[estado]}</EstadoDocumento>
      {d?.con_copia && !ver && <button className="boton" disabled={ocupado} onClick={abrir}>{porRevisar ? 'Revisar' : 'Ver'}</button>}</div>
    {ver && <div className="admin-ficha">
      {ver.img ? <img src={ver.img} alt={`${DOCUMENTOS[tipo]} de ${negocio.nombre}`} /> : <a className="boton" href={ver.pdf} target="_blank" rel="noreferrer">Abrir el PDF en otra pestaña</a>}
      {!porRevisar ? <button className="boton texto" onClick={() => setVer(null)}>Cerrar</button>
        : devolver ? <form onSubmit={(e) => { e.preventDefault(); decidir(false) }}>
          <label>¿Qué falta o qué debe corregir?<textarea required maxLength={300} rows={3} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="La foto no se lee. Sube una más nítida." /></label>
          <div className="acciones"><button className="boton primario" disabled={ocupado}>Devolver y avisar</button><button type="button" className="boton texto" onClick={() => setDevolver(false)}>Cancelar</button></div></form>
          : <div className="acciones"><button className="boton primario" disabled={ocupado} onClick={() => decidir(true)}>Aprobar</button><button className="boton" disabled={ocupado} onClick={() => setDevolver(true)}>Devolver</button></div>}
    </div>}
  </li>
}
