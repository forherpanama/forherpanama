// Antes de compilar: los enlaces y el archivo con que la clienta guarda su cita en su calendario.
//   node scripts/prueba-calendario.mjs
import assert from 'node:assert/strict'
import { archivoIcs, enGoogle, enOutlook, eventoDeCita, eventoDePro } from '../src/calendario.js'

const t = (k) => ({ cal_en: '{s} en {n}', cal_con: '{s} con {n}', cal_nota: 'Ver o cambiar la cita:' })[k]
const base = { t, servicios: 'Uñas, pies & más', inicio: '2027-01-02T01:30:00.000Z', fin: '2027-01-02T02:45:00.000Z', sitio: 'https://app.example.com' }
const salon = { id: 7, nombre: 'Salón; Ñandú $&', tipo: 'salon', direccion: 'Av. Balboa, torre 3', zona_texto: 'Punta Pacífica' }
const e = eventoDeCita({ ...base, salon, modalidad: 'salon' })
assert.equal(e.titulo, 'Uñas, pies & más en Salón; Ñandú $&')

const g = new URL(enGoogle(e)).searchParams, o = new URL(enOutlook(e)).searchParams
assert.equal(g.get('dates'), '20270102T013000Z/20270102T024500Z')
assert.deepEqual([g.get('text'), g.get('location')], [e.titulo, salon.direccion])
assert.deepEqual([o.get('startdt'), o.get('enddt'), o.get('subject')], ['2027-01-02T01:30:00Z', '2027-01-02T02:45:00Z', e.titulo])

const ics = archivoIcs({ ...e, lugar: 'Calle ñ, '.repeat(20) + '\nEND:VEVENT' })
const lineas = ics.split('\r\n')
assert.ok(lineas.every((l) => Buffer.byteLength(l) <= 75), 'línea de más de 75 bytes')
assert.ok(!/[^\r]\n/.test(ics), 'salto de línea sin CR')
assert.equal(lineas.filter((l) => l === 'END:VEVENT').length, 1, 'un dato no puede cerrar el evento')
assert.ok(ics.replace(/\r\n /g, '').includes('SUMMARY:Uñas\\, pies & más en Salón\\; Ñandú $&'))

// Dónde es la cita: a domicilio, la dirección de la clienta; una independiente no muestra la suya hasta aceptar
const indep = { ...salon, tipo: 'independiente' }
assert.equal(eventoDeCita({ ...base, salon: indep, modalidad: 'domicilio', direccion: 'Mi casa' }).lugar, 'Mi casa')
assert.equal(eventoDeCita({ ...base, salon: indep, modalidad: 'salon' }).lugar, 'Punta Pacífica')
assert.equal(eventoDeCita({ ...base, salon: indep, modalidad: 'salon', estado: 'aceptada' }).lugar, salon.direccion)
// La profesional guarda con quién es y a dónde va
const p = eventoDePro({ cita: { id: 9, inicio: base.inicio, fin: null }, servicios: 'Uñas', clienta: 'Laura', lugar: 'Calle 50', nota: 'Ver:', sitio: 'https://app.example.com/pro/?cita=9' })
assert.deepEqual([p.titulo, p.lugar, p.fin, p.nota], ['Uñas · Laura', 'Calle 50', '2027-01-02T02:30:00.000Z', 'Ver: https://app.example.com/pro/?cita=9'])
console.log('Calendario: enlaces y archivo correctos.')
