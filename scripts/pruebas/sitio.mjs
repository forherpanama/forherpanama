// Sitio local para las pruebas: sirve dist/ con las rutas de amplify.jsonc y pasa /api al servidor real (server/index.mjs).
import { createServer, request } from 'node:http'
import { spawn } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize, resolve, sep } from 'node:path'
import { randomBytes } from 'node:crypto'
import { generateVAPIDKeys } from 'web-push'

const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.avif': 'image/avif', '.png': 'image/png', '.ico': 'image/x-icon', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' }

/** Levanta el sitio en 127.0.0.1 y devuelve cómo cerrarlo. */
export async function levantarSitio({ puerto, backend, clave }) {
  const raiz = resolve('dist'), puertoApi = puerto + 1, sitio = `http://127.0.0.1:${puerto}`
  const push = generateVAPIDKeys()
  // Entorno mínimo y ficticio: el servidor no recibe ninguna credencial de esta máquina.
  const api = spawn(process.execPath, ['--import', './scripts/pruebas/sin-correo.mjs', 'server/index.mjs'], { stdio: ['ignore', 'pipe', 'pipe'], env: {
    PATH: process.env.PATH, PORT: String(puertoApi), HOST: '127.0.0.1', SITIO_URL: sitio, AMPLIFY_BACKEND_URL: backend, AMPLIFY_BACKEND_PUBLISHABLE_KEY: clave, AMPLIFY_ENVIRONMENT_NAME: 'local',
    AWS_ACCESS_KEY_ID: 'local', AWS_SECRET_ACCESS_KEY: 'local', AWS_REGION: 'us-east-2', CITAS_SMTP_HOST: 'localhost', CITAS_SMTP_USUARIO: 'local', CITAS_SMTP_CLAVE: 'local', CITAS_DE: 'pruebas@example.com',
    AVISOS_PUBLICA: push.publicKey, AVISOS_PRIVADA: push.privateKey, AVISOS_CLAVE: randomBytes(24).toString('hex') } })
  const registro = []
  for (const s of [api.stdout, api.stderr]) s.on('data', (x) => registro.push(String(x)))

  const servidor = createServer(async (req, res) => {
    if (req.url.startsWith('/api/')) {
      const p = request({ host: '127.0.0.1', port: puertoApi, path: req.url, method: req.method, headers: req.headers }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res) })
      p.on('error', () => { res.writeHead(502); res.end() }); req.pipe(p); return
    }
    let ruta
    try { ruta = normalize(decodeURIComponent(req.url.split('?')[0])) } catch { res.writeHead(400); res.end(); return }
    const base = join(raiz, ruta)
    if (base !== raiz && !base.startsWith(raiz + sep)) { res.writeHead(403); res.end(); return }
    for (const f of extname(base) ? [base] : [join(base, 'index.html')]) {
      const datos = await readFile(f).catch(() => null)
      if (datos) { res.writeHead(200, { 'content-type': TIPOS[extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' }); res.end(datos); return }
    }
    res.writeHead(404); res.end('No existe')
  })
  await new Promise((ok, mal) => servidor.once('error', mal).listen(puerto, '127.0.0.1', ok))
  for (let i = 0; ; i++) {
    // Si el proceso ya terminó, quien responde en ese puerto es otro programa
    if (api.exitCode === null && await fetch(`${sitio}/api/avisos/clave`).then((r) => r.ok, () => false)) break
    if (i > 50 || api.exitCode !== null) { api.kill(); servidor.close(); throw new Error(`El servidor de /api no arrancó: ${registro.join('').slice(-400)}`) }
    await new Promise((r) => setTimeout(r, 200))
  }
  return { sitio, registro, cerrar: () => { api.kill(); servidor.closeAllConnections(); servidor.close() } }
}
