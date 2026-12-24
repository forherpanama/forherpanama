// Las capturas de la app en el sitio web se ven completas y en su proporción, como en la pantalla real.
// Se revisa en cada corrida (prueba o producción), en los tres idiomas y en computadora, tableta y teléfono.
export async function revisarCapturas(nav, sitio, { raiz = '/web/' } = {}) {
  const mal = []; let n = 0
  for (const [ancho, alto] of [[1440, 900], [1024, 768], [390, 844], [360, 740]]) {
    const p = await nav.newPage({ viewport: { width: ancho, height: alto }, reducedMotion: 'reduce' })
    for (const ruta of ['', 'negocios/', 'en/', 'en/negocios/', 'pt/', 'pt/negocios/']) {
      await p.goto(`${sitio}${raiz}${ruta}`, { waitUntil: 'load' })
      const r = await p.evaluate(async () => {
        const fotos = [...document.querySelectorAll('img[src*="img/app/"]')]; fotos.forEach((i) => { i.loading = 'eager' })
        await Promise.all(fotos.map((i) => i.decode().catch(() => {})))
        // Sin animaciones: se mide el lugar final, no el de paso
        const s = document.createElement('style'); s.textContent = '*{transition:none!important;animation:none!important}.rec-focos span,.rec-lupas span,.rec-cel,.rec-panel,.revelar{transform:none!important}'; document.head.append(s)
        return fotos.map((i) => {
          const a = i.getBoundingClientRect(), falla = [], nombre = i.currentSrc.split('/').pop().split('?')[0]
          if (!i.naturalWidth) return { nombre, falla: ['no carga'] }
          if (!a.width) return { nombre, falla, oculta: true }
          if (Math.abs(a.width / a.height / (i.naturalWidth / i.naturalHeight) - 1) > .012 || getComputedStyle(i).objectFit === 'cover') falla.push(`proporción ${(a.width / a.height).toFixed(3)} en vez de ${(i.naturalWidth / i.naturalHeight).toFixed(3)}`)
          for (let c = i.parentElement; c && c !== document.body; c = c.parentElement) {
            if (getComputedStyle(c).overflow === 'visible') continue
            const b = c.getBoundingClientRect()
            if (a.left < b.left - 2 || a.top < b.top - 2 || a.right > b.right + 2 || a.bottom > b.bottom + 2) { falla.push(`cortada por .${c.className.split(' ')[0]}`); break }
          }
          return { nombre, falla }
        })
      })
      for (const x of r) { if (!x.oculta) n++; for (const f of x.falla) mal.push(`${ruta || 'inicio'} ${ancho}px ${x.nombre}: ${f}`) }
    }
    await p.close()
  }
  return { n, mal: [...new Set(mal)] }
}

if (process.argv[1]?.endsWith('revisar-capturas.mjs')) {
  const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright')
  const nav = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {})
  const { n, mal } = await revisarCapturas(nav, process.env.SITIO_URL, { raiz: process.env.RAIZ ?? '/web/' }); await nav.close()
  console.log(mal.length ? `Capturas por corregir:\n- ${mal.join('\n- ')}` : `Capturas: ${n} completas y en su proporción`); process.exitCode = mal.length ? 1 : 0
}
