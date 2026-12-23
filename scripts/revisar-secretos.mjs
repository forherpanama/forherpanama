// Corre antes de cada compilación: detiene el despliegue si hay una clave escrita en el código.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
const FUERA = /(^|\/)(node_modules|dist|\.amplify|\.git|\.secrets)(\/|$)|package-lock\.json$|revisar-secretos\.mjs$|prueba-seguridad\.mjs$/
const REGLAS = { 'clave de AWS': /\b(AKIA|ASIA)[0-9A-Z]{16}\b/, 'llave privada': /-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'token de GitHub': /\bgh[pousr]_[A-Za-z0-9]{30,}/, 'clave de pagos': /\b[sr]k_live_[A-Za-z0-9]{10,}/, 'contraseña en una dirección': /\b[a-z]+:\/\/[^\s:/@'"`]+:[^\s@'"`${}]{6,}@/, 'secreto asignado': /\b(SMTP_CLAVE|AVISOS_(PRIVADA|CLAVE)|PRUEBA_PASSWORD|SECRET_ACCESS_KEY)\s*[:=]\s*['"][A-Za-z0-9+/_-]{12,}['"]/ }
const mal = []; let n = 0
for (const f of readdirSync('.', { recursive: true }).map((x) => x.replaceAll('\\', '/'))) {
  if (FUERA.test(f) || !statSync(f).isFile()) continue
  if (/(^|\/)\.env(\.|$)|\.(pem|key|p12)$/.test(f)) { mal.push(`${f}: no debe estar en el proyecto`); continue }
  if (!/\.(m?jsx?|json[c]?|sh|sql|html|css|md|txt|ya?ml)$/.test(f)) continue
  n++; const t = readFileSync(join('.', f), 'utf8')
  for (const [q, re] of Object.entries(REGLAS)) if (re.test(t)) mal.push(`${f}: parece tener una ${q}`)
}
if (mal.length) { console.error(`Secretos en el código:\n- ${mal.join('\n- ')}`); process.exit(1) }
console.log(`Secretos: ${n} archivos revisados, ninguno a la vista`)
