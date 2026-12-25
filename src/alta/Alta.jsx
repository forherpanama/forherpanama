// Alta de un negocio real: profesional independiente (For Her Pro) o salón (panel web).
import { useEffect, useState } from 'react'
import { LUGARES, lugar, enPanama } from '../zonas.js'
import { nombreServ, ZONAS } from '../salon/comun.jsx'
import './alta.css'
import { tx } from '../idiomaPro.js'

export async function avisarEquipo(api, salonId, motivo) {
  try {
    const { data } = await api.auth.getSession(), token = data?.session?.access_token
    if (token) await fetch('/api/revision', { method: 'POST', keepalive: true, headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ salon_id: salonId, motivo }) })
  } catch { /* sin conexión: la administración lo ve igual en su lista */ }
}

export function ElegirLugar({ valor, onCambio, onPunto, punto, conPunto }) {
  const [estado, setEstado] = useState('')
  const aqui = () => {
    if (!navigator.geolocation) { setEstado(tx('Este equipo no puede dar su ubicación.')); return }
    setEstado(tx('Buscando tu ubicación…'))
    navigator.geolocation.getCurrentPosition((p) => {
      const x = { lat: p.coords.latitude, lng: p.coords.longitude }
      if (!enPanama(x)) { setEstado(tx('Tu ubicación está fuera de Panamá. Usamos el centro del barrio.')); return }
      onPunto(x); setEstado(tx('Listo: el mapa mostrará este punto.'))
    }, () => setEstado(tx('No se pudo leer. Revisa el permiso o deja el barrio.')), { enableHighAccuracy: true, timeout: 10000 })
  }
  return <>
    <label>{tx('Barrio o ciudad')}<select required value={lugar(valor) ? valor : ''} onChange={(e) => onCambio(e.target.value)}>
      <option value="" disabled>{valor && !lugar(valor) ? tx('{0} (elige el más cercano)', valor) : tx('Elige el más cercano')}</option>
      {LUGARES.map(([g, l]) => <optgroup key={g} label={g}>{l.map(([n]) => <option key={n}>{n}</option>)}</optgroup>)}</select></label>
    {conPunto && <div className="alta-punto"><button type="button" className="boton" onClick={aqui}>{punto ? tx('Volver a ubicar') : tx('Estoy en el local: usar mi ubicación')}</button><small role="status">{estado || tx('Opcional. Así el mapa muestra tu puerta y no el centro del barrio.')}</small></div>}
  </>
}

const VACIO = { nombre: '', telefono: '', yappy: '', zona_texto: '', direccion: '', ofrece_domicilio: true, ofrece_salon: false, radio_km: '10', hora_apertura: '09:00', hora_cierre: '18:00' }
export function Alta({ api, tipo, sesion, onListo, onVolver }) {
  const salon = tipo === 'salon'
  const [f, setF] = useState({ ...VACIO, ofrece_domicilio: !salon, ofrece_salon: salon, nombre: salon ? '' : (sesion.user.name ?? '') })
  const [punto, setPunto] = useState(null)
  const [cat, setCat] = useState([])
  const [elegidos, setElegidos] = useState({})
  const [paso, setPaso] = useState(1)
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  useEffect(() => { api.from('servicios').select('*').order('orden').then(({ data }) => setCat(data ?? [])) }, [api])
  const set = (k, v) => { setError(''); setF((x) => ({ ...x, [k]: v })) }
  const alternar = (c) => { setError(''); setElegidos((x) => { const y = { ...x }; if (y[c.clave]) delete y[c.clave]; else y[c.clave] = { precio: String((c.precio_base_centavos ?? 0) / 100), min: c.duracion_min ?? 45 }; return y }) }
  const cambiar = (k, c, v) => { setError(''); setElegidos((x) => ({ ...x, [k]: { ...x[k], [c]: v } })) }

  function seguir(e) {
    e.preventDefault()
    const km = Number(String(f.radio_km).replace(',', '.'))
    const mal = f.nombre.trim().length < 2 ? tx('Escribe el nombre de tu negocio.') : f.telefono.replace(/\D/g, '').length < 7 ? tx('Escribe tu celular o WhatsApp.') : !lugar(f.zona_texto) ? tx('Elige tu barrio o ciudad.')
      : !f.ofrece_domicilio && !f.ofrece_salon ? tx('Marca al menos un lugar donde atiendes.') : f.ofrece_domicilio && !(km >= 1 && km <= 60) ? tx('Escribe hasta cuántos kilómetros llegas (de 1 a 60).')
        : f.ofrece_salon && f.direccion.trim().length < 3 ? tx('Escribe la dirección donde atiendes.') : f.hora_cierre <= f.hora_apertura ? tx('La hora de cierre debe ser después de la de inicio.') : ''
    if (mal) { setError(mal); return }
    setPaso(2); window.scrollTo(0, 0)
  }
  async function crear(e) {
    e.preventDefault(); setError('')
    const servicios = Object.entries(elegidos).map(([clave, x]) => ({ clave, precio_centavos: Math.round(Number(String(x.precio).replace(',', '.')) * 100), duracion_min: Number(x.min) }))
    if (!servicios.length) { setError(tx('Elige al menos un servicio.')); return }
    if (servicios.some((s) => !(s.precio_centavos > 0) || !(s.duracion_min >= 5))) { setError(tx('Revisa el precio y la duración de cada servicio.')); return }
    setOcupado(true)
    const donde = (f.ofrece_salon && punto) || lugar(f.zona_texto)
    const { data, error: er } = await api.rpc('crear_negocio', { p: { ...f, tipo, radio_km: Number(String(f.radio_km).replace(',', '.')) || 0, ...donde, servicios } })
    if (er) { setOcupado(false); setError(er.code === 'P0001' ? er.message : tx('No se pudo guardar. Revisa tu conexión e intenta otra vez.')); return }
    await avisarEquipo(api, Number(data), 'negocio')
    onListo(Number(data))
  }

  return (
    <div className="alta">
      <p className="alta-paso">{tx('Paso ')}{paso}{tx(' de 2')}</p>
      <h1>{paso === 1 ? (salon ? tx('Registra tu salón') : tx('Crea tu perfil profesional')) : tx('Tus servicios y precios')}</h1>
      {paso === 1 ? <form onSubmit={seguir} noValidate>
        <label>{salon ? tx('Nombre del salón') : tx('Nombre con el que te verán')}<input value={f.nombre} maxLength={60} onChange={(e) => set('nombre', e.target.value)} placeholder={salon ? 'Salón Azahar' : 'Uñas por Marta'} /></label>
        <label>{tx('Celular o WhatsApp')}<input type="tel" value={f.telefono} maxLength={20} autoComplete="tel" onChange={(e) => set('telefono', e.target.value)} placeholder="6000-0000" /></label>
        <fieldset><legend>{tx('Dónde atiendes')}</legend>
          {!salon && <label className="alta-check"><input type="checkbox" checked={f.ofrece_domicilio} onChange={(e) => set('ofrece_domicilio', e.target.checked)} />{tx('A domicilio')}</label>}
          {salon ? <label className="alta-check"><input type="checkbox" checked={f.ofrece_domicilio} onChange={(e) => set('ofrece_domicilio', e.target.checked)} />{tx('También vamos a domicilio')}</label>
            : <label className="alta-check"><input type="checkbox" checked={f.ofrece_salon} onChange={(e) => set('ofrece_salon', e.target.checked)} />{tx('En mi espacio')}</label>}</fieldset>
        <ElegirLugar valor={f.zona_texto} onCambio={(v) => set('zona_texto', v)} punto={punto} onPunto={setPunto} conPunto={f.ofrece_salon} />
        {f.ofrece_domicilio && <label>{tx('Hasta cuántos kilómetros vas')}<input inputMode="decimal" value={f.radio_km} onChange={(e) => set('radio_km', e.target.value)} /></label>}
        {f.ofrece_salon && <label>{tx('Dirección')}<input value={f.direccion} maxLength={160} autoComplete="street-address" onChange={(e) => set('direccion', e.target.value)} placeholder={tx('Calle, edificio y local')} /><small>{tx('La ven las clientas en tu perfil.')}</small></label>}
        <div className="alta-dos"><label>{tx('Empiezas')}<input type="time" value={f.hora_apertura} onChange={(e) => set('hora_apertura', e.target.value)} /></label><label>{tx('Terminas')}<input type="time" value={f.hora_cierre} onChange={(e) => set('hora_cierre', e.target.value)} /></label></div>
        <label>{tx('Tu Yappy (opcional)')}<input value={f.yappy} maxLength={40} onChange={(e) => set('yappy', e.target.value)} placeholder={tx('@tunegocio o celular')} /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="boton primario grande">{tx('Continuar')}</button>
        {onVolver && <button type="button" className="boton texto" onClick={onVolver}>{tx('Volver')}</button>}
      </form> : <form onSubmit={crear} noValidate>
        <p className="nota">{tx('Toca los que ofreces. Los precios son una sugerencia: cámbialos por los tuyos.')}</p>
        {Object.entries(ZONAS).map(([z, nombre]) => { const l = cat.filter((c) => c.zona === z); return l.length > 0 && <div key={z}><h2>{nombre}</h2><ul className="alta-serv">{l.map((c) => { const x = elegidos[c.clave]; return (
          <li key={c.clave} className={x ? 'sel' : ''}><label className="alta-check"><input type="checkbox" checked={!!x} onChange={() => alternar(c)} />{nombreServ(c.clave)}</label>
            {x && <div className="alta-dos"><label>{tx('Precio ($)')}<input inputMode="decimal" value={x.precio} onChange={(e) => cambiar(c.clave, 'precio', e.target.value)} /></label><label>{tx('Minutos')}<input inputMode="numeric" value={x.min} onChange={(e) => cambiar(c.clave, 'min', e.target.value)} /></label></div>}</li>) })}</ul></div> })}
        <p className="nota">{salon ? tx('For Her revisa los datos y publica tu salón. Te avisamos por correo.') : tx('Después sube el certificado de cada servicio. Cuando For Her apruebe el primero, tu perfil aparece en la app.')}</p>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="boton primario grande" disabled={ocupado}>{ocupado ? tx('Guardando…') : salon ? tx('Registrar mi salón') : tx('Crear mi perfil')}</button>
        <button type="button" className="boton texto" onClick={() => { setPaso(1); setError('') }}>{tx('Volver')}</button>
      </form>}
    </div>
  )
}

// Correo sin confirmar: al volver a la app, entra sola con lo que la persona acaba de escribir.
// La contraseña vive solo en la memoria de esta pantalla, nunca se guarda.
export function ConfirmaCorreo({ api, correo, pass, alDestino, onEntrar, onVolver, x }) {
  const [msj, setMsj] = useState('')
  const [ocupado, setOcupado] = useState(false)
  async function probar(callada) {
    if (ocupado) return
    setOcupado(true)
    const r = await api.auth.signIn.email({ email: correo, password: pass }).catch(() => ({ error: { status: 0 } }))
    setOcupado(false)
    if (!r.error) { onEntrar(r); return }
    if (!callada) setMsj(r.error.code === 'EMAIL_NOT_VERIFIED' ? x.falta : x.error)
  }
  useEffect(() => { // al regresar del correo, prueba una vez sin que la persona toque nada
    const f = () => { if (document.visibilityState === 'visible') probar(true) }
    document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f)
  })
  async function reenviar() {
    const r = await api.auth.sendVerificationEmail({ email: correo, callbackURL: alDestino }).catch(() => ({ error: true }))
    setMsj(r?.error ? x.error : x.reenviado)
  }
  return <div className="alta-confirma"><h1>{x.titulo}</h1><p>{x.texto} <b>{correo}</b>.</p><ol><li>{x.p1}</li><li>{x.p2}</li></ol>
    {msj && <p className="info" role="status">{msj}</p>}
    <button className="boton btn primario grande" disabled={ocupado} onClick={() => probar(false)}>{ocupado ? '…' : x.listo}</button>
    <button className="boton btn texto link" onClick={reenviar}>{x.reenviar}</button><button className="boton btn texto link" onClick={onVolver}>{x.volver}</button></div>
}
export const TEXTO_CONFIRMA = {
  es: { titulo: 'Confirma tu correo', texto: 'Te enviamos un enlace a', p1: 'Abre el correo y toca el botón. Si no lo ves, mira en spam.', p2: 'Vuelve a esta app: entrarás sola.', listo: 'Ya confirmé mi correo', reenviar: 'Enviar el correo otra vez', reenviado: 'Listo, enviado otra vez.', volver: 'Usar otro correo', falta: 'Todavía no está confirmado. Abre el enlace del correo y vuelve a tocar aquí.', error: 'No se pudo. Espera un minuto e intenta otra vez.' },
  en: { titulo: 'Confirm your email', texto: 'We sent a link to', p1: 'Open the email and tap the button. If you don’t see it, check spam.', p2: 'Come back to this app: you’ll be signed in.', listo: 'I confirmed my email', reenviar: 'Send the email again', reenviado: 'Done, sent again.', volver: 'Use another email', falta: 'Not confirmed yet. Open the link in the email, then tap here again.', error: 'Something went wrong. Wait a minute and try again.' },
  pt: { titulo: 'Confirme seu e-mail', texto: 'Enviamos um link para', p1: 'Abra o e-mail e toque no botão. Se não achar, veja no spam.', p2: 'Volte a este app: você entrará automaticamente.', listo: 'Já confirmei meu e-mail', reenviar: 'Enviar o e-mail de novo', reenviado: 'Pronto, enviado de novo.', volver: 'Usar outro e-mail', falta: 'Ainda não foi confirmado. Abra o link do e-mail e toque aqui de novo.', error: 'Não foi possível. Espere um minuto e tente de novo.' },
}
