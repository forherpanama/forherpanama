// Prueba de seguridad de For Her: intenta lo que haría un atacante contra un ambiente nuestro y dice si las protecciones aguantan.
// Uso: SITIO=https://… AMPLIFY_BACKEND_URL=… AMPLIFY_BACKEND_PUBLISHABLE_KEY=… [PRUEBA_PASSWORD=…] node scripts/prueba-seguridad.mjs
// Solo pide y revisa respuestas. Las partes que escriben usan las cuentas de prueba y corren solo si hay PRUEBA_PASSWORD (vista previa).
import { createClient } from '@aws-amplifygen3/backend-client-js'
const S = process.env.SITIO, B = process.env.AMPLIFY_BACKEND_URL, K = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY, PASS = process.env.PRUEBA_PASSWORD
const MALO = 'https://sitio-falso.example'
let ok = 0, mal = 0, punto = ''
const P = (n) => { punto = n; console.log(`\n[${n}]`) }
const check = (n, c, x = '') => { c ? ok++ : mal++; console.log(`${c ? '✓' : '✗'} ${n}${c ? '' : `  → ${x}`}`) }
const ir = (u, o = {}) => fetch(u, { redirect: 'manual', ...o }).catch((e) => ({ status: 0, headers: new Headers(), text: async () => e.message, json: async () => ({}) }))
const auth = (ruta, cuerpo, h = {}) => ir(`${B}/auth${ruta}`, { method: 'POST', headers: { apikey: K, 'content-type': 'application/json', origin: S, ...h }, body: JSON.stringify(cuerpo) })
const anon = createClient(B, K, { auth: { sessionStore: 'memory' } })
const PAGINAS = ['/', '/salon/', '/pro/', '/admin/', '/clave/', '/web/']

P('1 Autenticación sólida')
const corta = await auth('/sign-up/email', { email: `sec-${Date.now()}@example.com`, password: 'corta12', name: 'x' })
check('Una contraseña corta se rechaza', corta.status >= 400, corta.status)
const nadie = await auth('/sign-in/email', { email: 'nadie-aqui@example.com', password: 'Equivocada-123' }), n1 = await nadie.text()
check('Entrar con una cuenta que no existe falla', nadie.status === 401, nadie.status)
if (PASS) { const r = await auth('/sign-in/email', { email: 'prueba-laura@example.com', password: 'Equivocada-123' }); const n2 = await r.text(); check('El error no revela si el correo existe', r.status === nadie.status && JSON.parse(n1).code === JSON.parse(n2).code, `${n1} | ${n2}`) }

P('2 y 11 Claves fuera del navegador y variables de entorno')
const js = new Set()
for (const p of PAGINAS) { const h = await (await ir(S + p)).text(); for (const m of h.matchAll(/(?:src|href)="([^"]+\.js)"/g)) js.add(new URL(m[1], S + p).href) }
for (const u of [...js]) { const t = await (await ir(u)).text(); for (const m of t.matchAll(/["'`]\.?\/?((?:assets\/)?[\w-]+-[\w-]{8}\.js)["'`]/g)) js.add(`${S}/${m[1].startsWith('assets/') ? m[1] : `assets/${m[1]}`}`) }
let todo = ''; for (const u of js) todo += await (await ir(u)).text()
const SECRETOS = { 'clave de AWS': /AKIA[0-9A-Z]{16}|ASIA[0-9A-Z]{16}/, 'llave privada': /-----BEGIN [A-Z ]*PRIVATE KEY/, 'token de GitHub': /gh[pousr]_[A-Za-z0-9]{30,}/, 'clave secreta de pagos': /sk_live_|rk_live_/, 'variable secreta': /CITAS_SMTP_CLAVE|CORREO_SMTP_CLAVE|AVISOS_PRIVADA|AVISOS_CLAVE|service_role["'`]?\s*[:=]/, 'dirección de la base': /postgres(ql)?:\/\// }
for (const [n, re] of Object.entries(SECRETOS)) check(`En ${js.size} archivos JavaScript no hay ${n}`, !re.test(todo), todo.match(re)?.[0]?.slice(0, 24))

P('3 y 9 Base de datos y administración')
for (const t of ['perfiles', 'direcciones', 'citas', 'citas_direccion', 'equipo_privado', 'certificados', 'documentos_negocio', 'notificaciones', 'administradoras', 'dispositivos_push', 'reportes', 'eventos_seguridad']) { const r = await anon.from(t).select('*').limit(1); check(`Sin sesión, ${t} no entrega nada`, !!r.error || !r.data.length) }
for (const f of ['admin_cuentas', 'admin_resumen', 'admin_ver_actividad', 'admin_inventario', 'admin_seguridad']) check(`Sin sesión, ${f} se niega`, !!(await anon.rpc(f, {})).error)
for (const [m, r] of [['GET', '/api/estado'], ['POST', '/api/admin/dos-pasos'], ['POST', '/api/avisos/barrer'], ['POST', '/api/avisos/despachar']]) { const x = await ir(S + r, { method: m, headers: { origin: S } }); check(`${m} ${r} sin sesión se niega`, x.status === 401, x.status) }
{ const falso = `${Buffer.from('{"alg":"none"}').toString('base64url')}.${Buffer.from('{"sub":"1","role":"service_role"}').toString('base64url')}.`; const x = await ir(`${S}/api/estado`, { headers: { authorization: `Bearer ${falso}` } }); check('Un token falsificado se niega', [401, 403].includes(x.status), x.status) }

P('6b Métodos y tamaños')
{ const a = await ir(`${S}/api/estado`, { method: 'PUT', headers: { origin: S } }); check('Un método que no usamos se rechaza', [403, 405].includes(a.status), a.status)
  const b = await ir(`${S}/api/cita-confirmada`, { method: 'POST', headers: { origin: S, 'content-type': 'application/json' }, body: 'x'.repeat(5000) }); check('Un envío demasiado grande se corta', [403, 413].includes(b.status), b.status) }

P('4 HTTPS forzado')
for (const [n, u] of [['sitio', S], ['backend', B]]) {
  const h = await ir(u.replace('https:', 'http:')); check(`http del ${n} no entrega contenido`, h.status === 0 || (h.status >= 300 && h.status < 400 && /^https:/.test(h.headers.get('location') ?? '')) || h.status === 403, `${h.status} ${h.headers.get('location')}`)
  const x = await ir(n === 'sitio' ? `${u}/` : `${u}/health`); check(`HSTS en el ${n}`, /max-age=\d{7,}/.test(x.headers.get('strict-transport-security') ?? ''), x.headers.get('strict-transport-security'))
}

P('6 y 10 Validación en el servidor y consultas parametrizadas')
for (const x of ["' or 1=1--", "1;drop table citas", "1) or true--"]) { const r = await anon.from('salones').select('id').eq('nombre', x); check(`Inyección en un filtro no devuelve filas: ${x}`, !!r.error || r.data.length === 0, r.data?.length) }
{ const r = await auth('/sign-in/email', { email: "a@b.com' or '1'='1", password: "' or '1'='1" }); check('Inyección en el inicio de sesión se rechaza', r.status >= 400 && r.status < 500, r.status) }
{ const r = await auth('/sign-in/email', { email: { $ne: null }, password: { $ne: null } }); check('Un objeto en lugar de texto se rechaza', r.status >= 400 && r.status < 500, r.status) }
for (const c of ['{"cita_id":"1 or 1=1"}', '{"cita_id":-1}', 'no-es-json', `{"cita_id":"${'9'.repeat(5000)}"}`]) { const r = await ir(`${S}/api/cita-confirmada`, { method: 'POST', headers: { origin: S, 'content-type': 'application/json', authorization: 'Bearer x.y.z' }, body: c }); check(`/api rechaza un cuerpo inválido (${c.slice(0, 22)}…)`, r.status >= 400 && r.status < 500, r.status) }

P('7 y 14 XSS y cabeceras')
for (const p of PAGINAS) { const r = await ir(S + p), h = await r.text(); const csp = h.match(/Content-Security-Policy" content="([^"]+)/)?.[1] ?? r.headers.get('content-security-policy') ?? ''; check(`${p} solo permite código propio`, csp && !/script-src[^;]*'unsafe-inline'/.test(csp) && !/script-src[^;]*'unsafe-eval'/.test(csp) && /object-src 'none'/.test(csp) && /base-uri 'self'/.test(csp), csp.slice(0, 80) || 'sin política') }
{ const r = await ir(`${S}/api/resenas`), h = r.headers; for (const [k, v] of [['x-content-type-options', 'nosniff'], ['x-frame-options', 'DENY'], ['referrer-policy', 'no-referrer']]) check(`La API envía ${k}`, h.get(k) === v, h.get(k)); check('La API no dice con qué está hecha', !h.get('x-powered-by'), h.get('x-powered-by')) }

P('12 Límite de peticiones')
{ const rs = await Promise.all(Array.from({ length: 90 }, () => ir(`${S}/api/estado`))); const n = rs.filter((r) => r.status === 429).length; check('90 llamadas seguidas a la API terminan en «espera» (429)', n > 0, `${n} de 90`); const r = rs.find((x) => x.status === 429); if (r) check('La respuesta dice cuánto esperar', Number(r.headers.get('retry-after')) > 0) }
await new Promise((r) => setTimeout(r, 65000))   // el bloqueo dura un minuto; sin esperar, lo que sigue también saldría en 429

P('13 y 16 CORS y CSRF')
{ const r = await ir(`${B}/auth/sign-in/email`, { method: 'OPTIONS', headers: { origin: MALO, 'access-control-request-method': 'POST', 'access-control-request-headers': 'content-type,apikey' } }); const a = r.headers.get('access-control-allow-origin'); check('Otro sitio no puede iniciar sesión desde el navegador', a !== MALO && !(a === '*' && r.headers.get('access-control-allow-credentials') === 'true'), a) }
{ const r = await auth('/sign-in/email', { email: 'nadie@example.com', password: 'x'.repeat(12) }, { origin: MALO }); const a = r.headers.get('access-control-allow-origin'); check('Una petición de cuentas desde otro origen se niega', r.status === 403 || a !== MALO, `${r.status} ${a}`) }
{ const r = await ir(`${S}/api/resenas`, { headers: { origin: MALO } }); check('La API propia no se abre a otros sitios', !r.headers.get('access-control-allow-origin'), r.headers.get('access-control-allow-origin')) }
for (const o of [{ origin: MALO }, { 'sec-fetch-site': 'cross-site' }]) { const r = await ir(`${S}/api/cita-confirmada`, { method: 'POST', headers: { ...o, 'content-type': 'application/json' }, body: '{"cita_id":1}' }); check(`La API niega un envío desde otro sitio (${Object.keys(o)[0]})`, r.status === 403, r.status) }
{ const r = await ir(`${S}/api/cita-confirmada`, { method: 'POST', headers: { origin: S, 'content-type': 'text/plain' }, body: '{"cita_id":1}' }); check('La API solo acepta JSON', r.status === 415, r.status) }

P('15 Cookies seguras')
if (PASS) { const r = await auth('/sign-in/email', { email: 'prueba-laura@example.com', password: PASS }); const cs = r.headers.getSetCookie?.() ?? []; const s = cs.filter((c) => /session_token/i.test(c)); check('La sesión viaja en una cookie HttpOnly, Secure y con SameSite', s.length > 0 && s.every((c) => /httponly/i.test(c) && /secure/i.test(c) && /samesite/i.test(c)), cs.map((c) => c.replace(/=[^;]*/, '=…')).join(' | ') || `${r.status} sin cookie`) }
check('Administración borra la sesión al cerrar la pestaña', todo.includes('fh-admin-inactiva'), 'la sesión de administración queda guardada en el navegador')

P('17 Enlaces que caducan')
{ const r = await auth('/reset-password', { token: 'enlace-inventado', newPassword: 'Nueva-clave-123' }); check('Un enlace de contraseña inventado no sirve', r.status >= 400 && r.status < 500, r.status) }
{ const r = await auth('/request-password-reset', { email: 'nadie-aqui@example.com', redirectTo: `${MALO}/robo` }); check('El enlace del correo no puede llevar a otro sitio', r.status >= 400 && r.status < 500, r.status) }

P('18 Archivos')
if (PASS) {
  const c = createClient(B, K, { auth: { sessionStore: 'memory' } }); await c.auth.signIn.email({ email: 'prueba-duena-salon@example.com', password: PASS })
  const yo = (await c.auth.getSession()).data?.session?.user?.id, { data: s } = await c.from('salones').select('id').eq('owner_id', yo).limit(1)
  const subir = (archivo) => c.from('fotos_salon').insert({ salon_id: s[0].id, uso: 'galeria', archivo }).select('id')
  const b = (t) => Buffer.from(t).toString('base64')
  for (const [n, a] of [['un programa', `data:application/x-msdownload;base64,${b('MZ programa')}`], ['un HTML', `data:text/html;base64,${b('<script>alert(1)</script>')}`], ['un SVG con código', `data:image/svg+xml;base64,${b('<svg onload=alert(1)>')}`], ['un HTML disfrazado de foto', `data:image/webp;base64,${b('<script>alert(document.cookie)</script>')}`], ['una foto de 2 MB', `data:image/webp;base64,${'A'.repeat(2e6)}`], ['una dirección ajena', `${MALO}/foto.webp`]]) { const r = await subir(a); check(`No deja subir ${n}`, !!r.error, 'lo aceptó'); if (!r.error) await c.from('fotos_salon').delete().eq('id', r.data[0].id) }
}

P('20 y 23 Sin depuración ni archivos expuestos')
const base = await (await ir(`${S}/`)).text()
for (const p of ['/.git/config', '/.git/HEAD', '/.env', '/.env.production', '/.secrets/client_secrets.env', '/package.json', '/package-lock.json', '/amplify.jsonc', '/migrations/', '/server/index.mjs', '/scripts/subir.sh', '/backup.sql', '/dump.sql', '/.DS_Store', '/node_modules/vite/package.json']) { const r = await ir(S + p), t = r.status === 200 ? await r.text() : ''; check(`${p} no está expuesto`, r.status !== 200 || t === base || /<!doctype html/i.test(t.slice(0, 60)), `${r.status} ${t.slice(0, 40)}`) }
{ const m = [...js].map((u) => `${u}.map`); let n = 0; for (const u of m) { const r = await ir(u); if (r.status === 200 && (await r.text()).startsWith('{')) n++ } check('No hay mapas del código fuente', n === 0, n); check('El JavaScript no enlaza mapas', !/sourceMappingURL=(?!data:)/.test(todo)) }
{ const r = await ir(`${S}/api/no-existe`), t = await r.text(); check('Un error no muestra rutas ni código', !/at .*\.m?js|node_modules|Error:/.test(t), t.slice(0, 80)) }
{ const r = await ir(`${B}/rest/v1/salones?select=columna_inventada`, { headers: { apikey: K } }), t = await r.text(); check('Un error de la base no muestra la consulta', !/select .* from|stack|postgres:\/\//i.test(t), t.slice(0, 120)) }
{ const r = await ir(S, { method: 'TRACE' }); check('TRACE está apagado', r.status !== 200, r.status) }

console.log(`\nResultado de seguridad: ${ok} correctas, ${mal} fallidas`)
process.exitCode = mal ? 1 : 0
