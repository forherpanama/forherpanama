// «Dilo en una frase»: convierte lo que escribe o dicta la clienta en un pedido (servicios, lugar, día, hora, precio…).
// Funciona dentro del teléfono, en español, inglés y portugués: la frase no se envía ni se guarda.
import { sinTildes } from './buscar.js'
import { serviciosDe } from './diccionario.js'
import { detallesDe } from './detalles.js'
import { SUGERIDOS } from './eventos.js'

const NUM = { un: 1, una: 1, uno: 1, um: 1, uma: 1, one: 1, dos: 2, two: 2, dois: 2, duas: 2, tres: 3, three: 3, cuatro: 4, four: 4, quatro: 4, cinco: 5, five: 5, seis: 6, six: 6, siete: 7, seven: 7, sete: 7, ocho: 8, eight: 8, oito: 8, nueve: 9, nine: 9, nove: 9, diez: 10, ten: 10, dez: 10 }
const N = `(\\d{1,2}|${Object.keys(NUM).join('|')})`
const num = (x) => NUM[x] ?? Number(x)
const DIA = [['domingo', 'sunday'], ['lunes', 'monday', 'segunda'], ['martes', 'tuesday', 'terca'], ['miercoles', 'wednesday', 'quarta'], ['jueves', 'thursday', 'quinta'], ['viernes', 'friday', 'sexta'], ['sabado', 'saturday']]
const MES = [['enero', 'january', 'janeiro'], ['febrero', 'february', 'fevereiro'], ['marzo', 'march', 'marco'], ['abril', 'april'], ['mayo', 'may', 'maio'], ['junio', 'june', 'junho'], ['julio', 'july', 'julho'], ['agosto', 'august'], ['septiembre', 'september', 'setembro', 'setiembre'], ['octubre', 'october', 'outubro'], ['noviembre', 'november', 'novembro'], ['diciembre', 'december', 'dezembro']]
const EVENTOS = [['boda', /\bboda|matrimonio|wedding|casamento|me caso\b/], ['quince', /\b(15|quince|quinze) (anos|primaveras)|quincean|quinceanera/], ['comunion', /comunion|communion|comunhao/], ['graduacion', /graduacion|graduation|formatura/], ['cumpleanos', /cumpleanos|birthday|aniversario/], ['grupo', /despedida de solter|bachelorette|\bgrupo\b|\bgroup\b/]]
const ROL = [['novia', /\b(novia|bride|noiva)\b/], ['quinceanera', /quincean/], ['dama', /\b(damas?|bridesmaids?|cortejo|corte de honor)\b/], ['mama', /\b(mama|mami|madre|mom|mother|mae)\b/], ['madrina', /\bmadrinhas?|madrinas?\b/], ['invitada', /\b(amigas?|friends|invitadas?|guests|convidadas?|primas?|hermanas?|sisters|irmas?|mujeres|women|mulheres|personas|people|pessoas)\b/]]

const mas = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10)
const semana = (iso) => new Date(`${iso}T12:00:00Z`).getUTCDay()
const hhmm = (h, m = 0) => `${String(Math.min(23, h)).padStart(2, '0')}:${String(m).padStart(2, '0')}`

const EN_NUMERO = { una: 1, one: 1, uma: 1, dos: 2, two: 2, duas: 2, tres: 3, three: 3, cuatro: 4, four: 4, quatro: 4, cinco: 5, five: 5, seis: 6, six: 6, siete: 7, seven: 7, sete: 7, ocho: 8, eight: 8, oito: 8, nueve: 9, nine: 9, nove: 9, diez: 10, ten: 10, dez: 10, once: 11, eleven: 11, onze: 11, doce: 12, twelve: 12, doze: 12 }
// `ahora` ('14:30'): para saber si «el sábado a las 8», dicho un sábado, ya es el de la otra semana
export function entender(frase, { hoy, ahora = '' }) {
  let q = ` ${sinTildes(String(frase).replace(/uñ/gi, 'unh')/* «uñas» no es «unas» */).replace(/[¿?¡!;,"“”()]/g, ' ').replace(/([a-z])\.(?=\s|$)/g, '$1').replace(/\ba(?:\. ?| )m\b/g, 'am').replace(/\bp(?:\. ?| )m\b/g, 'pm').replace(/\s+/g, ' ')} `
  const limpia = q.trim()
  const quita = (re) => { const m = q.match(re); if (m) q = q.replace(re, ' ~ '); return m }
  const r = { servicios: [], sugiere: [], detalles: {}, modalidad: '', dias: [], franja: '', desde: '', hasta: '', hora: '', presupuesto: 0, orden: '', habla: '', oferta: false, sorpresa: false, pronto: false, evento: null }

  // Precio: antes que la hora, para no confundir «$20» con una hora
  const p = quita(/\$ ?(\d{1,4})(?:[.,]\d\d)?/) || quita(/(\d{1,4}) ?(?:dolares|dolar|dollars|usd|balboas|bucks)\b/) || quita(/(?:menos de|no mas de|maximo|max|hasta|under|less than|up to|no maximo|menos que|ate) (\d{1,4})\b(?! ?(?:am|pm|h\b|:|de |personas|people))/)
  if (p) r.presupuesto = Number(p[1]) * 100

  if (/sorprend|surprise|surpreend/.test(q)) r.sorpresa = true
  if (/\boferta|\bpromo|descuento|\bdeals?\b|discount|desconto/.test(q)) r.oferta = true
  if (/barat|economic|cheap|mejor precio|melhor preco|best price/.test(q)) r.orden = 'precio'
  else if (/mejor(es)? (calificad|resena|valorad)|best rated|top rated|melhor(es)? avaliad|\bla mejor\b|\bthe best\b|\ba melhor\b/.test(q)) r.orden = 'estrellas'
  else if (/\bcerca|near(by| me|est)?\b|\bperto\b|close to me/.test(q)) r.orden = 'distancia'
  const h = q.match(/(?:habl\w+|speaks?|speaking|fal[ae]\w*) (?:en |em |in )?(ingles|english|espanol|spanish|espanhol|portugues|portuguese)/)
  if (h) r.habla = /ingl|engl/.test(h[1]) ? 'en' : /port/.test(h[1]) ? 'pt' : 'es'

  // Lugar
  if (/domicilio|\b(en|a|em|na) (mi|minha) (casa|oficina|hotel|apartamento|apto|trabajo|escritorio)|\ben casa\b|\bem casa\b|\bminha casa\b|\bat home\b|\b(my|to my) (home|house|place|office|hotel|apartment)|\bque veng|\bvengan?\b|\bcome to me\b/.test(q)) r.modalidad = 'domicilio'
  else if (/\b(un|el|al|en) salon|\bsalon(es)?\b|\bsalao\b/.test(q)) r.modalidad = 'salon'

  // «Antes del mediodía» y «después del trabajo» ponen un límite; no son la hora del mediodía
  const antesM = quita(/\b(?:antes d[eo]l?|before) (?:mediodia|medio dia|noon|midday|meio.?dia)\b/), trasM = quita(/\b(?:despues del?|after|depois do) (?:mediodia|medio dia|noon|midday|meio.?dia)\b/)
  const trasT = quita(/\b(?:despues del trabajo|saliendo del trabajo|al salir del trabajo|after work|depois do trabalho)\b/)
  const conManana = q // antes de quitar «de la mañana»: «martes 8 de la mañana» es una hora

  // Parte del día. «en la mañana» es una franja; «mañana» sola es el día siguiente
  if (quita(/\b(por|en|de|a) la manana\b|\b(in the |this |tomorrow )?morning\b|\bde manha\b|\bpela manha\b/)?.[0]?.includes('tomorrow')) r.dias = [mas(hoy, 1)]
  else if (/ ~ /.test(q) && /manana|morning|manha/.test(sinTildes(frase)) && !p) r.franja = 'manana'
  if (/\b(por|en|de|a) la manana\b|morning|d[ea] manha|pela manha/.test(sinTildes(frase))) r.franja = 'manana'
  if (/mediodia|medio dia|\bnoon\b|meio.?dia|lunch/.test(q)) r.franja = 'mediodia'
  else if (/\btarde\b|afternoon/.test(q)) r.franja = 'tarde'
  else if (/\bnoche\b|tonight|evening|\bnight\b|\bnoite\b/.test(q)) r.franja = 'noche'

  if (!r.franja && !p && /\btemprano\b|a primera hora|\bearly\b|first thing|\bcedo\b/.test(q) && !/(mas|lo) temprano|as early|mais cedo/.test(q)) r.franja = 'manana'

  // Hora. En palabras o con «y media»: «a las cuatro y media» → «a las 4:30». «Para las dos» sin día ni parte del día puede ser «para nosotras dos»
  const GENTE = '(?! ?(?:de )?(?:nosotras|personas|people|amigas|amigos|chicas|damas|novias|ninas|hijas|madrinas|invitadas|mujeres|senoras|meninas|noivas))'
  const conHora = r.franja || /\b(hoy|manana|today|tomorrow|hoje|amanha|am|pm)\b/.test(q), PAL = Object.keys(EN_NUMERO).join('|')
  q = q.replace(new RegExp(`\\b(las?|as|at) (${PAL})\\b${GENTE}`, 'g'), (x, a, b, i) => (/\b(para|pra) (a|as|las?)? ?$/.test(`${q.slice(0, i)}`) && !conHora ? x : `${a} ${EN_NUMERO[b]}`))
    .replace(new RegExp(`\\b(${PAL})(?= (?:de la|da) (?:tarde|noche|noite)| in the | (?:am|pm)\\b)`, 'g'), (x) => EN_NUMERO[x])
    .replace(/\b(las?) (\d{1,2}) menos (cuarto|diez|veinte)\b/g, (x, a, b, c) => `${a} ${(Number(b) + 10) % 12 + 1}:${{ cuarto: 45, diez: 50, veinte: 40 }[c]}`)
    .replace(/\b((?:las?|as|at) \d{1,2}) (?:y|e) (media|meia|cuarto|quarto)\b/g, (x, a, b) => `${a}:${b.startsWith('me') ? '30' : '15'}`)
  const H = '(\\d{1,2})(?:[:h.](\\d{2}))? ?(am|pm|h\\b|hs\\b|horas\\b)?', aHora = (a, b, c) => { let x = Number(a); if (x > 23) return ''; if (c === 'pm' && x < 12) x += 12; else if (c === 'am' && x === 12) x = 0; else if (!c && x >= 1 && x <= 11 && (r.franja === 'tarde' || r.franja === 'noche' || (x < 8 && r.franja !== 'manana'))) x += 12; return hhmm(x, Number(b) || 0) }
  // Entre la hora y lo que sigue puede ir la parte del día: «entre las 9 de la mañana y las 12»
  const A = '(?:a las? |las? |as )?', PARTE = '(?: +~| (?:de|en) la (?:tarde|noche)| d[ae] (?:tarde|noite))?', menos12 = (h) => hhmm(Number(h.slice(0, 2)) - 12, Number(h.slice(3)))
  let m
  if (antesM) r.hasta = '12:00'
  if (trasM) r.desde = '12:00'
  if (trasT) r.desde = '17:00'
  if (antesM || trasM || trasT) { if (r.franja === 'mediodia') r.franja = '' }
  else if ((m = quita(new RegExp(`\\b(?:entre|between|desde|from|de|das) ${A}${H}${PARTE} +(?:y|and|e|a|to|until|hasta|ate|as) ${A}${H}`)))) { const fin = aHora(m[4], m[5], m[6]); r.hasta = fin; r.desde = aHora(m[1], m[2], m[3] || m[6]); if (r.desde > r.hasta && r.desde >= '12:00') r.desde = menos12(r.desde); if (r.desde > r.hasta) r.desde = '' }
  // «A las 9 o 10»: sirve cualquiera de las dos
  else if ((m = quita(new RegExp(`\\b(?:a las?|para las?|at|as) ${H} (?:o|u|or|ou) ${A}${H}`)))) { const fin = aHora(m[4], m[5], m[6]); r.desde = aHora(m[1], m[2], m[3] || m[6]); r.hasta = fin && hhmm(Number(fin.slice(0, 2)) + (fin.endsWith('30') ? 1 : 0), fin.endsWith('30') ? 0 : 30); if (r.desde > r.hasta) r.desde = '' }
  else if ((m = quita(new RegExp(`(?:no antes de|not before|nao antes das?|despues de|a partir d[aeo]s?|desde|after|from|depois d[ae]s?) ${A}${H}`)))) r.desde = aHora(m[1], m[2], m[3])
  else if ((m = quita(new RegExp(`(?:antes de|before|antes das?|hasta|until|no later than|no despues de|a mas tardar(?: a)?|ate) ${A}${H}`)))) r.hasta = aHora(m[1], m[2], m[3])
  else if ((m = quita(new RegExp(`\\b(?:a las?|para las?|pra as|para as|at|as|tipo|around|sobre las|eso de las|alrededor de las|cerca de las|hacia las|por volta das) ${H}${GENTE}`)) || quita(/\b(\d{1,2})(?::(\d{2}))? ?()(?=(?:de la|da|in the) (?:tarde|noche|noite|afternoon|evening))/) || quita(/\b(\d{1,2})(?::(\d{2}))? ?(am|pm)\b/) || quita(/\b(\d{1,2}):(\d{2})()\b/) || quita(/\b(\d{1,2})h(\d{2})?()\b/))) r.hora = aHora(m[1], m[2], m[3])
  // «Martes 8 de la mañana», sin decir «a las»
  if (!r.hora && !r.desde && !r.hasta && (m = conManana.replace(new RegExp(`\\b(${PAL})(?= de la manana)`, 'g'), (x) => EN_NUMERO[x]).match(/\b(\d{1,2})(?::(\d{2}))? (?:de la manana|da manha|in the morning)\b/)) && !MES.flat().some((x) => conManana.includes(`${x} ${m[1]}`))) { r.hora = aHora(m[1], m[2], 'am'); q = q.replace(new RegExp(`\\b${m[1]}(?::${m[2]})? ~`), ' ~ ') }

  // Día
  const HOY = /\bhoy\b|\btoday\b|\bhoje\b/, MAN = /\bmanana\b|\btomorrow\b|\bamanha\b/
  if (quita(/pasado manana|day after tomorrow|depois de amanha/)) r.dias = [...(MAN.test(q) ? [mas(hoy, 1)] : []), mas(hoy, 2)]
  else if (MAN.test(q)) r.dias = [...(HOY.test(q) ? [hoy] : []), mas(hoy, 1)] // «hoy o mañana»
  else if (/\bhoy\b|\btoday\b|\bhoje\b|esta (tarde|noche|noite|manana)|this (afternoon|evening|morning)|tonight/.test(q)) r.dias = [hoy]
  else if (/fin de semana|finde|weekend|fim de semana/.test(q)) { const f = (6 - semana(hoy) + 7) % 7; r.dias = semana(hoy) === 0 ? [hoy, mas(hoy, 6)] : [mas(hoy, f), mas(hoy, f + 1)] }
  else if (/(proxima|otra) semana|semana (que viene|que vem)|next week/.test(q)) { const f = ((8 - semana(hoy)) % 7) || 7; r.dias = Array.from({ length: 6 }, (_, i) => mas(hoy, f + i)) }
  else if (/entre semana|dia de semana|weekdays?\b|dia de semana|dias uteis/.test(q)) r.dias = Array.from({ length: 7 }, (_, i) => mas(hoy, i)).filter((d) => ![0, 6].includes(semana(d)))
  else if ((m = q.match(new RegExp(`\\b(?:en|in|em|dentro de) ${N} (?:dias?|days?)`)))) r.dias = [mas(hoy, num(m[1]))]
  else {
    const mes = MES.findIndex((xs) => xs.some((x) => new RegExp(`\\b${x}\\b`).test(q)))
    if (mes >= 0 && (m = q.match(new RegExp(`(\\d{1,2})(?:st|nd|rd|th)? (?:de |of )?(?:${MES[mes].join('|')})\\b`)) || q.match(new RegExp(`(?:${MES[mes].join('|')}) (\\d{1,2})`)))) {
      const f = (a) => `${a}-${String(mes + 1).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`, a = Number(hoy.slice(0, 4))
      if (Number(m[1]) >= 1 && Number(m[1]) <= 31) r.dias = [f(a) >= hoy ? f(a) : f(a + 1)]
      q = q.replace(m[0], ' ~ ') // «January 16, bride» no son 16 novias
    } else if ((m = q.match(/\b(\d{1,2})\/(\d{1,2})\b/)) && Number(m[2]) >= 1 && Number(m[2]) <= 12) { const f = (a) => `${a}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`, a = Number(hoy.slice(0, 4)); r.dias = [f(a) >= hoy ? f(a) : f(a + 1)] }
    else {
      const de = (d) => mas(hoy, (d - semana(hoy) + 7) % 7 || (/proxim|next|que viene/.test(q) || (ahora && ((r.hora || r.hasta || '23:59') <= ahora || ahora >= '19:00')) ? 7 : 0)), NOM = DIA.flat().join('|'), cual = (x) => DIA.findIndex((xs) => xs.includes(x))
      const dichos = [...new Set([...q.matchAll(new RegExp(`\\b(${NOM})s?\\b`, 'g'))].map((x) => cual(x[1])))]
      const tramo = q.match(new RegExp(`\\b(${NOM}) (?:a|to|ate|hasta) (?:el |la )?(${NOM})\\b`))
      const num1 = q.match(new RegExp(`\\b(?:${NOM})s?(?: feira|-feira)?(?: el| dia)? (\\d{1,2})\\b`)) ?? (dichos.length ? null : q.match(/\b(?:el(?: dia)?|o dia|no dia|dia|the|on the) (\d{1,2})(?:st|nd|rd|th)?\b(?! ?(?::|am|pm|de la|da |anos|personas|people))/))
      // «Martes 12» o «el 15»: el próximo día con ese número; si el número no cuadra con ese día de la semana, manda el día
      const fecha = num1 && Array.from({ length: 62 }, (_, i) => mas(hoy, i)).find((d) => Number(d.slice(8)) === Number(num1[1]) && (!dichos.length || dichos.includes(semana(d))))
      if (fecha && dichos.length < 2) r.dias = [fecha]
      else if (tramo) { const a = de(cual(tramo[1])), n = (cual(tramo[2]) - cual(tramo[1]) + 7) % 7; r.dias = Array.from({ length: n + 1 }, (_, i) => mas(a, i)) }
      else r.dias = dichos.map(de).sort() // «lunes o martes»: cualquiera de los dos
    }
  }
  if (r.dias[0] && Number.isNaN(Date.parse(r.dias[0]))) r.dias = []
  if (/\bahora\b|lo mas temprano|as early as possible|\bya\b|urgente|cuanto antes|lo (mas )?(pronto|antes)|mas pronto|\bnow\b|\basap\b|right away|soonest|\bagora\b|o quanto antes|mais cedo|mais rapido/.test(q)) r.pronto = true

  // Con la frase original: «en la mañana» o «$20» ya salieron de `q`, pero ninguna palabra de servicio se pierde
  Object.assign(r, serviciosDe(limpia))
  r.detalles = detallesDe(limpia, r.servicios)

  // Evento: varias personas que deben quedar listas. Ir como invitada a una boda es una cita normal
  const ev = EVENTOS.find(([, re]) => re.test(q)), invitada = /invitada a|\b(voy|vou|ir) a (un|una|uma)\b|going to a|guest at|convidada/.test(q)
  const grupos = []
  for (const [rol, re] of ROL) {
    const x = q.match(new RegExp(`\\b${N} (?:de (?:mis|las) )?(?:${re.source})`))
    if (x || re.test(q)) grupos.push({ rol, cantidad: Math.min(50, x ? num(x[1]) : 1) })
  }
  const gente = grupos.reduce((n, g) => n + g.cantidad, 0) + (/\b(yo|me|eu)\b|para mi\b/.test(q) && grupos.length ? 1 : 0)
  if (!invitada && ((ev && !['cumpleanos', 'graduacion'].includes(ev[0])) || gente > 2 || (ev && gente > 1))) {
    const tipo = ev?.[0] ?? 'grupo', base = SUGERIDOS[tipo]
    const pide = r.servicios.filter((k) => !/^depilacion_(bikini|intima|completa)$/.test(k)) // solo para mayores de edad: en un evento puede haber menores
    r.evento = {
      tipo, grupos: grupos.length ? grupos.map((g) => ({ ...g, servicios: pide.length ? pide.slice(0, 6) : base.find((b) => b[0] === g.rol)?.[2] ?? base[0][2] }))
        : base.map(([rol, cantidad, servicios]) => ({ rol, cantidad, servicios: pide.length ? pide.slice(0, 6) : servicios })),
    }
  }
  return r
}

export const vacio = (r) => !r.servicios.length && !r.sugiere.length && !r.evento && !r.sorpresa && !r.oferta

// Rango de horas del pedido
const FRANJA = { manana: ['05:00', '12:00'], mediodia: ['11:00', '14:00'], tarde: ['12:00', '18:30'], noche: ['18:00', '23:30'] }
export function horasDe(r) { const f = FRANJA[r.franja] ?? ['00:00', '23:59']; return r.hora || r.desde || r.hasta ? [r.desde || '00:00', r.hasta || '23:59'] : f }

// La hora libre que corresponde a lo pedido, o null. Una hora exacta vale solo si está libre a esa hora.
// `cerca`: ya se sabe que nadie la tiene; entonces, la más próxima de ese día
const min = (x) => Number(x.slice(0, 2)) * 60 + Number(x.slice(3))
export function mejorHora(libres, r, cerca = false) {
  if (r.hora && !cerca) return libres.includes(r.hora) ? r.hora : null
  if (r.hora) return [...libres].sort((a, b) => Math.abs(min(a) - min(r.hora)) - Math.abs(min(b) - min(r.hora)))[0] ?? null
  const [a, b] = horasDe(r), dentro = libres.filter((x) => x >= a && x < b)
  return dentro[0] ?? null
}
