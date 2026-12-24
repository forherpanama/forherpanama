// Barra de arriba de For Her y For Her Pro.
//   Arriba del todo: transparente, parte de la página.
//   Al bajar: se difumina y sale, para dejar toda la pantalla al contenido. Al subir un poco, vuelve sobre un fondo translúcido.
//   Las pantallas con flecha de volver la conservan siempre, para no dejar a nadie sin salida (ver movimiento.css).
const raiz = document.documentElement
let antes = 0, punto = 0
window.addEventListener('scroll', () => {
  const tope = raiz.scrollHeight - window.innerHeight
  const y = Math.min(Math.max(window.scrollY, 0), tope)      // el rebote del iPhone no cuenta
  raiz.toggleAttribute('data-bajo', y > 6)
  if ((y > antes) !== (antes > punto)) punto = antes          // cambió de dirección: se mide desde aquí
  if (y < 48) raiz.removeAttribute('data-oculta')
  else if (y - punto > 12) raiz.setAttribute('data-oculta', '')
  else if (punto - y > 12) raiz.removeAttribute('data-oculta')
  antes = y
}, { passive: true })
