// Negocios nuevos: For Her los revisa antes de que aparezcan en la app.
import { useState } from 'react'
import { dinero, nombreServ } from '../salon/comun.jsx'
import { Cabecera, Cargando, accion, fecha } from './comun.jsx'

export function Altas(ctx) {
  const { altas: [d, cargar, error] } = ctx
  const [ocupado, setOcupado] = useState(0)
  async function aprobar(s) {
    setOcupado(s.id)
    if (await accion(ctx, 'reactivar_negocio', s.id, {}, `${s.nombre} ya aparece en la app`)) { await cargar(); ctx.inicio[1]() }
    setOcupado(0)
  }
  return <section className="vista"><Cabecera titulo="Negocios por aprobar" nota="Un salón aparece en la app cuando lo apruebas aquí. Una profesional independiente, cuando apruebas su primer certificado." />
    {!d ? <Cargando error={error} reintentar={cargar} /> : !d.length ? <div className="tarjeta vacio"><p>No hay negocios esperando.</p></div>
      : d.map((s) => { const con = s.servicios.filter((x) => x.certificado).length; return (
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
          {s.tipo === 'salon' ? <div className="acciones"><button className="boton primario" disabled={ocupado === s.id} onClick={() => aprobar(s)}>Aprobar y publicar</button></div>
            : con ? <a className="boton primario" href="#certificados">Revisar {con === 1 ? 'su certificado' : `sus ${con} certificados`}</a> : <p className="nota">Falta que suba su primer certificado.</p>}
        </article>) })}
  </section>
}
