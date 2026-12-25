// «Dilo en una frase»: convierte lo que escribe o dicta la clienta en un pedido (servicios, lugar, día, hora, precio…).
// Funciona dentro del teléfono, en español, inglés y portugués: la frase no se envía ni se guarda.
import { sinTildes } from './buscar.js'
import { SUGERIDOS } from './eventos.js'

const SERVICIOS = [
  ['unas_acrilicas', /acrilic|acrylic/], ['diseno_unas', /disenos? (de|en|para) (las )?unas|nail art|unas decoradas|unhas decoradas/],
  ['pedicura', /pedicur|\b(los|mis|os|my) (pies|pes|feet)\b|manos y pies|maos e pes|hands and feet/],
  ['manicura', /manicur|manos y pies|maos e pes|hands and feet|\b(unas|unhas|nails)\b(?! acril)/],
  ['corte', /\bcort(e|ar|arme|armelo|ado|es)\b|haircut|\btrim\b|cut my hair/], ['secado', /blower|brushing|cepillado|\bsecado\b|escova|blow ?out|blow ?dry|plancha/],
  ['tinte', /\btint|\btenir|\bmechas|rayitos|balayage|highlight|coloracao|iluminacion|\bcanas\b|\bcolor (de|en|para)|hair color|\bdye\b/],
  ['tratamiento', /keratin|queratin|alisad|hidratacion|hidratacao|tratamiento (capilar|para el (pelo|cabello))|hair treatment|straighten/],
  ['peinado', /peinad|peinar|penteado|hair ?style|updo|\bondas\b|trenza|braid/], ['maquillaje', /maquill|make ?up|maquiag/],
  ['cejas', /\bceja|\bbrows?\b|eyebrow|sobrancelha/], ['pestanas', /pestana|\blash|eyelash|cilios/], ['limpieza_facial', /facial|limpieza de cutis|limpeza de pele/],
  ['depilacion_rostro', /\bbozo\b|bigote|\bbuco\b|upper lip|(depil|cera|wax)\w*( \w+){0,2} (rostro|cara|face)|face wax/],
  ['depilacion_piernas', /(depil|cera|wax)\w*( \w+){0,3} (piernas?|legs?|pernas?)|leg wax/], ['depilacion_axilas', /(depil|cera|wax)\w*( \w+){0,4} (axilas?|underarms?|armpits?)|underarm wax/],
  ['masaje', /masaje|massage|massagem|relajar|relajante|\brelax|descontractur/], ['exfoliacion', /exfolia|esfolia|scrub/],
]
// Nombra una zona, pero no el servicio: la app pregunta cuál
const DUDAS = [['cabello', /\b(pelo|cabello|hair|cabelo)\b/], ['cuerpo', /depila|\bwax|\bcera\b|\bspa\b|\bcuerpo\b|\bcorpo\b/], ['rostro', /\b(rostro|cara|face|rosto)\b/]]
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
export function entender(frase, { hoy }) {
  let q = ` ${sinTildes(frase).replace(/[¿?¡!;,"“”()]/g, ' ').replace(/([a-z])\.(?=\s|$)/g, '$1').replace(/\ba\.? m\b/g, 'am').replace(/\bp\.? m\b/g, 'pm').replace(/\s+/g, ' ')} `
  const quita = (re) => { const m = q.match(re); if (m) q = q.replace(re, ' ~ '); return m }
  const r = { servicios: [], duda: '', modalidad: '', dias: [], franja: '', desde: '', hasta: '', hora: '', presupuesto: 0, orden: '', habla: '', oferta: false, sorpresa: false, pronto: false, evento: null }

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

  // Parte del día. «en la mañana» es una franja; «mañana» sola es el día siguiente
  if (quita(/\b(por|en|de|a) la manana\b|\b(in the |this |tomorrow )?morning\b|\bde manha\b|\bpela manha\b/)?.[0]?.includes('tomorrow')) r.dias = [mas(hoy, 1)]
  else if (/ ~ /.test(q) && /manana|morning|manha/.test(sinTildes(frase)) && !p) r.franja = 'manana'
  if (/\b(por|en|de|a) la manana\b|morning|de manha|pela manha/.test(sinTildes(frase))) r.franja = 'manana'
  if (/mediodia|medio dia|\bnoon\b|meio.?dia|lunch/.test(q)) r.franja = 'mediodia'
  else if (/\btarde\b|afternoon/.test(q)) r.franja = 'tarde'
  else if (/\bnoche\b|tonight|evening|\bnight\b|\bnoite\b/.test(q)) r.franja = 'noche'

  // Hora. En palabras o con «y media»: «a las cuatro y media» → «a las 4:30». «Para las dos» sin día ni parte del día puede ser «para nosotras dos»
  const GENTE = '(?! ?(?:de )?(?:nosotras|personas|people|amigas|amigos|chicas|damas|novias|ninas|hijas|madrinas|invitadas|mujeres|senoras|meninas|noivas))'
  const conHora = r.franja || /\b(hoy|manana|today|tomorrow|hoje|amanha|am|pm)\b/.test(q), PAL = Object.keys(EN_NUMERO).join('|')
  q = q.replace(new RegExp(`\\b(las?|as|at) (${PAL})\\b${GENTE}`, 'g'), (x, a, b, i) => (/\b(para|pra) (a|as|las?)? ?$/.test(`${q.slice(0, i)}`) && !conHora ? x : `${a} ${EN_NUMERO[b]}`))
    .replace(new RegExp(`\\b(${PAL})(?= (?:de la|da) (?:tarde|noche|noite)| in the | (?:am|pm)\\b)`, 'g'), (x) => EN_NUMERO[x])
    .replace(/\b((?:las?|as|at) \d{1,2}) (?:y|e) (media|meia|cuarto|quarto)\b/g, (x, a, b) => `${a}:${b.startsWith('me') ? '30' : '15'}`)
  const H = '(\\d{1,2})(?:[:h.](\\d{2}))? ?(am|pm|h\\b|hs\\b|horas\\b)?', aHora = (a, b, c) => { let x = Number(a); if (x > 23) return ''; if (c === 'pm' && x < 12) x += 12; else if (c === 'am' && x === 12) x = 0; else if (!c && x >= 1 && x <= 11 && (r.franja === 'tarde' || r.franja === 'noche' || (x < 8 && r.franja !== 'manana'))) x += 12; return hhmm(x, Number(b) || 0) }
  let m
  if ((m = quita(new RegExp(`\\b(?:entre|between|de) (?:las? |as )?${H} (?:y|and|e|a) (?:las? |as )?${H}`)))) { const fin = aHora(m[4], m[5], m[6]); r.hasta = fin; r.desde = aHora(m[1], m[2], m[3] || m[6]); if (r.desde > r.hasta) r.desde = '' }
  else if ((m = quita(new RegExp(`(?:despues de|a partir de|after|from|depois d[ae]s?) (?:las? |as )?${H}`)))) r.desde = aHora(m[1], m[2], m[3])
  else if ((m = quita(new RegExp(`(?:antes de|before|antes das?) (?:las? |as )?${H}`)))) r.hasta = aHora(m[1], m[2], m[3])
  else if ((m = quita(new RegExp(`\\b(?:a las?|para las?|pra as|para as|at|as|tipo|around|sobre las|eso de las|por volta das) ${H}${GENTE}`)) || quita(/\b(\d{1,2})(?::(\d{2}))? ?()(?=(?:de la|da|in the) (?:tarde|noche|noite|afternoon|evening))/) || quita(/\b(\d{1,2})(?::(\d{2}))? ?(am|pm)\b/) || quita(/\b(\d{1,2}):(\d{2})()\b/) || quita(/\b(\d{1,2})h(\d{2})?()\b/))) r.hora = aHora(m[1], m[2], m[3])

  // Día
  if (quita(/pasado manana|day after tomorrow|depois de amanha/)) r.dias = [mas(hoy, 2)]
  else if (/\bmanana\b|\btomorrow\b|\bamanha\b/.test(q)) r.dias = [mas(hoy, 1)]
  else if (/\bhoy\b|\btoday\b|\bhoje\b|esta (tarde|noche|noite|manana)|this (afternoon|evening|morning)|tonight/.test(q)) r.dias = [hoy]
  else if (/fin de semana|finde|weekend|fim de semana/.test(q)) { const f = (6 - semana(hoy) + 7) % 7; r.dias = semana(hoy) === 0 ? [hoy, mas(hoy, 6)] : [mas(hoy, f), mas(hoy, f + 1)] }
  else if (/(proxima|otra) semana|semana (que viene|que vem)|next week/.test(q)) { const f = ((8 - semana(hoy)) % 7) || 7; r.dias = Array.from({ length: 6 }, (_, i) => mas(hoy, f + i)) }
  else if ((m = q.match(new RegExp(`\\b(?:en|in|em|dentro de) ${N} (?:dias?|days?)`)))) r.dias = [mas(hoy, num(m[1]))]
  else {
    const mes = MES.findIndex((xs) => xs.some((x) => new RegExp(`\\b${x}\\b`).test(q)))
    if (mes >= 0 && (m = q.match(new RegExp(`(\\d{1,2})(?:st|nd|rd|th)? (?:de |of )?(?:${MES[mes].join('|')})\\b`)) || q.match(new RegExp(`(?:${MES[mes].join('|')}) (\\d{1,2})`)))) {
      const f = (a) => `${a}-${String(mes + 1).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`, a = Number(hoy.slice(0, 4))
      if (Number(m[1]) >= 1 && Number(m[1]) <= 31) r.dias = [f(a) >= hoy ? f(a) : f(a + 1)]
      q = q.replace(m[0], ' ~ ') // «January 16, bride» no son 16 novias
    } else if ((m = q.match(/\b(\d{1,2})\/(\d{1,2})\b/)) && Number(m[2]) >= 1 && Number(m[2]) <= 12) { const f = (a) => `${a}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`, a = Number(hoy.slice(0, 4)); r.dias = [f(a) >= hoy ? f(a) : f(a + 1)] }
    else { const d = DIA.findIndex((xs) => xs.some((x) => new RegExp(`\\b${x}s?\\b`).test(q))); if (d >= 0) r.dias = [mas(hoy, (d - semana(hoy) + 7) % 7 || (/proxim|next|que viene/.test(q) ? 7 : 0))] }
  }
  if (r.dias[0] && Number.isNaN(Date.parse(r.dias[0]))) r.dias = []
  if (/\bahora\b|\bya\b|urgente|cuanto antes|lo (mas )?(pronto|antes)|mas pronto|\bnow\b|\basap\b|right away|soonest|\bagora\b|o quanto antes|mais cedo|mais rapido/.test(q)) r.pronto = true

  for (const [k, re] of SERVICIOS) if (re.test(q)) r.servicios.push(k)
  if (r.servicios.includes('unas_acrilicas') || r.servicios.includes('diseno_unas')) if (!/manicur/.test(q)) r.servicios = r.servicios.filter((k) => k !== 'manicura')
  if (!r.servicios.length) r.duda = DUDAS.find(([, re]) => re.test(q))?.[0] ?? ''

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
    r.evento = {
      tipo, grupos: grupos.length ? grupos.map((g) => ({ ...g, servicios: r.servicios.length ? r.servicios.slice(0, 6) : base.find((b) => b[0] === g.rol)?.[2] ?? base[0][2] }))
        : base.map(([rol, cantidad, servicios]) => ({ rol, cantidad, servicios: r.servicios.length ? r.servicios.slice(0, 6) : servicios })),
    }
  }
  return r
}

export const vacio = (r) => !r.servicios.length && !r.duda && !r.evento && !r.sorpresa && !r.oferta

// Rango de horas del pedido
const FRANJA = { manana: ['05:00', '12:00'], mediodia: ['11:00', '14:00'], tarde: ['12:00', '18:30'], noche: ['18:00', '23:30'] }
export function horasDe(r) { const f = FRANJA[r.franja] ?? ['00:00', '23:59']; return r.hora || r.desde || r.hasta ? [r.desde || '00:00', r.hasta || '23:59'] : f }

// La mejor hora libre dentro de lo pedido. cerca: no hay a esa hora exacta y se propone la más próxima
const min = (x) => Number(x.slice(0, 2)) * 60 + Number(x.slice(3))
export function mejorHora(libres, r) {
  if (!libres.length) return null
  if (r.hora) { const x = [...libres].sort((a, b) => Math.abs(min(a) - min(r.hora)) - Math.abs(min(b) - min(r.hora)))[0]; const d = Math.abs(min(x) - min(r.hora)); return d <= 120 ? { hora: x, cerca: d > 0 } : null }
  const [a, b] = horasDe(r), dentro = libres.filter((x) => x >= a && x < b)
  return dentro.length ? { hora: dentro[0], cerca: false } : null
}
