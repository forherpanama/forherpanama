// Entrar o crear cuenta sin escribir la contraseña: passkey, Google y Apple. Igual en For Her, For Her Pro y el panel del salón.
// Google y Apple salen apagados, con «Próximamente», hasta que el servidor los tenga configurados. La passkey se crea ya con la cuenta abierta, por eso no sale en el registro.
import { useEffect, useState } from 'react'
import { EntrarPasskey, usePasskeys } from './passkeys.jsx'

const T = {
  es: { google: 'Continuar con Google', apple: 'Continuar con Apple', pronto: 'Próximamente', correo: 'o con tu correo', fallo: 'No se pudo abrir. Intenta de nuevo o entra con tu correo.' },
  en: { google: 'Continue with Google', apple: 'Continue with Apple', pronto: 'Coming soon', correo: 'or with your email', fallo: 'It could not be opened. Try again or sign in with your email.' },
  pt: { google: 'Continuar com Google', apple: 'Continuar com Apple', pronto: 'Em breve', correo: 'ou com seu e-mail', fallo: 'Não foi possível abrir. Tente de novo ou entre com seu e-mail.' },
}
const VUELVE = 'fh-vuelve' // salió hacia Google o Apple: al volver con sesión ve la misma bienvenida que con su correo
export const vuelveDeSocial = () => { try { const si = sessionStorage.getItem(VUELVE) === '1'; sessionStorage.removeItem(VUELVE); return si } catch { return false } }

// Los logos oficiales: Google y Apple no permiten cambiarles la forma ni los colores
const LOGOS = {
  google: <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>,
  apple: <svg viewBox="0 0 24 24" width="20" height="20" fill="#000" aria-hidden="true">
    <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
  </svg>,
}

// Cuáles tiene configurados el servidor
function useSociales(api) {
  const [hay, setHay] = useState([])
  useEffect(() => {
    let vivo = true
    api?.auth.getMethods?.().then(({ data }) => { if (vivo) setHay((data?.social ?? []).map((p) => p.id)) }).catch(() => {})
    return () => { vivo = false }
  }, [api])
  return hay
}

export function OtrasEntradas({ api, lang = 'es', clase = 'boton grande', ruta, registro = false, onListo, onDosPasos, onError }) {
  const t = T[lang] ?? T.es
  const sociales = useSociales(api), passkey = usePasskeys(api) && !registro
  const [ocupado, setOcupado] = useState(false)
  async function abrir(provider) {
    onError(''); setOcupado(true)
    const { data, error } = await api.auth.signIn.social({ provider, callbackURL: `${window.location.origin}${ruta}` }).catch((e) => ({ error: e }))
    if (error || !data?.url) { setOcupado(false); onError(t.fallo); return }
    try { sessionStorage.setItem(VUELVE, '1') } catch { /* sin almacenamiento */ }
    window.location.assign(data.url)
  }
  return <>
    {passkey && <EntrarPasskey api={api} lang={lang} clase={clase} onListo={onListo} onDosPasos={onDosPasos} onError={onError} />}
    {Object.keys(LOGOS).map((id) => { const listo = sociales.includes(id); return <button key={id} type="button" className={`${clase} social`} disabled={ocupado || !listo} onClick={() => abrir(id)}>{LOGOS[id]}{t[id]}{!listo && <small>{t.pronto}</small>}</button> })}
    <div className="separador"><span>{t.correo}</span></div>
  </>
}
