// Antes de compilar: los correos al salón y a la profesional, en los tres idiomas y con la marca de cada app.
import assert from 'node:assert/strict'
import { correoAviso } from '../server/avisos.mjs'
import { llevaCorreo } from '../src/avisosTexto.js'

const n = (tipo, datos = {}) => ({ tipo, cita_id: 5, rol: 'negocio', datos: { nombre: 'Laura <b>', servicios: ['manicura'], inicio: '2027-01-08T20:00:00Z', modalidad: 'domicilio', ...datos } })
const pro = (x, lang) => correoAviso(x, 'Uñas por Marta', 'pro', 'https://app.example.com', { lang, total: '$12.00' })

for (const [lang, titulo, boton] of [['es', 'Cita agendada con', 'Ver la cita'], ['en', 'Appointment booked with', 'See the booking'], ['pt', 'Agendamento marcado com', 'Ver o agendamento']]) {
  const c = pro(n('cita_agendada'), lang)
  assert.ok(c.subject.startsWith(titulo), c.subject)
  assert.ok(c.text.includes('$12.00') && c.text.includes('https://app.example.com/pro/?cita=5'), c.text)
  assert.ok(c.html.includes('#4C2478') && !c.html.includes('#D9047F') && c.html.includes('logo-pro.png'), 'For Her Pro va en morado')
  assert.ok(!c.html.includes('<b>'), 'los datos de la clienta van escapados')
  assert.ok(c.text.includes(boton), c.text)
}
const cambio = pro(n('solicitud', { antes: '2027-01-07T15:00:00Z' }), 'es')
assert.ok(/quiere cambiar su cita/.test(cambio.subject) && /Antes: Jueves, 7 de enero/.test(cambio.text), cambio.text)
const salon = correoAviso(n('solicitud'), 'Casa Lirio', 'salon', 'https://app.example.com')
assert.ok(salon.html.includes('#D9047F') && !salon.html.includes('#4C2478') && salon.html.includes('/salon/#solicitudes'))

// Agendada, cambiada y cancelada llegan siempre a For Her Pro; lo que es solo de la app, no
for (const x of [n('solicitud'), n('cita_agendada'), n('cita_asignada'), n('cita_cancelada'), n('cancelo_clienta', { agendada: true }), n('cancelo_clienta', { agendada: false })]) assert.ok(llevaCorreo(x, 'pro'), x.tipo)
assert.ok(!llevaCorreo(n('cancelo_clienta', { agendada: false }), 'salon') && !llevaCorreo(n('resena'), 'pro'))
console.log('Avisos al negocio: correos correctos en 3 idiomas.')
