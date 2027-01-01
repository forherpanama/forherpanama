// Corre antes de cada compilación: detiene el despliegue si una imagen no está en el formato acordado.
// Fotos y capturas: AVIF con respaldo WebP. Logos e iconos: SVG.
import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

// PNG obligatorio: Gmail, Outlook y las vistas previas de WhatsApp no garantizan AVIF ni SVG.
const PNG = new Set(['public/web/img/og.png', 'public/web/img/correo/logo.png', 'public/web/img/correo/logo-2.png', ...['forher-blanco', 'forher-color', 'pro-oscuro', 'pro-color'].map((x) => `public/web/img/correo/${x}.png`),
  // Íconos de la app instalada y de los avisos: Apple y Android los piden en PNG
  ...['app', 'pro', 'salon'].flatMap((x) => [180, 192, 512].map((n) => `public/iconos/${x}-${n}.png`)), 'public/iconos/aviso-192.png', 'public/iconos/insignia-96.png'])
const firma = {
  avif: (b) => b.toString('latin1', 4, 12) === 'ftypavif',
  webp: (b) => b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP',
}
const mal = []
let n = 0
for (const f of readdirSync('public', { recursive: true }).map((x) => join('public', x).replaceAll('\\', '/'))) {
  const ext = f.match(/\.(jpe?g|png|gif|bmp|tiff?|heic|webp|avif)$/i)?.[1].toLowerCase()
  if (!ext || PNG.has(f)) continue
  if (!firma[ext]) { mal.push(`${f}: usa AVIF y WebP`); continue }
  n++
  if (!firma[ext](readFileSync(f))) mal.push(`${f}: el contenido no es ${ext}`)
  const par = f.replace(/\w+$/, ext === 'avif' ? 'webp' : 'avif')
  if (!existsSync(par)) mal.push(`${f}: falta ${par}`)
}
if (mal.length) { console.error(`Imágenes por corregir:\n- ${mal.join('\n- ')}`); process.exit(1) }
console.log(`Imágenes: ${n} en AVIF y WebP, todo en orden`)
