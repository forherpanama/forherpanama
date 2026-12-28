// Citas que coinciden en hora, lado a lado: a cada una le toca un carril de su grupo.
// Con más carriles que `max`, las que no caben se resumen en `resto`, a la altura del grupo.
export function acomodar(items, max = Infinity) {
  const citas = [], resto = []
  let grupo = [], fines = []
  const cerrar = () => {
    const carriles = Math.min(max, fines.length), fuera = grupo.filter((x) => x.carril >= max)
    for (const x of grupo) if (x.carril < max) citas.push({ ...x, carriles, apretada: fuera.length > 0 })
    if (fuera.length) resto.push({ ini: grupo[0].ini, fin: Math.max(...fines), items: fuera })
    grupo = []; fines = []
  }
  for (const x of [...items].sort((a, b) => a.ini - b.ini || b.fin - a.fin)) {
    if (grupo.length && x.ini >= Math.max(...fines)) cerrar()
    const libre = fines.findIndex((f) => f <= x.ini), carril = libre < 0 ? fines.length : libre
    fines[carril] = x.fin
    grupo.push({ ...x, carril })
  }
  cerrar()
  return { citas, resto }
}
