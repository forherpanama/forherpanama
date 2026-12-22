import { createClient } from '@aws-amplifygen3/backend-client-js'
import { DEMO, apiDemo } from './demo.js'

// Un solo cliente para sesión y datos. Con sesión envía el JWT de la usuaria
// y las reglas RLS de cada tabla deciden qué puede ver o cambiar.
let client
let clientLocale

export function backendDisponible() {
  return DEMO || Boolean(import.meta.env.AMPLIFY_BACKEND_URL && import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY)
}

export function backend(locale = 'es') {
  if (DEMO) return apiDemo
  if (!backendDisponible()) return null
  if (!client || clientLocale !== locale) {
    client = createClient(import.meta.env.AMPLIFY_BACKEND_URL, import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY, {
      auth: { locale },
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
    case 'PASSWORD_TOO_SHORT': return t('err_corta')
    default: return t('err_general')
  }
}
