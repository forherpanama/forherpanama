// Negocios nuevos: For Her revisa sus documentos y activa la cuenta. Abajo, las cuentas activas que todavía deben documentos.
import { useState } from 'react'
import { dinero, nombreServ } from '../salon/comun.jsx'
import { Cabecera, Cargando, accion, fecha } from './comun.jsx'
import { CertificadosNegocio, DocumentosNegocio } from './Documentos.jsx'

export function Altas(ctx) {
  const { api, setAviso, altas: [d, cargar, error], documentos: [docs, cargarDocs, errorDocs] } = ctx
  const activas = (docs ?? []).filter((x) => x.alta !== 'en_revision')
  const [ocupado, setOcupado] = useState(0)
  async function aprobar(s) {
    setOcupado(s.id)
    if (await accion(ctx, 'reactivar_negocio', s.id, {}, `${s.nombre} ya está activa y aparece en la app`)) { await cargar(); cargarDocs(); ctx.inicio[1]() }
    setOcupado(0)
  }
  return <section className="vista"><Cabecera titulo="Negocios por aprobar" nota="Revisa los documentos y activa la cuenta. Una profesional también necesita al menos un certificado aprobado." />
    {!d || !docs ? <Cargando error={error || errorDocs} reintentar={() => { cargar(); cargarDocs() }} /> : !d.length ? <div className="tarjeta vacio"><p>No hay negocios esperando.</p></div>
      : d.map((s) => { const doc = docs.find((x) => x.id === s.id), sinCert = s.tipo !== 'salon' && !s.servicios.some((x) => x.revision === 'aprobado'), listo = doc && !doc.faltan.length && !sinCert; return (
        <article key={s.id} className="tarjeta">
          <h2>{s.nombre}</h2>
          <table className="tabla datos"><tbody>
            <tr><th>Tipo</th><td>{s.tipo === 'salon' ? 'Salón' : 'Profesional independiente'} · registrado el {fecha(s.created_at)}</td></tr>
            <tr><th>Cuenta</th><td>{s.duena} · <a className="enlace" href={`mailto:${s.correo}`}>{s.correo}</a></td></tr>
            <tr><th>Teléfono</th><td>{s.telefono || '—'}</td></tr>
            <tr><th>Dónde</th><td>{[s.direccion, s.zona_texto].filter(Boolean).join(', ')} · <a className="enlace" href={`https://www.google.com/maps?q=${s.lat},${s.lng}`} target="_blank" rel="noreferrer">Ver en el mapa</a>{s.ofrece_domicilio && ` · a domicilio hasta ${Number(s.radio_km)} km`}</td></tr>
            <tr><th>Servicios</th><td>{s.servicios.map((x) => `${nombreServ(x.clave)} ${dinero(x.precio)}`).join(' · ') || 'Ninguno todavía'}</td></tr>
            <tr><th>Contrato</th><td>{s.contrato ? 'Aceptado' : 'Sin aceptar'}</td></tr>
          </tbody></table>
          {doc && <><h3>Documentos</h3><DocumentosNegocio {...{ api, setAviso }} negocio={doc} alCambiar={cargarDocs} /></>}
          {s.tipo !== 'salon' && <><h3>Certificados</h3><CertificadosNegocio {...{ api, setAviso }} negocio={s} servicios={s.servicios} alCambiar={() => { cargar(); ctx.inicio[1]() }} /></>}
          <div className="acciones"><button className="boton primario" disabled={!listo || ocupado === s.id} onClick={() => aprobar(s)}>Activar cuenta</button>
            {!listo && <span className="nota">{doc?.faltan.length ? 'Faltan documentos por aprobar.' : 'Falta aprobar al menos un certificado.'}</span>}</div>
        </article>) })}
    {d && activas.length > 0 && <><h2>Cuentas activas con documentos pendientes</h2>{activas.map((x) => <article key={x.id} className="tarjeta"><h2><a className="enlace" href={`#negocio/${x.id}`}>{x.nombre}</a></h2><DocumentosNegocio {...{ api, setAviso }} negocio={x} alCambiar={cargarDocs} /></article>)}</>}
  </section>
}
