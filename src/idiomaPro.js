// Idioma de For Her Pro, del panel del salón y de administración: español, inglés o portugués de Brasil.
// El texto en español del código es la clave; idiomaPro.en.js e idiomaPro.pt.js traen su traducción. Si falta una, se ve el español.
// El idioma se fija antes de abrir la app (arranque) y al cambiarlo se recarga la página.
// La app de clientas usa i18n.js. Allí y en el servidor, tx devuelve el español tal cual.
const CLAVE = 'fh_lang_negocio'
export const IDIOMAS_PRO = [['es', 'Español'], ['en', 'English'], ['pt', 'Português']]
const valido = (x) => IDIOMAS_PRO.some(([k]) => k === x)

function elegido() {
  if (typeof window === 'undefined' || !/^\/(pro|salon|admin)(\/|$)/.test(window.location.pathname)) return 'es'
  const pedido = new URLSearchParams(window.location.search).get('lang')
  try {
    if (valido(pedido)) localStorage.setItem(CLAVE, pedido)
    const guardado = localStorage.getItem(CLAVE)
    return valido(guardado) ? guardado : 'es'
  } catch { return valido(pedido) ? pedido : 'es' }
}

export const LANG = elegido()
export const LOCALE = { en: 'en-US', pt: 'pt-BR' }[LANG] ?? 'es-PA'
let textos = new Map()

export async function prepararIdioma() {
  const modulo = LANG === 'en' ? await import('./idiomaPro.en.js') : LANG === 'pt' ? await import('./idiomaPro.pt.js') : null
  if (modulo) textos = new Map(Object.entries(modulo.default))
  document.documentElement.lang = LANG
  document.title = tx(document.title)
}

// tx('Hoy: {0} citas', n). Los espacios de los extremos se conservan: hay frases partidas alrededor de un dato
export function tx(es, ...datos) {
  const limpio = es.trim(), traducido = textos.get(limpio)
  const texto = traducido === undefined ? es : es.replace(limpio, () => traducido)
  return datos.length ? texto.replace(/\{(\d+)\}/g, (_, i) => String(datos[i])) : texto
}

export function cambiarIdioma(lang) {
  if (!valido(lang) || lang === LANG) return
  try { localStorage.setItem(CLAVE, lang) } catch { /* sin almacenamiento: vale el enlace */ }
  const url = new URL(window.location.href)
  url.searchParams.set('lang', lang)
  window.location.replace(url)
}
