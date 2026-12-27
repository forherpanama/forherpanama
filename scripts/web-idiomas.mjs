// Crea /web/en/ y /web/pt/ a partir de la página en español y de scripts/web-textos.json.
// Si falta la traducción de un texto, se detiene y dice cuál: así ninguna versión queda a medias.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

const WEB = new URL('../public/web/', import.meta.url).pathname
const T = JSON.parse(readFileSync(new URL('./web-textos.json', import.meta.url), 'utf8'))
const PAGINAS = ['index.html', 'negocios/index.html', 'descargar/index.html'] // las páginas legales las crea scripts/legales.mjs
const IGUAL = /^((?:&nbsp;|[\s\d$%.,·:()→←✦✓★◷↻文©+\-–&;])*|for her|PANAMÁ|App Store|Google Play|For Her|For Her Panamá|For Her Pro|info@forherpanama.com)$/ // números, signos y marcas no se traducen
const faltan = new Set()

for (const [n, lang] of ['en', 'pt'].entries()) {
  const tr = (s) => {
    const x = s.trim(); if (!x || IGUAL.test(x)) return s
    if (!(x in T)) { faltan.add(x); return s }
    return s.replace(x, () => T[x][n])
  }
  for (const p of PAGINAS) {
    let html = readFileSync(WEB + p, 'utf8').replace(/<!--(?!\[)[\s\S]*?-->\n?/g, '')
    const partes = html.split(/(<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<nav class="idiomas"[\s\S]*?<\/nav>|<details class="idioma"[\s\S]*?<\/details>|<[^>]+>)/)
    html = partes.map((x) => {
      if (/^<(base|script|style|nav class="idiomas"|details class="idioma")/.test(x)) return x
      if (!x.startsWith('<')) return tr(x)
      return x.replace(/ (alt|aria-label|data-correo|data-disponible)="([^"]*)"/g, (_, a, v) => ` ${a}="${tr(v)}"`)
        .replace(/^(<meta (?:name="description"|property="og:(?:title|description)") content=")([^"]*)/, (_, a, v) => a + tr(v))
        .replace(/ href="(\.\/|#[^"]*|(?:negocios|descargar|terminos|privacidad|contrato-salon|contrato-profesional|politica-salon|politica-profesional)\/[^"]*)"/, (_, h) => ` href="${lang}/${h === './' ? '' : h}"`)
        .replace(/ href="\/web\/((?:#|negocios|descargar|terminos|privacidad)?[^"]*)"/, (_, h) => ` href="/web/${lang}/${h}"`)
        .replace(/img\/app\/(paso-[a-z]+)\./g, (m, f) => (existsSync(`${WEB}img/app/${lang}/${f}.webp`) ? `img/app/${lang}/${f}.` : m))
    }).join('')
    html = html.replace('<html lang="es">', `<html lang="${lang}">`).replace('content="es_PA"', `content="${lang === 'en' ? 'en_US' : 'pt_BR'}"`)
      .replace(/(rel="canonical" href="https:\/\/www\.forherpanama\.com\/)/, `$1${lang}/`)
      .replace('<summary aria-label="Idioma: Español">', `<summary aria-label="${lang === 'en' ? 'Language: English' : 'Idioma: Português'}">`).replace('data-actual>ES<', `data-actual>${lang.toUpperCase()}<`)
      .replace(/ aria-current="true"/g, '').replace(new RegExp(`(<a )(href="[^"]*" hreflang="${lang}" lang)`, 'g'), '$1aria-current="true" $2')
    if (p !== 'index.html') html = html.replace(/((?:src|href)="\.\.\/)(?=[a-z])/g, '$1../')
    mkdirSync(dirname(`${WEB}${lang}/${p}`), { recursive: true })
    writeFileSync(`${WEB}${lang}/${p}`, html)
  }
}
if (faltan.size) { console.error(`Faltan ${faltan.size} traducciones en scripts/web-textos.json:\n` + JSON.stringify([...faltan], null, 0)); process.exit(1) }
console.log('Sitio en inglés y portugués al día')
