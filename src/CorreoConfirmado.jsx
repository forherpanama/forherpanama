// «Tu correo quedó confirmado»: sale al volver del enlace del correo o al entrar después de confirmarlo.
import { useEffect, useState } from 'react'
import './correo-confirmado.css'

const TEXTO = {
  es: { ok: 'Tu correo quedó confirmado.', cerrar: 'Cerrar' },
  en: { ok: 'Your email is confirmed.', cerrar: 'Close' },
  pt: { ok: 'Seu e-mail foi confirmado.', cerrar: 'Fechar' },
}
const EVENTO = 'fh-correo-confirmado'
export const destinoCorreo = (ruta) => `${window.location.origin}${ruta}?correo=ok`
export const correoConfirmado = () => window.dispatchEvent(new Event(EVENTO))

// El enlace vencido o ya usado regresa con «error»: en ese caso no se dice que quedó confirmado
const llegada = (() => {
  const url = new URL(window.location.href), vino = url.searchParams.get('correo') === 'ok', error = url.searchParams.has('error')
  if (vino) { url.searchParams.delete('correo'); window.history.replaceState(window.history.state, '', url) }
  return vino && !error
})()

export function CorreoConfirmado() {
  const [visto, setVisto] = useState(llegada)
  useEffect(() => { const f = () => setVisto(true); window.addEventListener(EVENTO, f); return () => window.removeEventListener(EVENTO, f) }, [])
  useEffect(() => { if (!visto) return; const id = setTimeout(() => setVisto(false), 10000); return () => clearTimeout(id) }, [visto])
  // La app pone su idioma en la página después de cargar: el aviso lo sigue
  const [lang, setLang] = useState(document.documentElement.lang)
  useEffect(() => { const pagina = document.documentElement, leer = () => setLang(pagina.lang), o = new MutationObserver(leer); leer(); o.observe(pagina, { attributeFilter: ['lang'] }); return () => o.disconnect() }, [])
  const x = TEXTO[lang.slice(0, 2)] ?? TEXTO.es
  return <div role="status" className="correo-ok-zona">{visto && <p className="correo-ok"><span aria-hidden="true">✓</span>{x.ok}<button type="button" aria-label={x.cerrar} onClick={() => setVisto(false)}>×</button></p>}</div>
}
