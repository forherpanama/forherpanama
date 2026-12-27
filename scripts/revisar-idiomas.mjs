// Antes de compilar: cada tx('…') tiene su inglés, con los mismos datos {0}, y no sobran traducciones.
import { readFileSync, readdirSync } from 'node:fs'
import { parseAst } from 'rolldown/parseAst'
import en from '../src/idiomaPro.en.js'

// Textos que se guardan en español y se traducen solo al mostrarlos: tx(variable)
const POR_VARIABLE = ['src/Reporte.jsx', 'src/salon/Nps.jsx', 'salon/index.html', 'pro/index.html']
const datos = (s) => (s.match(/\{\d+\}/g) ?? []).sort().join()
const usados = new Set(), mal = []

function recorrer(nodo, archivo) {
  if (!nodo || typeof nodo !== 'object') return
  if (Array.isArray(nodo)) { nodo.forEach((x) => recorrer(x, archivo)); return }
  if (nodo.type === 'CallExpression' && nodo.callee.name === 'tx' && nodo.arguments[0]?.type === 'Literal') {
    const clave = nodo.arguments[0].value.trim(); usados.add(clave)
    if (!Object.hasOwn(en, clave)) mal.push(`${archivo}: falta «${clave}»`)
  }
  for (const x of Object.values(nodo)) if (x && typeof x === 'object') recorrer(x, archivo)
}
for (const f of readdirSync('src', { recursive: true }).filter((x) => /\.jsx?$/.test(x))) {
  const codigo = readFileSync(`src/${f}`, 'utf8')
  let arbol
  try { arbol = parseAst(codigo, { lang: 'jsx' }) } catch (e) {
    console.error(`Error de sintaxis en src/${f}:\n${e.message}`); process.exit(1)
  }
  recorrer(arbol, f)
}
const sueltos = POR_VARIABLE.map((f) => readFileSync(f, 'utf8')).join('\n')
// El plural del español puede llevar un dato de más ({1}); en inglés nunca puede aparecer uno que no existe
for (const [es, ing] of Object.entries(en)) {
  if (!usados.has(es) && !sueltos.includes(es)) mal.push(`sobra «${es}»`)
  if (datos(ing).split(',').some((x) => x && !es.includes(x))) mal.push(`datos distintos en «${es}»`)
}
if (mal.length) { console.error(`Idiomas por corregir:\n- ${mal.join('\n- ')}`); process.exit(1) }
console.log(`Idiomas: ${Object.keys(en).length} textos con su inglés`)
