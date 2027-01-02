// Corre las pruebas completas en esta máquina, sin tocar la vista previa ni producción y sin enviar correos.
//   npm run pruebas              las dos: base de datos y pantallas
//   npm run pruebas -- e2e       solo base de datos, permisos y /api
//   npm run pruebas -- catalogo  solo la prueba de ese nombre
// Necesita Docker encendido, AWS CLI v2 y psql. Levanta un backend local nuevo con migrations/ y al final lo borra.
// Con AMPLIFY_BACKEND_URL y PRUEBA_BD_URL ya definidos (los dos locales) usa ese backend y no crea ni borra ninguno.
import { spawn, spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { resolve } from 'node:path'
import { consultar, exigirAmbienteDePrueba } from './pruebas/entorno.mjs'
import { levantarSitio } from './pruebas/sitio.mjs'

const PUERTO = Number(process.env.PRUEBA_PUERTO) || 4173, SITIO = `http://127.0.0.1:${PUERTO}`
const CARPETA = resolve('node_modules/.cache/backend-pruebas')
const CUENTAS = ['laura', 'sofia', 'mariana', 'duena-salon', 'duena-domicilio', 'estilista'].map((x) => `prueba-${x}@example.com`).concat('success@simulator.amazonses.com')
const clave = randomBytes(18).toString('base64url')
const soloE2e = process.argv.includes('e2e')
const TODAS = ['prueba-e2e.mjs', 'prueba-vencidas.mjs', 'prueba-traslado.mjs', 'prueba-adelantar.mjs', 'prueba-catalogo.mjs', 'prueba-admin-codigo.mjs', ...(soloE2e ? [] : ['qa-dilo.mjs', 'qa-filtros.mjs', 'qa-ciclo.mjs'])]
const una = TODAS.filter((x) => !soloE2e && process.argv.slice(2).some((a) => x === `prueba-${a}.mjs`))

function correr(orden, args, { mensaje, ...opciones } = {}) {
  const r = spawnSync(orden, args, { encoding: 'utf8', maxBuffer: 6e7, ...opciones })
  if (r.error || r.status !== 0) throw new Error(`${mensaje ?? `Falló ${orden}`}\n${r.error?.message ?? `${r.stdout ?? ''}${r.stderr ?? ''}`.slice(-1200)}`)
  return r.stdout
}
const amplify = (args, mensaje, input) => correr('aws', ['amplifygen3', 'local', ...args], { cwd: CARPETA, input, mensaje, env: { ...process.env, AWS_AMPLIFY_TELEMETRY: '0', AWS_PAGER: '' } })

// Misma configuración de cuentas que amplify.jsonc, sin el envío de correos y aceptando el sitio local
function configuracion() {
  const texto = readFileSync('amplify.jsonc', 'utf8').replace(/("(?:\\.|[^"\\])*")|\/\/.*|\/\*[\s\S]*?\*\//g, (_, cadena) => cadena ?? '')
  const { platform, ...auth } = JSON.parse(texto).backend.auth
  return { name: 'forher-pruebas', backend: { auth: { ...auth, trustedOrigins: [SITIO] } } }
}

// El registro público de Amazon limita las descargas por dirección (HTTP 429): se reintenta solo ese caso
function arrancar() {
  for (let intento = 1; ; intento++) {
    try { amplify(['run'], 'No arrancó el backend local (¿Docker está encendido?)'); return } catch (e) {
      if (intento === 8 || !/registry_unavailable|pull_failed/.test(e.message)) throw e
      console.log(`Amazon limitó la descarga del backend local; reintento ${intento} de 7…`)
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, intento * 5000)
    }
  }
}

function levantarBackend() {
  if (existsSync(`${CARPETA}/amplify.local.json`)) amplify(['destroy', '--yes'], 'No se pudo borrar el backend de una corrida anterior')
  rmSync(CARPETA, { recursive: true, force: true }); mkdirSync(CARPETA, { recursive: true })
  writeFileSync(`${CARPETA}/amplify.jsonc`, JSON.stringify(configuracion(), null, 2))
  cpSync('migrations', `${CARPETA}/migrations`, { recursive: true })
  arrancar()
  for (const correo of CUENTAS) amplify(['backend', 'user', 'create', '--email', correo, '--name', 'Cuenta de prueba', '--email-verified'], `No se creó la cuenta ${correo}`, clave)
  return {
    AMPLIFY_BACKEND_URL: amplify(['status', '--output', 'text', '--query', 'data.endpoint']).trim(),
    AMPLIFY_BACKEND_PUBLISHABLE_KEY: 'hpk_v1.local',
    PRUEBA_PASSWORD: clave,
    PRUEBA_BD_URL: amplify(['db', 'token', '--output', 'text', '--query', 'data.uri']).trim(),
  }
}

let sitio, propio = false, fallo = false
try {
  if (!process.env.AMPLIFY_BACKEND_URL) { propio = true; console.log('Levantando el backend local…'); Object.assign(process.env, levantarBackend()) }
  if (!await exigirAmbienteDePrueba({ backend: process.env.AMPLIFY_BACKEND_URL })) throw new Error('npm run pruebas es solo para el ambiente local')
  process.env.SITIO_URL = SITIO
  process.env.PRUEBA_PASSWORD ??= clave
  consultar(readFileSync('scripts/pruebas/preparar.sql', 'utf8'), true)
  console.log('Compilando…')
  correr('npm', ['run', 'build'], { mensaje: 'No compila' })
  sitio = await levantarSitio({ puerto: PUERTO, backend: process.env.AMPLIFY_BACKEND_URL, clave: process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY })
  // El ciclo usa las cuentas y los negocios que deja la primera: van en este orden. Aparte y sin bloquear, para que el sitio siga respondiendo.
  for (const guion of una.length ? una : TODAS) {
    console.log(`\n═══ ${guion}`)
    const estado = await new Promise((ok) => spawn(process.execPath, [`scripts/${guion}`], { stdio: 'inherit' }).on('close', ok))
    if (estado !== 0) fallo = true
  }
} catch (e) { console.error(`ERROR: ${e.message}`); fallo = true } finally {
  if (fallo && sitio) console.error(`\nÚltimas líneas de /api:\n${sitio.registro.join('').slice(-1500)}`)
  sitio?.cerrar()
  if (propio && existsSync(`${CARPETA}/amplify.local.json`)) try { amplify(['destroy', '--yes']) } catch (e) { console.error(`No se pudo borrar el backend local: ${e.message}`) }
}
process.exitCode = fallo ? 1 : 0
