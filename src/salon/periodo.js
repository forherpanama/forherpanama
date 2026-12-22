// Fechas del periodo sin comisión (AAAA-MM-DD, hora de Panamá)
export const LANZAMIENTO = '2027-04-01'

export function sumarMeses(iso, n) {
  const [a, m, d] = iso.split('-').map(Number)
  const ultimo = new Date(Date.UTC(a, m - 1 + n + 1, 0)).getUTCDate() // 31 de enero + 1 mes = 28 de febrero
  return new Date(Date.UTC(a, m - 1 + n, Math.min(d, ultimo))).toISOString().slice(0, 10)
}

// Primer día en que ya se cobra comisión
export const finSinComision = (creada) => (creada < LANZAMIENTO ? sumarMeses(LANZAMIENTO, 6) : sumarMeses(creada, 3))
