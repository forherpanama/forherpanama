// Antes de compilar: cada tx('…') tiene su inglés y su portugués, con los mismos datos {0}, y no sobran traducciones.
import { readFileSync, readdirSync } from 'node:fs'
import { parseAst } from 'rolldown/parseAst'
import en from '../src/idiomaPro.en.js'
import pt from '../src/idiomaPro.pt.js'

const IDIOMAS = { inglés: en, portugués: pt }

// Textos que se guardan en español y se traducen solo al mostrarlos: tx(variable)
const POR_VARIABLE = ['src/Reporte.jsx', 'src/salon/Nps.jsx', 'salon/index.html', 'pro/index.html']
const datos = (s) => (s.match(/\{\d+\}/g) ?? []).sort().join()
const usados = new Set(), mal = []

function recorrer(nodo, archivo) {
  if (!nodo || typeof nodo !== 'object') return
  if (Array.isArray(nodo)) { nodo.forEach((x) => recorrer(x, archivo)); return }
  if (nodo.type === 'CallExpression' && nodo.callee.name === 'tx' && nodo.arguments[0]?.type === 'Literal') {
    const clave = nodo.arguments[0].value.trim(); usados.add(clave)
    for (const [idioma, textos] of Object.entries(IDIOMAS)) if (!Object.hasOwn(textos, clave)) mal.push(`${archivo}: falta en ${idioma} «${clave}»`)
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
// El plural del español puede llevar un dato de más ({1}); en la traducción nunca puede aparecer uno que no existe
for (const [idioma, textos] of Object.entries(IDIOMAS)) for (const [es, traducido] of Object.entries(textos)) {
  if (!usados.has(es) && !sueltos.includes(es)) mal.push(`sobra en ${idioma} «${es}»`)
  if (datos(traducido).split(',').some((x) => x && !es.includes(x))) mal.push(`datos distintos en ${idioma} «${es}»`)
}
for (const es of Object.keys(en)) if (!Object.hasOwn(pt, es)) mal.push(`falta en portugués «${es}»`)
if (mal.length) { console.error(`Idiomas por corregir:\n- ${mal.join('\n- ')}`); process.exit(1) }
console.log(`Idiomas: ${Object.keys(en).length} textos con su inglés y su portugués`)
