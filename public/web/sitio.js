// For Her · comportamiento del sitio: tienda según el dispositivo, cabecera, animaciones.
(function () {
  const C = window.FORHER || {}
  const ua = navigator.userAgent || ''
  const ios = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const android = /Android/i.test(ua)
  const destino = (t) => (t === 'ios' ? C.APP_STORE : t === 'android' ? C.GOOGLE_PLAY : '') || C.APP_WEB || '/'

  // Botones de tienda: directo a la tienda (o a la app web mientras no estén publicadas)
  document.querySelectorAll('[data-tienda]').forEach((a) => {
    a.href = destino(a.dataset.tienda)
    // Con el enlace puesto en config.js, "Muy pronto en" pasa a "Descárgala en" / "Disponible en"
    const texto = a.querySelector('[data-disponible]')
    if (texto && (a.dataset.tienda === 'ios' ? C.APP_STORE : C.GOOGLE_PLAY)) { texto.textContent = texto.dataset.disponible; a.removeAttribute('aria-label') }
  })
  // En el celular, la tienda que corresponde va primero y destacada
  const mia = ios ? 'ios' : android ? 'android' : ''
  if (mia) document.querySelectorAll(`[data-tienda="${mia}"]`).forEach((a) => a.classList.add('primera'))
  // "Descarga la app": en el celular va a su tienda; en computadora baja al QR
  document.querySelectorAll('[data-descargar]').forEach((a) => {
    if (mia) a.href = destino(mia)
    else { a.href = '#descargar' }
  })
  document.querySelectorAll('[data-webapp]').forEach((a) => { a.href = C.APP_WEB || '/' })
  // Panel del salón, For Her Pro y contacto (config.js)
  if (C.PANEL) document.querySelectorAll('[data-panel]').forEach((a) => { a.href = C.PANEL + a.dataset.panel })
  if (C.PRO) document.querySelectorAll('[data-pro]').forEach((a) => { a.href = C.PRO + a.dataset.pro })
  if (C.CORREO) document.querySelectorAll('[data-correo]').forEach((a) => {
    a.href = `mailto:${C.CORREO}?subject=${encodeURIComponent(a.dataset.correo)}`
    if ('correoTexto' in a.dataset) a.textContent = C.CORREO
    a.hidden = false
  })
  document.querySelectorAll('[data-anio]').forEach((s) => { s.textContent = new Date().getFullYear() })

  // Cabecera con fondo al bajar y barra de descarga en el celular
  const cab = document.getElementById('cab')
  const barra = document.querySelector('[data-barra]')
  const cta = document.getElementById('descargar')
  const alBajar = () => {
    const y = window.scrollY
    cab && cab.classList.toggle('scroll', y > 10)
    if (barra) {
      const r = cta ? cta.getBoundingClientRect() : null
      const enCta = r && r.top < window.innerHeight && r.bottom > 0
      barra.classList.toggle('ver', y > 520 && !enCta)
    }
  }
  window.addEventListener('scroll', alBajar, { passive: true }); alBajar()

  // Aparición suave de las secciones
  const els = document.querySelectorAll('.revelar')
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((xs) => xs.forEach((x) => { if (x.isIntersecting) { x.target.classList.add('visto'); io.unobserve(x.target) } }), { rootMargin: '0px 0px -8% 0px' })
    els.forEach((e) => io.observe(e))
  } else els.forEach((e) => e.classList.add('visto'))
})()
