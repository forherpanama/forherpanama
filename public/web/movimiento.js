// For Her · movimiento del sitio: crossfade, shared element, magnification y blur
(function () {
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches
  const $ = (s, r = document) => r.querySelector(s)
  const $$ = (s, r = document) => [...r.querySelectorAll(s)]

  // Enlaces internos: se deslizan dentro de la página (la etiqueta <base> haría recargar)
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href*="#"]:not([data-idioma])')
    const limpio = (r) => r.replace(/\/$/, '')
    if (!a || a.hash.length < 2) return
    const aqui = limpio(location.pathname), dest = limpio(a.pathname)
    const d = document.getElementById(a.hash.slice(1))
    if (!d || a.origin !== location.origin || dest !== aqui) return
    e.preventDefault()
    d.scrollIntoView({ behavior: quieto ? 'auto' : 'smooth' })
    history.replaceState(null, '', location.pathname + location.search + a.hash)
  })

  // 1 · Crossfade: teléfono con varias pantallas que se funden
  function telefonoVivo(tel, pantallas) {
    tel.classList.add('fundido')
    const ps = pantallas.map((p) => (p.parentNode === tel ? p : tel.appendChild(p.cloneNode(true))))
    let i = -1
    const ver = (n) => { if (n === i) return; i = n; ps.forEach((p, k) => p.classList.toggle('ver', k === n)) }
    ver(0)
    return { ver, total: ps.length, actual: () => i }
  }
  const pasosUl = $('.pasos')
  const pantallasPasos = $$('.pasos .pantalla')
  const hero = $('.tel-hero')
  if (hero && pantallasPasos.length) {
    const t = telefonoVivo(hero, [$('.pantalla', hero), ...pantallasPasos])
    let id = 0
    if (!quieto && 'IntersectionObserver' in window) new IntersectionObserver(([x]) => {
      clearInterval(id)
      if (x.isIntersecting) id = setInterval(() => { if (!document.hidden) t.ver((t.actual() + 1) % t.total) }, 3000)
    }).observe(hero)
  }

  // Cómo funciona: el teléfono fijo cambia de pantalla con el paso que se lee
  if (pasosUl && pantallasPasos.length && 'IntersectionObserver' in window) {
    const escena = document.createElement('div'); escena.className = 'escena'
    const esc = document.createElement('div'); esc.className = 'escenario'; esc.setAttribute('aria-hidden', 'true')
    esc.innerHTML = '<div class="telefono"></div>'
    pasosUl.before(escena); escena.append(esc, pasosUl)
    const t = telefonoVivo(esc.firstChild, pantallasPasos)
    const lis = $$('li', pasosUl)
    const io = new IntersectionObserver((xs) => xs.forEach((x) => {
      if (!x.isIntersecting) return
      escena.classList.add('activa')
      lis.forEach((l) => l.classList.toggle('aqui', l === x.target)); t.ver(lis.indexOf(x.target))
    }), { rootMargin: '-48% 0px -48% 0px' })
    lis.forEach((l) => io.observe(l))
  }

  // 3 · Magnification: crece lo que está más cerca del cursor (curva gaussiana) y sus vecinos lo acompañan
  function lupa(caja, sel, sigma, aumento) {
    if (!caja || quieto) return
    let cuadro = 0
    const mover = (e) => {
      const x = e.clientX
      cancelAnimationFrame(cuadro)
      cuadro = requestAnimationFrame(() => {
        caja.classList.add('viva')
        const els = $$(sel, caja)
        const cs = els.map((el) => { const r = el.getBoundingClientRect(); return r.left + r.width / 2 })
        els.forEach((el, k) => { const s = aumento * Math.exp(-((x - cs[k]) ** 2) / (2 * sigma * sigma)); el.style.transform = s > .004 ? `scale(${1 + s})` : '' })
      })
    }
    const soltar = () => { cancelAnimationFrame(cuadro); caja.classList.remove('viva'); $$(sel, caja).forEach((el) => { el.style.transform = '' }) }
    caja.addEventListener('pointermove', mover); caja.addEventListener('pointerleave', soltar); caja.addEventListener('pointercancel', soltar)
  }
  lupa($('.cinta'), 'span', 110, .5)
  lupa($('.menu'), 'a', 60, .16)

  // Menú: marca de la sección que se está viendo y avance de lectura
  const menu = $('.menu')
  if (menu && 'IntersectionObserver' in window) {
    const marca = document.createElement('i'); marca.className = 'marca-menu'; menu.append(marca)
    const enlaces = $$('a', menu)
    const ir = (a) => {
      enlaces.forEach((x) => x.classList.toggle('aqui', x === a))
      marca.style.opacity = a ? 1 : 0
      if (a) marca.style.transform = `translateX(${a.offsetLeft}px) scaleX(${a.offsetWidth / 100})`
    }
    const secs = enlaces.map((a) => document.getElementById((a.getAttribute('href') || '').replace(/^.*#/, ''))).filter(Boolean)
    const visibles = new Set()
    const io = new IntersectionObserver((xs) => {
      xs.forEach((x) => (x.isIntersecting ? visibles.add(x.target.id) : visibles.delete(x.target.id)))
      ir(enlaces.find((a) => visibles.has(a.getAttribute('href').replace(/^.*#/, ''))))
    }, { rootMargin: '-45% 0px -50% 0px' })
    secs.forEach((s) => io.observe(s))
  }
  const cab = $('.cab')
  if (cab && $('.menu')) {
    const av = document.createElement('i'); av.className = 'avance'; cab.append(av)
    const pinta = () => { av.style.transform = `scaleX(${Math.min(1, scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight))})` }
    addEventListener('scroll', pinta, { passive: true }); pinta()
  }

  // Portada: el teléfono y las tarjetas se inclinan apenas con el cursor
  const vis = $('.hero-vis')
  if (vis && !quieto && matchMedia('(hover: hover)').matches) vis.addEventListener('pointermove', (e) => {
    const r = vis.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5
    $$('.tel-hero, .flota', vis).forEach((el, k) => { el.style.translate = `${x * (k ? -22 : 14)}px ${y * (k ? -16 : 10)}px`; el.style.transition = 'translate .5s cubic-bezier(.2, .7, .2, 1)' })
  })

  // 2 · Shared element: la foto y el título de la zona viajan hasta su ficha
  const F = {
    es: { serv: [['Corte', 'Blower', 'Tinte', 'Mechas', 'Tratamiento capilar', 'Keratina', 'Peinado', 'Extensiones'], ['Maquillaje', 'Cejas', 'Laminado · cejas', 'Pestañas', 'Lifting · pestañas', 'Limpieza facial', 'Depilación · rostro', 'Depilación · bozo'], ['Manicure', 'Pedicure', 'Uñas gel', 'Uñas acrílicas', 'Diseño · uñas', 'Retiro · uñas'], ['Depilación · piernas', 'Depilación · brazos', 'Depilación · axilas', 'Depilación · bikini', 'Depilación · íntima', 'Depilación · completa', 'Masaje', 'Drenaje linfático', 'Exfoliación', 'Bronceado']], txt: 'En el salón que elijas o en tu casa. Suma varios en una sola cita.', ir: 'Reservar en la app', cerrar: 'Cerrar', ver: 'ver servicios' },
    en: { serv: [['Haircut', 'Blowout', 'Hair color', 'Highlights', 'Hair treatment', 'Keratin', 'Hairstyle', 'Hair extensions'], ['Makeup', 'Brows', 'Brow lamination', 'Lashes', 'Lash lift', 'Facial', 'Face waxing', 'Lip waxing'], ['Manicure', 'Pedicure', 'Gel nails', 'Acrylic nails', 'Nail art', 'Nail removal'], ['Leg waxing', 'Arm waxing', 'Underarm waxing', 'Bikini waxing', 'Brazilian waxing', 'Full-body waxing', 'Massage', 'Lymphatic drainage', 'Body scrub', 'Spray tan']], txt: 'At the salon you choose or at home. Add several to one booking.', ir: 'Book in the app', cerrar: 'Close', ver: 'see services' },
    pt: { serv: [['Corte', 'Escova', 'Coloração', 'Mechas', 'Tratamento capilar', 'Queratina', 'Penteado', 'Mega hair'], ['Maquiagem', 'Sobrancelhas', 'Laminação · sobrancelhas', 'Cílios', 'Lifting · cílios', 'Limpeza facial', 'Depilação · rosto', 'Depilação · buço'], ['Manicure', 'Pedicure', 'Unhas gel', 'Unhas acrílicas', 'Nail art', 'Remoção · unhas'], ['Depilação · pernas', 'Depilação · braços', 'Depilação · axilas', 'Depilação · virilha', 'Depilação · íntima', 'Depilação · completa', 'Massagem', 'Drenagem linfática', 'Esfoliação', 'Bronzeamento']], txt: 'No salão que você escolher ou em casa. Junte vários em um só horário.', ir: 'Reservar no app', cerrar: 'Fechar', ver: 'ver serviços' },
  }[document.documentElement.lang] || {}
  const zonas = $$('.zonas .zona')
  if (zonas.length && window.HTMLDialogElement) {
    const ficha = document.createElement('dialog'); ficha.className = 'ficha'
    ficha.setAttribute('aria-labelledby', 'ficha-titulo')
    document.body.append(ficha)
    let origen = null
    const nombrar = (raiz, si) => {
      const f = $('.foto', raiz), t = $('b, h3', raiz)
      if (f) f.style.viewTransitionName = si ? 'zfoto' : ''
      if (t) t.style.viewTransitionName = si ? 'ztitulo' : ''
    }
    const transicion = (desde, hacia, cambio) => {
      if (!document.startViewTransition || quieto) { cambio(); return }
      nombrar(desde, true)
      const vt = document.startViewTransition(() => { nombrar(desde, false); cambio(); nombrar(hacia, true) })
      vt.ready.catch(() => {})
      vt.finished.catch(() => {}).finally(() => nombrar(hacia, false))
    }
    const cerrar = () => { if (ficha.open) transicion(ficha, origen, () => { ficha.close(); origen.focus({ preventScroll: true }) }) }
    zonas.forEach((a, iz) => {
      const b = document.createElement('button')
      b.type = 'button'; b.className = a.className; b.innerHTML = a.innerHTML
      const nombre = $('b', a).textContent
      b.setAttribute('aria-label', `${nombre}: ${F.ver}`)
      a.replaceWith(b)
      if ('IntersectionObserver' in window) new IntersectionObserver((xs, o) => { if (xs[0].isIntersecting) { b.classList.add('visto'); o.disconnect() } }, { rootMargin: '0px 0px -8% 0px' }).observe(b)
      else b.classList.add('visto')
      b.addEventListener('click', () => {
        origen = b
        transicion(b, ficha, () => {
          ficha.innerHTML = `<button class="ficha-cerrar" type="button" aria-label="${F.cerrar}">×</button><div class="ficha-in"><figure class="foto">${$('.foto', b).innerHTML}</figure><div class="ficha-txt"><h3 id="ficha-titulo">${nombre}</h3><p>${F.txt}</p><ul>${(F.serv[iz] || []).map((s) => `<li>${s}</li>`).join('')}</ul><a class="btn btn-rosa" href="${(window.FORHER || {}).APP_WEB || '/'}">${F.ir}</a></div></div>`
          ficha.showModal()
        })
      })
    })
    ficha.addEventListener('click', (e) => { if (e.target === ficha || e.target.closest('.ficha-cerrar')) cerrar() })
    ficha.addEventListener('cancel', (e) => { e.preventDefault(); cerrar() })
  }
})()
