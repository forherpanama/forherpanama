// Barrera de las pruebas: solo corren contra el ambiente local o la vista previa, nunca contra producción.
import { execFileSync } from 'node:child_process'

const LOCAL = new Set(['127.0.0.1', 'localhost', '[::1]'])
const VISTA_PREVIA = /^https:\/\/preview-[a-z0-9-]+--forherpanama\.amplify\.app$/
const esLocal = (u) => LOCAL.has(new URL(u).hostname)

/** Detiene la prueba si la dirección no es de prueba. Devuelve true cuando el ambiente es local. */
export async function exigirAmbienteDePrueba({ backend, sitio }) {
  if (esLocal(backend)) {
    if (sitio && !esLocal(sitio)) throw new Error('El backend es local pero el sitio no: revisa SITIO_URL')
    return true
  }
  // El nombre del backend no dice de qué ambiente es: se confirma que sea el que usa el sitio de vista previa
  if (!sitio || !VISTA_PREVIA.test(new URL(sitio).origin)) throw new Error('Fuera del ambiente local hace falta SITIO_URL con la dirección de vista previa (preview-…--forherpanama.amplify.app)')
  const r = await fetch(new URL('/', sitio)), politica = /Content-Security-Policy" content="([^"]*)"/.exec(await r.text())?.[1] ?? ''
  if (!r.ok || !politica.split(/[\s;]+/).includes(new URL(backend).origin)) throw new Error('AMPLIFY_BACKEND_URL no es el backend de la vista previa')
  return false
}

/** Consulta directa a la base de prueba. Local: psql con PRUEBA_BD_URL. Vista previa: AWS CLI. */
export function consultar(sql, local) {
  const opciones = { encoding: 'utf8', maxBuffer: 4e7 }
  if (!local) return execFileSync('aws', ['amplifygen3', 'db', 'query', sql, '--env', 'preview', '--psql', '/usr/bin/psql'], opciones)
  const bd = process.env.PRUEBA_BD_URL
  if (!bd || !esLocal(bd)) throw new Error('Falta PRUEBA_BD_URL, y debe ser una base local')
  return execFileSync('psql', [bd, '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1'], { ...opciones, input: sql })
}
