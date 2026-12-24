// Entrada al panel del salón (escritorio): bienvenida → inicio de sesión (Google o correo)
// → verificación en 2 pasos (app autenticadora o código de respaldo) → panel.
import { ConfirmaCorreo, TEXTO_CONFIRMA } from '../alta/Alta.jsx'
import { useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import { errorSesion } from '../backend.js'
import { registrar } from '../claveSegura.js'
import { EntrarPasskey } from '../passkeys.jsx'
import { makeT } from '../i18n.js'
import { Mariposa } from '../Marca.jsx'
import { Ico } from './comun.jsx'

const t = makeT('es')
// Cuando se lance a producción se puede volver obligatoria para todas las dueñas.
export const VERIFICACION_OBLIGATORIA = false

export function Splash() {
  return (
    <div className="splash-salon" role="img" aria-label="For Her Panamá para salones">
      <Mariposa size={132} color="#fff" />
      <span className="wordmark">for her</span>
      <span className="panama">PANAMÁ · PARA SALONES</span>
    </div>
  )
}

function Marca() {
  const puntos = [
    ['agenda', 'Agenda del día por estilista y semana completa'],
    ['solicitudes', 'Solicitudes de la app en tiempo real: acepta, asigna y cierra'],
    ['promociones', 'Promociones y tarjetas de regalo con código'],
    ['valor', 'Reporte de lo que For Her le trae a tu salón'],
  ]
  return (
    <aside className="acceso-marca">
      <div className="acceso-logo"><Mariposa size={84} color="#fff" /><div><span className="wordmark">for her</span><span className="panama">PANAMÁ</span></div></div>
      <h1>Tu salón, organizado en una sola pantalla.</h1>
      <ul>{puntos.map(([i, txt]) => <li key={i}><span className="punto"><Ico n={i} /></span>{txt}</li>)}</ul>
      <p className="pie">Plataforma web para salones y profesionales de belleza · Mismo sistema que la app de las clientas</p>
    </aside>
  )
}

function Google({ onClick, activo, cargando }) {
  return (
    <button type="button" className="boton google" onClick={onClick} disabled={cargando} title={activo ? '' : 'Se activa cuando For Her configure la cuenta de Google'}>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="2.4" /><path d="M12 12h9" stroke="currentColor" strokeWidth="2.4" /></svg>
      Continuar con Google
    </button>
  )
}

// Paso 1: inicio de sesión o registro
export function Entrar({ api, onListo, onDosPasos }) {
  const [modo, setModo] = useState(() => (new URLSearchParams(window.location.search).has('unirme') ? 'registro' : 'login'))
  const [f, setF] = useState({ correo: '', pass: '', nombre: '' })
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [google, setGoogle] = useState(false)

  useEffect(() => {
    api.auth.getMethods?.().then(({ data }) => setGoogle(!!data?.social?.some((p) => (p.id ?? p.provider ?? p) === 'google'))).catch(() => {})
    const r = api.auth.getRedirectResult?.()
    if (r?.data?.twoFactorRedirect) onDosPasos(r.data.twoFactorMethods ?? ['totp'])
    else if (r?.error) setError('Para entrar con verificación en 2 pasos usa tu correo y contraseña.')
  }, [api, onDosPasos])

  const [confirmar, setConfirmar] = useState(false)
  async function conGoogle() {
    setError(''); setInfo('')
    if (!google) { setInfo('El acceso con Google se activa cuando For Her conecte su cuenta de Google. Mientras tanto entra con tu correo y contraseña.'); return }
    setEnviando(true)
    const { data, error: er } = await api.auth.signIn.social({ provider: 'google', callbackURL: `${window.location.origin}/salon/` })
    if (er || !data?.url) { setEnviando(false); setError('No se pudo abrir Google. Intenta de nuevo o entra con tu correo.'); return }
    window.location.assign(data.url)
  }

  async function enviar(e) {
    e.preventDefault(); setError(''); setInfo(''); setEnviando(true)
    try {
      const correo = f.correo.trim()
      if (modo === 'registro') {
        const r = await registrar(api, { email: correo, password: f.pass, name: f.nombre.trim() || correo.split('@')[0], callbackURL: `${window.location.origin}/salon/` })
        if (r.error) { setError(errorSesion(r.error, t)); return }
        if (!r.data?.session) { setConfirmar(true); return }
        await onListo({ nueva: true, pass: f.pass })
        return
      }
      const r = await api.auth.signIn.email({ email: correo, password: f.pass })
      if (r.error?.code === 'EMAIL_NOT_VERIFIED') { setConfirmar(true); return }
      if (r.error) { setError(errorSesion(r.error, t)); return }
      if (r.data?.twoFactorRedirect) { onDosPasos(r.data.twoFactorMethods ?? ['totp']); return }
      await onListo({ pass: f.pass })
    } finally { setEnviando(false) }
  }

  if (confirmar) return <div className="acceso"><Marca /><main className="acceso-form"><div className="caja-acceso"><ConfirmaCorreo api={api} correo={f.correo.trim()} pass={f.pass} alDestino={`${window.location.origin}/salon/`} x={TEXTO_CONFIRMA.es}
    onEntrar={(r) => (r.data?.twoFactorRedirect ? onDosPasos(r.data.twoFactorMethods ?? ['totp']) : onListo({ pass: f.pass }))} onVolver={() => { setConfirmar(false); setModo('registro') }} /></div></main></div>
  return (
    <div className="acceso">
      <Marca />
      <main className="acceso-form">
        <form className="caja-acceso" onSubmit={enviar}>
          <p className="paso">{modo === 'login' ? 'Paso 1 de 2 · Identifícate' : 'Crea la cuenta de tu salón'}</p>
          <h2>{modo === 'login' ? 'Bienvenida de vuelta' : 'Empieza con For Her'}</h2>
          <p className="nota">{modo === 'login' ? 'Entra al panel de tu salón.' : 'Con esta cuenta administras tu salón o tu servicio a domicilio.'}</p>
          {modo === 'login' && <EntrarPasskey api={api} onListo={() => onListo({})} onDosPasos={onDosPasos} onError={setError} />}
          <Google onClick={conGoogle} activo={google} cargando={enviando} />
          <div className="separador"><span>o con tu correo</span></div>
          {modo === 'registro' && <label>Nombre<input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} autoComplete="name" /></label>}
          <label>Correo<input type="email" required value={f.correo} onChange={(e) => setF({ ...f, correo: e.target.value })} autoComplete="email" autoFocus /></label>
          <label>Contraseña<input type="password" required minLength={modo === 'registro' ? 10 : 1} value={f.pass} onChange={(e) => setF({ ...f, pass: e.target.value })} autoComplete={modo === 'registro' ? 'new-password' : 'current-password'} /></label>
          {modo === 'registro' && <p className="nota">Mínimo 10 caracteres. Después te pediremos activar la verificación en 2 pasos.</p>}
          {error && <p className="error" role="alert">{error}</p>}
          {info && <p className="info" role="status">{info}</p>}
          <button className="boton primario grande" disabled={enviando}>{enviando ? 'Un momento…' : modo === 'registro' ? 'Crear cuenta' : 'Continuar'}</button>
          {modo === 'login' && <a className="boton texto" href="/clave/?salon">¿Olvidaste tu contraseña?</a>}
          <button type="button" className="boton texto" onClick={() => { setModo(modo === 'login' ? 'registro' : 'login'); setError(''); setInfo('') }}>
            {modo === 'login' ? '¿Tu salón aún no tiene cuenta? Créala aquí' : 'Ya tengo cuenta'}
          </button>
          <p className="seguro"><Ico n="candado" />Conexión cifrada · Verificación en 2 pasos</p>
        </form>
        <a className="volver-app" href="/">¿Eres clienta? Ir a la app de For Her</a>
      </main>
    </div>
  )
}

function CajasCodigo({ valor, onCambio, onCompleto }) {
  const refs = useRef([])
  const d = valor.padEnd(6, ' ').split('')
  function poner(i, v) {
    const solo = v.replace(/\D/g, '')
    if (solo.length > 1) { const n = solo.slice(0, 6); onCambio(n); if (n.length === 6) onCompleto?.(n); refs.current[Math.min(n.length, 5)]?.focus(); return }
    const arr = valor.padEnd(6, ' ').split(''); arr[i] = solo || ' '
    const n = arr.join('').replace(/\s+$/, '').replace(/\s/g, '')
    onCambio(n)
    if (solo && i < 5) refs.current[i + 1]?.focus()
    if (n.length === 6) onCompleto?.(n)
  }
  return (
    <div className="cajas-codigo" role="group" aria-label="Código de 6 dígitos">
      {d.map((c, i) => (
        <input key={i} ref={(el) => (refs.current[i] = el)} inputMode="numeric" autoComplete={i === 0 ? 'one-time-code' : 'off'} maxLength={6} value={c.trim()}
          aria-label={`Dígito ${i + 1}`} autoFocus={i === 0}
          onChange={(e) => poner(i, e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Backspace' && !c.trim() && i > 0) refs.current[i - 1]?.focus() }} />
      ))}
    </div>
  )
}

// Paso 2: verificación en 2 pasos al iniciar sesión
export function DosPasos({ api, metodos, onListo, onVolver }) {
  const [modo, setModo] = useState(metodos.includes('totp') ? 'totp' : 'otp')
  const [codigo, setCodigo] = useState('')
  const [confiar, setConfiar] = useState(true)
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [enviado, setEnviado] = useState(false)

  async function verificar(c = codigo) {
    setError(''); setEnviando(true)
    const tf = api.auth.twoFactor
    const r = modo === 'respaldo' ? await tf.verifyBackupCode({ code: c.trim(), trustDevice: confiar })
      : modo === 'otp' ? await tf.verifyOtp({ code: c, trustDevice: confiar })
        : await tf.verifyTotp({ code: c, trustDevice: confiar })
    setEnviando(false)
    if (r.error) { setError('El código no es correcto o ya venció. Revisa tu app e intenta con el código nuevo.'); setCodigo(''); return }
    await onListo()
  }
  async function porCorreo() {
    setModo('otp'); setCodigo(''); setError('')
    const r = await api.auth.twoFactor.sendOtp({ trustDevice: confiar })
    if (r.error) setError('No se pudo enviar el código por correo. Usa tu app autenticadora o un código de respaldo.'); else setEnviado(true)
  }

  return (
    <div className="acceso">
      <Marca />
      <main className="acceso-form">
        <form className="caja-acceso" onSubmit={(e) => { e.preventDefault(); verificar() }}>
          <p className="paso">Paso 2 de 2 · Verificación</p>
          <div className="icono-paso"><Ico n="candado" /></div>
          <h2>Confirma que eres tú</h2>
          {modo === 'totp' && <p className="nota">Abre tu app autenticadora (Google Authenticator, Microsoft Authenticator…) y escribe el código de 6 dígitos de <b>For Her Panamá</b>.</p>}
          {modo === 'otp' && <p className="nota">{enviado ? 'Te enviamos un código de 6 dígitos a tu correo.' : 'Enviando el código a tu correo…'}</p>}
          {modo === 'respaldo' && <p className="nota">Escribe uno de los códigos de respaldo que guardaste al activar la verificación. Cada uno sirve una sola vez.</p>}
          {modo === 'respaldo'
            ? <label>Código de respaldo<input value={codigo} onChange={(e) => setCodigo(e.target.value)} autoFocus placeholder="xxxxx-xxxxx" /></label>
            : <CajasCodigo valor={codigo} onCambio={setCodigo} onCompleto={(c) => verificar(c)} />}
          <label className="check"><input type="checkbox" checked={confiar} onChange={(e) => setConfiar(e.target.checked)} />Confiar en este equipo por 30 días</label>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="boton primario grande" disabled={enviando || (modo !== 'respaldo' && codigo.length !== 6) || !codigo}>{enviando ? 'Verificando…' : 'Verificar y entrar'}</button>
          <div className="otras">
            {modo !== 'totp' && metodos.includes('totp') && <button type="button" className="boton texto" onClick={() => { setModo('totp'); setCodigo('') }}>Usar mi app autenticadora</button>}
            {modo !== 'otp' && metodos.includes('otp') && <button type="button" className="boton texto" onClick={porCorreo}>Enviarme el código por correo</button>}
            {modo !== 'respaldo' && <button type="button" className="boton texto" onClick={() => { setModo('respaldo'); setCodigo('') }}>Usar un código de respaldo</button>}
            <button type="button" className="boton texto" onClick={onVolver}>Volver</button>
          </div>
        </form>
      </main>
    </div>
  )
}

// Activar la verificación en 2 pasos (primera vez o desde Ajustes › Seguridad)
export function ConfigurarDosPasos({ api, passInicial = '', onListo, onOmitir, enPanel, omitir, listo }) {
  const [paso, setPaso] = useState(passInicial ? 'cargando' : 'clave')
  const [pass, setPass] = useState(passInicial)
  const [datos, setDatos] = useState(null)
  const [qr, setQr] = useState('')
  const [codigo, setCodigo] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [guardados, setGuardados] = useState(false)

  async function empezar(p = pass) {
    setError(''); setEnviando(true)
    const r = await api.auth.twoFactor.enable({ password: p, issuer: 'For Her Panamá' })
    setEnviando(false)
    if (r.error || !r.data) { setPaso('clave'); setError(r.error?.code === 'INVALID_PASSWORD' || r.error?.status === 400 ? 'La contraseña no es correcta.' : 'No se pudo iniciar la activación. Intenta de nuevo.'); return }
    setDatos(r.data)
    setQr(await QRCode.toDataURL(r.data.totpURI, { margin: 1, width: 220, color: { dark: '#2b0a1d', light: '#ffffff' } }))
    setPaso('qr')
  }
  useEffect(() => { if (passInicial) empezar(passInicial) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  async function verificar(c = codigo) {
    setError(''); setEnviando(true)
    const r = await api.auth.twoFactor.verifyTotp({ code: c, trustDevice: true })
    setEnviando(false)
    if (r.error) { setError('El código no coincide. Espera al siguiente código de la app e inténtalo de nuevo.'); setCodigo(''); return }
    setPaso('respaldo')
  }
  const secreto = datos ? new URL(datos.totpURI.replace('otpauth://', 'https://x/')).searchParams.get('secret') : ''
  const descargar = () => {
    const txt = `For Her Panamá · Códigos de respaldo\nCada código sirve una sola vez. Guárdalos en un lugar seguro.\n\n${datos.backupCodes.join('\n')}\n`
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/plain' })); a.download = 'for-her-codigos-respaldo.txt'; a.click()
    setGuardados(true)
  }

  const cuerpo = (
    <div className={`caja-acceso ${enPanel ? 'en-panel' : 'ancha'}`}>
      <p className="paso">Seguridad de tu cuenta</p>
      <h2>Activa la verificación en 2 pasos</h2>
      <ol className="pasos-2fa">
        <li className={paso === 'clave' || paso === 'cargando' ? 'actual' : 'hecho'}>Confirma tu contraseña</li>
        <li className={paso === 'qr' ? 'actual' : paso === 'respaldo' ? 'hecho' : ''}>Escanea el código QR</li>
        <li className={paso === 'respaldo' ? 'actual' : ''}>Guarda tus códigos de respaldo</li>
      </ol>
      {(paso === 'clave' || paso === 'cargando') && (
        <form onSubmit={(e) => { e.preventDefault(); empezar() }} className="formulario">
          <p className="nota">Además de tu contraseña, te pediremos un código de tu celular cada vez que entres desde un equipo nuevo. Así nadie más puede ver la agenda ni los datos de tus clientas.</p>
          <label>Contraseña<input type="password" required value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="current-password" autoFocus /></label>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="boton primario grande" disabled={enviando || !pass}>{enviando ? 'Un momento…' : 'Continuar'}</button>
        </form>
      )}
      {paso === 'qr' && datos && (
        <form onSubmit={(e) => { e.preventDefault(); verificar() }} className="qr-paso">
          <div className="qr-caja"><img src={qr} alt="Código QR para tu app autenticadora" width={220} height={220} /></div>
          <div>
            <p className="nota"><b>1.</b> Instala en tu celular <b>Google Authenticator</b> o <b>Microsoft Authenticator</b>. En iPhone también sirve <b>Contraseñas</b> de Apple.</p>
            <p className="nota"><b>2.</b> Toca <b>+</b> y escanea este código. Aparecerá “For Her Panamá”.</p>
            <a className="boton texto" href={datos.totpURI}>¿Estás en el celular? Abrir en mi app autenticadora</a>
            <p className="nota">¿No puedes escanear? Escribe esta clave: <code className="clave">{secreto?.match(/.{1,4}/g)?.join(' ')}</code></p>
            <p className="nota"><b>3.</b> Escribe el código de 6 dígitos que muestra la app:</p>
            <CajasCodigo valor={codigo} onCambio={setCodigo} onCompleto={(c) => verificar(c)} />
            {error && <p className="error" role="alert">{error}</p>}
            <button className="boton primario grande" disabled={enviando || codigo.length !== 6}>{enviando ? 'Verificando…' : 'Activar'}</button>
          </div>
        </form>
      )}
      {paso === 'respaldo' && datos && (
        <div className="formulario">
          <p className="ok-grande">✓ Verificación en 2 pasos activada</p>
          <p className="nota">Si pierdes tu celular, entra con uno de estos códigos. Cada uno sirve una sola vez. Guárdalos ahora: no los volveremos a mostrar.</p>
          <ul className="codigos-respaldo">{datos.backupCodes.map((c) => <li key={c}><code>{c}</code></li>)}</ul>
          <div className="acciones">
            <button type="button" className="boton" onClick={descargar}>Descargar (.txt)</button>
            <button type="button" className="boton" onClick={() => navigator.clipboard?.writeText(datos.backupCodes.join('\n')).then(() => setGuardados(true))}>Copiar</button>
            <button type="button" className="boton primario" disabled={!guardados} onClick={onListo}>{listo ?? (enPanel ? 'Listo' : 'Entrar a mi panel')}</button>
          </div>
          {!guardados && <p className="nota">Descarga o copia los códigos para continuar.</p>}
        </div>
      )}
      {onOmitir && paso !== 'respaldo' && <button type="button" className="boton texto" onClick={onOmitir}>{omitir ? omitir : VERIFICACION_OBLIGATORIA ? 'Cerrar sesión' : 'Ahora no (te lo recordaremos)'}</button>}
    </div>
  )
  if (enPanel) return cuerpo
  return <div className="acceso"><Marca /><main className="acceso-form">{cuerpo}</main></div>
}
