// Antes de compilar: los correos al salón y a la profesional, en los tres idiomas y con la marca de cada app.
import { alDia, porCerrar } from '../src/citaVencida.js'
import assert from 'node:assert/strict'
import { correoAviso } from '../server/avisos.mjs'
import { correoCita } from '../server/correo.mjs'
import { correoQueToca } from '../server/correoQueToca.mjs'
import { llevaCorreo, textoAviso } from '../src/avisosTexto.js'

const n = (tipo, datos = {}) => ({ tipo, cita_id: 5, rol: 'negocio', datos: { nombre: 'Laura <b>', servicios: ['manicura'], inicio: '2027-01-08T20:00:00Z', modalidad: 'domicilio', ...datos } })
const pro = (x, lang) => correoAviso(x, 'Uñas por Marta', 'pro', 'https://app.example.com', { lang, total: '$12.00' })

for (const [lang, titulo, boton] of [['es', 'Cita agendada con', 'Ver la cita'], ['en', 'Appointment booked with', 'See the booking'], ['pt', 'Agendamento marcado com', 'Ver o agendamento']]) {
  const c = pro(n('cita_agendada'), lang)
  assert.ok(c.subject.startsWith(titulo), c.subject)
  assert.ok(c.text.includes('$12.00') && c.text.includes('https://app.example.com/pro/?cita=5'), c.text)
  assert.ok(c.html.includes('#4C2478') && !c.html.includes('#D9047F') && c.html.includes('/pro-oscuro.png'), 'For Her Pro va en morado')
  assert.ok(!c.html.includes('<b>'), 'los datos de la clienta van escapados')
  assert.ok(c.text.includes(boton), c.text)
}
const cambio = pro(n('solicitud', { antes: '2027-01-07T15:00:00Z' }), 'es')
assert.ok(/quiere cambiar su cita/.test(cambio.subject) && /Antes: Jueves, 7 de enero/.test(cambio.text), cambio.text)
const salon = correoAviso(n('solicitud'), 'Casa Lirio', 'salon', 'https://app.example.com')
assert.ok(salon.html.includes('#D9047F') && !salon.html.includes('#4C2478') && salon.html.includes('/salon/#solicitudes') && salon.html.includes('/forher-blanco.png'))

// El día y la hora se separan con un punto, sin coma, en los tres idiomas
for (const [lang, antes] of [['es', 'Jueves, 7 de enero · 10:00 a.m.'], ['en', 'Thursday, January 7 · 10:00 AM'], ['pt', 'Quinta-feira, 7 de janeiro · 10:00']]) {
  const c = pro(n('solicitud', { antes: '2027-01-07T15:00:00Z' }), lang)
  assert.ok(c.html.includes(antes) && c.text.includes(antes) && />·<\/span>\d/.test(c.html), c.text)
}

// Todos los correos salen de la misma plantilla: mismas letras, medidas y orden; solo cambian los colores de la marca
const tamanos = (h) => [...new Set(h.match(/font-size:\d+px;line-height:\d+px/g))].sort()
const clienta = correoCita({ inicio: '2027-01-08T20:00:00Z', idioma: 'es', estado: 'solicitada', modalidad: 'salon', servicio_clave: 'manicura', clienta_nombre: 'Laura <b>' }, { nombre: 'Casa Lirio', lat: 9, lng: -79 }, 'solicitada')
for (const h of [pro(n('solicitud'), 'es').html, salon.html]) assert.deepEqual(tamanos(h), tamanos(clienta.html))
assert.ok(!clienta.html.includes('<b>') && clienta.html.includes('/forher-blanco.png') && !/\{\{|undefined/.test(clienta.html))

// Todo lo que cambia una cita lleva correo, también al salón; una reseña, no
for (const x of ['solicitud', 'cita_agendada', 'cita_asignada', 'cita_cancelada', 'cita_reasignada', 'cancelo_clienta', 'cita_por_cerrar', 'cita_sin_respuesta', 'cita_sin_cierre']) assert.ok(llevaCorreo(n(x, { agendada: false })) && textoAviso(n(x)).titulo !== 'For Her', x)
assert.ok(!llevaCorreo(n('resena')))
// Y qué correo le toca a la clienta
for (const [c, y] of [[{ estado: 'solicitada' }, null], [{ estado: 'solicitada', reprogramada_de: 1 }, 'reprogramada'], [{ estado: 'rechazada' }, 'rechazada'], [{ estado: 'rechazada', cambio_de_agendada: true }, 'cambio_rechazado'],
  [{ estado: 'cancelada', cancelada_por: 'negocio' }, 'cancelada'], [{ estado: 'cancelada', cancelada_por: 'clienta' }, 'cancelada_clienta'],
  [{ estado: 'cancelada', cancelada_por: 'sistema', motivo_cancelacion: 'sin_respuesta' }, 'rechazada'], [{ estado: 'cancelada', cancelada_por: 'sistema', motivo_cancelacion: 'sin_cierre' }, null]]) assert.equal(correoQueToca(c), y, JSON.stringify(c))
// Las citas que ya pasaron se ven cerradas aunque la base no las haya cerrado todavía
const H = 3600000, hora = Date.UTC(2027, 0, 8, 20), v = (estado, mas = {}) => ({ estado, inicio: new Date(hora).toISOString(), fin: new Date(hora + H).toISOString(), ...mas })
for (const [c, en, estado, motivo] of [['solicitada', -1, 'solicitada'], ['solicitada', 0, 'cancelada', 'sin_respuesta'], ['aceptada', 24.9 * H, 'aceptada'], ['aceptada', 25 * H, 'cancelada', 'sin_cierre'], ['en_curso', 25 * H, 'completada']]) {
  const x = alDia(v(c), hora + en); assert.deepEqual([x.estado, x.motivo_cancelacion], [estado, motivo], `${c} ${en}`)
}
assert.equal(alDia(v('aceptada', { pagada: true }), hora + 25 * H).estado, 'completada')
assert.ok(!porCerrar(v('aceptada'), hora + H - 1) && porCerrar(v('aceptada'), hora + H) && !porCerrar(v('en_curso'), hora + 2 * H) && porCerrar(v('en_curso'), hora + 3 * H))
const vencio = correoCita({ inicio: '2027-01-08T20:00:00Z', idioma: 'es', estado: 'cancelada', cancelada_por: 'sistema', motivo_cancelacion: 'sin_respuesta', modalidad: 'salon', servicio_clave: 'manicura', clienta_nombre: 'Laura' }, { nombre: 'Casa Lirio', lat: 9, lng: -79 }, 'rechazada')
assert.ok(vencio.html.includes('Casa Lirio no respondió a tiempo') && vencio.text.includes('no respondió a tiempo'), vencio.text)
console.log('Avisos al negocio: correos correctos en 3 idiomas.')
