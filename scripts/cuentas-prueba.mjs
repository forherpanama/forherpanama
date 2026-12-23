// Crea una cuenta de prueba (dueña) para cada salón o profesional de ejemplo sin dueña,
// y la asigna con el mismo mecanismo que usa el panel (« Elige tu salón »).
// Deja libres un salón y una profesional para probar ese paso.
// Uso: AMPLIFY_BACKEND_URL=… AMPLIFY_BACKEND_PUBLISHABLE_KEY=… PRUEBA_PASSWORD=… node scripts/cuentas-prueba.mjs
import { writeFileSync, mkdirSync } from 'node:fs'
import { createClient } from '@aws-amplifygen3/backend-client-js'

const URL = process.env.AMPLIFY_BACKEND_URL, KEY = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY, PASS = process.env.PRUEBA_PASSWORD
if (!URL || !KEY || !PASS) { console.error('Faltan variables de entorno'); process.exit(1) }
const nuevo = () => createClient(URL, KEY, { auth: { sessionStore: 'memory' } })
const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30)

const anon = nuevo()
const { data: salones, error } = await anon.from('salones').select('id, nombre, tipo, zona_texto, owner_id, es_demo').order('nombre')
if (error) { console.error(error.message); process.exit(1) }

// Cuentas que ya existían (las de la prueba automática)
const filas = [
  ['Casa Lirio', 'Salón', 'prueba-duena-salon@example.com', 'ya existía'],
  ['Valeria Nails (a domicilio)', 'Profesional', 'prueba-duena-domicilio@example.com', 'ya existía'],
  ['— Clienta Laura', 'Clienta', 'prueba-laura@example.com', 'ya existía'],
  ['— Clienta Sofía', 'Clienta', 'prueba-sofia@example.com', 'ya existía'],
  ['— Clienta Mariana', 'Clienta', 'prueba-mariana@example.com', 'ya existía'],
]

const libres = salones.filter((s) => s.es_demo && !s.owner_id)
const dejarLibre = new Set([
  libres.filter((s) => s.tipo !== 'independiente').at(-1)?.id,
  libres.filter((s) => s.tipo === 'independiente').at(-1)?.id,
])

for (const s of libres) {
  const tipo = s.tipo === 'independiente' ? 'Profesional' : 'Salón'
  if (dejarLibre.has(s.id)) { filas.push([s.nombre, tipo, '(libre para probar « Elige tu salón »)', 'sin cuenta']); continue }
  const email = `salon-${slug(s.nombre)}@example.com`
  const c = nuevo()
  let r = await c.auth.signUp.email({ email, password: PASS, name: `${s.nombre} (prueba)` })
  if (r.error?.code?.startsWith('USER_ALREADY_EXISTS')) r = await c.auth.signIn.email({ email, password: PASS })
  else if (!r.error) r = await c.auth.signIn.email({ email, password: PASS })
  if (r.error) { filas.push([s.nombre, tipo, email, `error: ${r.error.message}`]); continue }
  const { data: tomado, error: e2 } = await c.from('salones').update({ owner_id: (await c.auth.getSession()).data.session.user.id }).eq('id', s.id).is('owner_id', null).select('id')
  filas.push([s.nombre, tipo, email, e2 ? `error: ${e2.message}` : tomado?.length ? 'creada y asignada' : 'no se pudo asignar'])
  await c.auth.signOut()
}

// Salones que ya tenían dueña por otra vía (por ejemplo, tu propia cuenta)
for (const s of salones.filter((x) => x.owner_id && !['Casa Lirio'].includes(x.nombre) && !x.nombre.startsWith('Valeria Nails'))) {
  if (!filas.some((f) => f[0] === s.nombre)) filas.push([s.nombre, s.tipo === 'independiente' ? 'Profesional' : 'Salón', '(ya tiene dueña: otra cuenta)', '—'])
}

const ancho = [32, 12, 52]
const linea = (f) => f.slice(0, 3).map((x, i) => String(x).padEnd(ancho[i])).join(' ') + ' ' + f[3]
const salida = [
  'For Her · cuentas de prueba (sitio de prueba)',
  'Entrar: app → https://preview-he5c--forherpanama.amplify.app · panel → …/salon',
  'Contraseña: la misma de todas las cuentas de prueba (está en .secrets/usuarias-prueba.txt)',
  '',
  linea(['Salón / profesional', 'Tipo', 'Correo (usuario)', 'Estado']),
  ...filas.map(linea),
].join('\n')
mkdirSync('.secrets', { recursive: true })
writeFileSync('.secrets/cuentas-salones.txt', salida + '\n')
console.log(salida)
