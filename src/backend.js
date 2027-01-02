import { createClient } from '@aws-amplifygen3/backend-client-js'
import { DEMO, apiDemo } from './demo.js'
import { entregarAvisos } from './avisosCliente.js'

// Un solo cliente para sesión y datos. Con sesión envía el JWT de la usuaria
// y las reglas RLS de cada tabla deciden qué puede ver o cambiar.
let client
let clientLocale

// Administración manda en cada consulta el pase que recibió al escribir su código (ver src/admin/Codigo.jsx)
export const PASE_ADMIN = 'fh-admin-pase'
const conPase = (url, op = {}) => {
  const pase = sessionStorage.getItem(PASE_ADMIN)
  if (!pase || !String(url?.url ?? url).startsWith(`${import.meta.env.AMPLIFY_BACKEND_URL}/rest/`)) return fetch(url, op)
  const headers = new Headers(op.headers ?? url.headers); headers.set('x-admin-pase', pase)
  return fetch(url, { ...op, headers })
}

export function backendDisponible() {
  return DEMO || Boolean(import.meta.env.AMPLIFY_BACKEND_URL && import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY)
}

export function backend(locale = 'es') {
  if (DEMO) return apiDemo
  if (!backendDisponible()) return null
  if (!client || clientLocale !== locale) {
    client = createClient(import.meta.env.AMPLIFY_BACKEND_URL, import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY, {
      // Administración: la sesión se borra al cerrar la pestaña y no se comparte con las otras apps
      auth: { locale, ...(window.location.pathname.startsWith('/admin') && { sessionStore: 'sessionStorage' }) },
      ...(window.location.pathname.startsWith('/admin') && { global: { fetch: conPase } }),
    })
    clientLocale = locale
  }
  return client
}

// Mensaje claro para cada error de sesión
export function errorSesion(error, t) {
  if (!error) return ''
  if (error.status === 0) return t('err_red')
  switch (error.code) {
    case 'INVALID_EMAIL_OR_PASSWORD': return t('err_credenciales')
    case 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL':
    case 'USER_ALREADY_EXISTS': return t('err_existe')
    case 'EMAIL_NOT_VERIFIED': return t('err_verifica')
    case 'PASSWORD_TOO_SHORT': return t('err_corta')
    case 'CLAVE_FILTRADA': return t('err_filtrada')
    default: return t('err_general')
  }
}

// Al aceptar una cita, el servidor le envía a la clienta el correo de confirmación.
// Si el correo falla, la cita queda aceptada igual: la clienta la ve en la app.
export const avisarConfirmacion = (api, citaId) => { entregarAvisos(api); return avisar(api, citaId, '/api/cita-confirmada') }
// Al pedir una cita, la clienta recibe un correo con lo que pidió. El negocio recibe el suyo con entregarAvisos.
export const avisarSolicitud = (api, citaId) => avisar(api, citaId, '/api/cita-solicitada')
// Cancelar, rechazar o reprogramar: el servidor decide si toca correo para la clienta y cuál. Lo llama quien hizo el cambio.
export const avisarCancelacion = (api, citaId) => { entregarAvisos(api); return avisar(api, citaId, '/api/cita-cancelada') }
// La atendieron antes de su hora: la clienta recibe un correo, por si fue un error
// La profesional va con retraso: correo a la clienta con la hora a la que llega (una vez por cita)
export const avisarRetraso = (api, citaId) => avisar(api, citaId, '/api/cita-tarde')
export const avisarAdelanto = (api, citaId) => avisar(api, citaId, '/api/cita-adelantada')
async function avisar(api, citaId, ruta) {
  if (DEMO) return
  try {
    const { data } = await api.auth.getSession()
    const token = data?.session?.access_token
    if (token) await fetch(ruta, { method: 'POST', keepalive: true, headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ cita_id: citaId }) })
  } catch { /* sin conexión: no bloquea a la profesional */ }
}
