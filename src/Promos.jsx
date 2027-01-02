// Promociones de la app de la clienta: lista (P1), detalle (P2), canje de código y billetera (U2)
import { useRefrescar } from './barraSuperior.js'
import { CabezaMarca } from './Cabeza.jsx'
import { useCallback, useEffect, useState } from 'react'
import { servicioNombre } from './i18n.js'
import { atiendeEnZona } from './buscar.js'
import { dinero, distanciaKm } from './util.js'
import { mover, Esqueleto } from './movimiento.jsx'

const DIAS = { es: ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'], en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], pt: ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'] }
const fechaCorta = (iso, lang) => (iso ? new Date(`${iso}T12:00:00-05:00`).toLocaleDateString({ es: 'es-PA', en: 'en-US', pt: 'pt-BR' }[lang] ?? 'es-PA', { day: 'numeric', month: 'long' }) : '')

export function textoDescuento(p, t) {
  if (p.descuento_tipo === 'porcentaje') return `−${p.valor} %`
  if (p.descuento_tipo === 'monto') return `−${dinero(p.valor)}`
  if (p.descuento_tipo === 'precio_fijo') return `${t('a_precio')} ${dinero(p.valor)}`
  if (p.descuento_tipo === 'saldo') return `${t('saldo')}: ${dinero(p.saldo_centavos)}`
  return ''
}

export function Condiciones({ p, t, lang }) {
  const partes = []
  if (p.servicios?.length) partes.push(`${t('aplica_en')}: ${p.servicios.map((k) => servicioNombre(k, lang)).join(', ')}`)
  if (p.dias_semana?.length) partes.push(`${t('dias')}: ${p.dias_semana.map((d) => DIAS[lang]?.[d] ?? d).join(', ')}`)
  if (p.hora_desde) partes.push(`${t('horario')}: ${p.hora_desde.slice(0, 5)}–${p.hora_hasta.slice(0, 5)}`)
  if (p.minimo_centavos) partes.push(`${t('minimo')}: ${dinero(p.minimo_centavos)}`)
  if (p.solo_primera_cita) partes.push(t('solo_primera'))
  if (p.solo_domicilio) partes.push(t('solo_domicilio'))
  if (p.valida_hasta) partes.push(`${t('valida_hasta')} ${fechaCorta(p.valida_hasta, lang)}`)
  return <ul className="condiciones">{partes.map((x) => <li key={x}>{x}</li>)}</ul>
}

// Caja para escribir un código y guardarlo en la billetera
export function CanjearCodigo({ t, api, sesion, pedirLogin, onGuardado }) {
  const [codigo, setCodigo] = useState('')
  const [res, setRes] = useState(null)
  const [enviando, setEnviando] = useState(false)
  async function canjear(e) {
    e.preventDefault()
    if (!sesion) { pedirLogin(); return }
    if (!codigo.trim()) return
    setEnviando(true)
    const { data, error } = await api.rpc('guardar_codigo', { p_codigo: codigo.trim() })
    setEnviando(false)
    if (error) { setRes({ valido: false, motivo: t('err_general') }); return }
    setRes(data)
    if (data?.valido) { setCodigo(''); onGuardado?.(data) }
  }
  return (
    <form className="canjear" onSubmit={canjear}>
      <label htmlFor="codigo-promo"><b>{t('tienes_codigo')}</b><small>{t('tienes_codigo_sub')}</small></label>
      <div className="fila-codigo">
        <input id="codigo-promo" value={codigo} onChange={(e) => setCodigo(e.target.value.toUpperCase())} placeholder={t('codigo_ph')} autoCapitalize="characters" autoComplete="off" />
        <button className="btn primario mini" disabled={enviando || !codigo.trim()}>{t('canjear')}</button>
      </div>
      {res && (res.valido
        ? <p className="ok" role="status">✓ {res.titulo} · {res.salon}. {t('guardado_billetera')}</p>
        : <p className="error" role="alert">{res.motivo}</p>)}
    </form>
  )
}

// P1 · Promociones y P2 · Detalle
export default function Promociones({ t, lang, api, datos, sesion, ubic, onReservar, pedirLogin, setAviso }) {
  const [promos, setPromos] = useState(null)
  const [filtro, ponerFiltro] = useState('todas')
  const [abierta, ponerAbierta] = useState(null)
  const setFiltro = (f) => mover('orden', () => ponerFiltro(f), { clave: 'orden' })
  // La foto y el título de la tarjeta viajan hasta el detalle y regresan
  const setAbierta = (p) => mover(p ? 'adelante' : 'atras', () => ponerAbierta(p), { clave: `promo-${(p ?? abierta).id}`, scroll: 0 })
  const cargar = useCallback(async () => { if (!api) return; const { data } = await api.from('promociones').select('*').order('created_at', { ascending: false }); setPromos(data ?? []) }, [api])
  useEffect(() => { cargar() }, [cargar])
  useRefrescar(cargar)

  const zonaDe = (k) => datos.servicios.find((s) => s.clave === k)?.zona
  const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Panama' })
  const dow = new Date(`${hoy}T12:00:00-05:00`).getUTCDay()
  let lista = (promos ?? []).filter((p) => p.tipo !== 'tarjeta_regalo')
  if (['cabello', 'rostro', 'manos_pies', 'cuerpo'].includes(filtro)) lista = lista.filter((p) => !p.servicios.length || p.servicios.some((k) => zonaDe(k) === filtro))
  if (filtro === 'hoy') lista = lista.filter((p) => p.valida_desde <= hoy && (!p.dias_semana.length || p.dias_semana.includes(dow)))
  if (filtro === 'domicilio') lista = lista.filter((p) => p.solo_domicilio || !p.salon_id || datos.salones.find((s) => s.id === p.salon_id)?.ofrece_domicilio)
  // A domicilio, «cerca» es que atienda en la zona de la clienta
  const cerca = (s) => !s || (s.tipo === 'independiente' ? atiendeEnZona(s, distanciaKm(ubic, s)) : distanciaKm(ubic, s) < 6)
  if (filtro === 'cerca') lista = lista.filter((p) => !p.salon_id || cerca(datos.salones.find((s) => s.id === p.salon_id)))
  const salonDe = (p) => datos.salones.find((s) => s.id === p.salon_id)

  if (abierta) {
    const s = salonDe(abierta)
    return (
      <section className="promo-detalle">
        <header className="cabecera"><button className="icon-btn" onClick={() => setAbierta(null)} aria-label={t('volver')}>‹</button><h1>{t('promocion')}</h1></header>
        <div data-vt={`promo-${abierta.id}|foto`} className={`promo-foto t-${abierta.tipo}`}><span>{textoDescuento(abierta, t)}</span></div>
        <small className="tipo-promo">{t(`tp_${abierta.tipo}`)} · {s ? s.nombre : t('todos_salones')}</small>
        <h2 data-vt={`promo-${abierta.id}|titulo`}>{abierta.titulo}</h2>
        <p>{abierta.descripcion}</p>
        <Condiciones p={abierta} t={t} lang={lang} />
        <div className="codigo-grande"><small>{t('codigo')}</small><b>{abierta.codigo}</b></div>
        <div className="pie-paso"><button className="btn primario" onClick={() => onReservar(abierta)}>{t('reservar_promo')}</button></div>
      </section>
    )
  }

  return (
    <section className="promos">
      <CabezaMarca titulo={t('promociones')} sola />
      <CanjearCodigo t={t} api={api} sesion={sesion} pedirLogin={pedirLogin} onGuardado={(r) => setAviso(`${r.titulo} · ${t('guardado_billetera')}`)} />
      {/* Un solo menú en vez de una fila de botones: no se desliza ni ocupa varias líneas */}
      <div className="promo-filtro">
        <b role="status">{promos === null ? '' : lista.length === 1 ? t('promo_1') : t('promos_n').replace('{n}', lista.length)}</b>
        <label><span className="solo-lector">{t('filtrar_promos')}</span>
          <select value={filtro} onChange={(e) => setFiltro(e.target.value)}>
            <option value="todas">{t('todas')}</option>
            <optgroup label={t('por_zona')}>{['cabello', 'rostro', 'manos_pies', 'cuerpo'].map((k) => <option key={k} value={k}>{t(k)}</option>)}</optgroup>
            <optgroup label={t('por_lugar_dia')}><option value="cerca">{t('cerca_de_mi')}</option><option value="domicilio">{t('lugar_dom')}</option><option value="hoy">{t('valen_hoy')}</option></optgroup>
          </select></label>
      </div>
      {promos === null && <Esqueleto n={3} alto={88} />}
      {promos && !lista.length && <p className="nota">{t('sin_promos')}</p>}
      <ul className="lista-promos entra">
        {lista.map((p) => { const s = salonDe(p); return (
          <li key={p.id} data-vt={`orden|promo-${p.id}`}>
            <button onClick={() => setAbierta(p)}>
              <span data-vt={`promo-${p.id}|foto`} className={`promo-foto mini t-${p.tipo}`}><span>{textoDescuento(p, t)}</span></span>
              <span className="promo-txt">
                <small>{t(`tp_${p.tipo}`)}</small>
                <b data-vt={`promo-${p.id}|titulo`}>{p.titulo}</b>
                <small>{s ? [s.nombre, s.tipo !== 'independiente' && `${distanciaKm(ubic, s).toFixed(1)} ${t('km')}`].filter(Boolean).join(' · ') : t('todos_salones')}{p.hora_desde ? ` · ${p.hora_desde.slice(0, 5)} a ${p.hora_hasta.slice(0, 5)}` : ''}{p.valida_hasta ? ` · ${t('valida_hasta')} ${fechaCorta(p.valida_hasta, lang)}` : ''}</small>
              </span>
              <span className="promo-ver">{p.tipo === 'cupon' ? t('usar') : t('ver')}</span>
            </button>
          </li>) })}
        <li className="promo-regalo">
          <span className="promo-foto mini t-tarjeta_regalo"><span>🎁</span></span>
          <span className="promo-txt"><small>{t('tp_tarjeta_regalo')}</small><b>{t('regala_titulo')}</b><small>{t('regala_sub')}</small></span>
        </li>
      </ul>
    </section>
  )
}

// U2 · Mis cupones y tarjetas
export function MisCupones({ t, api, sesion, pedirLogin, onCerrar, onReservar }) {
  const [items, setItems] = useState(null)
  const cargar = useCallback(async () => {
    if (!api || !sesion) { setItems([]); return }
    const { data } = await api.rpc('mis_cupones')
    setItems(data ?? [])
  }, [api, sesion])
  useEffect(() => { cargar() }, [cargar])
  return (
    <section className="promos">
      <header className="cabecera"><button className="icon-btn" onClick={onCerrar} aria-label={t('volver')}>‹</button><h1 data-vt="cabecera|titulo">{t('cupones')}</h1></header>
      <CanjearCodigo t={t} api={api} sesion={sesion} pedirLogin={pedirLogin} onGuardado={cargar} />
      {items === null && <Esqueleto n={2} alto={88} />}
      {items && !items.length && <p className="nota">{t('mis_cupones_vacio')}</p>}
      <ul className="lista-promos">
        {(items ?? []).map((c) => (
          <li key={c.codigo} className={c.valido ? '' : 'apagada'}>
            <span className={`promo-foto mini t-${c.tipo}`}><span>{c.tipo === 'tarjeta_regalo' ? dinero(c.saldo_centavos ?? 0) : '%'}</span></span>
            <span className="promo-txt">
              <small>{t(`tp_${c.tipo}`)} · {c.codigo}</small>
              <b>{c.titulo}</b>
              <small>{c.valido ? `${c.salon}${c.valida_hasta ? ` · ${t('valida_hasta')} ${c.valida_hasta}` : ''}` : c.motivo}</small>
            </span>
            {c.valido && <button className="btn mini primario" onClick={() => onReservar({ ...c, salon_id: c.salon_id, servicios: c.servicios ?? [] })}>{t('usar')}</button>}
          </li>
        ))}
      </ul>
    </section>
  )
}
