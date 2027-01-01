// Documentos y certificados de un negocio: administración los abre, los aprueba o los devuelve con una explicación.
import { useState } from 'react'
import { entregarAvisos } from '../avisosCliente.js'
import { nombreServ } from '../salon/comun.jsx'
import { conCertificado, DOCUMENTOS, documentosDe } from '../documentos.js'
import { EstadoDocumento } from '../EstadoDocumento.jsx'
import { fecha, verArchivo } from './comun.jsx'
import { tx } from '../idiomaPro.js'

const ESTADO = { en_revision: tx('En revisión'), aprobado: tx('Aprobado'), rechazado: tx('Rechazado'), sin_entregar: tx('Sin entregar') }

export function DocumentosNegocio({ api, setAviso, negocio, alCambiar }) {
  return <ul className="adm-docs">{documentosDe(negocio.tipo).map(([tipo, obligatorio]) => {
    const d = negocio.documentos.find((x) => x.tipo === tipo)
    if (!d && !obligatorio) return null
    const porRevisar = d?.estado === 'en_revision'
    return <Fila key={`${tipo}-${d?.subido_en}-${d?.estado}`} {...{ api, setAviso, alCambiar }} titulo={DOCUMENTOS[tipo]} de={negocio.nombre} estado={d?.estado ?? 'sin_entregar'} conCopia={d?.con_copia}
      detalle={d && `${fecha(porRevisar ? d.subido_en : d.revisado_en)}${d.nota ? ` · ${d.nota}` : ''}`}
      abrir={async () => { const { data, error } = await api.rpc('admin_documento', { p_salon: negocio.id, p_tipo: tipo }); return { archivo: data?.archivo, marca: data?.subido_en, error } }}
      decidir={(aprobar, nota, marca) => api.rpc('revisar_documento', { p_salon: negocio.id, p_tipo: tipo, p_subido: marca, p_aprobar: aprobar, p_nota: nota })} />
  })}</ul>
}

// Certificados de una profesional: uno por servicio. Los que no ha subido van juntos en una línea.
export function CertificadosNegocio({ api, setAviso, negocio, servicios, alCambiar }) {
  const propios = servicios.filter((s) => s.certificado && s.revision === 'en_revision').map((s) => ({ servicio_clave: s.clave })), espera = servicios.filter((s) => s.revision === 'en_revision' && !s.certificado)
  const cubiertos = espera.filter((s) => conCertificado(propios, s.clave)), sin = espera.filter((s) => !cubiertos.includes(s)), con = servicios.filter((s) => !espera.includes(s))
  return <>
    {con.length > 0 && <ul className="adm-docs">{con.map((s) => <Fila key={`${s.clave}-${s.revision}-${s.certificado}`} {...{ api, setAviso, alCambiar }} titulo={nombreServ(s.clave)} de={negocio.nombre} estado={s.revision} conCopia={s.certificado} detalle={s.nota}
      abrir={async () => { const { data, error } = await api.from('certificados').select('archivo').eq('salon_id', negocio.id).eq('servicio_clave', s.clave).maybeSingle(); return { archivo: data?.archivo, error } }}
      decidir={(aprobar, nota) => api.rpc('revisar_servicio', { p_salon: negocio.id, p_servicio: s.clave, p_aprobar: aprobar, p_nota: nota })} />)}</ul>}
    {cubiertos.length > 0 && <p className="nota"><b>{tx('Se aprueban con el mismo certificado: ')}</b>{cubiertos.map((s) => nombreServ(s.clave)).join(', ')}</p>}
    {sin.length > 0 && <p className="nota"><b>{tx('Sin certificado todavía: ')}</b>{sin.map((s) => nombreServ(s.clave)).join(', ')}{tx('. La profesional lo sube en For Her Pro, en Verificación y certificados.')}</p>}
  </>
}

function Fila({ api, setAviso, titulo, de, estado, detalle, conCopia, abrir, decidir, alCambiar }) {
  const [ver, setVer] = useState(null)
  const [devolver, setDevolver] = useState(false)
  const [nota, setNota] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const porRevisar = estado === 'en_revision'
  async function mostrar() {
    setOcupado(true)
    const { archivo, marca, error } = await abrir()
    setOcupado(false)
    if (!archivo) { setAviso(error?.code === 'P0001' ? error.message : tx('No se pudo abrir el documento')); return }
    setVer({ ...verArchivo(archivo), marca })
  }
  async function resolver(aprobar) {
    setOcupado(true)
    const { error } = await decidir(aprobar, nota, ver.marca)
    setOcupado(false)
    if (error) { setAviso(error.code === 'P0001' ? error.message : tx('No se pudo guardar. Intenta otra vez.')); if (error.code === 'P0001') { setVer(null); alCambiar() } return }
    setAviso(aprobar ? tx('{0}: aprobado', titulo) : tx('Devuelto: verá tu explicación')); entregarAvisos(api); alCambiar()
  }
  return <li>
    <div className="adm-doc"><span><b>{titulo}</b>{detalle && <small>{detalle}</small>}</span>
      <EstadoDocumento estado={estado}>{ESTADO[estado]}</EstadoDocumento>
      {conCopia && !ver && <button className="boton" disabled={ocupado} onClick={mostrar}>{porRevisar ? tx('Revisar') : tx('Ver')}</button>}</div>
    {ver && <div className="admin-ficha">
      {ver.img ? <img src={ver.img} alt={tx('{0} de {1}', titulo, de)} /> : <a className="boton" href={ver.pdf} target="_blank" rel="noreferrer">{tx('Abrir el PDF en otra pestaña')}</a>}
      {!porRevisar ? <button className="boton texto" onClick={() => setVer(null)}>{tx('Cerrar')}</button>
        : devolver ? <form onSubmit={(e) => { e.preventDefault(); resolver(false) }}>
          <label>{tx('¿Qué falta o qué debe corregir?')}<textarea required maxLength={300} rows={3} value={nota} onChange={(e) => setNota(e.target.value)} placeholder={tx('La foto no se lee. Sube una más nítida.')} /></label>
          <div className="acciones"><button className="boton primario" disabled={ocupado}>{tx('Devolver y avisar')}</button><button type="button" className="boton texto" onClick={() => setDevolver(false)}>{tx('Cancelar')}</button></div></form>
          : <div className="acciones"><button className="boton primario" disabled={ocupado} onClick={() => resolver(true)}>{tx('Aprobar')}</button><button className="boton" disabled={ocupado} onClick={() => setDevolver(true)}>{tx('Devolver')}</button></div>}
    </div>}
  </li>
}
