// Eventos pedidos por clientas y cómo responde cada negocio. Sin nombre, contacto ni dirección de la clienta.
import { useState } from 'react'
import { Kpi, dinero, nombreServ, hoyISO } from '../salon/comun.jsx'
import { ESTADO_EVENTO } from '../salon/Cotizador.jsx'
import { fechaEvento, horaEvento } from '../Eventos.jsx'
import { textoEventos } from '../eventosTexto.js'
import { Cabecera, Cargando, useDatos } from './comun.jsx'
import { LANG, tx } from '../idiomaPro.js'

const e = textoEventos(LANG)
const ESTADO = { abierta: tx('Recibiendo cotizaciones'), elegida: tx('Confirmado'), cancelada: tx('Cancelado') }
export function Eventos({ api }) {
  const [estado, setEstado] = useState('')
  const [xs, cargar, error] = useDatos(api, 'admin_eventos', { p_estado: '' }, 30000)
  if (!xs) return <section className="vista"><Cabecera titulo={tx('Eventos')} /><Cargando error={error} reintentar={cargar} /></section>
  const vivos = xs.filter((x) => x.fecha >= hoyISO() && x.estado !== 'cancelada')
  const pedidas = xs.flatMap((x) => x.negocios), cotizadas = pedidas.filter((n) => n.cotizada_en)
  const monto = xs.flatMap((x) => x.negocios.filter((n) => ['confirmada', 'realizada'].includes(n.estado))).reduce((n, x) => n + x.total_centavos, 0)
  const lista = xs.filter((x) => !estado || x.estado === estado)
  return (
    <section className="vista">
      <Cabecera titulo={tx('Eventos')} nota={tx('Por privacidad, no muestra el nombre, el contacto ni la dirección de la clienta.')} />
      <div className="kpis"><Kpi valor={vivos.length} txt={tx('Eventos por venir')} /><Kpi valor={vivos.filter((x) => x.estado === 'abierta' && !x.negocios.some((n) => n.cotizada_en)).length} txt={tx('Sin ninguna cotización')} />
        <Kpi valor={pedidas.length ? `${Math.round((cotizadas.length / pedidas.length) * 100)} %` : '—'} txt={tx('Pedidos que se cotizan')} /><Kpi valor={dinero(monto)} txt={tx('Acordado entre clientas y negocios')} /></div>
      <div className="chips">{[['', tx('Todos')], ...Object.entries(ESTADO)].map(([k, x]) => <button key={k} className={`chip ${estado === k ? 'sel' : ''}`} aria-pressed={estado === k} onClick={() => setEstado(k)}>{x}</button>)}</div>
      {!lista.length ? <div className="tarjeta vacio"><p>{tx('Todavía no hay eventos aquí.')}</p></div> : <div className="tarjeta adm-tabla"><table className="tabla"><thead><tr><th>{tx('Evento')}</th><th>{tx('Fecha')}</th><th>{tx('Personas y servicios')}</th><th>{tx('Estado')}</th><th>{tx('Negocios')}</th></tr></thead><tbody>
        {lista.map((x) => <tr key={x.id}><td><b>{e(x.tipo)}</b><small>n.º {x.id} · {x.lugar === 'domicilio' ? tx('a domicilio, {0}', x.zona) : tx('en salón')}</small></td><td>{fechaEvento(x.fecha, LANG)}<small>{tx('Listas a las ')}{horaEvento(x.hora, LANG)}</small></td>
          <td>{x.personas}<small>{[...new Set(x.grupos.flatMap((g) => g.servicios))].map(nombreServ).join(' + ')}</small></td><td>{ESTADO[x.estado]}</td>
          <td>{x.negocios.map((n) => <small key={n.salon_id}><a className="enlace" href={`#negocio/${n.salon_id}`}>{n.negocio}</a>: {ESTADO_EVENTO[n.estado].toLowerCase()}{n.cotizada_en ? ` · ${dinero(n.total_centavos)}` : ''}</small>)}</td></tr>)}
      </tbody></table></div>}
    </section>
  )
}
