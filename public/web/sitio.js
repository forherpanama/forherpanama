// For Her · comportamiento del sitio: tienda según el dispositivo, cabecera, animaciones.
(function () {
  const C = window.FORHER || {}
  const lang = document.documentElement.lang
  const T = {
    es: { pausar: 'Pausar', continuar: 'Continuar', estrellas: (n) => `${n} de 5 estrellas`, domicilio: 'A domicilio', salon: 'Salón', nota: (p, n) => `${p} de 5 en ${n} reseñas de citas atendidas. Aquí ves las más recientes, sin escoger por estrellas.` },
    en: { pausar: 'Pause', continuar: 'Play', estrellas: (n) => `${n} out of 5 stars`, domicilio: 'At home', salon: 'Salon', nota: (p, n) => `${p} out of 5 across ${n} reviews of completed bookings. You see the most recent ones, not picked by rating.` },
    pt: { pausar: 'Pausar', continuar: 'Continuar', estrellas: (n) => `${n} de 5 estrelas`, domicilio: 'Em domicílio', salon: 'Salão', nota: (p, n) => `${p} de 5 em ${n} avaliações de atendimentos feitos. Aqui você vê as mais recentes, sem escolher por estrelas.` },
  }[lang] || {}
  // Botón de actualizar: la página vuelve al principio. Un enlace directo a una sección y la flecha «atrás» siguen igual.
  if (performance.getEntriesByType?.('navigation')[0]?.type === 'reload') {
    const arriba = () => scrollTo({ top: 0, behavior: 'instant' })
    const gestos = ['wheel', 'touchstart', 'pointerdown', 'keydown']
    const soltar = () => { removeEventListener('load', arriba); gestos.forEach((g) => removeEventListener(g, soltar)) }
    history.scrollRestoration = 'manual'
    if (location.hash) history.replaceState(null, '', location.pathname + location.search)
    arriba()
    // Al terminar de cargar, el navegador puede bajar otra vez a la sección; si la persona ya se movió, no se toca
    addEventListener('load', arriba)
    gestos.forEach((g) => addEventListener(g, soltar, { passive: true }))
    addEventListener('pagehide', () => { history.scrollRestoration = 'auto' })
  }
  // Enlaces viejos a secciones de negocios: ahora viven en su propia página
  const vieja = /\/web\/((?:en|pt)\/)?(?:index\.html)?$/.exec(location.pathname)
  if (vieja && ['#precios', '#salones', '#profesionales'].includes(location.hash)) location.replace(`/web/${vieja[1] || ''}negocios/${location.hash}`)
  // Idioma: la elección se recuerda y también la usa la app (misma dirección web)
  const recordar = (l) => { try { localStorage.setItem('fh_lang', l) } catch (e) { /* sin almacenamiento */ } }
  const caja = document.querySelector('.idioma')
  document.querySelectorAll('[data-idioma]').forEach((a) => a.addEventListener('click', () => {
    recordar(a.dataset.idioma)
    // Se conserva la sección que se estaba leyendo
    const s = [...document.querySelectorAll('main section[id]')].filter((x) => x.getBoundingClientRect().top < innerHeight * .4).pop()
    a.href = a.href.split('#')[0] + (s && scrollY > innerHeight * .5 ? `#${s.id}` : '')
  }))
  if (caja) {
    document.addEventListener('click', (e) => { if (!caja.contains(e.target)) caja.open = false })
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && caja.open) { caja.open = false; caja.querySelector('summary').focus() } })
  }
  if (lang !== 'es') document.querySelectorAll('[data-webapp], [data-tienda], [data-descargar]').forEach((a) => a.addEventListener('click', () => recordar(lang)))
  // Navegador en otro idioma: se ofrece el cambio, nunca se redirige sola
  let sabe = null; try { sabe = localStorage.getItem('fh_lang') || localStorage.getItem('fh_web_idioma') } catch (e) { /* sin almacenamiento */ }
  const suyo = (navigator.language || '').slice(0, 2)
  const OFRECE = { es: ['Esta página también está en español.', 'Ver en español', 'Cerrar'], en: ['This page is also available in English.', 'View in English', 'Close'], pt: ['Esta página também está em português.', 'Ver em português', 'Fechar'] }[suyo]
  if (!sabe && OFRECE && suyo !== lang && caja) {
    const b = document.createElement('div'); b.className = 'ofrece-idioma'; b.lang = suyo
    b.innerHTML = `<span>${OFRECE[0]}</span><a>${OFRECE[1]}</a><button type="button" aria-label="${OFRECE[2]}">×</button>`
    b.querySelector('a').href = document.querySelector(`[data-idioma="${suyo}"]`).href
    b.querySelector('a').addEventListener('click', () => recordar(suyo))
    b.querySelector('button').addEventListener('click', () => { b.remove(); try { localStorage.setItem('fh_web_idioma', lang) } catch (e) { /* sin almacenamiento */ } })
    document.getElementById('cab').before(b)
  }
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
    else { a.href = location.pathname + '#descargar' }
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
  const cta = document.getElementById('descargar') || document.getElementById('empezar')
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

  // Carrusel de reseñas: avanza solo hacia la izquierda; se pausa al tocarlo, con el teclado o con el botón
  const pista = document.querySelector('[data-resenas]')
  if (pista) {
    const lista = pista.querySelector('ul'), boton = document.querySelector('[data-resenas-pausa]'), nota = document.querySelector('[data-resenas-nota]')
    const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches
    let ancho = 0, pos = 0, antes = 0, visible = false, parado = quieto
    const encima = new Set()
    const duplicar = () => {
      lista.querySelectorAll('[aria-hidden]').forEach((x) => x.remove())
      if (quieto) return
      ;[...lista.children].forEach((x) => { const c = x.cloneNode(true); c.setAttribute('aria-hidden', 'true'); lista.append(c) })
      ancho = lista.scrollWidth / 2
    }
    const paso = (t) => {
      const dt = Math.min(64, t - antes); antes = t
      if (visible && !parado && !encima.size && ancho) { pos = (pos + dt * .045) % ancho; pista.scrollLeft = pos } else pos = pista.scrollLeft
      if (!quieto && ancho && pista.scrollLeft >= ancho) { pista.scrollLeft -= ancho; pos = pista.scrollLeft }
      if (visible) requestAnimationFrame(paso)
    }
    const con = (motivo, si) => () => { si ? encima.add(motivo) : encima.delete(motivo) }
    let suelta
    pista.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') encima.add('raton') })
    pista.addEventListener('pointerleave', con('raton', false))
    pista.addEventListener('touchstart', () => { clearTimeout(suelta); encima.add('dedo') }, { passive: true })
    ;['touchend', 'touchcancel'].forEach((n) => pista.addEventListener(n, () => { suelta = setTimeout(con('dedo', false), 2500) }))
    pista.addEventListener('focus', con('foco', true)); pista.addEventListener('blur', con('foco', false))
    if (quieto) boton.hidden = true
    boton.addEventListener('click', () => { parado = !parado; boton.setAttribute('aria-pressed', parado); boton.textContent = parado ? T.continuar : T.pausar })
    duplicar(); addEventListener('resize', () => { ancho = quieto ? 0 : lista.scrollWidth / 2 })
    new IntersectionObserver(([x]) => { const era = visible; visible = x.isIntersecting; if (visible && !era) requestAnimationFrame((t) => { antes = t; paso(t) }) }).observe(pista)

    // Reseñas de clientas reales: reemplazan a los ejemplos cuando ya hay al menos 6
    const nodo = (tag, clase, texto) => { const n = document.createElement(tag); if (clase) n.className = clase; if (texto) n.textContent = texto; return n }
    fetch('/api/resenas').then((r) => (r.ok ? r.json() : null)).then((d) => {
      if (!d || d.resenas.length < 6) return
      lista.replaceChildren(...d.resenas.map((r) => {
        const li = nodo('li', 'resena'), est = nodo('span', 'r-est', '★'.repeat(r.estrellas)), pie = nodo('div', 'r-pie'), quien = nodo('span')
        est.setAttribute('role', 'img'); est.setAttribute('aria-label', T.estrellas(r.estrellas)); est.append(nodo('i', '', '★'.repeat(5 - r.estrellas)))
        if (r.foto) { const i = nodo('img'); i.src = r.foto; i.alt = ''; i.width = i.height = 52; pie.append(i) } else pie.append(nodo('span', 'r-letra', r.negocio[0]))
        quien.append(nodo('b', '', r.negocio), nodo('small', '', `${r.autora} · ${r.tipo === 'independiente' ? T.domicilio : T.salon}`))
        pie.append(quien); li.append(est, nodo('p', '', `“${r.texto}”`), pie); return li
      }))
      nota.textContent = T.nota(d.promedio.toFixed(1), d.total)
      duplicar()
    }).catch(() => {})
  }

  // Portada de Negocios: recorrido por el panel del salón y For Her Pro
  const rec = document.querySelector('[data-recorrido]')
  if (rec) {
    const panel = rec.querySelector('.rec-panel'), focos = rec.querySelectorAll('.rec-focos span'), cel = rec.querySelector('.rec-cel')
    const frases = rec.querySelectorAll('.rec-frases li'), lupas = rec.querySelectorAll('.rec-lupas span'), botones = rec.querySelectorAll('[data-rec]')
    let i = 0, reloj, parado = matchMedia('(prefers-reduced-motion: reduce)').matches, encima = false, visible = false
    const seguir = () => { clearTimeout(reloj); const alto = parado || encima || !visible; rec.classList.toggle('quieto', alto); if (!alto) reloj = setTimeout(() => ir((i + 1) % frases.length), 3800) }
    const ir = (n) => {
      i = n; const pro = n > 3
      panel.classList.toggle('fuera', pro); cel.classList.toggle('fuera', !pro)
      panel.classList.toggle('atras', !pro && n > 0); focos.forEach((f, k) => f.classList.toggle('va', !pro && k === n - 1))
      frases.forEach((f, k) => f.classList.toggle('va', k === n)); lupas.forEach((l, k) => l.classList.toggle('va', k === n - 4))
      botones.forEach((b, k) => { const va = (k === 1) === pro; b.setAttribute('aria-pressed', va); if (va) { const l = b.querySelector('i').cloneNode(), de = pro ? 2 : 4, en = pro ? n - 4 : n; l.style.cssText = `--a:${en / de};--b:${(en + 1) / de}`; b.querySelector('i').replaceWith(l) } })
      seguir()
    }
    botones.forEach((b) => b.addEventListener('click', () => ir(+b.dataset.rec)))
    // Sin botón de pausa: se detiene con el mouse encima, con el teclado dentro o al tocar la imagen (otro toque la reanuda)
    const escena = rec.querySelector('.rec-escena')
    rec.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { encima = true; seguir() } }); rec.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { encima = false; seguir() } })
    rec.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) { encima = true; seguir() } }); rec.addEventListener('focusout', () => { encima = false; seguir() })
    escena.addEventListener('click', () => { if (matchMedia('(hover: none)').matches) { parado = !parado; seguir() } })
    document.querySelectorAll('.neg-hero .puerta').forEach((p, k) => {
      const entra = () => { encima = true; ir(k ? 4 : 0) }, sale = () => { encima = false; seguir() }
      p.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') entra() }); p.addEventListener('pointerleave', sale)
      p.addEventListener('focus', entra); p.addEventListener('blur', sale)
    })
    ir(0); rec.querySelector('.rec-ctl').hidden = false
    new IntersectionObserver(([x]) => { visible = x.isIntersecting; seguir() }, { threshold: .3 }).observe(rec)
  }
})()
