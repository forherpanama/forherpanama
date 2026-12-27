// Cuenta › Seguridad de la app de clientas: passkeys, verificación en 2 pasos y contraseña. Todo es opcional.
// PasoDos es la segunda pantalla del inicio de sesión para quien activó la verificación en cualquiera de las apps.
import { useState } from 'react'
import { EMISOR } from './emisor.js'
import { MisPasskeys, usePasskeys } from './passkeys.jsx'

const T = {
  es: { titulo: 'Seguridad', volver: 'Volver', ingresa: 'Inicia sesión para ver esta sección.', entrar: 'Iniciar sesión',
    dp: 'Verificación en 2 pasos', on: 'Activada', off: 'Desactivada', dpNota: 'Además de tu contraseña, te pedimos un código de tu app autenticadora (Google Authenticator, Microsoft Authenticator o Contraseñas de Apple) al entrar desde un equipo nuevo.',
    activar: 'Activar', desactivar: 'Desactivar', nuevos: 'Nuevos códigos de respaldo', clave: 'Contraseña', seguir: 'Continuar', cancelar: 'Cancelar', malClave: 'La contraseña no es correcta.', fallo: 'No se pudo completar. Intenta de nuevo.',
    paso1: 'Agrega For Her a tu app autenticadora:', abrir: 'Abrir en mi app autenticadora', escanea: 'O escanea este código desde otro celular.', escribe: '¿No funciona? Escribe esta clave en tu app:', paso2: 'Escribe el código de 6 dígitos que muestra la app', verificar: 'Verificar', malCodigo: 'El código no coincide. Espera el siguiente e intenta de nuevo.',
    lista: 'Verificación en 2 pasos activada', respaldo: 'Si pierdes tu celular, entra con uno de estos códigos. Cada uno sirve una vez. Guárdalos ahora: no los volveremos a mostrar.', copiar: 'Copiar códigos', copiados: 'Códigos copiados', listo: 'Ya los guardé', apagada: 'Verificación en 2 pasos desactivada', apagar: 'Tu cuenta quedará protegida solo con la contraseña.',
    pass: 'Contraseña', passNota: 'Te enviamos un enlace a tu correo para crear una nueva.', cambiar: 'Cambiar contraseña', enviado: 'Enlace enviado. Revisa tu correo.',
    eres: 'Confirma que eres tú', codigoApp: 'Escribe el código de 6 dígitos de tu app autenticadora.', codigoResp: 'Escribe uno de tus códigos de respaldo.', confiar: 'Confiar en este dispositivo por 30 días', usarResp: 'Usar un código de respaldo', usarApp: 'Usar mi app autenticadora', codigo: 'Código', aviso: 'No compartas este código: For Her nunca te lo pide por WhatsApp ni por llamada.', malResp: 'El código de respaldo no es correcto o ya se usó. Escríbelo igual, con guion, mayúsculas y minúsculas. Si generaste códigos nuevos, los anteriores ya no sirven.', usarCorreo: 'Recibir un código por correo', enviandoC: 'Enviando el código a tu correo…', codigoCorreo: 'Escribe el código de 6 dígitos que enviamos a tu correo. Si no lo ves, revisa el correo no deseado.', otro: 'Enviar otro código', noCorreo: 'No se pudo enviar el código. Intenta de nuevo o usa tu app autenticadora.', malCorreo: 'El código no es correcto o ya venció. Revísalo o pide otro.', espera: 'Demasiados intentos. Espera unos minutos e intenta de nuevo.' },
  en: { titulo: 'Security', volver: 'Back', ingresa: 'Sign in to see this section.', entrar: 'Sign in',
    dp: 'Two-step verification', on: 'On', off: 'Off', dpNota: 'Besides your password, we ask for a code from your authenticator app (Google Authenticator, Microsoft Authenticator or Apple Passwords) when you sign in on a new device.',
    activar: 'Turn on', desactivar: 'Turn off', nuevos: 'New backup codes', clave: 'Password', seguir: 'Continue', cancelar: 'Cancel', malClave: 'The password is not correct.', fallo: 'It could not be completed. Try again.',
    paso1: 'Add For Her to your authenticator app:', abrir: 'Open in my authenticator app', escanea: 'Or scan this code from another phone.', escribe: 'Not working? Type this key in your app:', paso2: 'Enter the 6-digit code shown in the app', verificar: 'Verify', malCodigo: 'The code does not match. Wait for the next one and try again.',
    lista: 'Two-step verification is on', respaldo: 'If you lose your phone, sign in with one of these codes. Each works once. Save them now: we will not show them again.', copiar: 'Copy codes', copiados: 'Codes copied', listo: 'I saved them', apagada: 'Two-step verification is off', apagar: 'Your account will be protected by your password only.',
    pass: 'Password', passNota: 'We send a link to your email to create a new one.', cambiar: 'Change password', enviado: 'Link sent. Check your email.',
    eres: 'Confirm it is you', codigoApp: 'Enter the 6-digit code from your authenticator app.', codigoResp: 'Enter one of your backup codes.', confiar: 'Trust this device for 30 days', usarResp: 'Use a backup code', usarApp: 'Use my authenticator app', codigo: 'Code', aviso: 'Do not share this code: For Her never asks for it by WhatsApp or phone.', malResp: 'The backup code is wrong or was already used. Type it exactly, with the hyphen, upper and lower case. If you created new codes, the old ones no longer work.', usarCorreo: 'Get a code by email', enviandoC: 'Sending the code to your email…', codigoCorreo: 'Enter the 6-digit code we sent to your email. If you do not see it, check your spam folder.', otro: 'Send another code', noCorreo: 'The code could not be sent. Try again or use your authenticator app.', malCorreo: 'The code is wrong or has expired. Check it or ask for another.', espera: 'Too many attempts. Wait a few minutes and try again.' },
  pt: { titulo: 'Segurança', volver: 'Voltar', ingresa: 'Entre para ver esta seção.', entrar: 'Entrar',
    dp: 'Verificação em 2 etapas', on: 'Ativada', off: 'Desativada', dpNota: 'Além da senha, pedimos um código do seu app autenticador (Google Authenticator, Microsoft Authenticator ou Senhas da Apple) ao entrar em um dispositivo novo.',
    activar: 'Ativar', desactivar: 'Desativar', nuevos: 'Novos códigos de reserva', clave: 'Senha', seguir: 'Continuar', cancelar: 'Cancelar', malClave: 'A senha não está correta.', fallo: 'Não foi possível concluir. Tente de novo.',
    paso1: 'Adicione o For Her ao seu app autenticador:', abrir: 'Abrir no meu app autenticador', escanea: 'Ou escaneie este código com outro celular.', escribe: 'Não funciona? Digite esta chave no app:', paso2: 'Digite o código de 6 dígitos que o app mostra', verificar: 'Verificar', malCodigo: 'O código não confere. Espere o próximo e tente de novo.',
    lista: 'Verificação em 2 etapas ativada', respaldo: 'Se perder o celular, entre com um destes códigos. Cada um vale uma vez. Guarde-os agora: não vamos mostrá-los de novo.', copiar: 'Copiar códigos', copiados: 'Códigos copiados', listo: 'Já guardei', apagada: 'Verificação em 2 etapas desativada', apagar: 'Sua conta ficará protegida só pela senha.',
    pass: 'Senha', passNota: 'Enviamos um link ao seu e-mail para criar uma nova.', cambiar: 'Trocar senha', enviado: 'Link enviado. Confira seu e-mail.',
    eres: 'Confirme que é você', codigoApp: 'Digite o código de 6 dígitos do seu app autenticador.', codigoResp: 'Digite um dos seus códigos de reserva.', confiar: 'Confiar neste dispositivo por 30 dias', usarResp: 'Usar um código de reserva', usarApp: 'Usar meu app autenticador', codigo: 'Código', aviso: 'Não compartilhe este código: o For Her nunca o pede por WhatsApp ou ligação.', malResp: 'O código de reserva não está correto ou já foi usado. Digite-o igual, com hífen, maiúsculas e minúsculas. Se você gerou códigos novos, os anteriores não valem mais.', usarCorreo: 'Receber um código por e-mail', enviandoC: 'Enviando o código ao seu e-mail…', codigoCorreo: 'Digite o código de 6 dígitos que enviamos ao seu e-mail. Se não o encontrar, confira o spam.', otro: 'Enviar outro código', noCorreo: 'Não foi possível enviar o código. Tente de novo ou use seu app autenticador.', malCorreo: 'O código não está correto ou já venceu. Confira ou peça outro.', espera: 'Muitas tentativas. Espere alguns minutos e tente de novo.' },
}
const de = (lang) => T[lang] ?? T.es
const Cab = ({ titulo, volver, onVolver }) => <header className="cabecera"><button className="icon-btn" onClick={onVolver} aria-label={volver}><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg></button><h1 data-vt="cabecera|titulo">{titulo}</h1></header>
const Codigo = ({ t, valor, onCambio, foco = true }) => <input className="dp-codigo" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus={foco} aria-label={t.codigo} value={valor} onChange={(e) => onCambio(e.target.value.replace(/\D/g, '').slice(0, 6))} />

export function PasoDos({ api, lang, metodos = ['totp'], onListo, onVolver }) {
  const t = de(lang)
  const [modo, setModo] = useState('totp')   // totp · otp (código por correo) · resp (código de respaldo)
  const [codigo, setCodigo] = useState('')
  const [confiar, setConfiar] = useState(true)
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const resp = modo === 'resp', otp = modo === 'otp', porCorreo = metodos.includes('otp')
  const cambiar = (m) => { setModo(m); setCodigo(''); setError('') }
  async function enviarCorreo() {
    cambiar('otp'); setOcupado(true)
    const r = await api.auth.twoFactor.sendOtp({ trustDevice: confiar })
    setOcupado(false)
    if (r.error) setError(r.error.status === 429 ? t.espera : t.noCorreo)
  }
  async function verificar(e) {
    e.preventDefault(); setError(''); setOcupado(true)
    const f = api.auth.twoFactor, r = await (resp ? f.verifyBackupCode : otp ? f.verifyOtp : f.verifyTotp).call(f, { code: codigo.trim(), trustDevice: confiar })
    if (r.error) { setOcupado(false); setError(r.error.status === 429 ? t.espera : otp ? t.malCorreo : resp ? t.malResp : t.malCodigo); setCodigo(''); return }
    await onListo()
  }
  return <section className="pantalla"><Cab titulo={t.eres} volver={t.volver} onVolver={onVolver} />
    <form className="form dos-pasos-c" onSubmit={verificar}><p className="nota" role="status">{resp ? t.codigoResp : !otp ? t.codigoApp : ocupado && !codigo ? t.enviandoC : t.codigoCorreo}</p>
      {resp ? <input value={codigo} autoFocus aria-label={t.codigo} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} onChange={(e) => setCodigo(e.target.value)} /> : <Codigo key={modo} t={t} valor={codigo} onCambio={setCodigo} />}
      <label className="check"><input type="checkbox" checked={confiar} onChange={(e) => setConfiar(e.target.checked)} /><span>{t.confiar}</span></label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn primario" disabled={ocupado || (resp ? !codigo.trim() : codigo.length !== 6)}>{t.verificar}</button>
      {porCorreo && !resp && <button type="button" className="btn link" disabled={ocupado} onClick={enviarCorreo}>{otp ? t.otro : t.usarCorreo}</button>}
      <button type="button" className="btn link" onClick={() => cambiar(modo === 'totp' ? 'resp' : 'totp')}>{modo === 'totp' ? t.usarResp : t.usarApp}</button>
      <p className="nota">{t.aviso}</p></form></section>
}

export default function SeguridadCuenta({ api, lang, sesion, onVolver, setAviso, pedirLogin }) {
  const t = de(lang)
  const hayPk = usePasskeys(api)
  const [activa, setActiva] = useState(!!sesion?.user?.twoFactorEnabled)
  const [paso, setPaso] = useState(null)   // activar | qr | respaldo | desactivar | nuevos
  const [pass, setPass] = useState('')
  const [d, setD] = useState(null)
  const [codigo, setCodigo] = useState('')
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [enviado, setEnviado] = useState(false)
  if (!sesion) return <section className="pantalla-perfil"><Cab titulo={t.titulo} volver={t.volver} onVolver={onVolver} /><p className="nota">{t.ingresa}</p><button className="btn primario" onClick={pedirLogin}>{t.entrar}</button></section>
  const cerrar = () => { setPaso(null); setPass(''); setCodigo(''); setError(''); setD(null) }
  const abrir = (p) => { cerrar(); setPaso(p) }
  async function conClave(e) {
    e.preventDefault(); setError(''); setOcupado(true)
    const f = api.auth.twoFactor
    const r = paso === 'activar' ? await f.enable({ password: pass, issuer: EMISOR }) : paso === 'desactivar' ? await f.disable({ password: pass }) : await f.generateBackupCodes({ password: pass })
    setOcupado(false)
    if (r.error) { setError(r.error.status === 0 ? t.fallo : t.malClave); return }
    setPass('')
    if (paso === 'desactivar') { setActiva(false); cerrar(); setAviso(t.apagada); return }
    if (paso === 'nuevos') { setD({ codigos: r.data?.backupCodes ?? [] }); setPaso('respaldo'); return }
    const { default: QR } = await import('qrcode')
    setD({ uri: r.data.totpURI, codigos: r.data.backupCodes, clave: new URL(r.data.totpURI.replace('otpauth://', 'https://x/')).searchParams.get('secret') ?? '', qr: await QR.toDataURL(r.data.totpURI, { margin: 1, width: 190 }) })
    setPaso('qr')
  }
  async function verificar(e) {
    e.preventDefault(); setError(''); setOcupado(true)
    const r = await api.auth.twoFactor.verifyTotp({ code: codigo, trustDevice: true }); setOcupado(false)
    if (r.error) { setError(t.malCodigo); setCodigo(''); return }
    setActiva(true); setPaso('respaldo')
  }
  async function cambiarClave() {
    const r = await api.auth.requestPasswordReset({ email: sesion.user.email, redirectTo: `${window.location.origin}/clave/` }).catch((e) => ({ error: e }))
    if (r?.error) setAviso(t.fallo); else setEnviado(true)
  }
  return <section className="pantalla-perfil"><Cab titulo={t.titulo} volver={t.volver} onVolver={onVolver} />
    <MisPasskeys api={api} lang={lang} boton="btn secundario mini" primario="btn primario" setAviso={setAviso} />
    <h2 className="sub-perfil">{t.dp} · {activa ? t.on : t.off}</h2>
    <div className="dos-pasos-c"><p className="nota">{t.dpNota}</p>
      {!paso && (activa ? <div className="dos"><button className="btn secundario" onClick={() => abrir('nuevos')}>{t.nuevos}</button><button className="btn secundario" onClick={() => abrir('desactivar')}>{t.desactivar}</button></div>
        : <button className={`btn ${hayPk ? 'secundario' : 'primario'}`} onClick={() => abrir('activar')}>{t.activar}</button>)}
      {['activar', 'desactivar', 'nuevos'].includes(paso) && <form className="form" onSubmit={conClave}>{paso === 'desactivar' && <p className="nota">{t.apagar}</p>}
        <label>{t.clave}<input type="password" required autoFocus autoComplete="current-password" value={pass} onChange={(e) => setPass(e.target.value)} /></label>{error && <p className="error" role="alert">{error}</p>}
        <div className="dos"><button className="btn primario" disabled={ocupado || !pass}>{paso === 'desactivar' ? t.desactivar : t.seguir}</button><button type="button" className="btn secundario" onClick={cerrar}>{t.cancelar}</button></div></form>}
      {paso === 'qr' && <form className="form dos-pasos-c" onSubmit={verificar}><p><b>1.</b> {t.paso1}</p><a className="btn secundario" href={d.uri}>{t.abrir}</a><p className="nota">{t.escanea}</p><img className="dp-qr" src={d.qr} width="190" height="190" alt="QR" />
        <p className="nota">{t.escribe} <code className="dp-clave">{d.clave.match(/.{1,4}/g)?.join(' ')}</code></p><p><b>2.</b> {t.paso2}</p><Codigo t={t} valor={codigo} onCambio={setCodigo} foco={false} />{error && <p className="error" role="alert">{error}</p>}
        <div className="dos"><button className="btn primario" disabled={ocupado || codigo.length !== 6}>{t.verificar}</button><button type="button" className="btn secundario" onClick={cerrar}>{t.cancelar}</button></div></form>}
      {paso === 'respaldo' && <>{activa && <p className="ok">✓ {t.lista}</p>}<p className="nota">{t.respaldo}</p><ul className="dp-resp">{d.codigos.map((c) => <li key={c}><code>{c}</code></li>)}</ul>
        <div className="dos"><button className="btn secundario" onClick={() => navigator.clipboard?.writeText(d.codigos.join('\n')).then(() => setAviso(t.copiados))}>{t.copiar}</button><button className="btn primario" onClick={cerrar}>{t.listo}</button></div></>}
    </div>
    <h2 className="sub-perfil">{t.pass}</h2><p className="nota">{t.passNota}</p>
    {enviado ? <p className="ok" role="status">{t.enviado}</p> : <button className="btn secundario" onClick={cambiarClave}>{t.cambiar}</button>}
    <p className="nota">{t.aviso}</p>
  </section>
}
