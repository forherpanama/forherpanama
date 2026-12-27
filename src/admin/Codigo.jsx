// Código propio de administración: una app autenticadora que solo sirve aquí. El servidor lo comprueba (server/codigo.mjs).
import { useState } from 'react'
import QRCode from 'qrcode'
import { PASE_ADMIN } from '../backend.js'
import { CajasCodigo } from '../salon/Acceso.jsx'

export async function pedirCodigo(api, cuerpo) {
  const token = (await api.auth.getSession().catch(() => null))?.data?.session?.access_token
  return fetch('/api/admin/codigo', { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) })
    .then((r) => r.json()).catch(() => ({ resultado: 'error' }))
}
// abierta: este navegador ya escribió el código · pide: falta escribirlo · nuevo: falta crearlo
export async function estadoCodigo(api) {
  const { data, error } = await api.rpc('admin_sesion_abierta')
  return error ? 'error' : data ? 'abierta' : (await pedirCodigo(api, { accion: 'estado' })).resultado
}
export async function cerrarCodigo(api) {
  const pase = sessionStorage.getItem(PASE_ADMIN)
  if (pase) await pedirCodigo(api, { accion: 'cerrar', pase })
  sessionStorage.removeItem(PASE_ADMIN)
}
const MENSAJE = { codigo: 'El código no es correcto o ya se usó. Espera el siguiente e inténtalo de nuevo.', espera: 'Demasiados intentos. Espera 15 minutos e inténtalo de nuevo.', ya_existe: 'Esta cuenta ya tiene su código de administración. Vuelve a entrar.' }

export function CodigoAdministracion({ api, estado, onListo, onSalir }) {
  const [clave, setClave] = useState(null)
  const [codigo, setCodigo] = useState('')
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const conocido = estado === 'nuevo' || estado === 'pide'
  const decir = (r) => setError(MENSAJE[r] ?? 'No se pudo completar. Revisa tu conexión e inténtalo de nuevo.')

  async function crear() {
    setError(''); setOcupado(true)
    const r = await pedirCodigo(api, { accion: 'crear' })
    if (r.resultado === 'creado') setClave({ ...r, qr: await QRCode.toDataURL(r.enlace, { margin: 1, width: 220, color: { dark: '#2b0a1d', light: '#ffffff' } }) }); else decir(r.resultado)
    setOcupado(false)
  }
  async function confirmar(c = codigo) {
    if (ocupado) return
    setError(''); setOcupado(true)
    const r = await pedirCodigo(api, { accion: 'confirmar', codigo: c })
    if (r.resultado === 'abierta') { sessionStorage.setItem(PASE_ADMIN, r.pase); await onListo(); return }
    setOcupado(false); setCodigo(''); decir(r.resultado)
  }
  const escribir = <>
    <CajasCodigo valor={codigo} onCambio={setCodigo} onCompleto={confirmar} />
    {error && <p className="error" role="alert">{error}</p>}
    <button className="boton primario grande" disabled={ocupado || codigo.length !== 6}>{ocupado ? 'Verificando…' : 'Entrar a administración'}</button>
  </>
  return (
    <main className="pag-clave">
      <form className={`caja-acceso ${clave ? 'ancha' : ''}`} onSubmit={(e) => { e.preventDefault(); if (clave || estado === 'pide') confirmar() }}>
        <p className="paso">Administración</p>
        <h1>{estado === 'nuevo' ? 'Crea tu código de administración' : 'Código de administración'}</h1>
        {!conocido && <><p className="error" role="alert">No se pudo comprobar tu código. Revisa tu conexión.</p><button type="button" className="boton primario grande" onClick={onListo}>Intentar de nuevo</button></>}
        {estado === 'pide' && <><p className="nota">Abre tu app autenticadora y escribe el código de <b>For Her Administración</b>. No es el mismo de tu cuenta.</p>{escribir}</>}
        {estado === 'nuevo' && !clave && <><p className="nota">Aquí se ven los datos de todas las clientas y negocios. Por eso esta parte pide un código aparte, de tu app autenticadora. Lo creas una sola vez.</p>
          {error && <p className="error" role="alert">{error}</p>}
          <button type="button" className="boton primario grande" disabled={ocupado} onClick={crear}>{ocupado ? 'Un momento…' : 'Crear mi código'}</button></>}
        {estado === 'nuevo' && clave && <div className="qr-paso">
          <div className="qr-caja"><img src={clave.qr} alt="Código QR para tu app autenticadora" width={220} height={220} /></div>
          <div>
            <p className="nota"><b>1.</b> En tu app autenticadora toca <b>+</b> y escanea este código. Aparecerá <b>For Her Administración</b>.</p>
            <a className="boton texto" href={clave.enlace}>¿Estás en el celular? Abrir en mi app autenticadora</a>
            <p className="nota"><b>2.</b> Guarda esta clave en un lugar seguro. Si cambias de celular, la necesitas para volver a agregarlo: <code className="clave">{clave.secreto.match(/.{1,4}/g).join(' ')}</code></p>
            <p className="nota"><b>3.</b> Escribe el código de 6 dígitos que muestra la app:</p>
            {escribir}
          </div>
        </div>}
        <button type="button" className="boton texto" onClick={onSalir}>Cerrar sesión</button>
      </form>
    </main>
  )
}
