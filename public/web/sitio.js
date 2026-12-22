// For Her · comportamiento del sitio web
(function () {
  const C = window.FORHER || {}
  const $ = (s, r = document) => r.querySelector(s)
  const $$ = (s, r = document) => [...r.querySelectorAll(s)]
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches
  const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const mia = ios ? 'ios' : /Android/i.test(navigator.userAgent) ? 'android' : ''

  // Enlaces: tiendas (o la app web mientras no estén publicadas), panel, For Her Pro y contacto
  $$('[data-tienda]').forEach((a) => {
    const t = a.dataset.tienda, url = t === 'ios' ? C.APP_STORE : C.GOOGLE_PLAY
    a.href = url || C.APP_WEB || '/'
    if (url) $('small', a).textContent = t === 'ios' ? 'Descárgala en' : 'Disponible en'
    a.classList.toggle('primera', t === mia)
  })
  $$('[data-webapp]').forEach((a) => { a.href = C.APP_WEB || '/' })
  if (C.PANEL) $$('[data-panel]').forEach((a) => { a.href = C.PANEL })
  if (C.PRO) $$('[data-pro]').forEach((a) => { a.href = C.PRO })
  if (C.CORREO) {
    $$('[data-correo]').forEach((a) => {
      a.href = `mailto:${C.CORREO}?subject=${encodeURIComponent(a.dataset.correo)}`
      if ('correoTexto' in a.dataset) a.textContent = C.CORREO
      a.hidden = false
    })
    $$('[data-correo-caja]').forEach((x) => { x.hidden = false })
  }
  $$('[data-anio]').forEach((s) => { s.textContent = new Date().getFullYear() })

  // Enlaces internos (la etiqueta <base> haría recargar la página)
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]')
    const d = a && document.getElementById(a.getAttribute('href').slice(1))
    if (!d) return
    e.preventDefault()
    d.scrollIntoView({ behavior: quieto ? 'auto' : 'smooth' })
    history.replaceState(null, '', location.pathname + location.search + a.getAttribute('href'))
  })

  // Cabecera: línea al bajar
  const cab = $('#cab')
  const alBajar = () => cab && cab.classList.toggle('scroll', scrollY > 10)
  addEventListener('scroll', alBajar, { passive: true }); alBajar()
  if (!('IntersectionObserver' in window)) return

  // Cómo funciona: el teléfono fijo cambia de pantalla con el paso que se lee
  const escena = $('.escena')
  if (escena) {
    const tel = $('.escenario .tel'), fotos = $$('img', tel), lis = $$('.pasos li')
    tel.classList.add('vivo'); fotos[0].classList.add('ver')
    const io = new IntersectionObserver((xs) => xs.forEach((x) => {
      if (!x.isIntersecting) return
      const i = lis.indexOf(x.target)
      escena.classList.add('activa')
      lis.forEach((l, k) => l.classList.toggle('aqui', k === i))
      fotos.forEach((f, k) => f.classList.toggle('ver', k === i))
    }), { rootMargin: '-50% 0px -49% 0px' })
    lis.forEach((l) => io.observe(l))
  }

  // Menú: marca de la sección que se está viendo
  const menu = $('.menu')
  if (menu) {
    const marca = menu.appendChild(document.createElement('i')); marca.className = 'marca-menu'
    const enlaces = $$('a', menu), id = (a) => a.getAttribute('href').slice(1), visibles = new Set()
    const io = new IntersectionObserver((xs) => {
      xs.forEach((x) => (x.isIntersecting ? visibles.add(x.target.id) : visibles.delete(x.target.id)))
      const a = enlaces.find((e) => visibles.has(id(e)))
      enlaces.forEach((e) => e.classList.toggle('aqui', e === a))
      marca.style.opacity = a ? 1 : 0
      if (a) marca.style.transform = `translateX(${a.offsetLeft}px) scaleX(${a.offsetWidth / 100})`
    }, { rootMargin: '-45% 0px -50% 0px' })
    enlaces.forEach((a) => { const s = document.getElementById(id(a)); s && io.observe(s) })
  }

  // Índice de servicios: el nombre bajo el cursor crece y sus vecinos lo acompañan
  const indice = $('.indice')
  if (indice && !quieto && matchMedia('(hover: hover)').matches) {
    let cuadro = 0
    const noms = $$('.z-nom', indice)
    indice.addEventListener('pointermove', (e) => {
      cancelAnimationFrame(cuadro)
      cuadro = requestAnimationFrame(() => {
        indice.classList.add('viva')
        const cs = noms.map((n) => { const r = n.parentNode.getBoundingClientRect(); return r.top + r.height / 2 })
        noms.forEach((n, k) => { n.style.transform = `scale(${1 + .16 * Math.exp(-((e.clientY - cs[k]) ** 2) / 9800)})` })
      })
    })
    indice.addEventListener('pointerleave', () => { cancelAnimationFrame(cuadro); indice.classList.remove('viva'); noms.forEach((n) => { n.style.transform = '' }) })
  }

  // Ficha de cada zona: el ícono y el nombre viajan hasta ella
  const SERVICIOS = {
    Cabello: ['Corte', 'Secado (brushing)', 'Tinte y mechas', 'Tratamiento capilar', 'Peinado'],
    Rostro: ['Maquillaje', 'Cejas', 'Pestañas', 'Limpieza facial', 'Depilación de rostro'],
    'Manos y pies': ['Manicura', 'Pedicura', 'Uñas acrílicas', 'Diseño de uñas'],
    Cuerpo: ['Depilación de piernas', 'Depilación de axilas', 'Masaje', 'Exfoliación'],
  }
  if (indice && window.HTMLDialogElement) {
    const ficha = document.body.appendChild(document.createElement('dialog')); ficha.className = 'ficha'
    ficha.setAttribute('aria-labelledby', 'ficha-titulo')
    let origen = null
    const nombrar = (raiz, si) => [['.z-ico', 'zicono'], ['.z-nom, h3', 'znombre']].forEach(([s, n]) => { const x = $(s, raiz); if (x) x.style.viewTransitionName = si ? n : '' })
    const transicion = (desde, hacia, cambio) => {
      if (!document.startViewTransition || quieto) return cambio()
      nombrar(desde, true)
      const vt = document.startViewTransition(() => { nombrar(desde, false); cambio(); nombrar(hacia, true) })
      vt.ready.catch(() => {})
      vt.finished.catch(() => {}).finally(() => nombrar(hacia, false))
    }
    const cerrar = () => { if (ficha.open) transicion(ficha, origen, () => { ficha.close(); origen.focus({ preventScroll: true }) }) }
    $$('.zona', indice).forEach((a) => {
      const nombre = a.dataset.zona
      a.setAttribute('role', 'button'); a.setAttribute('aria-haspopup', 'dialog')
      const abrir = (e) => {
        if (e.metaKey || e.ctrlKey) return
        e.preventDefault(); origen = a
        transicion(a, ficha, () => {
          ficha.innerHTML = `<div class="ficha-in"><div class="z-ico">${$('.z-ico', a).innerHTML}</div><div class="ficha-txt"><h3 id="ficha-titulo">${nombre}</h3><p>En el salón que elijas o en tu casa. Puedes sumar varios en una sola cita.</p><ul>${SERVICIOS[nombre].map((s) => `<li>${s}</li>`).join('')}</ul><a class="btn btn-rosa" href="${C.APP_WEB || '/'}">Reservar en la app</a></div></div><button class="ficha-cerrar" type="button" aria-label="Cerrar">×</button>`
          ficha.showModal()
        })
      }
      a.addEventListener('click', abrir)
      a.addEventListener('keydown', (e) => { if (e.key === ' ') abrir(e) })
    })
    ficha.addEventListener('click', (e) => { if (e.target === ficha || e.target.closest('.ficha-cerrar')) cerrar() })
    ficha.addEventListener('cancel', (e) => { e.preventDefault(); cerrar() })
  }
})()
