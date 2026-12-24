// Citas de todo For Her. Sin nombre ni dirección de la clienta: para operar basta con el negocio, el servicio y los pasos.
import { useEffect, useState } from 'react'
import { ESTADOS, Estado, MOTIVOS_RECHAZO, Modal, dinero, nombreServ } from '../salon/comun.jsx'
import { Buscar, Cabecera, Cargando, METODOS, Periodo, cuando, useDatos } from './comun.jsx'

const QUIEN = { clienta: 'la clienta', negocio: 'el negocio', estilista: 'la estilista', sistema: 'el sistema' }
const MOTIVOS = { imprevisto: 'tuvo un imprevisto', no_llego: 'no llegaba a tiempo', agenda: 'error en su agenda' }

export function Citas({ api, detalle }) {
  const [dias, setDias] = useState(30)
  const [estado, setEstado] = useState(detalle && ESTADOS[detalle] ? detalle : '')
  const [texto, setTexto] = useState('')
  const [b, setB] = useState('')
  useEffect(() => { if (detalle && ESTADOS[detalle]) setEstado(detalle) }, [detalle])
  useEffect(() => { const id = setTimeout(() => setB(texto), 350); return () => clearTimeout(id) }, [texto])
  return (
    <section className="vista">
      <Cabecera titulo="Citas" nota="Por privacidad, no muestra el nombre ni la dirección de la clienta."><Periodo dias={dias} setDias={setDias} /></Cabecera>
      <div className="herramientas izquierda"><Buscar valor={texto} onCambio={setTexto} txt="Negocio o número de cita" />
        <label className="adm-filtro">Estado <select value={estado} onChange={(e) => setEstado(e.target.value)}><option value="">Todos</option>{Object.entries(ESTADOS).map(([k, x]) => <option key={k} value={k}>{x}</option>)}</select></label></div>
      <TablaCitas api={api} args={{ p_dias: dias, p_estado: estado, p_buscar: b }} />
    </section>
  )
}

export function TablaCitas({ api, args, sinNegocio }) {
  const [citas, cargar, error] = useDatos(api, 'admin_citas', args, 30000)
  const [abierta, setAbierta] = useState(null)
  if (!citas) return <Cargando error={error} reintentar={cargar} />
  if (!citas.length) return <div className="tarjeta vacio"><p>No hay citas con estos filtros.</p></div>
  const c = citas.find((x) => x.id === abierta)
  return <>
    <div className="tarjeta adm-tabla"><table className="tabla"><thead><tr><th>Cita</th>{!sinNegocio && <th>Negocio</th>}<th>Servicios</th><th>Estado</th><th className="num">Total</th><th>Cobro</th></tr></thead><tbody>
      {citas.map((x) => <tr key={x.id} className="clic" onClick={() => setAbierta(x.id)}>
        <td><button className="enlace" aria-label={`Ver la cita ${x.id}`}>n.º {x.id}</button><small>{cuando(x.inicio)}</small></td>
        {!sinNegocio && <td>{x.negocio}<small>{x.modalidad === 'domicilio' ? 'A domicilio' : 'En salón'}</small></td>}
        <td>{x.servicios.map(nombreServ).join(' + ')}</td>
        <td><Estado e={x.estado} />{x.vencida && <small>Sin respuesta</small>}{x.estado === 'rechazada' && x.motivo_cancelacion && <small>{MOTIVOS_RECHAZO[x.motivo_cancelacion]}</small>}</td>
        <td className="num">{dinero(x.precio_centavos)}</td><td>{x.pagada ? METODOS[x.metodo_pago] : x.estado === 'completada' ? 'Sin registrar' : '—'}</td></tr>)}
    </tbody></table></div>
    {citas.length === 200 && <p className="nota">Se muestran las 200 más recientes. Usa los filtros para acotar.</p>}
    {c && <Modal titulo={`Cita n.º ${c.id}`} onCerrar={() => setAbierta(null)}>
      <Estado e={c.estado} />
      <table className="tabla datos"><tbody>
        <tr><th>Negocio</th><td><a className="enlace" href={`#negocio/${c.salon_id}`}>{c.negocio}</a>{c.estilista && ` · ${c.estilista}`}</td></tr>
        <tr><th>Cuándo</th><td>{cuando(c.inicio)}</td></tr>
        <tr><th>Servicios</th><td>{c.servicios.map(nombreServ).join(' + ')} · {c.modalidad === 'domicilio' ? 'a domicilio' : 'en salón'}</td></tr>
        <tr><th>Origen</th><td>{c.origen === 'manual' ? 'La agregó el negocio' : 'App de clientas'} · {cuando(c.creada)}</td></tr>
        {c.descuento_centavos > 0 && <tr><th>Descuento</th><td>−{dinero(c.descuento_centavos)}{c.codigo_promocion ? ` · ${c.codigo_promocion}` : ''}</td></tr>}
        <tr><th>Total</th><td>{dinero(c.precio_centavos)} · {c.pagada ? `pagada con ${METODOS[c.metodo_pago]}${c.pagada_en ? `, ${cuando(c.pagada_en)}` : ''}` : 'sin cobrar'}</td></tr>
        {c.estado === 'rechazada' && <tr><th>Motivo del rechazo</th><td>{MOTIVOS_RECHAZO[c.motivo_cancelacion] ?? 'Sin registrar'}</td></tr>}
        {c.cancelada_por && <tr><th>Cancelada por</th><td>{QUIEN[c.cancelada_por]}{c.motivo_cancelacion ? `: ${MOTIVOS[c.motivo_cancelacion]}` : ''}</td></tr>}
      </tbody></table>
      <h3>Recorrido</h3>
      {c.pasos.length ? <ol className="adm-pasos">{c.pasos.map((p, i) => <li key={i}><b>{ESTADOS[p.estado]}{p.pagada ? ' y pagada' : ''}</b><span>{cuando(p.en)} · {QUIEN[p.quien]}</span></li>)}</ol> : <p className="nota">Esta cita es anterior al registro de pasos.</p>}
    </Modal>}
  </>
}
