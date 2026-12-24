// Reglas de cobro (Manual de precios). Fundadoras: cuentas creadas antes del lanzamiento; no pagan durante 6 meses desde el lanzamiento
// y después 12 % con tope de $10. Las demás: sus primeras 5 clientas nuevas sin comisión y después 20 % con tope de $20. Fechas de Panamá.
export const LANZAMIENTO = '2027-04-01'

export function sumarMeses(iso, n) {
  const [a, m, d] = iso.split('-').map(Number)
  const ultimo = new Date(Date.UTC(a, m - 1 + n + 1, 0)).getUTCDate() // 31 de enero + 1 mes = 28 de febrero
  return new Date(Date.UTC(a, m - 1 + n, Math.min(d, ultimo))).toISOString().slice(0, 10)
}

export const GRATIS = 5
export const esFundadora = (creada) => creada < LANZAMIENTO
export const regla = (creada) => (esFundadora(creada) ? { pct: 12, tope: 10 } : { pct: 20, tope: 20 })
// Primer día en que una fundadora ya paga comisión
export const finFundadora = sumarMeses(LANZAMIENTO, 6)
