// Promociones, cupones y tarjetas de regalo del salón (con código)
import { useState } from 'react'
import { Ico, itemsServ, ZONAS, Kpi, Modal, dinero, nombreServ, hoyISO, sumarDias, DIAS, fechaCorta } from './comun.jsx'
import { ListaServicios } from '../ListaServicios.jsx'
import { tx } from '../idiomaPro.js'

const AYUDA = { oferta_relampago: tx('Oferta relámpago: la ven todas y dura pocos días. Ideal para llenar un hueco.'), promo_mes: tx('Promoción del mes: la ven todas las clientas en la pestaña Promociones.'), cupon: tx('Cupón: privado, solo lo usa quien tenga el código. Ideal para clientas fieles.') }
const TIPOS = { oferta_relampago: tx('Oferta relámpago'), promo_mes: tx('Promoción del mes'), cupon: tx('Cupón'), tarjeta_regalo: tx('Tarjeta de regalo') }
const descTxt = (p) => ({ porcentaje: `−${p.valor} %`, monto: `−${dinero(p.valor)}`, precio_fijo: tx('a {0}', dinero(p.valor)), saldo: tx('saldo {0}', dinero(p.saldo_centavos)) }[p.descuento_tipo])
const nuevoCodigo = (pref) => `${pref}-${Array.from(crypto.getRandomValues(new Uint8Array(4))).map((b) => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[b % 31]).join('')}`

export default function Promociones({ api, d, salon, recargar, setAviso }) {
  const [editar, setEditar] = useState(null)
  const [validar, setValidar] = useState('')
  const [res, setRes] = useState(null)
  const promos = d.promociones
  const usos = (p) => d.canjes.filter((c) => c.promocion_id === p.id && c.estado === 'aplicado')
  const activas = promos.filter((p) => p.activa && (!p.valida_hasta || p.valida_hasta >= hoyISO()))
  const descontado = d.canjes.filter((c) => c.estado === 'aplicado').reduce((n, c) => n + c.descuento_centavos, 0)
  const prefijo = salon.nombre.normalize('NFD').replace(/[^A-Za-z]/g, '').slice(0, 6).toUpperCase() || 'SALON'

  async function consultar(e) {
    e.preventDefault()
    const { data, error } = await api.rpc('validar_codigo', { p_codigo: validar.trim() })
    setRes(error ? { valido: false, motivo: tx('No se pudo validar') } : data)
  }

  return (
    <section className="vista">
      <header className="vista-cab">
        <div><h1>{tx('Promociones y tarjetas de regalo')}</h1><p className="nota">{tx('Cada promoción, cupón o tarjeta de regalo tiene su código promocional. La clienta lo escribe al reservar y el descuento se aplica solo.')}</p></div>
        <div className="herramientas">
          <button className="boton" onClick={() => setEditar({ tipo: 'tarjeta_regalo' })}>{tx('Emitir tarjeta de regalo')}</button>
          <button className="boton primario" onClick={() => setEditar({ tipo: 'promo_mes' })}><Ico n="mas" />{tx('Nueva promoción')}</button>
        </div>
      </header>
      <div className="kpis">
        <Kpi valor={activas.filter((p) => p.tipo !== 'tarjeta_regalo').length} txt={tx('Promociones activas')} />
        <Kpi valor={promos.filter((p) => p.tipo === 'tarjeta_regalo').length} txt={tx('Tarjetas de regalo emitidas')} nota={tx('saldo vivo {0}', dinero(promos.filter((p) => p.tipo === 'tarjeta_regalo').reduce((n, p) => n + (p.saldo_centavos || 0), 0)))} />
        <Kpi valor={d.canjes.filter((c) => c.estado === 'aplicado').length} txt={tx('Códigos usados')} />
        <Kpi valor={dinero(descontado)} txt={tx('Descuentos otorgados')} />
      </div>

      <form className="tarjeta fila validar" onSubmit={consultar}>
        <b>{tx('Validar un código promocional en caja')}</b>
        <input value={validar} onChange={(e) => setValidar(e.target.value.toUpperCase())} placeholder={tx('Escribe el código que trae la clienta')} />
        <button className="boton primario" disabled={!validar.trim()}>{tx('Validar')}</button>
        {res && (res.valido
          ? <p className="ok">✓ {res.titulo} · {res.salon}{res.saldo_centavos != null ? tx(' · saldo {0}', dinero(res.saldo_centavos)) : ''}{res.valida_hasta ? tx(' · vence {0}', res.valida_hasta) : ''}{tx('. Para aplicarlo, crea la cita (o cita manual) con este código.')}</p>
          : <p className="error">✗ {res.motivo}</p>)}
      </form>

      <div className="tarjeta">
        <table className="tabla">
          <thead><tr><th>{tx('Código promocional')}</th><th>{tx('Tipo')}</th><th>{tx('Título')}</th><th>{tx('Descuento')}</th><th>{tx('Condiciones')}</th><th>{tx('Vigencia')}</th><th>{tx('Usos')}</th><th>{tx('Estado')}</th><th /></tr></thead>
          <tbody>
            {promos.map((p) => { const u = usos(p); const vencida = p.valida_hasta && p.valida_hasta < hoyISO(); return (
              <tr key={p.id} className={p.activa && !vencida ? '' : 'apagada'}>
                <td><code>{p.codigo}</code></td><td>{TIPOS[p.tipo]}</td>
                <td><b>{p.titulo}</b>{p.para_nombre && <small className="bloque-texto">{tx('Para: ')}{p.para_nombre}</small>}</td>
                <td>{descTxt(p)}</td>
                <td><small>{[p.servicios.length ? p.servicios.map(nombreServ).join(', ') : tx('Todos los servicios'), p.dias_semana.length ? p.dias_semana.map((x) => DIAS[x]).join(' ') : null, p.hora_desde ? `${p.hora_desde.slice(0, 5)}–${p.hora_hasta.slice(0, 5)}` : null, p.solo_primera_cita ? tx('1.ª cita') : null, p.solo_domicilio ? 'domicilio' : null, p.publica ? tx('pública') : tx('privada')].filter(Boolean).join(' · ')}</small></td>
                <td>{p.valida_hasta ? tx('hasta {0}', p.valida_hasta) : tx('sin fecha')}</td>
                <td>{u.length}{p.usos_max ? ` / ${p.usos_max}` : ''}</td>
                <td><span className={`estado ${p.activa && !vencida ? 'es-aceptada' : 'es-cancelada'}`}>{vencida ? tx('Vencida') : p.activa ? tx('Activa') : tx('Pausada')}</span></td>
                <td><button className="boton chico" onClick={() => setEditar(p)}>{tx('Editar')}</button></td>
              </tr>) })}
            {!promos.length && <tr><td colSpan={9} className="nota">{tx('Aún no tienes promociones. Crea la primera o emite una tarjeta de regalo.')}</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="tarjeta">
        <h2>{tx('Últimos códigos usados')}</h2>
        <table className="tabla">
          <thead><tr><th>{tx('Fecha')}</th><th>{tx('Código')}</th><th>{tx('Cita')}</th><th>{tx('Descuento')}</th><th>{tx('Estado')}</th></tr></thead>
          <tbody>
            {[...d.canjes].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 15).map((c) => { const p = promos.find((x) => x.id === c.promocion_id); const ci = d.citas.find((x) => x.id === c.cita_id); return (
              <tr key={c.id}><td>{fechaCorta(c.created_at)}</td><td><code>{p?.codigo ?? 'For Her'}</code></td><td>{ci ? `${ci.clienta_nombre || tx('Clienta')} · ${fechaCorta(ci.inicio)}` : `#${c.cita_id}`}</td><td>{dinero(c.descuento_centavos)}</td><td>{c.estado === 'aplicado' ? tx('Aplicado') : tx('Anulado (cita cancelada)')}</td></tr>) })}
            {!d.canjes.length && <tr><td colSpan={5} className="nota">{tx('Todavía no se ha usado ningún código.')}</td></tr>}
          </tbody>
        </table>
        <p className="nota">{tx('Los cupones de For Her (por ejemplo BIENVENIDA10) también se pueden usar en tu salón: el descuento lo asume la plataforma y aparece aquí como código usado.')}</p>
      </div>
      {editar && <Editor api={api} d={d} salon={salon} p={editar} prefijo={prefijo} onCerrar={() => setEditar(null)} recargar={recargar} setAviso={setAviso} />}
    </section>
  )
}

function Editor({ api, d, salon, p, prefijo, onCerrar, recargar, setAviso }) {
  const nueva = !p.id
  const regalo = p.tipo === 'tarjeta_regalo'
  const [f, setF] = useState(nueva ? {
    tipo: p.tipo, codigo: nuevoCodigo(regalo ? `${prefijo.slice(0, 4)}-REGALO` : prefijo), titulo: regalo ? tx('Tarjeta de regalo {0}', salon.nombre) : '', descripcion: '',
    servicios: [], descuento_tipo: regalo ? 'saldo' : 'porcentaje', valor: regalo ? 0 : 15, saldo: 50, minimo: 0, solo_primera_cita: false, solo_domicilio: false,
    dias_semana: [], hora_desde: '', hora_hasta: '', valida_desde: hoyISO(), valida_hasta: sumarDias(hoyISO(), regalo ? 365 : 30), usos_max: '', usos_por_clienta: 1,
    publica: !regalo, activa: true, para_nombre: '',
  } : { ...p, valor: ['monto', 'precio_fijo'].includes(p.descuento_tipo) ? p.valor / 100 : p.valor, saldo: (p.saldo_centavos ?? 0) / 100, minimo: p.minimo_centavos / 100, hora_desde: p.hora_desde?.slice(0, 5) ?? '', hora_hasta: p.hora_hasta?.slice(0, 5) ?? '', usos_max: p.usos_max ?? '', valida_hasta: p.valida_hasta ?? '' })
  const [error, setError] = useState('')
  const set = (k, v) => setF({ ...f, [k]: v })

  async function guardar(e) {
    e.preventDefault(); setError('')
    const cent = ['monto', 'precio_fijo'].includes(f.descuento_tipo)
    const fila = {
      salon_id: salon.id, codigo: f.codigo.trim().toUpperCase(), tipo: f.tipo, titulo: f.titulo.trim(), descripcion: f.descripcion ?? '',
      servicios: f.servicios, descuento_tipo: regalo ? 'saldo' : f.descuento_tipo, valor: regalo ? 0 : Math.round(Number(f.valor) * (cent ? 100 : 1)),
      saldo_centavos: regalo ? Math.round(Number(f.saldo) * 100) : null, minimo_centavos: Math.round(Number(f.minimo || 0) * 100),
      solo_primera_cita: !!f.solo_primera_cita, solo_domicilio: !!f.solo_domicilio, dias_semana: f.dias_semana,
      hora_desde: f.hora_desde || null, hora_hasta: f.hora_desde ? (f.hora_hasta || null) : null, valida_desde: f.valida_desde || hoyISO(), valida_hasta: f.valida_hasta || null,
      usos_max: f.usos_max === '' ? null : Number(f.usos_max), usos_por_clienta: Number(f.usos_por_clienta) || 1,
      publica: regalo ? false : !!f.publica, activa: !!f.activa, para_nombre: f.para_nombre || null,
    }
    if (!fila.titulo) { setError(tx('Ponle un título.')); return }
    if (!/^[A-Z0-9-]{4,24}$/.test(fila.codigo)) { setError(tx('El código debe tener de 4 a 24 letras, números o guiones.')); return }
    if (f.hora_desde && !f.hora_hasta) { setError(tx('Indica también la hora de fin.')); return }
    const { error: er } = nueva ? await api.from('promociones').insert(fila) : await api.from('promociones').update(fila).eq('id', p.id)
    if (er) { setError(/duplicate|unique/i.test(er.message ?? '') ? tx('Ese código ya existe; usa otro.') : tx('No se pudo guardar: ') + (er.message ?? '')); return }
    setAviso(nueva ? (regalo ? tx('Tarjeta emitida: {0}', fila.codigo) : tx('Promoción creada')) : tx('Promoción guardada')); await recargar(); onCerrar()
  }

  return (
    <Modal titulo={regalo ? (nueva ? tx('Emitir tarjeta de regalo') : tx('Tarjeta {0}', p.codigo)) : (nueva ? tx('Nueva promoción') : tx('Editar {0}', p.codigo))} onCerrar={onCerrar} ancho={680}>
      <form className="formulario" onSubmit={guardar}>
        {regalo && <p className="nota">{tx('La tarjeta se vende en tu salón (efectivo, Yappy o tarjeta). Entrega el código a quien la compra: se usa en una o varias citas hasta agotar el saldo.')}</p>}
        <div className="tres">
          {!regalo && <label>{tx('Tipo')}<select value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value, publica: e.target.value !== 'cupon' })}>{Object.entries(TIPOS).filter(([k]) => k !== 'tarjeta_regalo').map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>}
          <label>{tx('Código promocional')}<input value={f.codigo} onChange={(e) => set('codigo', e.target.value.toUpperCase())} /></label>
          <label>{tx('Título')}<input value={f.titulo} onChange={(e) => set('titulo', e.target.value)} placeholder={regalo ? '' : tx('−20 % en manicure')} /></label>
        </div>
        {!regalo && <p className="nota">{AYUDA[f.tipo]}</p>}
        <label>{tx('Descripción y condiciones (la ve la clienta)')}<input value={f.descripcion} onChange={(e) => set('descripcion', e.target.value)} /></label>
        {regalo ? (
          <div className="tres"><label>{tx('Saldo ($)')}<input inputMode="decimal" value={f.saldo} onChange={(e) => set('saldo', e.target.value)} /></label>
            <label>{tx('Para (nombre)')}<input value={f.para_nombre ?? ''} onChange={(e) => set('para_nombre', e.target.value)} /></label>
            <label>{tx('Vence')}<input type="date" value={f.valida_hasta} onChange={(e) => set('valida_hasta', e.target.value)} /></label></div>
        ) : (<>
          <div className="cuatro">
            <label>{tx('Descuento')}<select value={f.descuento_tipo} onChange={(e) => set('descuento_tipo', e.target.value)}><option value="porcentaje">{tx('Porcentaje (%)')}</option><option value="monto">{tx('Monto fijo ($)')}</option><option value="precio_fijo">{tx('Precio especial ($)')}</option></select></label>
            <label>{f.descuento_tipo === 'porcentaje' ? tx('Porcentaje') : f.descuento_tipo === 'monto' ? tx('Monto ($)') : tx('Precio final ($)')}<input inputMode="decimal" value={f.valor} onChange={(e) => set('valor', e.target.value)} /></label>
            <label>{tx('Compra mínima ($)')}<input inputMode="decimal" value={f.minimo} onChange={(e) => set('minimo', e.target.value)} /></label>
            <label>{tx('Usos en total')}<input inputMode="numeric" value={f.usos_max} onChange={(e) => set('usos_max', e.target.value)} placeholder={tx('sin límite')} /></label>
          </div>
          <fieldset><legend>{tx('Servicios (vacío = todos)')}</legend><ListaServicios items={itemsServ(d, d.servicios)} zonas={Object.entries(ZONAS)} valor={f.servicios} onElegir={(k) => set('servicios', f.servicios.includes(k) ? f.servicios.filter((x) => x !== k) : [...f.servicios, k])} /></fieldset>
          <fieldset><legend>{tx('Cuándo aplica')}</legend>
            <div className="chips">{[1, 2, 3, 4, 5, 6, 0].map((w) => { const on = f.dias_semana.includes(w); return <button type="button" key={w} className={`chip ${on ? 'sel' : ''}`} onClick={() => set('dias_semana', on ? f.dias_semana.filter((x) => x !== w) : [...f.dias_semana, w])}>{DIAS[w]}</button> })}<small className="nota">{tx('Sin días marcados: todos.')}</small></div>
            <div className="cuatro"><label>{tx('Desde (hora)')}<input type="time" value={f.hora_desde} onChange={(e) => set('hora_desde', e.target.value)} /></label><label>{tx('Hasta (hora)')}<input type="time" value={f.hora_hasta} onChange={(e) => set('hora_hasta', e.target.value)} /></label>
              <label>{tx('Inicia')}<input type="date" value={f.valida_desde} onChange={(e) => set('valida_desde', e.target.value)} /></label><label>{tx('Vence')}<input type="date" value={f.valida_hasta} onChange={(e) => set('valida_hasta', e.target.value)} /></label></div>
          </fieldset>
          <div className="chips">
            <label className="check"><input type="checkbox" checked={f.publica} onChange={(e) => set('publica', e.target.checked)} />{tx('Mostrar en la pestaña Promociones de la app')}</label>
            <label className="check"><input type="checkbox" checked={f.solo_primera_cita} onChange={(e) => set('solo_primera_cita', e.target.checked)} />{tx('Solo primera cita')}</label>
            <label className="check"><input type="checkbox" checked={f.solo_domicilio} disabled={!salon.ofrece_domicilio} onChange={(e) => set('solo_domicilio', e.target.checked)} />{tx('Solo a domicilio')}</label>
            <label>{tx('Usos por clienta')}<input className="corto" inputMode="numeric" value={f.usos_por_clienta} onChange={(e) => set('usos_por_clienta', e.target.value)} /></label>
          </div>
        </>)}
        <label className="check"><input type="checkbox" checked={f.activa} onChange={(e) => set('activa', e.target.checked)} />{tx('Activa')}</label>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="acciones"><button className="boton primario">{nueva ? (regalo ? tx('Emitir tarjeta') : tx('Crear promoción')) : tx('Guardar')}</button><button type="button" className="boton" onClick={onCerrar}>{tx('Cancelar')}</button>
          {regalo && !nueva && <button type="button" className="boton texto" onClick={() => navigator.clipboard?.writeText(p.codigo).then(() => setAviso(tx('Código copiado')))}>{tx('Copiar código')}</button>}</div>
      </form>
    </Modal>
  )
}
