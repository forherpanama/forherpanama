// Passkeys (llaves de acceso) para las cuatro plataformas: la app de clientas, For Her Pro, el panel del salón y administración.
// La llave privada nunca sale del dispositivo ni llega a For Her; solo funciona en nuestra dirección, así que una página falsa no puede pedirla.
// Si el ambiente no las tiene encendidas o el navegador no las admite, nada de esto aparece.
import { useCallback, useEffect, useState } from 'react'

const T = {
  es: { entrar: 'Entrar con passkey', sub: 'Con tu huella, tu rostro o tu PIN', oferta: 'La próxima vez entra con tu huella, tu rostro o tu PIN', ocupado: 'Un momento…', cancelado: 'No se completó. Intenta de nuevo o entra con tu correo.', sin: 'No encontramos una passkey de For Her en este dispositivo. Entra con tu correo.',
    titulo: 'Passkeys', nota: 'Entra con tu huella, tu rostro o el PIN de tu dispositivo, sin escribir la contraseña. Es la forma más segura: una página falsa no puede usarla.', crear: 'Crear una passkey', otra: 'Agregar otra', vacio: 'Aún no tienes passkeys.', creada: 'Passkey creada', quitar: 'Quitar', quitada: 'Passkey quitada',
    seguro: '¿Quitar esta passkey? Ya no podrás entrar con ella.', si: 'Sí, quitar', no: 'Cancelar', repetida: 'Este dispositivo ya tiene una passkey de For Her.', fallo: 'No se pudo completar. Intenta de nuevo.', desde: 'Creada el', consejo: 'También bórrala en tu gestor de contraseñas (Google, Apple o Microsoft).', nombre: 'Passkey' },
  en: { entrar: 'Sign in with a passkey', sub: 'With your fingerprint, face or PIN', oferta: 'Next time, sign in with your fingerprint, face or PIN', ocupado: 'One moment…', cancelado: 'It was not completed. Try again or sign in with your email.', sin: 'We could not find a For Her passkey on this device. Sign in with your email.',
    titulo: 'Passkeys', nota: 'Sign in with your fingerprint, face or device PIN, without typing your password. It is the safest way: a fake page cannot use it.', crear: 'Create a passkey', otra: 'Add another', vacio: 'You have no passkeys yet.', creada: 'Passkey created', quitar: 'Remove', quitada: 'Passkey removed',
    seguro: 'Remove this passkey? You will no longer be able to sign in with it.', si: 'Yes, remove', no: 'Cancel', repetida: 'This device already has a For Her passkey.', fallo: 'It could not be completed. Try again.', desde: 'Created on', consejo: 'Also delete it from your password manager (Google, Apple or Microsoft).', nombre: 'Passkey' },
  pt: { entrar: 'Entrar com passkey', sub: 'Com sua digital, seu rosto ou seu PIN', oferta: 'Na próxima vez, entre com sua digital, seu rosto ou seu PIN', ocupado: 'Um momento…', cancelado: 'Não foi concluído. Tente de novo ou entre com seu e-mail.', sin: 'Não encontramos uma passkey do For Her neste dispositivo. Entre com seu e-mail.',
    titulo: 'Passkeys', nota: 'Entre com sua digital, seu rosto ou o PIN do dispositivo, sem digitar a senha. É a forma mais segura: uma página falsa não consegue usá-la.', crear: 'Criar uma passkey', otra: 'Adicionar outra', vacio: 'Você ainda não tem passkeys.', creada: 'Passkey criada', quitar: 'Remover', quitada: 'Passkey removida',
    seguro: 'Remover esta passkey? Você não poderá mais entrar com ela.', si: 'Sim, remover', no: 'Cancelar', repetida: 'Este dispositivo já tem uma passkey do For Her.', fallo: 'Não foi possível concluir. Tente de novo.', desde: 'Criada em', consejo: 'Apague-a também no seu gerenciador de senhas (Google, Apple ou Microsoft).', nombre: 'Passkey' },
}
const LOCAL = { es: 'es-PA', en: 'en-US', pt: 'pt-BR' }
const Llave = ({ size = 20 }) => <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="8" cy="9" r="4.2" /><path d="M11.2 11.8 19 19.6M15.6 16.2l2.2-2.2M2.8 20c.4-2.6 2-4.2 4.4-4.4" /></svg>

// ¿Están encendidas aquí, para esta dirección y en este navegador?
export function usePasskeys(api) {
  const [hay, setHay] = useState(false)
  useEffect(() => {
    if (!api || !window.PublicKeyCredential) return
    let vivo = true
    api.auth.getMethods?.().then(({ data }) => { if (vivo) setHay(!!data?.passkey && (!data.passkeyRelyingParty?.origins || data.passkeyRelyingParty.origins.includes(window.location.origin))) }).catch(() => {})
    return () => { vivo = false }
  }, [api])
  return hay
}
const cancelo = (e) => /NotAllowed|Abort|cancel|timed out/i.test(`${e?.name} ${e?.code} ${e?.message} ${e?.cause?.name ?? ''}`)

export function EntrarPasskey({ api, lang = 'es', clase = 'boton grande', onListo, onDosPasos, onError }) {
  const t = T[lang] ?? T.es
  const hay = usePasskeys(api)
  const [ocupado, setOcupado] = useState(false)
  if (!hay) return null
  async function entrar() {
    onError(''); setOcupado(true)
    try {
      const r = await api.auth.signIn.passkey()
      if (r.data?.twoFactorRedirect) { onDosPasos?.(r.data.twoFactorMethods ?? ['totp']); return }
      if (r.error) { onError(cancelo(r.error) ? t.cancelado : r.error.status === 0 ? t.fallo : t.sin); return }
      await onListo()
    } catch (e) { onError(cancelo(e) ? t.cancelado : t.fallo) } finally { setOcupado(false) }
  }
  return <button type="button" className={`${clase} entra-passkey`} disabled={ocupado} onClick={entrar}><Llave size={22} /><span><b>{ocupado ? t.ocupado : t.entrar}</b><small>{t.sub}</small></span></button>
}

// Recién dentro y sin passkey: se crea con un toque para entrar así la próxima vez. Quien no quiera, sigue de largo.
export function OfrecerPasskey({ api, lang = 'es', boton }) {
  const t = T[lang] ?? T.es
  const hay = usePasskeys(api)
  const [estado, setEstado] = useState(null) // sin · ocupado · creada
  const [error, setError] = useState('')
  useEffect(() => {
    if (!hay) return
    let vivo = true
    api.auth.passkey.listUserPasskeys().then(({ data, error: e }) => { if (vivo && !e && !(Array.isArray(data) ? data : data?.passkeys ?? []).length) setEstado('sin') }).catch(() => {})
    return () => { vivo = false }
  }, [api, hay])
  if (!estado) return null
  if (estado === 'creada') return <p className="info" role="status">{t.creada}</p>
  async function crear() {
    setError(''); setEstado('ocupado')
    const { error: e } = await api.auth.passkey.addPasskey({ name: equipo() }).catch((x) => ({ error: x }))
    setEstado(e ? 'sin' : 'creada')
    if (e && !cancelo(e)) setError(t.fallo)
  }
  return <>
    <button type="button" className={`${boton} entra-passkey`} disabled={estado === 'ocupado'} onClick={crear}><Llave size={22} /><span><b>{estado === 'ocupado' ? t.ocupado : t.crear}</b><small>{t.oferta}</small></span></button>
    {error && <p className="error" role="alert">{error}</p>}
  </>
}

// Lista de passkeys de la cuenta: crear, ver y quitar
export function MisPasskeys({ api, lang = 'es', boton = 'boton', primario = 'boton primario', setAviso }) {
  const t = T[lang] ?? T.es
  const hay = usePasskeys(api)
  const [lista, setLista] = useState(null)
  const [quitar, setQuitar] = useState(null)
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const cargar = useCallback(async () => { const { data } = await api.auth.passkey.listUserPasskeys().catch(() => ({})); setLista(Array.isArray(data) ? data : data?.passkeys ?? []) }, [api])
  useEffect(() => { if (hay) cargar() }, [hay, cargar])
  if (!hay || !lista) return null
  async function crear() {
    setError(''); setOcupado(true)
    try {
      const r = await api.auth.passkey.addPasskey({ name: equipo() })
      if (r.error) { setError(/InvalidState|PREVIOUSLY_REGISTERED|already/i.test(`${r.error.name} ${r.error.code} ${r.error.message}`) ? t.repetida : cancelo(r.error) ? '' : t.fallo); return }
      setAviso(t.creada); await cargar()
    } catch (e) { if (!cancelo(e)) setError(t.fallo) } finally { setOcupado(false) }
  }
  async function borrar(id) {
    setOcupado(true); const r = await api.auth.passkey.deletePasskey({ id }).catch((e) => ({ error: e })); setOcupado(false); setQuitar(null)
    if (r.error) { setError(t.fallo); return }
    setAviso(t.quitada); await cargar()
  }
  return (
    <div className="mis-passkeys">
      <div className="pk-cab"><Llave size={24} /><div><b>{t.titulo}</b><p>{t.nota}</p></div></div>
      {lista.length > 0 && <ul>{lista.map((k) => (
        <li key={k.id}><span><b>{k.name || t.nombre}</b>{k.createdAt && <small>{t.desde} {new Date(k.createdAt).toLocaleDateString(LOCAL[lang] ?? LOCAL.es, { day: 'numeric', month: 'long', year: 'numeric' })}</small>}</span>
          {quitar !== k.id && <button type="button" className="pk-quitar" onClick={() => setQuitar(k.id)} aria-label={`${t.quitar} ${k.name || t.nombre}`}>{t.quitar}</button>}
          {quitar === k.id && <div className="pk-seguro" role="alertdialog" aria-label={t.seguro}><p>{t.seguro} {t.consejo}</p><div><button type="button" className={boton} disabled={ocupado} onClick={() => borrar(k.id)}>{t.si}</button><button type="button" className={boton} onClick={() => setQuitar(null)}>{t.no}</button></div></div>}</li>))}</ul>}
      {error && <p className="error" role="alert">{error}</p>}
      <button type="button" className={lista.length ? boton : primario} disabled={ocupado} onClick={crear}>{ocupado ? t.ocupado : lista.length ? t.otra : t.crear}</button>
    </div>
  )
}
// Nombre fácil de reconocer en la lista; no identifica a la persona
function equipo() {
  const u = navigator.userAgent
  const que = /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows' : /Mac/.test(u) ? 'Mac' : /CrOS/.test(u) ? 'Chromebook' : 'Linux'
  const con = /Edg\//.test(u) ? 'Edge' : /Firefox\//.test(u) ? 'Firefox' : /Chrome\/|CriOS/.test(u) ? 'Chrome' : 'Safari'
  return `${que} · ${con}`
}
