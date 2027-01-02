// Antes de compilar: lo que entiende «Dilo» y lo que pregunta. Sin navegador ni base de datos.
//   node scripts/prueba-diccionario.mjs
// Para sumar una forma de pedir: agrégala en src/diccionario.js y pon aquí una frase de ejemplo.
import { entender } from '../src/entender.js'
import { DETALLES, notaDe, preguntasDe, sabidoDe, textoDetalles } from '../src/detalles.js'
import { SERVICIOS_NOMBRE } from '../src/i18n.js'

const HOY = '2027-01-01', ver = (x) => entender(x, { hoy: HOY }), mal = []
let bien = 0
const igual = (que, sale, espera) => { if (JSON.stringify(sale) === JSON.stringify(espera)) bien++; else mal.push(`${que}: salió ${JSON.stringify(sale)}, se esperaba ${JSON.stringify(espera)}`) }

// Lo que pide → servicio que se elige solo
const PIDE = {
  mechas: ['quiero unas mechas', 'balayage', 'rayitos', 'pintarme unas mechas rubias', 'mechas en el pelo', 'iluminaciones', 'highlights', 'highlights in my hair', 'fazer luzes', 'babylights'],
  tinte: ['quiero pintarme el pelo', 'pintarse el cabello', 'que me pinten el pelo', 'teñirme de rubio', 'taparme las canas', 'aclararme el cabello', 'retoque de raíz', 'un cambio de color de pelo', 'dye my hair', 'I want to color my hair', 'my hair dyed', 'pintar o cabelo', 'tingir o cabelo'],
  corte: ['un corte de cabello', 'cortarme el pelo', 'cortarse las puntas', 'quiero cortarme', 'que me corten el flequillo', 'despuntarme el cabello', 'haircut', 'trim my hair', 'cortar o cabelo'],
  secado: ['un blower', 'lavarme el pelo', 'plancharme el cabello', 'blowout', 'fazer escova'],
  tratamiento: ['hidratarme el cabello', 'tengo el pelo maltratado', 'hair treatment'],
  keratina: ['keratina', 'alisado de keratina', 'escova progressiva', 'keratin treatment'], extensiones: ['ponerme extensiones', 'extensiones de cabello', 'extensiones', 'mega hair'],
  peinado: ['peinarme para mañana', 'un recogido', 'rizarme el pelo', 'trenzas', 'an updo', 'fazer um penteado'],
  manicura: ['limpiarme las uñas', 'pintarme las uñas', 'hacerme las uñas', 'cortarme las uñas', 'arreglarme las manos', 'esmalte semipermanente', 'uñas color rojo', 'paint my nails', 'fazer as unhas', 'MANICURE', 'manicur'],
  pedicura: ['pintarme las uñas de los pies', 'arreglarme los pies', 'tengo callos', 'pelicure', 'paint my toenails', 'fazer as unhas dos pés'],
  unas_acrilicas: ['uñas acrílicas', 'ponerme uñas postizas', 'acrylic nails', 'alongamento de unhas'], diseno_unas: ['uñas decoradas', 'nail art'],
  unas_gel: ['uñas en gel', 'ponerme uñas de gel', 'soft gel', 'gel nails'], retiro_unas: ['quitarme las uñas acrílicas', 'retiro de gel', 'quitarme el semipermanente', 'remove my nails'],
  maquillaje: ['maquillarme', 'pintarme la cara', 'pintarme los labios', 'do my makeup', 'maquiagem'],
  cejas: ['depilarme las cejas', 'arreglarme las cejas', 'tinte de cejas', 'eyebrows', 'fazer a sobrancelha'], pestanas: ['extensiones de pestañas', 'extensiones de pestañas pelo a pelo', 'lash extensions', 'cílios'],
  laminado_cejas: ['laminado de cejas', 'laminarme las cejas', 'brow lamination'], lifting_pestanas: ['lash lift', 'lifting de pestañas'],
  limpieza_facial: ['limpiarme la cara', 'una limpieza de cutis', 'tengo espinillas', 'hidratarme la piel', 'a facial', 'limpeza de pele'],
  depilacion_rostro: ['depilarme la cara', 'depilación facial'], depilacion_bozo: ['quitarme el bigote', 'el bozo', 'depilarme el bigote', 'cera en el labio', 'upper lip', 'depilar o buço'], depilacion_piernas: ['cera en las piernas', 'rasurarme las piernas', 'wax my legs'], depilacion_axilas: ['depilarme las axilas', 'underarm wax'],
  depilacion_brazos: ['depilarme los brazos', 'cera en los brazos', 'wax my arms'], depilacion_bikini: ['línea de bikini', 'depilarme el bikini', 'depilar a virilha'], depilacion_intima: ['depilarme la zona íntima', 'cera brasileña', 'zonas íntimas', 'brazilian wax'],
  depilacion_completa: ['depilación entera', 'depilarme todo el cuerpo', 'depilación de cuerpo completo', 'full body wax'],
  drenaje_linfatico: ['un drenaje linfático', 'masaje de drenaje linfático', 'drenagem'], bronceado: ['broncearme', 'un bronceado', 'spray tan', 'me bronzear'],
  masaje: ['me duele la espalda', 'quiero relajarme', 'un masaje en los pies', 'back pain', 'massagem'], exfoliacion: ['exfoliarme el cuerpo', 'body scrub'],
}
for (const [clave, frases] of Object.entries(PIDE)) for (const x of frases) igual(`«${x}»`, ver(x).servicios, [clave])
igual('Todos los servicios tienen sus frases de prueba', Object.keys(SERVICIOS_NOMBRE).filter((k) => !PIDE[k]), [])
// El nombre que se ve en pantalla también se entiende, en los tres idiomas
for (const [clave, n] of Object.entries(SERVICIOS_NOMBRE)) for (const x of new Set(Object.values(n))) igual(`«${x}»`, ver(x).servicios, [clave])
// Varios a la vez
for (const [x, claves] of [['tinte y mechas', ['tinte', 'mechas']], ['pintarme el pelo y las uñas', ['tinte', 'manicura']], ['corte y uñas', ['corte', 'manicura']], ['manos y pies', ['manicura', 'pedicura']], ['uñas de las manos y los pies', ['manicura', 'pedicura']], ['cera en piernas y axilas', ['depilacion_piernas', 'depilacion_axilas']], ['depilarme el bozo y las axilas', ['depilacion_bozo', 'depilacion_axilas']], ['depilarme piernas, brazos y zona íntima', ['depilacion_piernas', 'depilacion_brazos', 'depilacion_intima']], ['depilación completa de piernas', ['depilacion_piernas']], ['un corte y que me arreglen las cejas', ['corte', 'cejas']]]) igual(`«${x}»`, ver(x).servicios.toSorted(), claves.toSorted())
// No queda claro: se sugieren los más parecidos, en orden
for (const [x, primero] of [['arreglarme el pelo', 'peinado'], ['quiero pintarme', 'tinte'], ['un cambio de look', 'corte'], ['arreglarme para una fiesta', 'maquillaje'], ['un día de spa', 'masaje'], ['algo para la cara', 'limpieza_facial'], ['depilarme', 'depilacion_piernas']]) { const r = ver(x); igual(`«${x}» no elige`, r.servicios, []); igual(`«${x}» sugiere`, r.sugiere[0], primero) }
// No son un servicio
for (const x of ['quiero una cita', 'algo bonito', 'en boca la caja', 'no muy cara']) igual(`«${x}» no es un servicio`, [ver(x).servicios, ver(x).sugiere], [[], []])
igual('«no quiero corte, quiero tinte»', ver('no quiero corte, quiero tinte').servicios, ['tinte'])

// La frase de la prueba de Norelis, completa
const n = ver('Quiero pintarme el pelo mañana a las 5:00 de la tarde en un salón cerca de casa')
igual('Frase completa', [n.servicios, n.modalidad, n.dias, n.hora, n.orden], [['tinte'], 'salon', ['2027-01-02'], '17:00', 'distancia'])

// Día y hora, tal como los dice la gente. HOY es viernes 1 de enero de 2027: [días, hora, desde, hasta, parte del día]
const CUANDO = {
  'martes 8 de la mañana': ['05', '08:00', '', '', 'manana'], 'el martes a las 8': ['05', '08:00', '', '', ''], '8 a.m. martes': ['05', '08:00', '', '', ''], 'el martes ocho de la mañana': ['05', '08:00', '', '', 'manana'],
  'hoy a las siete y media de la noche': ['01', '19:30', '', '', 'noche'], 'el martes a las cuatro menos cuarto': ['05', '15:45', '', '', ''], 'tuesday at 8 in the morning': ['05', '08:00', '', '', 'manana'], 'terça às 8 da manhã': ['05', '08:00', '', '', 'manana'], 'terça às 7 da manhã': ['05', '07:00', '', '', 'manana'], 'martes 7 de la mañana': ['05', '07:00', '', '', 'manana'], 'terça às 7 da noite': ['05', '19:00', '', '', 'noche'],
  'martes de 8 a 10': ['05', '', '08:00', '10:00', ''], 'martes entre las 9 de la mañana y las 12': ['05', '', '09:00', '12:00', 'manana'], 'martes entre 10 y 2 de la tarde': ['05', '', '10:00', '14:00', 'tarde'], 'tuesday from 2 to 4': ['05', '', '14:00', '16:00', ''], 'terça das 9h às 12h': ['05', '', '09:00', '12:00', ''],
  'martes a las 9 o 10 de la mañana': ['05', '', '09:00', '10:30', 'manana'], 'martes desde las 2 de la tarde': ['05', '', '14:00', '', 'tarde'], 'martes hasta las 4 de la tarde': ['05', '', '', '16:00', 'tarde'], 'martes no antes de las 3': ['05', '', '15:00', '', ''],
  'martes antes del mediodía': ['05', '', '', '12:00', ''], 'martes después del mediodía': ['05', '', '12:00', '', ''], 'martes a mediodía': ['05', '', '', '', 'mediodia'], 'martes después del trabajo': ['05', '', '17:00', '', ''], 'temprano el martes': ['05', '', '', '', 'manana'],
  'lunes o martes a las 9': ['04,05', '09:00', '', '', ''], 'sábado o domingo en la tarde': ['02,03', '', '', '', 'tarde'], 'de lunes a viernes': ['04,05,06,07,08', '', '', '', ''], 'hoy o mañana': ['01,02', '', '', '', ''], 'mañana o pasado mañana': ['02,03', '', '', '', ''], 'segunda ou quarta à tarde': ['04,06', '', '', '', 'tarde'],
  'el martes 12 a las 8 de la mañana': ['12', '08:00', '', '', 'manana'], 'el 15 a las 3': ['15', '15:00', '', '', ''], 'el martes 5': ['05', '', '', '', ''], 'january 8 in the morning': ['08', '', '', '', 'manana'],
}
for (const [x, espera] of Object.entries(CUANDO)) { const r = ver(`corte ${x}`); igual(`«${x}»`, [r.dias.map((d) => d.slice(8)).join(), r.hora, r.desde, r.hasta, r.franja], espera) }
igual('«El sábado a las 8», dicho un sábado a las 9, es el de la otra semana', entender('corte el sábado a las 8 de la mañana', { hoy: '2027-01-02', ahora: '09:00' }).dias, ['2027-01-09'])

// Qué se pregunta: todo junto, en orden, y solo lo que no dijo
const LUGARES = ['salon', 'domicilio'], pide = (r, o) => preguntasDe(r, o).map((x) => x.clave)
const fijo = (r) => ({ ...r, sabido: sabidoDe(r, LUGARES) })
igual('Pedido vago: servicio, lugar, día y hora juntos', pide(ver('quiero algo')), ['servicio', 'lugar', 'dia', 'hora'])
igual('«Pintarme el pelo»: lugar y cuándo, sin detalles', pide(ver('pintarme el pelo')), ['lugar', 'dia', 'hora'])
igual('Frase completa: no pregunta nada', pide(n), [])
igual('El detalle que dijo por su cuenta se guarda', ver('balayage para pelo largo mañana a las 3 pm en un salón').detalles, { 'mechas.tipo': 'balayage', largo: 'largo' })
igual('Lo más pronto: no pregunta día ni hora', pide({ ...ver('pintarme el pelo'), pronto: true }), ['lugar'])
igual('Sorpréndeme sin servicio: solo lugar y día', pide({ ...ver(''), sorpresa: true }), ['lugar', 'dia'])
igual('Sorpréndeme con servicio: también la hora', pide({ ...ver('un corte'), sorpresa: true }), ['lugar', 'dia', 'hora'])
igual('Mejor oferta con una frase a medias pregunta el servicio', pide({ ...ver('arreglarme el pelo'), oferta: true })[0], 'servicio')
igual('Si solo se ofrece en un lugar, no lo pregunta', pide(ver('pintarme el pelo'), { lugares: ['salon'] })[0], 'dia')
igual('«Ver opciones» salta lo demás', pide({ ...ver('un corte'), listo: true }), [])
igual('Sin servicio no se salta', pide({ ...ver('algo'), listo: true }), ['servicio'])
igual('En un evento no entra lo que es solo para mayores de edad', ver('tengo una boda y necesito depilación íntima y maquillaje para 4 damas').evento.grupos[0].servicios, ['maquillaje'])
igual('Un evento no pregunta', pide(ver('tengo una boda y necesito maquillaje para 4 damas')), [])
const medio = { ...fijo(ver('pintarme el pelo')), modalidad: 'salon' }
igual('Lo contestado sigue a la vista, marcado', preguntasDe(medio).map((x) => x.lista), [true, false, false])
igual('Con la última respuesta ya no pregunta', pide({ ...medio, dias: [HOY], franja: 'tarde' }), [])
igual('Quitar el servicio lo vuelve a preguntar', pide({ ...fijo(ver('un corte')), servicios: [], listo: true }), ['servicio'])
// Solo servicio, lugar y cuándo (día y parte del día), con cualquier servicio. Nunca detalles
for (const k of Object.keys(SERVICIOS_NOMBRE)) igual(`Con ${k} no se pregunta nada más`, pide({ ...ver(''), sabido: [], servicios: [k] }), ['servicio', 'lugar', 'dia', 'hora'])

// Detalles: la nota para el negocio va en español y solo con lo de esta cita
const det = { 'mechas.tipo': 'balayage', largo: 'largo', 'corte.tipo': 'puntas' }
igual('Nota en español', notaDe(det, ['mechas'], ' sin amoníaco '), 'Balayage · Cabello largo · sin amoníaco')
igual('En pantalla, en su idioma', textoDetalles(det, ['mechas'], 'en'), ['Balayage', 'Long hair'])
igual('Sin detalles no hay nota', notaDe({}, ['tinte'], ''), null)
for (const [s, grupos] of Object.entries(DETALLES)) for (const [g, opciones] of grupos) for (const x of opciones.map((o) => o[1])) igual(`Detalle de ${s} (${g}) en 3 idiomas`, ['es', 'en', 'pt'].filter((l) => !x[l]), [])

if (mal.length) { console.error(`«Dilo» no entiende como debe:\n- ${mal.join('\n- ')}`); process.exit(1) }
console.log(`«Dilo»: ${bien} comprobaciones del diccionario y de las preguntas`)
