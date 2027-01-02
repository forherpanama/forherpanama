// Lado del navegador de los avisos: aceptar push, quitarlo y pedir al servidor que entregue la bandeja.
import { DEMO } from './demo.js'
import { alDia, pasoPendiente } from './citaVencida.js'

export const APP = typeof window !== 'undefined' && window.location.pathname.startsWith('/salon') ? 'salon' : 'pro'
const ALCANCE = `/${APP}/`
export const esIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
export const instalada = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true

async function llamar(api, ruta) {
  if (DEMO || !api) return null
  try {
    const { data } = await api.auth.getSession(), token = data?.session?.access_token
    if (!token) return null
    const r = await fetch(`/api/avisos/${ruta}`, { method: 'POST', keepalive: true, headers: { authorization: `Bearer ${token}` } })
    return (await r.json()).resultado
  } catch { return null }
}
// Se llama después de pedir, cancelar o calificar. No bloquea: si falla, el aviso sigue en la bandeja.
export const entregarAvisos = (api) => { llamar(api, 'despachar') }
// Toda lista de citas pasa por aquí al cargarse: sale con las vencidas ya cerradas y, si alguna falta en la base, se le pide al servidor una sola vez
const pedidas = new Set()
export function citasAlDia(api, citas) {
  const nuevas = citas.map((c) => [c.id, pasoPendiente(c)]).filter(([id, p]) => p && !pedidas.has(`${id}${p}`))
  if (nuevas.length) { nuevas.forEach(([id, p]) => pedidas.add(`${id}${p}`)); entregarAvisos(api) }
  return citas.map((c) => alDia(c))
}
export const probarAviso = (api) => llamar(api, 'prueba')

const equipo = () => {
  const u = navigator.userAgent
  const n = /Edg\//.test(u) ? 'Edge' : /Firefox|FxiOS/.test(u) ? 'Firefox' : /Chrome|CriOS/.test(u) ? 'Chrome' : 'Safari'
  return `${/iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) || esIOS() ? 'iPad' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows' : /Mac/.test(u) ? 'Mac' : 'Computadora'} · ${n}`
}
const bytes = (b) => Uint8Array.from(atob(b.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(b.length / 4) * 4, '=')), (c) => c.charCodeAt(0))
const registro = async () => (await navigator.serviceWorker.getRegistration(ALCANCE)) ?? null

// 'activo' | 'inactivo' | 'bloqueado' | 'instalar' (iPhone: primero al inicio) | 'no_disponible' | 'demo'
export async function estadoPush() {
  if (DEMO) return 'demo'
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return esIOS() && !instalada() ? 'instalar' : 'no_disponible'
  if (Notification.permission === 'denied') return 'bloqueado'
  const s = await (await registro())?.pushManager.getSubscription()
  return s && Notification.permission === 'granted' ? 'activo' : 'inactivo'
}

export async function activarPush(api) {
  if (await Notification.requestPermission() !== 'granted') return { ok: false, motivo: 'permiso' }
  try {
    const { resultado: clave } = await (await fetch('/api/avisos/clave')).json()
    if (!clave) return { ok: false, motivo: 'servidor' }
    await navigator.serviceWorker.register('/avisos-sw.js', { scope: ALCANCE })
    const reg = await registro()
    for (let i = 0; i < 40 && !reg.active; i++) await new Promise((r) => setTimeout(r, 150))
    let s = await reg.pushManager.getSubscription()
    // Si cambió la clave del servidor, la suscripción anterior ya no sirve
    const igual = s?.options?.applicationServerKey && new Uint8Array(s.options.applicationServerKey).join() === bytes(clave).join()
    if (s && !igual) { await s.unsubscribe(); s = null }
    s ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(clave) })
    const j = s.toJSON()
    const { error } = await api.rpc('registrar_dispositivo', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_app: APP, p_equipo: equipo() })
    return error ? { ok: false, motivo: 'guardar' } : { ok: true }
  } catch (e) { console.warn('push', e); return { ok: false, motivo: 'navegador' } }
}

export async function quitarPush(api) {
  try {
    const s = await (await registro())?.pushManager.getSubscription()
    if (!s) return
    await api.from('dispositivos_push').delete().eq('endpoint', s.endpoint)
    await s.unsubscribe()
  } catch { /* al volver a entrar se registra de nuevo */ }
}

// Al entrar: el dispositivo ya aceptado queda ligado a la cuenta actual
export async function renovarPush(api) { if (!DEMO && await estadoPush().catch(() => '') === 'activo') activarPush(api) }

// Campanita de dos notas, sin archivo de sonido. El navegador la permite después del primer toque.
let audio
export const SONIDO = 'fh-aviso-sonido'
export const sonidoActivo = () => { try { return localStorage.getItem(SONIDO) !== 'no' } catch { return true } }
if (typeof window !== 'undefined') window.addEventListener('pointerdown', () => { try { audio ??= new AudioContext(); audio.resume() } catch { /* sin audio */ } }, { once: true })
export function sonar() {
  if (!audio || !sonidoActivo()) return
  for (const [hz, en] of [[880, 0], [1318.5, 0.16]]) {
    const o = audio.createOscillator(), g = audio.createGain(), t0 = audio.currentTime + en
    o.type = 'sine'; o.frequency.value = hz; o.connect(g).connect(audio.destination)
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.22, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.55)
    o.start(t0); o.stop(t0 + 0.6)
  }
}
