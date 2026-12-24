// Las apps de For Her no se muestran dentro de otra página: evita que un sitio ajeno las use para engañar con toques escondidos.
if (window.self !== window.top) { document.documentElement.style.display = 'none'; window.stop() }
// La dirección definitiva es app.forherpanama.com: quien abre la anterior pasa sola, con el mismo enlace.
else if (location.hostname === 'forherpanama.amplify.app') location.replace('https://app.forherpanama.com' + location.pathname + location.search + location.hash)
