// Arma el website (www.forherpanama.com) a partir de public/web, listo para su propio proyecto de Amplify.
//   node scripts/website.mjs <carpeta de destino>
// En la app el sitio vive en /web/; aquí vive en la raíz, y los botones llevan a la dirección de la app.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { dirname, join, resolve } from 'node:path'
import QR from 'qrcode'

const APP = 'https://forherpanama.amplify.app' // dirección de la app; pasa a https://app.forherpanama.com con su próxima versión
const SITIO = 'https://www.forherpanama.com'
const R = new URL('../', import.meta.url).pathname
const destino = process.argv[2] && resolve(process.argv[2])
if (!destino || R.startsWith(destino + '/')) { console.error('Falta la carpeta de destino, fuera del repositorio'); process.exit(1) }
const P = join(destino, 'public')
rmSync(P, { recursive: true, force: true }); mkdirSync(P, { recursive: true })
cpSync(join(R, 'public/web'), P, { recursive: true, filter: (x) => !x.includes('/img/correo') })

const fotos = new Set(), paginas = []
for (const f of readdirSync(P, { recursive: true }).filter((x) => /\.(html|js|css)$/.test(x))) {
  const ruta = join(P, f); let t = readFileSync(ruta, 'utf8')
  t = t.replaceAll('/\\/web\\/((?:en|pt)', '/^\\/((?:en|pt)').replaceAll('`/web/${', '`/${')
    .replace(/(href|src)="\/web\//g, '$1="/').replace(/href="\/(salon|pro)(\/?)(["?])/g, (_, a, b, c) => `href="${APP}/${a}${b}${c}`)
  for (const m of t.matchAll(/"\/fotos\/([^"]+)"/g)) fotos.add(m[1])
  if (f === 'config.js') t = t.replace("APP_WEB: '/'", `APP_WEB: '${APP}/'`).replace("PANEL: '/salon'", `PANEL: '${APP}/salon'`).replace("PRO: '/pro/'", `PRO: '${APP}/pro/'`)
  // Las reseñas reales viven en la app; mientras no haya, se muestran los ejemplos marcados
  if (f === 'sitio.js') t = t.replace("fetch('/api/resenas')", 'if (C.RESENAS) fetch(C.RESENAS)')
  if (f.endsWith('.html')) {
    paginas.push(f)
    const propios = [...t.matchAll(/<script(?![^>]*\bsrc=)(?![^>]*ld\+json)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`)
    const csp = ["default-src 'self'", `script-src 'self' ${propios.join(' ')}`.trim(), "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com", "font-src 'self' https://fonts.gstatic.com", "img-src 'self' data:", "connect-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", 'upgrade-insecure-requests'].join('; ')
    t = t.replace(/<meta charset=[^>]*>/i, (m) => `${m}\n  <meta http-equiv="Content-Security-Policy" content="${csp}">\n  <meta name="referrer" content="strict-origin-when-cross-origin">`)
  }
  if (/["'`(]\/web\//.test(t)) throw new Error(`Quedó una dirección /web/ en ${f}`)
  writeFileSync(ruta, t)
}
const faltan = []
for (const f of fotos) { const de = join(R, 'public/fotos', f), a = join(P, 'fotos', f); if (!existsSync(de)) { faltan.push(f); continue } mkdirSync(dirname(a), { recursive: true }); cpSync(de, a) }
for (const f of ['hero', 'hero-s', 'salon', 'domicilio', 'zona-cabello', 'ocasiones', 'seguridad']) for (const e of ['avif', 'webp']) if (!existsSync(join(P, 'img', `${f}.${e}`))) faltan.push(`img/${f}.${e}`)
if (faltan.length && !process.argv.includes('--sin-fotos')) { console.error(`Faltan ${faltan.length} fotos (corre scripts/fotos.sh):`, faltan.join(', ')); process.exit(1) }

writeFileSync(join(P, 'img/qr-descargar.svg'), await QR.toString(`${SITIO}/descargar/`, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#2B1B2E', light: '#0000' } }))
const dirs = paginas.filter((f) => f.endsWith('/index.html')).map((f) => dirname(f)).sort()
const publicas = ['', ...dirs].map((d) => (d ? `${d}/` : '')).filter((d) => !/noindex/.test(readFileSync(join(P, d, 'index.html'), 'utf8')))
writeFileSync(join(P, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITIO}/sitemap.xml\n`)
writeFileSync(join(P, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${publicas.map((d) => `  <url><loc>${SITIO}/${d}</loc></url>`).join('\n')}\n</urlset>\n`)
const rutas = dirs.flatMap((d) => [`/${d}`, `/${d}/`].map((x) => `    "${x}": { "to": "/${d}/index.html" }`)).join(',\n')
writeFileSync(join(destino, 'amplify.jsonc'), readFileSync(join(R, 'website/amplify.jsonc'), 'utf8').replace('__RUTAS__', rutas))
console.log(`Website listo: ${paginas.length} páginas, ${dirs.length * 2} rutas, ${fotos.size} fotos de ejemplo${faltan.length ? `, faltan ${faltan.length}` : ''}`)
