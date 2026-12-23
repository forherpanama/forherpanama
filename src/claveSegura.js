// ¿Esta contraseña ya salió en una filtración conocida? Pregunta a Have I Been Pwned sin mandarla:
// viajan solo 5 letras de su huella y la comparación se hace aquí. Si el servicio no responde, no bloquea a nadie.
export async function claveFiltrada(clave) {
  try {
    const b = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(clave))
    const h = [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase()
    const r = await fetch(`https://api.pwnedpasswords.com/range/${h.slice(0, 5)}`, { headers: { 'Add-Padding': 'true' }, signal: AbortSignal.timeout(3000), referrerPolicy: 'no-referrer', credentials: 'omit' })
    if (!r.ok) return false
    return (await r.text()).split('\n').some((l) => { const [f, n] = l.trim().split(':'); return f === h.slice(5) && Number(n) > 0 })
  } catch { return false }
}
// Crear la cuenta, salvo que la contraseña ya esté filtrada
export const registrar = async (api, datos) => ((await claveFiltrada(datos.password)) ? { error: { code: 'CLAVE_FILTRADA' } } : api.auth.signUp.email(datos))
