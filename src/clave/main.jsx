// /clave/ · "Olvidé mi contraseña" para las tres apps.
// Sin enlace: pide el correo y envía el mensaje. Con el enlace del correo (?token=): guarda la contraseña nueva.
import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '../salon/salon.css'
import './clave.css'
import { backend } from '../backend.js'
import { Mariposa } from '../Marca.jsx'
import { claveFiltrada } from '../claveSegura.js'

const q = new URLSearchParams(window.location.search)
const app = q.has('pro') ? 'pro' : q.has('salon') ? 'salon' : ''
const TOKEN = q.get('token') || ''
const FALLO = q.has('error')
const VOLVER = app ? `/${app}/` : '/'
// El enlace es de un solo uso: no se deja a la vista en la barra ni en el historial
if (TOKEN) window.history.replaceState(null, '', `/clave/${app ? `?${app}` : ''}`)
const lang = { en: 'en', pt: 'pt' }[localStorage.getItem(app ? 'fh_lang_negocio' : 'fh_lang')] ?? 'es'
document.documentElement.lang = lang

const T = {
  es: { filtrada: 'Esa contraseña apareció en una filtración de otro sitio. Elige una distinta.', pedir: '¿Olvidaste tu contraseña?', pedirTxt: 'Escribe el correo de tu cuenta y te enviamos un enlace para crear una nueva.', correo: 'Correo electrónico', enviar: 'Enviar enlace', revisa: 'Revisa tu correo', revisaTxt: 'Si hay una cuenta con ese correo, el enlace llega en unos minutos. Mira también en la carpeta de no deseados.', otro: 'Usar otro correo', nueva: 'Crea una contraseña nueva', nuevaTxt: 'Mínimo 10 caracteres.', clave: 'Contraseña nueva', repetir: 'Repítela', guardar: 'Guardar contraseña', lista: 'Contraseña cambiada', listaTxt: 'Ya puedes entrar con tu contraseña nueva.', entrar: 'Entrar', volver: 'Volver', vencio: 'Ese enlace ya se usó o venció. Pide uno nuevo.', noIgual: 'Las dos contraseñas no son iguales.', corta: 'Usa al menos 10 caracteres.', fallo: 'No pudimos completar el pedido. Intenta de nuevo en un minuto.', espera: 'Un momento…' },
  en: { filtrada: 'That password appeared in a leak from another site. Choose a different one.', pedir: 'Forgot your password?', pedirTxt: 'Enter the email for your account and we will send you a link to create a new one.', correo: 'Email', enviar: 'Send link', revisa: 'Check your email', revisaTxt: 'If there is an account with that email, the link arrives in a few minutes. Check your spam folder too.', otro: 'Use another email', nueva: 'Create a new password', nuevaTxt: 'At least 10 characters.', clave: 'New password', repetir: 'Repeat it', guardar: 'Save password', lista: 'Password changed', listaTxt: 'You can now sign in with your new password.', entrar: 'Sign in', volver: 'Back', vencio: 'That link was already used or has expired. Request a new one.', noIgual: 'The two passwords do not match.', corta: 'Use at least 10 characters.', fallo: 'We could not complete the request. Try again in a minute.', espera: 'One moment…' },
  pt: { filtrada: 'Essa senha apareceu em um vazamento de outro site. Escolha outra.', pedir: 'Esqueceu sua senha?', pedirTxt: 'Digite o e-mail da sua conta e enviaremos um link para criar uma nova.', correo: 'E-mail', enviar: 'Enviar link', revisa: 'Confira seu e-mail', revisaTxt: 'Se houver uma conta com esse e-mail, o link chega em alguns minutos. Veja também a caixa de spam.', otro: 'Usar outro e-mail', nueva: 'Crie uma nova senha', nuevaTxt: 'Mínimo de 10 caracteres.', clave: 'Nova senha', repetir: 'Repita a senha', guardar: 'Salvar senha', lista: 'Senha alterada', listaTxt: 'Você já pode entrar com sua nova senha.', entrar: 'Entrar', volver: 'Voltar', vencio: 'Esse link já foi usado ou expirou. Peça um novo.', noIgual: 'As duas senhas não são iguais.', corta: 'Use pelo menos 10 caracteres.', fallo: 'Não foi possível concluir. Tente de novo em um minuto.', espera: 'Um momento…' },
}[lang]

function Clave() {
  const api = backend(lang)
  const [paso, setPaso] = useState(TOKEN ? 'nueva' : 'pedir')
  const [correo, setCorreo] = useState('')
  const [a, setA] = useState(''), [b, setB] = useState('')
  const [error, setError] = useState(FALLO ? T.vencio : '')
  const [ocupado, setOcupado] = useState(false)

  async function pedir(e) {
    e.preventDefault(); setError(''); setOcupado(true)
    const { error: er } = await api.auth.requestPasswordReset({ email: correo.trim(), redirectTo: `${window.location.origin}/clave/${app ? `?${app}` : ''}` })
    setOcupado(false)
    if (er) setError(T.fallo); else setPaso('enviado')
  }
  async function guardar(e) {
    e.preventDefault(); setError('')
    if (a.length < 10) { setError(T.corta); return }
    if (a !== b) { setError(T.noIgual); return }
    setOcupado(true)
    if (await claveFiltrada(a)) { setOcupado(false); setError(T.filtrada); return }
    const { error: er } = await api.auth.resetPassword({ token: TOKEN, newPassword: a })
    setOcupado(false)
    if (!er) { setPaso('lista'); return }
    if (er.code === 'PASSWORD_TOO_SHORT') setError(T.corta)
    else if (/TOKEN/.test(er.code ?? '')) { setPaso('pedir'); setError(T.vencio) } else setError(T.fallo)
  }
  const aviso = error && <p className="error" role="alert">{error}</p>
  return (
    <main className="pag-clave">
      <a className="pag-marca" href={VOLVER} aria-label="For Her"><Mariposa size={44} /><span>for her</span></a>
      <div className="caja-acceso">
        {paso === 'pedir' && <form onSubmit={pedir}><h1>{T.pedir}</h1><p className="nota">{T.pedirTxt}</p>
          <label>{T.correo}<input type="email" required autoComplete="email" value={correo} onChange={(e) => setCorreo(e.target.value)} /></label>{aviso}
          <button className="boton primario grande" disabled={ocupado}>{ocupado ? T.espera : T.enviar}</button><a className="boton texto" href={VOLVER}>{T.volver}</a></form>}
        {paso === 'enviado' && <div role="status"><h1>{T.revisa}</h1><p className="nota">{T.revisaTxt}</p>
          <a className="boton primario grande" href={VOLVER}>{T.volver}</a><button className="boton texto" onClick={() => setPaso('pedir')}>{T.otro}</button></div>}
        {paso === 'nueva' && <form onSubmit={guardar}><h1>{T.nueva}</h1><p className="nota">{T.nuevaTxt}</p>
          <label>{T.clave}<input type="password" required autoComplete="new-password" value={a} onChange={(e) => setA(e.target.value)} /></label>
          <label>{T.repetir}<input type="password" required autoComplete="new-password" value={b} onChange={(e) => setB(e.target.value)} /></label>{aviso}
          <button className="boton primario grande" disabled={ocupado}>{ocupado ? T.espera : T.guardar}</button></form>}
        {paso === 'lista' && <div role="status"><h1>{T.lista}</h1><p className="nota">{T.listaTxt}</p><a className="boton primario grande" href={VOLVER}>{T.entrar}</a></div>}
      </div>
    </main>
  )
}
createRoot(document.getElementById('root')).render(<StrictMode><Clave /></StrictMode>)
