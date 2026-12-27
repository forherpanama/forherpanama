// Compila el proyecto (con todas sus comprobaciones previas) y muestra solo el resumen: OK o los errores.
//   npm run verificar          el registro completo queda en node_modules/.cache/verificar.log
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { stripVTControlCharacters } from 'node:util'

// npm añade 4 líneas de encabezado: con 6 aquí, el total nunca pasa de 10
const MAX_LINEAS = 6
const MAX_ANCHO = 180
const CARPETA = 'node_modules/.cache'
const REGISTRO = `${CARPETA}/verificar.log`
const RUIDO = /^(>|npm |✗ Build failed|error during build|\s*Build failed with)|^[^\p{L}\p{N}]*$/u

const corta = (l) => (l.length > MAX_ANCHO ? `${l.slice(0, MAX_ANCHO - 1)}…` : l)

// Deja solo el mensaje: sin el encabezado de Node, la traza ni las líneas de código vecinas al error
const utiles = (texto) => {
  const mensaje = texto.replace(/^(file:|node:)[^\n]*\n[\s\S]*?\n\s*\n/, '').split(/\n\s+at /)[0]
  return mensaje.split('\n').filter((l, i, t) => !RUIDO.test(l) && (!/^\d+: /.test(l) || /^\s*\^/.test(t[i + 1] ?? '')))
}

if (!existsSync('node_modules/vite')) {
  console.log('ERROR: faltan las dependencias. Ejecuta primero: npm ci')
  process.exit(1)
}

const inicio = Date.now()
const r = spawnSync('npm run build', { shell: true, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
const salida = stripVTControlCharacters(r.stdout ?? '')
const errores = stripVTControlCharacters(r.stderr ?? '')
mkdirSync(CARPETA, { recursive: true })
writeFileSync(REGISTRO, `${salida}\n${errores}${r.error ? `\n${r.error.message}` : ''}`)

if (r.status === 0) {
  console.log(`OK: compila sin errores (${((Date.now() - inicio) / 1000).toFixed(1)} s)`)
} else {
  let lineas = utiles(errores)
  if (!lineas.length) lineas = r.error ? [r.error.message] : utiles(salida).slice(-(MAX_LINEAS - 2))
  const caben = MAX_LINEAS - 2 // menos el título y la ruta del registro
  const resto = lineas.length - caben
  console.log('ERROR: no compila')
  lineas.slice(0, caben).forEach((l) => console.log(corta(l)))
  console.log(`${resto > 0 ? `… y ${resto} líneas más. ` : ''}Registro completo: ${REGISTRO}`)
  process.exitCode = 1
}
