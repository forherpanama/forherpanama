import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve, join } from 'node:path'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'

// Política de contenido (CSP) en cada página: solo corre código nuestro y solo se habla con nuestro backend y los mapas.
// Amplify no deja poner encabezados en archivos estáticos, por eso va como <meta>. frame-ancestors no existe ahí: lo cubre marco.js.
const MAPAS = 'https://maps.geo.us-east-2.amazonaws.com'
const LUGARES = 'https://places.geo.us-east-2.amazonaws.com' // dirección de un punto; el sitio web no la usa
function politica() {
  const backend = process.env.AMPLIFY_BACKEND_URL ? new URL(process.env.AMPLIFY_BACKEND_URL).origin : ''
  return {
    name: 'politica-de-contenido', apply: 'build', closeBundle() {
      for (const f of readdirSync('dist', { recursive: true }).filter((x) => x.endsWith('.html'))) {
        const ruta = join('dist', f); let h = readFileSync(ruta, 'utf8')
        const propios = [...h.matchAll(/<script(?![^>]*\bsrc=)(?![^>]*ld\+json)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`)
        const csp = [`default-src 'self'`, `script-src 'self' 'wasm-unsafe-eval' ${propios.join(' ')}`.trim(), `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com`, `font-src 'self' https://fonts.gstatic.com`,
          `img-src 'self' data: blob: ${MAPAS}`, `connect-src 'self' ${backend} ${MAPAS}${f.startsWith('web') ? '' : ` ${LUGARES} https://api.pwnedpasswords.com`}`, `worker-src 'self' blob:`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, 'upgrade-insecure-requests'].join('; ')
        h = h.replace(/<meta charset=[^>]*>/i, (m) => `${m}\n    <meta http-equiv="Content-Security-Policy" content="${csp}">\n    <meta name="referrer" content="strict-origin-when-cross-origin">${f.startsWith('web') ? '' : '\n    <script src="/marco.js"></script>'}`)
        if (!h.includes('Content-Security-Policy')) throw new Error(`Sin política de contenido: ${f}`)
        writeFileSync(ruta, h)
      }
    },
  }
}

// Amplify Gen 3 define AMPLIFY_BACKEND_URL y AMPLIFY_BACKEND_PUBLISHABLE_KEY
// durante el build de cada despliegue. Se insertan en el código del navegador:
// la clave publicable es segura en el cliente (las reglas RLS protegen los datos).
export default defineConfig({
  plugins: [react(), politica()],
  define: {
    'import.meta.env.AMPLIFY_BACKEND_URL': JSON.stringify(process.env.AMPLIFY_BACKEND_URL ?? ''),
    'import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY': JSON.stringify(process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? ''),
    // API key de Amazon Location Service (solo mosaicos de mapa, restringida a los dominios de la app)
    'import.meta.env.AMAZON_LOCATION_API_KEY': JSON.stringify(process.env.AMAZON_LOCATION_API_KEY ?? ''),
  },
  // Un backend: For Her (/), panel del salón (/salon/), For Her Pro (/pro/), contraseña (/clave/) y revisión interna (/admin/)
  build: {
    target: 'es2022',
    rollupOptions: { input: { app: resolve(import.meta.dirname, 'index.html'), salon: resolve(import.meta.dirname, 'salon/index.html'), pro: resolve(import.meta.dirname, 'pro/index.html'), clave: resolve(import.meta.dirname, 'clave/index.html'), admin: resolve(import.meta.dirname, 'admin/index.html') } },
  },
  worker: { format: 'es' },
})
