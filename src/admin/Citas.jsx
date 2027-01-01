// Citas de todo For Her. Sin nombre ni dirección de la clienta: para operar basta con el negocio, el servicio y los pasos.
import { useEffect, useState } from 'react'
import { ESTADOS, Estado, VENCIDAS, MOTIVOS_RECHAZO, Modal, dinero, nombreServ } from '../salon/comun.jsx'
import { Buscar, Cabecera, Cargando, METODOS, Periodo, cuando, useDatos } from './comun.jsx'
import { tx } from '../idiomaPro.js'

const QUIEN = { clienta: tx('la clienta'), negocio: tx('el negocio'), estilista: tx('la estilista'), sistema: tx('el sistema') }
const MOTIVOS = { imprevisto: tx('tuvo un imprevisto'), no_llego: tx('no llegaba a tiempo'), agenda: tx('error en su agenda') }

export function Citas({ api, detalle }) {
  const [dias, setDias] = useState(30)
  const [estado, setEstado] = useState(detalle && ESTADOS[detalle] ? detalle : '')
  const [texto, setTexto] = useState('')
  const [b, setB] = useState('')
  useEffect(() => { if (detalle && ESTADOS[detalle]) setEstado(detalle) }, [detalle])
  useEffect(() => { const id = setTimeout(() => setB(texto), 350); return () => clearTimeout(id) }, [texto])
  return (
    <section className="vista">
      <Cabecera titulo={tx('Citas')} nota={tx('Por privacidad, no muestra el nombre ni la dirección de la clienta.')}><Periodo dias={dias} setDias={setDias} /></Cabecera>
      <div className="herramientas izquierda"><Buscar valor={texto} onCambio={setTexto} txt={tx('Negocio o número de cita')} />
        <label className="adm-filtro">{tx('Estado ')}<select value={estado} onChange={(e) => setEstado(e.target.value)}><option value="">{tx('Todos')}</option>{Object.entries(ESTADOS).map(([k, x]) => <option key={k} value={k}>{x}</option>)}</select></label></div>
      <TablaCitas api={api} args={{ p_dias: dias, p_estado: estado, p_buscar: b }} />
    </section>
  )
}

export function TablaCitas({ api, args, sinNegocio }) {
  const [citas, cargar, error] = useDatos(api, 'admin_citas', args, 30000)
  const [abierta, setAbierta] = useState(null)
  if (!citas) return <Cargando error={error} reintentar={cargar} />
  if (!citas.length) return <div className="tarjeta vacio"><p>{tx('No hay citas con estos filtros.')}</p></div>
  const c = citas.find((x) => x.id === abierta)
  return <>
    <div className="tarjeta adm-tabla"><table className="tabla"><thead><tr><th>{tx('Cita')}</th>{!sinNegocio && <th>{tx('Negocio')}</th>}<th>{tx('Servicios')}</th><th>{tx('Estado')}</th><th className="num">{tx('Total')}</th><th>{tx('Cobro')}</th></tr></thead><tbody>
      {citas.map((x) => <tr key={x.id} className="clic" onClick={() => setAbierta(x.id)}>
        <td><button className="enlace" aria-label={tx('Ver la cita {0}', x.id)}>n.º {x.id}</button><small>{cuando(x.inicio)}</small></td>
        {!sinNegocio && <td>{x.negocio}<small>{x.modalidad === 'domicilio' ? tx('A domicilio') : tx('En salón')}</small></td>}
        <td>{x.servicios.map(nombreServ).join(' + ')}</td>
        <td><Estado e={x.estado} />{(x.vencida || x.cancelada_por === 'sistema') && <small>{VENCIDAS[x.vencida ? 'sin_respuesta' : x.motivo_cancelacion]}</small>}{x.estado === 'rechazada' && x.motivo_cancelacion && <small>{MOTIVOS_RECHAZO[x.motivo_cancelacion]}</small>}</td>
        <td className="num">{dinero(x.precio_centavos)}</td><td>{x.pagada ? METODOS[x.metodo_pago] : x.estado === 'completada' ? tx('Sin registrar') : '—'}</td></tr>)}
    </tbody></table></div>
    {citas.length === 200 && <p className="nota">{tx('Se muestran las 200 más recientes. Usa los filtros para acotar.')}</p>}
    {c && <Modal titulo={tx('Cita n.º {0}', c.id)} onCerrar={() => setAbierta(null)}>
      <Estado e={c.estado} />
      <table className="tabla datos"><tbody>
        <tr><th>{tx('Negocio')}</th><td><a className="enlace" href={`#negocio/${c.salon_id}`}>{c.negocio}</a>{c.estilista && ` · ${c.estilista}`}</td></tr>
        <tr><th>{tx('Cuándo')}</th><td>{cuando(c.inicio)}</td></tr>
        <tr><th>{tx('Servicios')}</th><td>{c.servicios.map(nombreServ).join(' + ')} · {c.modalidad === 'domicilio' ? tx('a domicilio') : tx('en salón')}</td></tr>
        <tr><th>{tx('Origen')}</th><td>{c.origen === 'manual' ? tx('La agregó el negocio') : tx('App de clientas')} · {cuando(c.creada)}</td></tr>
        {c.descuento_centavos > 0 && <tr><th>{tx('Descuento')}</th><td>−{dinero(c.descuento_centavos)}{c.codigo_promocion ? ` · ${c.codigo_promocion}` : ''}</td></tr>}
        <tr><th>{tx('Total')}</th><td>{dinero(c.precio_centavos)} · {c.pagada ? tx('pagada con {0}{1}', METODOS[c.metodo_pago], c.pagada_en ? `, ${cuando(c.pagada_en)}` : '') : tx('sin cobrar')}</td></tr>
        {c.estado === 'rechazada' && <tr><th>{tx('Motivo del rechazo')}</th><td>{MOTIVOS_RECHAZO[c.motivo_cancelacion] ?? tx('Sin registrar')}</td></tr>}
        {c.cancelada_por && <tr><th>{tx('Cancelada por')}</th><td>{QUIEN[c.cancelada_por]}{c.motivo_cancelacion ? `: ${MOTIVOS[c.motivo_cancelacion]}` : ''}</td></tr>}
      </tbody></table>
      <h3>{tx('Recorrido')}</h3>
      {c.pasos.length ? <ol className="adm-pasos">{c.pasos.map((p, i) => <li key={i}><b>{ESTADOS[p.estado]}{p.pagada ? tx(' y pagada') : ''}</b><span>{cuando(p.en)} · {QUIEN[p.quien]}</span></li>)}</ol> : <p className="nota">{tx('Esta cita es anterior al registro de pasos.')}</p>}
    </Modal>}
  </>
}
