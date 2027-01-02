// Arma los correos de la clienta en español, inglés y portugués. El diseño está en server/plantilla.mjs y los textos en correos/textos.mjs.
// Después de cambiar cualquiera de los dos:  node correos/generar.mjs
//  - email-templates/      cuenta nueva y contraseña (los envía el sistema de sesión de AWS Amplify)
//  - correos/ y server/plantillas.mjs   citas (los envía el servidor de la app)
import { writeFileSync } from 'node:fs'
import { plantilla, enlace } from '../server/plantilla.mjs'
import * as T from './textos.mjs'

const escribir = (ruta, t) => writeFileSync(new URL(`../${ruta}`, import.meta.url), t)
const pagina = (lang, c, resto) => `{{!subject: ${c.asunto}}}\n${plantilla({ lang, previa: c.previa, estado: c.estado, titulo: c.titulo, texto: c.texto, nota: c.nota, porque: T.PORQUE[lang], anio: '', ...resto })}`
const CUANDO = { mes: '{{mes}}', dia: '{{dia}}', semana: '{{semana}}', horaSola: '{{horaSola}}', ampm: '{{ampm}}' }, HORARIO = '{{fecha}} · {{hora}}'
const conQuien = (c) => [[c.con, '{{negocio}}'], [c.serv, '{{servicios}}']]

const sesion = (lang, c, url) => pagina(lang, c, { boton: [c.boton, url], detalle: `${T.ENLACE[lang]}<br>${enlace(url, url)}` })
const codigo = (lang, c) => pagina(lang, c, { codigo: '{{otp}}', detalle: c.vence })
const cita = (lang, c, resto) => pagina(lang, c, { destinatario: '{{nombre}}', anio: '{{anio}}', ...resto })
const completa = (lang, c) => cita(lang, c, { cuando: CUANDO, filas: [...conQuien(c), [c.donde, `{{lugar}}<br>${enlace(c.mapa, '{{urlMapa}}')}`], [c.total, '{{total}}']], boton: [c.boton, '{{urlCita}}'], detalle: c.pago })
const cancelada = (lang, c) => cita(lang, c, { texto: `{{razon}} ${c.disculpa}`, cuando: CUANDO, filas: conQuien(c), boton: [c.boton, '{{urlInicio}}'] })

const CITAS = {
  confirmada: (l) => completa(l, T.CITA[l]),
  cancelada: (l) => cancelada(l, T.CANCELADA[l]),
  cancelada_clienta: (l) => cita(l, T.CANCELADA_CLIENTA[l], { cuando: CUANDO, filas: conQuien(T.CANCELADA_CLIENTA[l]), boton: [T.CANCELADA_CLIENTA[l].boton, '{{urlInicio}}'] }),
  reprogramada: (l) => cita(l, T.REPROGRAMADA[l], { cuando: CUANDO, filas: [[T.REPROGRAMADA[l].antes, '{{antes}}'], ...conQuien(T.REPROGRAMADA[l])], boton: [T.REPROGRAMADA[l].boton, '{{urlCita}}'] }),
  adelantada: (l) => cita(l, T.ADELANTADA[l], { cuando: CUANDO, filas: [[T.ADELANTADA[l].antes, '{{antes}}'], ...conQuien(T.ADELANTADA[l])], boton: [T.ADELANTADA[l].boton, '{{urlCita}}'] }),
  // Sin fecha destacada: la clienta no tiene ninguno de los dos horarios
  cambio_rechazado: (l) => cita(l, T.CAMBIO_RECHAZADO[l], { filas: [[T.CAMBIO_RECHAZADO[l].nuevo, HORARIO], [T.CAMBIO_RECHAZADO[l].antes, '{{antes}}'], ...conQuien(T.CAMBIO_RECHAZADO[l])], boton: [T.CAMBIO_RECHAZADO[l].boton, '{{urlInicio}}'] }),
  recordatorio: (l) => completa(l, T.RECORDATORIO[l]),
  tarde: (l) => completa(l, T.TARDE[l]),
  solicitada: (l) => completa(l, T.SOLICITADA[l]),
  rechazada: (l) => cancelada(l, T.RECHAZADA[l]),
}
const LENGUAS = ['es', 'en', 'pt']
const SESION = { verification: (l) => sesion(l, T.VERIFICACION[l], '{{confirmationUrl}}'), resetPassword: (l) => sesion(l, T.CLAVE[l], '{{resetUrl}}'), emailOtp: (l) => codigo(l, T.CODIGO[l]) }
for (const [k, f] of Object.entries(SESION)) {
  escribir(`email-templates/${k}.html`, f('es'))   // idioma por defecto
  for (const l of LENGUAS) escribir(`email-templates/${k}.${l}.html`, f(l))
}
const todas = Object.fromEntries(Object.entries(CITAS).map(([k, f]) => [k, Object.fromEntries(LENGUAS.map((l) => [l, f(l)]))]))
for (const [k, x] of Object.entries(todas)) for (const l of LENGUAS) escribir(`correos/cita-${k.replaceAll('_', '-')}.${l}.html`, x[l])
const { confirmada, cancelada: porNegocio, ...CAMBIOS } = todas, js = (x) => JSON.stringify(x, null, 1)
escribir('server/plantillas.mjs', `// Creado por correos/generar.mjs. No editar a mano.\nexport const CITA_CONFIRMADA = ${js(confirmada)}\nexport const CITA_CANCELADA = ${js(porNegocio)}\nexport const CAMBIOS = ${js(CAMBIOS)}\n`)
console.log('Correos listos.')
