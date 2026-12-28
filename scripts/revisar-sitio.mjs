// Recorre las pantallas públicas en los 3 idiomas, en teléfono y computadora, y muestra solo el resumen.
// No entra a ninguna cuenta: usa el sitio web, la entrada de la app y las demostraciones con datos de ejemplo.
//   npm run revisar-sitio                    revisa la app y el sitio reales
//   npm run revisar-sitio -- <dirección>     revisa otro sitio, por ejemplo el de pruebas
//   npm run revisar-sitio -- --capturas      además guarda una sola lámina con todas las pantallas
// El detalle completo queda en node_modules/.cache/sitio/. Termina con error si algo falla.
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'

const CARPETA = 'node_modules/.cache/sitio'
const MAX_FALLAS = 8 // las demás quedan en el detalle
const EN_PARALELO = 4
const args = process.argv.slice(2)
const conCapturas = args.includes('--capturas')
const direccion = args.find((a) => !a.startsWith('--'))?.replace(/\/$/, '')
const APP = direccion ?? 'https://app.forherpanama.com'
const WEB = direccion ? `${direccion}/web` : 'https://www.forherpanama.com'

const TAMANOS = [
  { nombre: 'teléfono', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  { nombre: 'computadora', viewport: { width: 1440, height: 900 } },
]
// `minimo`: letras que debe tener la pantalla para darla por cargada. For Her Pro y el salón pasan antes por una bienvenida.
const PANTALLAS = ['es', 'en', 'pt'].flatMap((idioma) => {
  const base = idioma === 'es' ? '/' : `/${idioma}/`
  return [
    { nombre: `web inicio ${idioma}`, url: `${WEB}${base}`, idioma, minimo: 200 },
    { nombre: `web negocios ${idioma}`, url: `${WEB}${base}negocios/`, idioma, minimo: 200 },
    { nombre: `app ${idioma}`, url: `${APP}/`, idioma, minimo: 60 },
    { nombre: `pro ${idioma}`, url: `${APP}/pro/?demo&lang=${idioma}`, idioma, minimo: 400 },
    { nombre: `salón ${idioma}`, url: `${APP}/salon/?demo&lang=${idioma}`, idioma, minimo: 400 },
  ]
})

async function playwright() {
  if (process.env.PLAYWRIGHT) return import(process.env.PLAYWRIGHT)
  try { return createRequire('/')('playwright') } catch { return import('playwright') }
}

async function revisar(nav, pantalla, tamano) {
  const { nombre: medida, ...opciones } = tamano
  const contexto = await nav.newContext({ ...opciones, locale: 'es-PA', timezoneId: 'America/Panama', reducedMotion: 'reduce' })
  await contexto.addInitScript((l) => { localStorage.setItem('fh_lang', l); localStorage.setItem('fh_lang_negocio', l) }, pantalla.idioma)
  const pagina = await contexto.newPage()
  const fallas = []
  pagina.on('pageerror', (e) => fallas.push(`error en la página: ${e.message.split('\n')[0].slice(0, 120)}`))
  let foto = null
  try {
    const r = await pagina.goto(pantalla.url, { waitUntil: 'load', timeout: 30000 })
    if (!r?.ok()) fallas.push(`responde ${r?.status() ?? 'sin respuesta'}`)
    await pagina.waitForFunction((n) => document.body.innerText.trim().length > n, pantalla.minimo, { timeout: 15000 }).catch(() => fallas.push('no termina de cargar'))
    await pagina.waitForTimeout(1500)
    const d = await pagina.evaluate(() => ({
      titulo: document.title,
      idioma: document.documentElement.lang.slice(0, 2),
      sobra: document.documentElement.scrollWidth - window.innerWidth,
      rotas: [...document.images].filter((i) => i.complete && i.src && !i.naturalWidth).length,
    }))
    if (!d.titulo) fallas.push('sin título')
    if (d.idioma !== pantalla.idioma) fallas.push(`marcada en idioma «${d.idioma}»`)
    if (d.sobra > 1) fallas.push(`se sale ${d.sobra} px a lo ancho`)
    if (d.rotas) fallas.push(`${d.rotas} imágenes no cargan`)
    if (conCapturas) foto = (await pagina.screenshot({ type: 'jpeg', quality: 70 })).toString('base64')
  } catch (e) {
    fallas.push(`no abre: ${e.message.split('\n')[0].slice(0, 120)}`)
  } finally {
    await contexto.close()
  }
  return { pantalla: pantalla.nombre, medida, url: pantalla.url, fallas: [...new Set(fallas)], foto }
}

async function lamina(nav, resultados) {
  const cuadros = resultados.filter((r) => r.foto).map((r) => `<figure><img src="data:image/jpeg;base64,${r.foto}"><figcaption>${r.pantalla}</figcaption></figure>`)
  const pagina = await nav.newPage({ viewport: { width: 1500, height: 800 } })
  await pagina.setContent(`<style>body{margin:16px;font:13px sans-serif;display:flex;flex-wrap:wrap;gap:12px}figure{margin:0}img{height:270px;border:1px solid #ccc;display:block}figcaption{padding-top:4px}</style>${cuadros.join('')}`)
  await pagina.screenshot({ path: `${CARPETA}/lamina.jpg`, type: 'jpeg', quality: 80, fullPage: true })
  await pagina.close()
}

const inicio = Date.now()
mkdirSync(CARPETA, { recursive: true })
const { chromium } = await playwright()
const nav = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {})
const pendientes = TAMANOS.flatMap((t) => PANTALLAS.map((p) => [p, t]))
const resultados = new Array(pendientes.length)
let siguiente = 0
try {
  await Promise.all(Array.from({ length: EN_PARALELO }, async () => {
    while (siguiente < pendientes.length) {
      const i = siguiente++
      resultados[i] = await revisar(nav, ...pendientes[i])
    }
  }))
  if (conCapturas) await lamina(nav, resultados)
} finally {
  await nav.close()
}
writeFileSync(`${CARPETA}/detalle.json`, JSON.stringify(resultados.map(({ foto, ...r }) => r), null, 1))

const mal = resultados.filter((r) => r.fallas.length)
const segundos = ((Date.now() - inicio) / 1000).toFixed(0)
console.log(`${mal.length ? 'REVISAR' : 'OK'}: ${resultados.length - mal.length} de ${resultados.length} pantallas bien (${segundos} s) en ${direccion ?? 'producción'}`)
mal.slice(0, MAX_FALLAS).forEach((r) => console.log(`- ${r.pantalla}, ${r.medida}: ${r.fallas.join('; ')}`))
if (mal.length > MAX_FALLAS) console.log(`… y ${mal.length - MAX_FALLAS} más`)
if (mal.length || conCapturas) console.log(`Detalle: ${CARPETA}/${conCapturas ? ' (lamina.jpg tiene todas las pantallas)' : 'detalle.json'}`)
process.exitCode = mal.length ? 1 : 0
