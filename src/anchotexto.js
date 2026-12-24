// Los saludos van siempre en una línea: el tamaño de la letra baja según lo que ocupan sus letras (m y w son más anchas que i)
export const anchoTexto = (texto) => [...texto].reduce((n, x) => n + (/[MW]/.test(x) ? 1.8 : /[mw]/.test(x) ? 1.7 : /[A-ZÁÉÍÓÚÑ]/.test(x) ? 1.35 : /[iílj.,'!¡ ]/.test(x) ? .55 : 1.12), 0).toFixed(2)
