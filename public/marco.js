// Las apps de For Her no se muestran dentro de otra página: evita que un sitio ajeno las use para engañar con toques escondidos.
if (window.self !== window.top) { document.documentElement.style.display = 'none'; window.stop() }
