// Recibe los avisos push de For Her Pro y del panel del salón. No guarda páginas ni datos.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
const mias = () => self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((xs) => xs.filter((c) => c.url.startsWith(self.registration.scope)))
self.addEventListener('push', (e) => {
  let d = {}
  try { d = e.data.json() } catch { /* aviso sin datos */ }
  e.waitUntil(Promise.all([
    self.registration.showNotification(d.titulo || 'For Her', {
      body: d.texto || '', tag: d.etiqueta, renotify: Boolean(d.etiqueta), requireInteraction: Boolean(d.urgente),
      icon: '/iconos/aviso-192.png', badge: '/iconos/insignia-96.png', vibrate: [120, 60, 120], data: { enlace: d.enlace || self.registration.scope },
      actions: d.boton ? [{ action: 'abrir', title: d.boton }] : [],
    }),
    mias().then((xs) => xs.forEach((c) => c.postMessage({ aviso: 'nuevo' }))),
  ]))
})
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const url = new URL(e.notification.data?.enlace || '/', self.location.origin).href
  e.waitUntil(mias().then(async (xs) => {
    const c = xs.find((x) => x.focused) ?? xs[0]
    if (!c) return self.clients.openWindow(url)
    c.postMessage({ aviso: 'abrir', url })
    return c.focus()
  }))
})
