// Aparta los precios que se tapan en el mapa. Trabaja en píxeles de pantalla: al acercar el mapa cada uno vuelve a su punto.
// cajas: [{ x, y, w, h, fija }] con x, y en el centro. Las fijas (la elegida y «tú») no se mueven; las demás van al hueco libre más cercano.
const AIRE = 3, PASO = 8, TOPE = 96

// Desplazamientos posibles, del más corto al más largo
const SALTOS = []
for (let x = -TOPE; x <= TOPE; x += PASO) for (let y = -TOPE; y <= TOPE; y += PASO) if (Math.hypot(x, y) <= TOPE) SALTOS.push([x, y])
SALTOS.sort((a, b) => Math.hypot(...a) - Math.hypot(...b))

const chocan = (a, b) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + AIRE && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + AIRE

export function separarPines(cajas, ancho, alto) {
  const puestas = cajas.filter((c) => c.fija)
  return cajas.map((c) => {
    // Lo que está fuera de la vista no se toca
    if (c.fija || c.x < 0 || c.x > ancho || c.y < 0 || c.y > alto) return [0, 0]
    const cabe = ([dx, dy]) => {
      const n = { ...c, x: c.x + dx, y: c.y + dy }
      const orilla = (dx || dy) && (n.x < n.w / 2 || n.x > ancho - n.w / 2 || n.y < n.h / 2 || n.y > alto - n.h / 2)
      return !orilla && !puestas.some((p) => chocan(n, p))
    }
    const d = SALTOS.find(cabe) ?? [0, 0]
    puestas.push({ ...c, x: c.x + d[0], y: c.y + d[1] })
    return d
  })
}
