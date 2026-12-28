// Cuentas de usuarias: clientas, dueñas, independientes, estilistas y administración
import { useState } from 'react'
import { Modal } from '../salon/comun.jsx'
import { TablaCitas } from './Citas.jsx'
import { Buscar, Cabecera, Cargando, Motivo, TIPOS_CUENTA, accion, fecha, plano, useDatos } from './comun.jsx'
import { tx } from '../idiomaPro.js'

export function Cuentas(ctx) {
  const [d, cargar, error] = useDatos(ctx.api, 'admin_cuentas')
  const [q, setQ] = useState('')
  const [tipo, setTipo] = useState('')
  const [abierta, setAbierta] = useState(null)
  const [susp, setSusp] = useState(false)
  if (!d) return <Cargando error={error} reintentar={cargar} />
  const mezcla = (u) => u.negocios.length > 0 && u.equipos?.length > 0 // anteriores a la regla: empleada o independiente
  const filtro = { '': () => true, mezcla, suspendidas: (u) => !!u.suspension }
  const lista = d.filter((u) => (filtro[tipo] ? filtro[tipo](u) : u.tipo === tipo) && plano(`${u.nombre} ${u.correo}`).includes(plano(q)))
  const u = d.find((x) => x.id === abierta)
  const chips = [['', tx('Todas'), d.length], ...Object.entries(TIPOS_CUENTA).map(([k, x]) => [k, x, d.filter((z) => z.tipo === k).length]), ['mezcla', tx('Empleadas con negocio propio'), d.filter(mezcla).length], ['suspendidas', tx('Suspendidas'), d.filter((z) => z.suspension).length]]
  return (
    <section className="vista">
      <Cabecera titulo={tx('Cuentas')} nota={tx('Una cuenta suspendida puede entrar y ver sus citas, pero no pedir nuevas.')} />
      <div className="herramientas izquierda"><Buscar valor={q} onCambio={setQ} txt={tx('Nombre o correo')} /><label className="adm-filtro">{tx('Mostrar ')}<select value={tipo} onChange={(e) => setTipo(e.target.value)}>{chips.map(([k, x, n]) => <option key={k} value={k}>{x} · {n}</option>)}</select></label></div>
      {!lista.length ? <div className="tarjeta vacio"><p>{tx('Ninguna cuenta coincide.')}</p></div> : <div className="tarjeta adm-tabla"><table className="tabla"><thead><tr><th>{tx('Usuaria')}</th><th>{tx('Tipo')}</th><th>{tx('Estado')}</th><th>{tx('Desde')}</th><th className="num">{tx('Citas')}</th><th className="num">{tx('Atendidas')}</th><th className="num">{tx('Canceló')}</th><th className="num">{tx('No llegó')}</th></tr></thead><tbody>
        {lista.slice(0, 300).map((x) => <tr key={x.id} className="clic" onClick={() => setAbierta(x.id)}><td><button className="enlace adm-nombre">{x.nombre || x.correo}</button><small>{x.correo}</small></td><td>{TIPOS_CUENTA[x.tipo]}</td><td>{x.suspension ? <span className="estado adm-suspendido">{tx('Suspendida')}</span> : x.verificado ? <span className="estado adm-disponible">{tx('Activa')}</span> : <span className="estado adm-apagado">{tx('Sin confirmar correo')}</span>}</td><td>{fecha(x.creada)}</td><td className="num">{x.citas}</td><td className="num">{x.atendidas}</td><td className="num">{x.canceladas}</td><td className="num">{x.no_llego}</td></tr>)}
      </tbody></table></div>}
      {lista.length > 300 && <p className="nota">{tx('Se muestran 300. Usa la búsqueda para acotar.')}</p>}
      {u && !susp && <Modal titulo={u.nombre || u.correo} onCerrar={() => setAbierta(null)} ancho={820}>
        <table className="tabla datos"><tbody><tr><th>{tx('Correo')}</th><td><a className="enlace" href={`mailto:${u.correo}`}>{u.correo}</a>{!u.verificado && tx(' · sin confirmar')}</td></tr><tr><th>{tx('Tipo')}</th><td>{TIPOS_CUENTA[u.tipo]}</td></tr><tr><th>{tx('Desde')}</th><td>{fecha(u.creada)}</td></tr>
          {u.negocios.length > 0 && <tr><th>{tx('Negocio')}</th><td>{u.negocios.map((n) => <a key={n.id} className="enlace" href={`#negocio/${n.id}`}>{n.nombre}</a>)}</td></tr>}{u.equipos?.length > 0 && <tr><th>{tx('En el equipo de')}</th><td>{u.equipos.map((n) => <a key={n.id} className="enlace" href={`#negocio/${n.id}`}>{n.nombre}</a>)}</td></tr>}{u.suspension && <tr><th>{tx('Suspendida por')}</th><td>{u.suspension}</td></tr>}</tbody></table>
        {u.tipo !== 'administracion' && <div>{u.suspension ? <button className="boton primario" onClick={async () => { if (await accion(ctx, 'reactivar_cuenta', u.id, {}, tx('Cuenta reactivada'))) cargar() }}>{tx('Reactivar cuenta')}</button> : <button className="boton" onClick={() => setSusp(true)}>{tx('Suspender cuenta')}</button>}</div>}
        {u.citas > 0 && <><h3>{tx('Citas de los últimos 90 días')}</h3><TablaCitas api={ctx.api} args={{ p_dias: 90, p_usuario: u.id }} /></>}
      </Modal>}
      {u && susp && <Motivo titulo={tx('Suspender a {0}', u.nombre || u.correo)} texto={tx('No podrá pedir citas nuevas. Sus citas actuales siguen en pie.')} boton={tx('Suspender')} onCerrar={() => setSusp(false)} onListo={async (motivo) => { if (await accion(ctx, 'suspender_cuenta', u.id, { motivo }, tx('Cuenta suspendida'))) { setSusp(false); cargar() } }} />}
    </section>
  )
}
