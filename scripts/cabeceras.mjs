// Agrega al paquete de publicación las cabeceras de todas las páginas. Corre después del adaptador (ver "build" en amplify.jsonc),
// porque amplify.jsonc no tiene un ajuste propio para ellas. Si el formato cambia, la publicación se detiene.
import { readFileSync, writeFileSync } from 'node:fs'
import { validateHostingManifest } from '@aws-amplifygen3/deployment-manifest'

const ruta = '.amplify/deployment-manifest.json', m = JSON.parse(readFileSync(ruta, 'utf8'))
// Las apps no se muestran dentro de otra página (public/marco.js cubre lo mismo en el navegador)
m.routes.unshift({ source: '^/.*$', target: { kind: 'headers' }, headers: { 'x-frame-options': 'DENY', 'content-security-policy': "frame-ancestors 'none'" } })
writeFileSync(ruta, JSON.stringify(validateHostingManifest(m), null, 2))
console.log('Cabeceras agregadas')
