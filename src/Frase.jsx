// «Dilo en una frase»: la clienta escribe o dicta lo que quiere y ve al momento quién puede, a qué hora y por cuánto.
// La frase se entiende dentro del teléfono (entender.js): no se envía ni se guarda.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { entender, vacio, horasDe, mejorHora } from './entender.js'
import { detallesDe, preguntasDe, sabidoDe, textoDetalles } from './detalles.js'
import { medirVoz, puedeMedir } from './finDeVoz.js'
import { enPanama } from './zonas.js'
import { buscarNegocios, porCercania, sinTildes } from './buscar.js'
import { servicioNombre } from './i18n.js'
import { dinero, fechaHora, hora12, hoyPanamaISO, instantePanama, partesDia, cuandoCorto } from './util.js'
import { FotoPerfil } from './Fotos.jsx'
import { BotonReservar, GuiaReservar, Previa, useReservar } from './TarjetaNegocio.jsx'
import { Filtrar } from './Filtrar.jsx'
import Mapa from './Mapa.jsx'
import { CabezaMarca } from './Cabeza.jsx'
import { textoEventos } from './eventosTexto.js'
import { mover, vibrar, Esqueleto } from './movimiento.jsx'
import './frase.css'

const T = {
  es: {
    boton: 'Dilo en una frase', boton_sub: 'Escribe o habla: te mostramos quién puede', titulo: '¿Qué quieres hoy?', toca: 'Toca y dilo', dilo: 'Dilo', ph: 'Ej.: manicure mañana a las 2 de la tarde', buscar: 'Buscar', hablar: 'Hablar', oyendo: 'Te escucho…', procesa: 'Un momento…', parar: 'Parar',
    sin_voz: 'No pudimos oírte. Toca y dilo otra vez, o escríbelo.', voz_nota: 'Tu navegador pasa la voz a texto. No guardamos audio ni frase.',
    micro_t: 'Activa tu micrófono', micro_x: 'Para usar Dilo, toca el botón y elige «Permitir» cuando te lo pregunte.', micro_btn: 'Activar micrófono', micro_no: 'Tu micrófono está bloqueado. Actívalo en los permisos del navegador y toca el botón.', micro_otra: 'Ya lo activé', a_escribir: 'Prefiero escribir', a_hablar: 'Prefiero hablar', o: 'o',
    sorpresa: 'Sorpréndeme', oferta: 'Mejor oferta', pronto: 'Lo más pronto', prueba: 'Prueba con una de estas',
    ej: ['Quiero que vengan a mi casa a hacerme las uñas mañana', 'Blower y maquillaje el sábado por menos de $60', 'Tengo una boda y necesito maquillaje para 4 damas'],
    lugar_q: '¿Dónde?', dia_q: '¿Qué día?', cuando_q: '¿Cuándo?', hora_q: '¿A qué hora?', salon_c: 'Salón', otro_dia: 'Otro día', finde: 'Fin de semana', ya: 'Ver opciones', cambiar: 'Cambiar', todos_serv: 'Todos los servicios', ademas: 'Además', parecido: '¿Cuál se parece más a lo que buscas?', otro_serv: 'Otro', elige_serv: 'Elige un servicio',
    entendi: 'Entendí', cual: '¿Qué te gustaría hacerte?', 
    salon: 'En salón', domicilio: 'A domicilio', cualquiera: 'Salón o a domicilio', hasta: 'hasta {x}', nadie: 'No encontramos una hora libre con todo eso.', nadie_pres: 'Nadie lo ofrece por ese precio. Desde {x}.', quitar_pres: 'Ver sin límite de precio', quitar_hora: 'Ver a cualquier hora', quitar_lugar: 'Ver también {x}', lejos: 'Por ahora puedes reservar hasta 28 días antes. Para esa fecha pide una cotización.',
    n1: 'Encontramos 1 opción', nn: 'Encontramos {n} opciones', otra: 'Otra sorpresa', sorp_t: 'Tu sorpresa', sin_oferta: 'No hay una promoción para eso ahora. Estas son las opciones, de menor a mayor precio:', ev_t: 'Esto es para varias personas', ev_txt: 'Recibe cotizaciones de varios salones y profesionales, y elige la que prefieras.', ev_btn: 'Pedir cotizaciones', hoy: 'Hoy', manana: 'Mañana', nuevo: 'Nuevo', ejemplo: 'Ejemplo', antes: 'antes', todos: 'Ver más opciones', 
    franja: { manana: 'en la mañana', mediodia: 'al mediodía', tarde: 'en la tarde', noche: 'en la noche' }, desde_h: 'desde las {x}', hasta_h: 'antes de las {x}', alas: '{x}', habla: 'Habla {x}', idioma: { es: 'español', en: 'inglés', pt: 'portugués' },
  },
  en: {
    boton: 'Say it in one sentence', boton_sub: 'Type or speak: we show you who can do it', titulo: 'What would you like today?', toca: 'Tap and ask', dilo: 'Ask', ph: 'E.g. manicure tomorrow at 2 in the afternoon', buscar: 'Search', hablar: 'Speak', oyendo: 'Listening…', procesa: 'One moment…', parar: 'Stop',
    sin_voz: 'We could not hear you. Tap and try again, or type it.', voz_nota: 'Your browser turns voice into text. We store no audio or text.',
    micro_t: 'Turn on your microphone', micro_x: 'To use this, tap the button and choose “Allow” when asked.', micro_btn: 'Turn on microphone', micro_no: 'Your microphone is blocked. Turn it on in your browser permissions and tap the button.', micro_otra: 'I turned it on', a_escribir: 'I prefer to type', a_hablar: 'I prefer to speak', o: 'or',
    sorpresa: 'Surprise me', oferta: 'Best deal', pronto: 'As soon as possible', prueba: 'Try one of these',
    ej: ['I want my nails done at home tomorrow', 'Blowout and makeup on Saturday under $60', 'I have a wedding and need makeup for 4 bridesmaids'],
    lugar_q: 'Where?', dia_q: 'Which day?', cuando_q: 'When?', hora_q: 'What time?', salon_c: 'Salon', otro_dia: 'Another day', finde: 'Weekend', ya: 'See options', cambiar: 'Change', todos_serv: 'All services', ademas: 'Also', parecido: 'Which is closest to what you want?', otro_serv: 'Other', elige_serv: 'Choose a service',
    entendi: 'Got it', cual: 'What would you like to have done?', 
    salon: 'At a salon', domicilio: 'At home', cualquiera: 'Salon or at home', hasta: 'up to {x}', nadie: 'We found no open time with all of that.', nadie_pres: 'No one offers it at that price. From {x}.', quitar_pres: 'See without a price limit', quitar_hora: 'See any time', quitar_lugar: 'Also see {x}', lejos: 'You can book up to 28 days ahead for now. For that date, request a quote.',
    n1: 'We found 1 option', nn: 'We found {n} options', otra: 'Another surprise', sorp_t: 'Your surprise', sin_oferta: 'There is no promotion for that right now. Here are the options, lowest price first:', ev_t: 'This is for several people', ev_txt: 'Get quotes from several salons and professionals and pick the one you prefer.', ev_btn: 'Request quotes', hoy: 'Today', manana: 'Tomorrow', nuevo: 'New', ejemplo: 'Sample', antes: 'was', todos: 'See more options', 
    franja: { manana: 'in the morning', mediodia: 'around noon', tarde: 'in the afternoon', noche: 'in the evening' }, desde_h: 'from {x}', hasta_h: 'before {x}', alas: '{x}', habla: 'Speaks {x}', idioma: { es: 'Spanish', en: 'English', pt: 'Portuguese' },
  },
  pt: {
    boton: 'Diga em uma frase', boton_sub: 'Escreva ou fale: mostramos quem pode', titulo: 'O que você quer hoje?', toca: 'Toque e diga', dilo: 'Diga', ph: 'Ex.: manicure amanhã às 2 da tarde', buscar: 'Buscar', hablar: 'Falar', oyendo: 'Estou ouvindo…', procesa: 'Um momento…', parar: 'Parar',
    sin_voz: 'Não conseguimos ouvir você. Toque e diga de novo, ou escreva.', voz_nota: 'O navegador passa a voz a texto. Não guardamos áudio nem frase.',
    micro_t: 'Ative seu microfone', micro_x: 'Para usar o Diga, toque no botão e escolha «Permitir» quando perguntar.', micro_btn: 'Ativar microfone', micro_no: 'Seu microfone está bloqueado. Ative nas permissões do navegador e toque no botão.', micro_otra: 'Já ativei', a_escribir: 'Prefiro escrever', a_hablar: 'Prefiro falar', o: 'ou',
    sorpresa: 'Me surpreenda', oferta: 'Melhor oferta', pronto: 'O mais rápido', prueba: 'Experimente uma destas',
    ej: ['Quero fazer as unhas em casa amanhã', 'Escova e maquiagem no sábado até $60', 'Tenho um casamento e preciso de maquiagem para 4 madrinhas'],
    lugar_q: 'Onde?', dia_q: 'Que dia?', cuando_q: 'Quando?', hora_q: 'Que horário?', salon_c: 'Salão', otro_dia: 'Outro dia', finde: 'Fim de semana', ya: 'Ver opções', cambiar: 'Alterar', todos_serv: 'Todos os serviços', ademas: 'Além disso', parecido: 'Qual se parece mais com o que você procura?', otro_serv: 'Outro', elige_serv: 'Escolha um serviço',
    entendi: 'Entendi', cual: 'O que você gostaria de fazer?', 
    salon: 'No salão', domicilio: 'Em casa', cualquiera: 'Salão ou em casa', hasta: 'até {x}', nadie: 'Não encontramos horário livre com tudo isso.', nadie_pres: 'Ninguém oferece por esse preço. A partir de {x}.', quitar_pres: 'Ver sem limite de preço', quitar_hora: 'Ver em qualquer horário', quitar_lugar: 'Ver também {x}', lejos: 'Por enquanto você pode reservar com até 28 dias. Para essa data, peça um orçamento.',
    n1: 'Encontramos 1 opção', nn: 'Encontramos {n} opções', otra: 'Outra surpresa', sorp_t: 'Sua surpresa', sin_oferta: 'Não há promoção para isso agora. Estas são as opções, do menor ao maior preço:', ev_t: 'Isto é para várias pessoas', ev_txt: 'Receba orçamentos de vários salões e profissionais e escolha o que preferir.', ev_btn: 'Pedir orçamentos', hoy: 'Hoje', manana: 'Amanhã', nuevo: 'Novo', ejemplo: 'Exemplo', antes: 'antes', todos: 'Ver mais opções', 
    franja: { manana: 'de manhã', mediodia: 'ao meio-dia', tarde: 'à tarde', noche: 'à noite' }, desde_h: 'a partir das {x}', hasta_h: 'antes das {x}', alas: '{x}', habla: 'Fala {x}', idioma: { es: 'espanhol', en: 'inglês', pt: 'português' },
  },
}
const textos = (lang) => (k, v = {}) => { const x = T[lang]?.[k] ?? T.es[k]; return typeof x === 'string' ? Object.entries(v).reduce((s, [a, b]) => s.replace(`{${a}}`, b), x) : x }

const mayuscula = (x) => x[0].toUpperCase() + x.slice(1)
// En inglés los días de la semana llevan mayúscula
const enMinuscula = (x, lang) => (lang === 'en' && /^(Sun|Mon|Tue|Wed|Thu|Fri|Sat)/.test(x) ? x : x[0].toLowerCase() + x.slice(1))

const ICO = {
  frase: 'M4 5.5h16a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5h-8L7 21v-3.5H4A1.5 1.5 0 0 1 2.5 16V7A1.5 1.5 0 0 1 4 5.5zM12 8.2l1 2.3 2.3 1-2.3 1-1 2.3-1-2.3-2.3-1 2.3-1z',
  micro: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M9 21h6', lupa: 'M4 11a7 7 0 1 0 14 0a7 7 0 1 0-14 0M20 20l-3.5-3.5', sube: 'M12 19V5M6 11l6-6 6 6', atras: 'M15 6l-6 6 6 6', flecha: 'M9 6l6 6-6 6',
  sorpresa: 'M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7c-2-4-6-3.5-5.5-1.2C6.9 7 9 7 12 7c3 0 5.1 0 5.5-1.2C18 3.5 14 3 12 7', oferta: 'M20 12l-8 8-9-9V3h8zM7 7h.01', pronto: 'M13 2.5L5 13.5h6l-1 8 8-11h-6z', evento: 'M12 3l2.5 5 5.5.8-4 3.9 1 5.5-5-2.6-5 2.6 1-5.5-4-3.9 5.5-.8z',
}
const I = ({ n, s = 20 }) => <svg viewBox="0 0 24 24" width={s} height={s} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICO[n]} /></svg>

const SORPRESAS = ['manicura', 'pedicura', 'masaje', 'limpieza_facial', 'secado', 'peinado', 'exfoliacion']
// Si dijo algo que no quedó claro («arreglarme el pelo»), la sorpresa sale de ahí. Primero los servicios que todavía no le salieron
const sorpresas = (r, vistas) => {
  const todas = r.sugiere.length ? r.sugiere : SORPRESAS, nuevas = todas.filter((k) => !vistas.some((v) => v.endsWith(`-${k}`)))
  return [...(nuevas.length ? nuevas : todas)].sort(() => Math.random() - 0.5).slice(0, 4)
}
// Las promociones de servicios distintos se turnan: si no, el descuento más alto llena toda la lista con el mismo servicio
const turnar = (xs) => { const n = {}; return xs.map((c) => { const k = c.servicios.join(); n[k] = (n[k] ?? -1) + 1; return [n[k], c] }).sort((a, b) => a[0] - b[0]).map(([, c]) => c) }
// Lo que este navegador recuerda: si prefiere escribir y si ya aceptó el micrófono (Safari lo vuelve a preguntar en cada visita)
const recuerda = (k) => { try { return localStorage.getItem(k) === '1' } catch { return false } }
const anota = (k, si) => { try { if (si) localStorage.setItem(k, '1'); else localStorage.removeItem(k) } catch { /* sin espacio propio */ } }
const Voz = typeof window !== 'undefined' ? window.SpeechRecognition ?? window.webkitSpeechRecognition : null
// Mientras la frase sigue abierta, el navegador puede tardar más de 1 segundo en entregar la palabra siguiente: no bajar de 2 segundos
const SILENCIO = 2000
// El navegador ya notó la pausa y dio la frase por terminada: hace falta esperar menos
const TRAS_FRASE = 1500
// Ya terminó de hablar: lo más que se espera por las últimas palabras
const ULTIMAS = 1000
// Silencio que cuenta como final: corto si ya dijo qué quiere y cuándo; si falta algo, puede estar pensando
const pausaFinal = (frase) => { const r = entender(frase, { hoy: hoyPanamaISO() }); return r.servicios.length && (r.dias.length || r.hora || r.franja || r.pronto) ? 1000 : 1600 }
// En Android todo llega marcado como terminado, con confianza 0: eso no cuenta como frase terminada
const terminada = (x) => !!x?.isFinal && x[0].confidence > 0
// Junta los trozos que entrega el navegador. En Android cada trozo repite lo anterior: ahí el nuevo reemplaza al viejo
export const unirDicho = (trozos) => trozos.map((x) => x.trim()).filter(Boolean).reduce((a, x) => (x.toLowerCase().startsWith(a.toLowerCase()) ? x : `${a} ${x}`), '').trim()
// Cómo se ordenan las opciones. Sin pedir nada, por cercanía; el precio es lo que se paga, con la promoción ya aplicada
const POR = {
  disponibilidad: (a, b) => b.puntaje - a.puntaje,
  estrellas: (a, b) => (b.prom ?? 0) - (a.prom ?? 0) || porCercania(a, b),
  precio: (a, b) => (a.total - (a.rebaja ?? 0)) - (b.total - (b.rebaja ?? 0)) || porCercania(a, b),
  distancia: porCercania,
}
// Por cercanía se ordenan los salones; a domicilio no hay distancia que comparar. Si salen los dos, se turnan para que ninguno tape al otro
const ordenar = (lista, orden) => {
  const todas = [...lista].sort(POR[orden])
  if (orden !== 'distancia') return todas
  const salon = todas.filter((c) => c.modalidad === 'salon'), casa = todas.filter((c) => c.modalidad !== 'salon')
  return Array.from({ length: Math.max(salon.length, casa.length) }, (_, i) => [salon[i], casa[i]]).flat().filter(Boolean)
}
// Lo que dice la barra de filtro: el orden que de verdad tiene la lista. Vacío si manda otra cosa (la hora o el mayor descuento)
const ordenPuesto = (r) => (r.elegido ? r.orden : r.pronto ? '' : r.oferta ? (r.servicios.length ? 'precio' : '') : r.orden || 'distancia')
const descuentoAprox = (p, total) => (p.descuento_tipo === 'porcentaje' ? total * p.valor / 100 : p.descuento_tipo === 'monto' ? Math.min(p.valor, total) : p.descuento_tipo === 'precio_fijo' ? Math.max(0, total - p.valor) : 0)

// Opciones reales: precio de lista, hora libre según la agenda del negocio y, si se pidió, la promoción validada por el servidor
async function buscarOpciones({ api, datos, ubic, lang, r, horasLibres, evitar, mias }) {
  const hoy = hoyPanamaISO(), tope = hoyPanamaISO(27)
  const dias = (r.dias.length ? r.dias : Array.from({ length: r.sorpresa ? 3 : 8 }, (_, i) => hoyPanamaISO(i))).filter((d) => d >= hoy && d <= tope)
  if (!dias.length) return { lejos: true, lista: [] }
  let promos = []
  if (r.oferta) { const { data } = await api.from('promociones').select('*'); promos = (data ?? []).filter((p) => p.tipo !== 'tarjeta_regalo' && p.activa && p.publica) }
  const conjuntos = r.servicios.length ? [r.servicios] : r.oferta ? [...new Set(promos.filter((p) => p.salon_id).flatMap((p) => p.servicios))].map((k) => [k]) : sorpresas(r, evitar).map((k) => [k])
  const cand = []
  for (const servicios of conjuntos) for (const modalidad of r.modalidad ? [r.modalidad] : ['salon', 'domicilio']) {
    for (const x of buscarNegocios({ datos, modalidad, servicio: servicios, ubic, orden: r.orden || 'disponibilidad', habla: r.habla, lang }).completos) {
      const filas = servicios.map((k) => datos.precios.find((p) => p.salon_id === x.salon.id && p.servicio_clave === k))
      cand.push({ ...x, servicios, modalidad, total: filas.reduce((n, p) => n + p.precio_centavos, 0), minutos: filas.reduce((n, p) => n + p.duracion_min, 0) })
    }
  }
  const minimo = cand.length ? Math.min(...cand.map((c) => c.total)) : null
  let quedan = r.presupuesto ? cand.filter((c) => c.total <= r.presupuesto) : cand
  if (cand.length && !quedan.length) return { lista: [], minimo }
  const promoDe = (c) => promos.filter((p) => (!p.salon_id || p.salon_id === c.salon.id) && (!p.servicios.length || p.servicios.some((k) => c.servicios.includes(k))) && (!p.solo_domicilio || c.modalidad === 'domicilio') && c.total >= (p.minimo_centavos ?? 0))
    .sort((a, b) => descuentoAprox(b, c.total) - descuentoAprox(a, c.total))
  // «Mejor oferta» con el servicio ya dicho: entran todas y manda lo que se paga al final, con la promoción aplicada o sin ella
  const final = (c) => c.total - (c.rebaja ?? 0), porPrecio = r.oferta && r.servicios.length > 0
  if (porPrecio) quedan = quedan.map((c) => ({ ...c, promos: promoDe(c) })).sort((a, b) => (a.total - (a.promos[0] ? descuentoAprox(a.promos[0], a.total) : 0)) - (b.total - (b.promos[0] ? descuentoAprox(b.promos[0], b.total) : 0)))
  else if (r.oferta) quedan = turnar(quedan.map((c) => ({ ...c, promos: promoDe(c) })).filter((c) => c.promos.length).sort((a, b) => descuentoAprox(b.promos[0], b.total) / b.total - descuentoAprox(a.promos[0], a.total) / a.total))
  else if (r.sorpresa) quedan = quedan.filter((c) => !evitar.includes(`${c.salon.id}-${c.servicios}`)).sort((a, b) => (b.prom ?? 4) - (a.prom ?? 4) + (Math.random() - 0.5))
  else quedan = ordenar(quedan, r.orden || 'distancia')
  const [da, ha] = horasDe(r)
  const lista = await Promise.all(quedan.slice(0, r.sorpresa ? 5 : r.pronto ? 16 : 8).map(async (c) => {
    // Primero los días en que la promoción vale; si no hay ninguno, el precio de lista
    for (const intentos of porPrecio ? [c.promos, [null]] : [c.promos ?? [null]]) {
    let consultas = 0
    if (intentos.length) for (const dia of dias) {
      if (!mejorHora(horasLibres(c.salon, c.minutos, dia, mias, false), r)) continue
      if (++consultas > 3) break
      const { data, error } = await api.rpc('horas_tomadas', { p_salon: c.salon.id, p_dia: dia, p_servicios: c.servicios, ...(c.modalidad === 'domicilio' && !ubic.aprox && enPanama(ubic) && { p_lat: ubic.lat, p_lng: ubic.lng }) })
      if (error) return null
      let libres = horasLibres(c.salon, c.minutos, dia, [...(data ?? []), ...mias], false)
      for (const promo of intentos) {
        const dentro = promo?.hora_desde ? libres.filter((h) => h >= promo.hora_desde.slice(0, 5) && h < promo.hora_hasta.slice(0, 5)) : libres
        const m = mejorHora(dentro, r); if (!m) continue
        if (!promo) return { ...c, dia, ...m }
        const v = await api.rpc('validar_codigo', { p_codigo: promo.codigo, p_salon: c.salon.id, p_servicios: c.servicios, p_inicio: instantePanama(dia, m.hora).toISOString(), p_modalidad: c.modalidad })
        if (v.data?.valido && v.data.descuento_centavos > 0) return { ...c, dia, ...m, promo: v.data, rebaja: v.data.descuento_centavos, relampago: promo.tipo === 'oferta_relampago' }
      }
    }
    }
    return null
  }))
  let buenas = lista.filter(Boolean)
  if (r.elegido) buenas = ordenar(buenas, r.orden)
  else if (porPrecio) buenas.sort((a, b) => final(a) - final(b) || Number(a.cerca) - Number(b.cerca))
  else if (r.oferta) buenas = turnar(buenas.sort((a, b) => b.rebaja / b.total - a.rebaja / a.total))
  else if (r.pronto) buenas.sort((a, b) => `${a.dia}${a.hora}`.localeCompare(`${b.dia}${b.hora}`))
  else if (!r.orden && (r.dias.length || r.hora)) buenas.sort((a, b) => Number(a.cerca) - Number(b.cerca))
  return { lista: buenas.slice(0, r.sorpresa ? 1 : 5), minimo, rango: [da, ha] }
}

export default function Frase({ t, lang, api, datos, ubic, horasLibres, memoria, onMemoria, dictar, abrirMicro, onOyendo, onInicio, onEvento, onAbrir, onMapa, misCitas = [], onVerCita }) {
  const f = textos(lang), e = useMemo(() => textoEventos(lang), [lang])
  const [texto, setTexto] = useState(memoria?.texto ?? '')
  const [r, setR] = useState(memoria?.r ?? null) // lo entendido
  const [res, setRes] = useState(memoria?.res ?? null) // null: buscando
  const [oyendo, setOyendo] = useState(false)
  const [procesa, setProcesa] = useState(false) // ya terminó de hablar: se esperan las últimas palabras antes de buscar
  const [buscado, setBuscado] = useState(memoria?.texto ?? '') // lo último que se buscó: la flecha aparece solo si el texto cambió
  const [falla, setFalla] = useState('')
  const [escribiendo, setEscribiendo] = useState(() => !Voz || recuerda('fh_dilo_escribe'))
  const [permiso, setPermiso] = useState('') // '' mientras no se sabe; 'pide' si falta aceptarlo; 'no' si está bloqueado; 'si'
  const [sel, setSel] = useState(memoria?.sel ?? null) // la opción abierta en la lista y marcada en el mapa
  const [arriba, setArriba] = useState(memoria?.arriba ?? null) // la última que tocó: va en el primer lugar, junto al mapa
  const [tocado, tocar] = useReservar()
  const voz = useRef(null), caja = useRef(null), vistas = useRef([]), turno = useRef(0)
  useEffect(() => { onMemoria({ texto, r, res, sel, arriba }) }, [texto, r, res, sel, arriba]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => voz.current?.abort?.(), [])

  // Lo que falta saber. No pregunta el lugar si solo se ofrece en uno, ni nada si es para una fecha que todavía no se puede reservar
  const lugaresDe = useCallback((p) => ['salon', 'domicilio'].filter((m) => buscarNegocios({ datos, modalidad: m, servicio: p.servicios, ubic }).completos.length), [datos, ubic])
  const falta = useCallback((p) => (!p || (p.servicios.length && p.dias.length && p.dias.every((d) => d > hoyPanamaISO(27))) ? [] : preguntasDe(p, { lugares: lugaresDe(p) })), [lugaresDe])
  // `quieto`: solo cambió el orden o el idioma; la lista y el mapa siguen a la vista hasta tener la nueva
  const limpiar = () => { setSel(null); setArriba(null) }
  const buscar = useCallback(async (p, quieto = false) => {
    const mio = ++turno.current
    // Lo que dijo en la frase queda aparte: la pantalla pregunta solo lo demás. Al mostrar opciones ya no se pregunta otra vez
    p = { ...p, editar: false, sabido: p.sabido ?? sabidoDe(p, lugaresDe(p)) }
    const pregunta = !p.evento && falta(p).length > 0
    setR({ ...p, listo: !pregunta }); if (!quieto) { setRes(null); limpiar() }
    if (p.evento || pregunta) { setRes({ lista: [] }); return }
    let x = await buscarOpciones({ api, datos, ubic, lang, r: p, horasLibres, evitar: vistas.current, mias: misCitas }).catch(() => ({ lista: [] }))
    if (p.oferta && p.servicios.length && x.lista.length && !x.lista.some((c) => c.rebaja)) x = { ...x, sinOferta: true }
    if (p.sorpresa && !x.lista.length && vistas.current.length) { vistas.current = []; x = await buscarOpciones({ api, datos, ubic, lang, r: p, horasLibres, evitar: [], mias: misCitas }).catch(() => ({ lista: [] })) }
    if (mio !== turno.current) return
    if (p.sorpresa) x.lista.forEach((c) => vistas.current.push(`${c.salon.id}-${c.servicios}`))
    mover(quieto ? 'orden' : 'fundido', () => { limpiar(); setRes(x) }, quieto ? { clave: 'orden' } : {})
  }, [api, datos, ubic, lang, horasLibres, misCitas, falta, lugaresDe])
  // Las opciones rápidas se suman a lo que ya pidió: «Sorpréndeme» después de «un corte» busca un corte
  const lanzar = (frase, extra = null) => {
    voz.current?.abort(); vibrar(); setFalla(''); caja.current?.blur()
    if (!frase.trim() && !extra) return
    const nueva = entender(frase, { hoy: hoyPanamaISO() }), igual = r && frase === buscado
    let p = extra && igual ? r : nueva
    // Contestó hablando o escribiendo lo que se le preguntó («mañana en la tarde», «me da igual»): se suma al pedido abierto
    const pedia = !extra && r && !igual ? falta(r) : []
    if (pedia.length && !nueva.evento && (r.servicios.length ? vacio(nueva) : nueva.servicios.length)) {
      const dicho = Object.fromEntries(Object.entries(nueva).filter(([k, v]) => !['servicios', 'sugiere', 'detalles', 'evento'].includes(k) && (Array.isArray(v) ? v.length : v)))
      const servicios = nueva.servicios.length ? nueva.servicios : r.servicios, detalles = { ...r.detalles, ...detallesDe(sinTildes(frase), servicios) }
      const daIgual = !nueva.servicios.length && /\b(igual|lo mismo|cualquier\w*|no preference|any|anytime|whatever|tanto faz|qualquer)\b/.test(sinTildes(frase))
      if (nueva.servicios.length || daIgual || Object.keys(dicho).length || Object.keys(detalles).length > Object.keys(r.detalles).length) p = { ...r, ...dicho, servicios, sugiere: [], detalles, listo: daIgual }
    }
    setTexto(frase); setBuscado(frase); buscar({ ...p, ...extra })
  }
  // «Cambiar»: las mismas preguntas en una pantalla, con todo lo que ya pidió marcado
  const editar = () => { vibrar(5); mover('fundido', () => setR({ ...r, editar: true, listo: false, antes: r.servicios }), { scroll: 0 }) }
  const cambiar = (c) => { vibrar(5); buscar({ ...r, ...c }) }
  // Búsquedas rápidas desde los resultados: se suman a lo pedido. Al volver a un orden normal, regresa el horario que había dicho
  const sinRapida = { sorpresa: false, oferta: false, pronto: false, ...(r?.pronto ? r.horario : {}) }
  const rapida = (k) => { const { dias, hora, franja, desde, hasta } = { ...r, ...sinRapida }; filtrar({ ...sinRapida, [k]: true, elegido: false, ...(k === 'pronto' ? { horario: { dias, hora, franja, desde, hasta }, dias: [], hora: '', franja: '', desde: '', hasta: '' } : {}) }) }
  const filtrar = (c) => { vibrar(5); buscar({ ...r, ...c }, true) }
  const idDe = (c) => `${c.salon.id}-${c.servicios}`
  const primera = res?.lista?.find((c) => idDe(c) === arriba), abierta = res?.lista?.find((c) => idDe(c) === sel)
  const lista = primera ? [primera, ...res.lista.filter((c) => c !== primera)] : res?.lista ?? []
  // Tocar un salón, en la lista o en el mapa, lo sube al primer lugar y lo amplía con sus fotos, junto al mapa; tocarlo otra vez lo cierra
  const cajaMapa = useRef(null)
  const alMapa = () => (cajaMapa.current ? Math.max(0, cajaMapa.current.getBoundingClientRect().top + scrollY - 70) : null)
  const abrir = (c, delMapa) => {
    if (!c || (delMapa && idDe(c) === sel)) return
    vibrar()
    if (idDe(c) === sel) mover('orden', () => setSel(null), { clave: 'orden' })
    else mover('orden', () => { setSel(idDe(c)); setArriba(idDe(c)) }, { clave: 'orden', scroll: alMapa() })
  }
  // Un pin por negocio, aunque salga con dos servicios
  const pines = useMemo(() => [...new Map((res?.lista ?? []).filter((c) => c.modalidad === 'salon').map((c) => [c.salon.id, { salon: c.salon, precioDesde: c.total - (c.rebaja ?? 0) }])).values()], [res])

  // El navegador corta en la primera pausa. Aquí se sigue escuchando hasta 2 segundos sin recibir nada, o 1,5 si ya dio la frase por terminada (8 para empezar a hablar).
  // En computadora el volumen del micrófono avisa antes que la persona calló: se cierra el micrófono y se busca con las últimas palabras
  // `solo`: se abrió al entrar, sin tocar el botón grande. Si el navegador no lo permite, queda «Toca y dilo» sin mostrar un error
  function hablar(solo = false) {
    if (oyendo) { voz.current?.callar(); return }
    let previo = '', dicho = '', fin = false, callo = false, reloj, soltar, arranques = 0
    const cerrar = () => { if (fin) return; fin = true; clearTimeout(reloj); soltar?.(); voz.current = null; setOyendo(false); setProcesa(false) }
    const terminar = () => { if (fin) return; cerrar(); try { v.abort() } catch { /* ya cerró */ } if (dicho) lanzar(dicho) }
    const espera = (ms) => { clearTimeout(reloj); reloj = setTimeout(() => { if (!fin && !dicho && !solo) setFalla(f('sin_voz')); terminar() }, ms) }
    const callar = () => { if (fin) return; if (callo || !dicho) { terminar(); return } callo = true; setProcesa(true); espera(ULTIMAS); try { v.stop() } catch { terminar() } }
    let v
    const escuchar = () => {
      v = new Voz()
      v.lang = { es: 'es-PA', en: 'en-US', pt: 'pt-BR' }[lang] ?? 'es-PA'; v.interimResults = true; v.continuous = true; v.maxAlternatives = 1
      v.onresult = (ev) => { if (fin) return; dicho = [previo, unirDicho([...ev.results].map((x) => x[0].transcript))].filter(Boolean).join(' ').slice(0, 200); setTexto(dicho); if (!callo) espera(terminada(ev.results[ev.results.length - 1]) ? TRAS_FRASE : SILENCIO) }
      v.onstart = () => { if (fin) return; anota('fh_micro', true); setPermiso('si'); if (!dicho) espera(8000) } // el tiempo corre desde que aceptó el permiso
      v.onerror = (ev) => { if (!fin && !solo && ev.error === 'not-allowed') { cerrar(); anota('fh_micro', false); setPermiso('no'); if (r) setFalla(f('micro_no')); return } if (fin || ev.error === 'aborted' || ev.error === 'no-speech') return; cerrar(); if (dicho) lanzar(dicho); else if (!solo) setFalla(f('sin_voz')) }
      v.onend = () => { if (fin) return; previo = dicho; if (callo || ++arranques > 8) terminar(); else try { escuchar() } catch { terminar() } } // cerró solo: sigue oyendo sin perder lo dicho
      v.onaudiostart = () => { if (!fin && !soltar && puedeMedir()) soltar = medirVoz(() => pausaFinal(dicho), () => { if (dicho && !callo) callar() }) }
      v.start()
    }
    voz.current = { callar, abort: () => { cerrar(); try { v.abort() } catch { /* ya cerró */ } } }
    setFalla(''); setTexto(''); setOyendo(true); vibrar(); espera(permiso === 'pide' || permiso === 'no' ? 60000 : 8000)
    try { escuchar() } catch { cerrar(); if (!solo) setFalla(f('sin_voz')) }
  }

  // El botón «Dilo» de la barra maneja el mismo micrófono; sin micrófono en el navegador, lleva a escribir
  // Con opciones a la vista es un pedido nuevo: vuelve a la primera pantalla y escucha ahí, con el micrófono grande
  const deNuevo = () => { mover('fundido', () => { setR(null); setRes(null); setSel(null); setArriba(null); setTexto(''); setBuscado(''); setFalla('') }, { scroll: 0 }); if (!escribiendo && permiso !== 'pide' && permiso !== 'no') hablar() }
  useEffect(() => { dictar.current = () => { if (hayOpciones) { deNuevo(); return } if (!Voz) { caja.current?.focus(); return } if (!oyendo) scrollTo({ top: 0, behavior: 'smooth' }); hablar() } })
  // Al entrar por «Dilo» empieza a escuchar, pero solo si ya dio el permiso; si falta, primero se le explica
  useEffect(() => {
    let vivo = true, estado
    const abre = abrirMicro.current; abrirMicro.current = false
    const ver = () => { if (vivo) setPermiso(estado.state === 'denied' ? 'no' : estado.state === 'granted' || recuerda('fh_micro') ? 'si' : 'pide') }
    const seguir = () => { if (vivo && abre && Voz && !memoria && !escribiendo && (!estado || estado.state === 'granted' || (estado.state === 'prompt' && recuerda('fh_micro')))) hablar(true) }
    Promise.resolve().then(() => navigator.permissions.query({ name: 'microphone' })).then((x) => { estado = x; ver(); x.onchange = ver }).catch(() => {}).then(seguir)
    return () => { vivo = false; if (estado) estado.onchange = null }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const aEscribir = (si) => { vibrar(5); setFalla(''); anota('fh_dilo_escribe', si); mover('fundido', () => setEscribiendo(si)); if (si) caja.current?.focus() }
  useEffect(() => { onOyendo(oyendo) }, [oyendo]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { dictar.current = null; onOyendo(false) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Pidió una hora en la que ya tiene una cita: se le dice cuál, y las opciones salen a otra hora
  const choque = r?.hora && !r.evento ? misCitas.find((c) => (r.dias.length ? r.dias : [hoyPanamaISO()]).some((d) => { const i = instantePanama(d, r.hora).getTime(); return new Date(c.inicio).getTime() < i + 1800000 && new Date(c.fin ?? c.inicio).getTime() > i })) : null
  const enHora = (h) => hora12(h, lang).join(' ').trim()
  const enDia = (d) => (d === hoyPanamaISO() ? f('hoy') : d === hoyPanamaISO(1) ? f('manana') : d <= hoyPanamaISO(6) ? partesDia(d, lang).join(' ') : new Date(`${d}T12:00:00-05:00`).toLocaleDateString({ es: 'es-PA', en: 'en-US', pt: 'pt-BR' }[lang] ?? 'es-PA', { timeZone: 'America/Panama', weekday: 'short', day: 'numeric', month: 'short' }))
  const filas = r && res ? falta(r) : [], preguntar = filas.length > 0, enFila = (k) => preguntar && filas.some((x) => x.clave === k)
  const sinServicio = preguntar && filas[0].clave === 'servicio' && !filas[0].lista && !r.sorpresa && !(r.editar && r.oferta)
  const conOpciones = r && !r.evento && !preguntar
  // En la primera pantalla el micrófono grande ya es «Dilo»: la barra de abajo lo quita y vuelve con la respuesta
  const hayOpciones = !!(conOpciones && res?.lista.length)
  const faltaPermiso = !r && !escribiendo && (permiso === 'pide' || permiso === 'no')
  const inicio = !r
  useEffect(() => { onInicio(inicio); return () => onInicio(false) }, [inicio]) // eslint-disable-line react-hooks/exhaustive-deps
  const enHorario = () => (r.hora ? enHora(r.hora) : r.desde || r.hasta ? [r.desde && f('desde_h', { x: enHora(r.desde) }), r.hasta && f('hasta_h', { x: enHora(r.hasta) })].filter(Boolean).join(' ') : r.franja ? f('franja')[r.franja] : '')
  // Lo que entendió, en una sola línea de texto. Para corregirlo hay un solo botón, «Cambiar»
  const entendido = !r || r.evento ? '' : [
    ...(enFila('servicio') ? [] : r.servicios).map((k) => servicioNombre(k, lang)),
    !enFila('lugar') && r.modalidad && f(r.modalidad),
    !enFila('dia') && r.dias.length > 0 && (r.dias.length > 1 ? `${enDia(r.dias[0])} – ${enDia(r.dias.at(-1))}` : enDia(r.dias[0])),
    !enFila('hora') && enHorario(),
    r.presupuesto > 0 && f('hasta', { x: dinero(r.presupuesto) }), r.habla && f('habla', { x: f('idioma')[r.habla] }),
    ...textoDetalles(r.detalles, r.servicios, lang),
  ].filter(Boolean).map((x, i) => (i ? enMinuscula(x, lang) : x)).join(', ')
  // «Sorpréndeme» a secas no trae nada más: se escribe eso, para que «Cambiar» esté siempre
  const pedido = !r || r.evento || r.editar ? '' : entendido || (conOpciones ? f(['sorpresa', 'oferta', 'pronto'].find((k) => r[k]) ?? 'todos_serv') : '')
  // Si no dijo nada del horario, la hora la elige ella en la agenda. Una promoción por horas sí lleva la suya
  const conHora = (c) => (r.hora || r.franja || r.desde || r.hasta || r.pronto || c.promo ? c : { ...c, hora: '' })
  const reservar = (c) => tocar(idDe(c), () => onAbrir(conHora(c), true, r.detalles))
  const hoy = hoyPanamaISO(), ahora = Number(new Date().toLocaleString('en-US', { timeZone: 'America/Panama', hour: 'numeric', hourCycle: 'h23' }))
  // Cada respuesta marca su botón; tocarlo otra vez lo desmarca. Al contestar la última, muestra las opciones sin otro toque
  const marca = (c) => { vibrar(5); if (r.editar) { setR({ ...r, ...c }); return } const p = { ...r, ...c }; if (falta(p).length) setR(p); else buscar(p) }
  const elegirServicio = (k) => { const servicios = r.servicios.includes(k) ? r.servicios.filter((x) => x !== k) : !k ? [] : r.servicios.length > 1 ? [...r.servicios, k] : [k]; marca({ servicios, detalles: { ...r.detalles, ...detallesDe(sinTildes(texto), servicios) }, ...(k && r.editar ? { sorpresa: false } : {}) }) }
  const COMUNES = ['manicura', 'corte', 'tinte', 'pedicura', 'secado', 'maquillaje', 'cejas', 'masaje']
  const finde = entender('fin de semana', { hoy }).dias, mismos = (a) => a.join() === r.dias.join()
  const franjas = (dias) => [['manana', 11], ['mediodia', 13], ['tarde', 17], ['noche', 22]].filter(([, fin]) => dias.join() !== hoy || ahora < fin).map(([k]) => k)
  const ponDia = (dias) => marca({ pronto: false, dias: mismos(dias) ? [] : dias, ...(r.franja && !franjas(dias).includes(r.franja) ? { franja: '' } : {}) })
  // Una línea por pregunta: título y hasta cuatro respuestas [texto, marcada, al tocar]
  const linea = {
    servicio: () => {
      const todos = [...new Set([...r.sugiere, ...(r.editar ? r.antes : []), ...COMUNES, ...datos.catalogo.map((s) => s.clave)])].filter((k) => datos.catalogo.some((s) => s.clave === k)), tres = todos.slice(0, 3), otro = r.servicios.find((k) => !tres.includes(k))
      return [f(r.sugiere.length ? 'parecido' : 'cual'), [...tres.map((k) => [servicioNombre(k, lang), r.servicios.includes(k), () => elegirServicio(k)]), [otro ? servicioNombre(otro, lang) : f('otro_serv'), !!otro, null, 'lista', todos.slice(3)]]]
    },
    lugar: () => [f('lugar_q'), ['salon', 'domicilio'].map((m) => [f(m === 'salon' ? 'salon_c' : m), r.modalidad === m, () => marca({ modalidad: r.modalidad === m ? '' : m })])],
    dia: () => { const otro = r.dias.length > 0 && ![[hoy], [hoyPanamaISO(1)], finde].some(mismos); return [f(enFila('hora') ? 'cuando_q' : 'dia_q'), [ahora < 19 && [f('hoy'), mismos([hoy]), () => ponDia([hoy])], [f('manana'), mismos([hoyPanamaISO(1)]), () => ponDia([hoyPanamaISO(1)])], [f('finde'), mismos(finde), () => ponDia(finde)], [otro ? enDia(r.dias[0]) : f('otro_dia'), otro, null, 'fecha']].filter(Boolean)] },
    hora: () => {
      // Una hora exacta («a las 5») se ve en el botón de esa parte del día
      const ks = franjas(r.dias), h = Number((r.hora || r.desde || r.hasta || '').slice(0, 2)), exacta = r.hora || r.desde || r.hasta ? [['manana', 11], ['mediodia', 13], ['tarde', 18], ['noche', 24]].find(([, fin]) => h < fin)[0] : ''
      const puesta = exacta ? (ks.includes(exacta) ? exacta : ks.at(-1)) : r.franja
      return [f('hora_q'), ks.map((k) => [exacta && k === puesta ? enHorario() : mayuscula(f('franja')[k]), k === puesta, () => marca({ pronto: false, hora: '', desde: '', hasta: '', franja: k === puesta ? '' : k })])]
    },
  }

  return (
    <section className={`fr ${r ? '' : 'fr-inicio'}`}>
      <CabezaMarca titulo={f('dilo')} />
      <form className={`fr-caja ${r ? 'con-r' : ''} ${oyendo ? 'oyendo' : ''}`} role="search" onSubmit={(ev) => { ev.preventDefault(); lanzar(texto) }}>
        {!r && !escribiendo && <>
          <button type="button" className={`fr-gran ${procesa ? 'procesa' : ''}`} aria-pressed={oyendo && !faltaPermiso} aria-busy={procesa} aria-label={f(procesa ? 'procesa' : oyendo ? 'parar' : 'toca')} onClick={() => hablar()}><I n="micro" s={50} /><span aria-hidden="true">{procesa ? <em className="fr-puntos"><i /><i /><i /></em> : f(oyendo && !faltaPermiso ? 'parar' : 'dilo')}</span></button>
          <b aria-live="polite">{f(faltaPermiso ? 'micro_t' : procesa ? 'procesa' : oyendo ? 'oyendo' : 'toca')}</b>
          <small>{f(!faltaPermiso ? 'ph' : permiso === 'no' ? 'micro_no' : 'micro_x')}</small>
        </>}
        {!r && escribiendo && <><b>{f('titulo')}</b><small>{f('ph')}</small></>}
        {(r ? !conOpciones || oyendo : escribiendo) && <div className="fr-linea">
          <textarea ref={caja} rows={texto.length > 34 || !Voz ? 2 : 1} maxLength={200} value={texto} placeholder={oyendo ? f('oyendo') : r ? f('ph') : ''} aria-label={f('titulo')} enterKeyHint="search" onPointerDown={() => voz.current?.abort()} onKeyDownCapture={() => voz.current?.abort()}
            onChange={(ev) => setTexto(ev.target.value.replace(/\n/g, ' '))} onKeyDown={(ev) => { if (ev.key === 'Enter' && !ev.nativeEvent.isComposing) { ev.preventDefault(); lanzar(texto) } }} />
          {texto.trim() && !oyendo && texto !== buscado && <button className="fr-ir" aria-label={f('buscar')}><I n="sube" s={22} /></button>}
        </div>}
      </form>
      {falla && <p className="error" role="alert">{falla}</p>}
      {faltaPermiso ? <div className="fr-permiso">
        <button type="button" className="btn primario" onClick={() => { if (!oyendo) hablar() }}>{f(permiso === 'no' ? 'micro_otra' : 'micro_btn')}</button>
        <button type="button" className="btn link" onClick={() => { voz.current?.abort(); aEscribir(true) }}>{f('a_escribir')}</button>
      </div> : !r && <>
        {(falla || escribiendo) && Voz && <button type="button" className="btn link" onClick={() => aEscribir(!escribiendo)}>{f(escribiendo ? 'a_hablar' : 'a_escribir')}</button>}
        <p className="fr-o"><span>{f('o')}</span></p>
        <div className="fr-rapidas">{[['sorpresa', {}], ['pronto', { dias: [], hora: '', franja: '', desde: '', hasta: '' }], ['oferta', {}]].map(([k, c]) => (
          <button key={k} type="button" onClick={() => lanzar(texto, { sorpresa: false, oferta: false, pronto: false, evento: null, elegido: false, ...c, [k]: true })}><i><I n={k} s={26} /></i>{f(k)}</button>))}</div>
      </>}
      {!r && !escribiendo && <p className="fr-privada">{f('voz_nota')}</p>}
      {pedido && <div className="i4-pedido fr-pedido"><p><span>{preguntar && <small>{f('entendi')}: </small>}{pedido}</span><button type="button" onClick={editar} aria-label={`${f('cambiar')}: ${pedido}`}>{f('cambiar')}</button></p></div>}
      {choque && res && !preguntar && (
        <div className="choca con-boton" role="status"><p>{t('ya_a_esa_hora').replace('{n}', datos.salones.find((x) => x.id === choque.salon_id)?.nombre ?? '').replace('{h}', fechaHora(choque.inicio, lang)).replace('..', '.')} {res.lista.length > 0 && t('te_mostramos_otras')}</p><button type="button" className="btn mini suave" onClick={() => onVerCita(choque)}>{t('ver_esa_cita')}</button></div>
      )}
      {r && !res && <Esqueleto n={3} alto={118} />}

      {r?.evento && res && (
        <div className="fr-evento">
          <b>{f('ev_t')}</b>
          <p>{e(r.evento.tipo)}{r.dias[0] && ` · ${enDia(r.dias[0])}`}{r.modalidad && ` · ${f(r.modalidad)}`}</p>
          <ul>{r.evento.grupos.map((g) => <li key={g.rol}><b>{g.cantidad}</b> {e(g.rol, { n: g.cantidad })}<small>{g.servicios.map((k) => servicioNombre(k, lang)).join(', ')}</small></li>)}</ul>
          <small>{f('ev_txt')}</small>
          <button className="btn primario" onClick={() => onEvento({ tipo: r.evento.tipo, grupos: r.evento.grupos, fecha: r.dias[0] ?? '', hora: r.hora, lugar: r.modalidad || 'salon', presupuesto: r.presupuesto ? String(r.presupuesto / 100) : '' })}>{f('ev_btn')}</button>
        </div>
      )}
      {preguntar && <form className="fr-preguntas" onSubmit={(ev) => { ev.preventDefault(); cambiar({ listo: true }) }}>
        {filas.map((g) => { const [titulo, opciones] = linea[g.clave](), junto = g.clave === 'hora' && enFila('dia'); return (
          <fieldset key={g.clave} data-pide={g.clave} className={junto ? 'junto' : ''}><legend className={junto ? 'solo-voz' : ''}>{titulo}</legend>
            <div>{opciones.map(([x, si, tocar, tipo, mas]) => (tipo === 'fecha'
              ? <label key="otro" className={si ? 'sel' : ''}>{x}<input type="date" aria-label={f('otro_dia')} min={hoy} max={hoyPanamaISO(27)} value={si ? r.dias[0] : ''} onClick={(ev) => { try { ev.currentTarget.showPicker?.() } catch { /* se abre al tocar el ícono */ } }} onChange={(ev) => { const d = ev.target.value; if (!d) marca({ dias: [] }); else if (d >= hoy && d <= hoyPanamaISO(27)) marca({ dias: [d], pronto: false }) }} /></label>
              : tipo === 'lista' ? <label key="otro" className={si ? 'sel' : ''}>{x}<select aria-label={f('otro_serv')} value={si ? r.servicios[0] : ''} onChange={(ev) => elegirServicio(ev.target.value)}><option value="">{f('otro_serv')}</option>{mas.map((k) => <option key={k} value={k}>{servicioNombre(k, lang)}</option>)}</select></label>
              : <button key={x} type="button" className={si ? 'sel' : ''} aria-pressed={si} onClick={tocar}>{x}</button>))}</div></fieldset>) })}
        {r.editar && (r.presupuesto > 0 || r.habla) && <fieldset data-pide="otros"><legend>{f('ademas')}</legend><div>
          {r.presupuesto > 0 && <button type="button" className="sel" aria-pressed onClick={() => marca({ presupuesto: 0 })}>{f('hasta', { x: dinero(r.presupuesto) })} ×</button>}
          {r.habla && <button type="button" className="sel" aria-pressed onClick={() => marca({ habla: '' })}>{f('habla', { x: f('idioma')[r.habla] })} ×</button>}</div></fieldset>}
        <button className="btn primario" disabled={sinServicio}>{f(sinServicio ? 'elige_serv' : 'ya')}</button>
      </form>}

      {res && r && !preguntar && !r.evento && !res.lista.length && (
        <div className="fr-nada" role="status">
          <p>{res.lejos ? f('lejos') : r.presupuesto && res.minimo > r.presupuesto ? f('nadie_pres', { x: dinero(res.minimo) }) : f('nadie')}</p>
          {r.presupuesto > 0 && res.minimo > r.presupuesto && <button className="btn secundario" onClick={() => cambiar({ presupuesto: 0 })}>{f('quitar_pres')}</button>}
          {(r.hora || r.franja || r.desde || r.hasta) && <button className="btn secundario" onClick={() => cambiar({ hora: '', franja: '', desde: '', hasta: '' })}>{f('quitar_hora')}</button>}
          {r.modalidad && <button className="btn secundario" onClick={() => cambiar({ modalidad: '' })}>{f('quitar_lugar', { x: f(r.modalidad === 'salon' ? 'domicilio' : 'salon').toLowerCase() })}</button>}
          {res.lejos && !r.servicios.some((k) => datos.servicios.find((s) => s.clave === k)?.solo_adultas) && <button className="btn primario" onClick={() => onEvento({ tipo: 'otro', grupos: [{ rol: 'invitada', cantidad: 1, servicios: r.servicios }], fecha: r.dias[0], hora: r.hora, lugar: r.modalidad || 'salon' })}>{f('ev_btn')}</button>}
        </div>
      )}
      {!preguntar && res?.lista.length > 0 && <>
        <Filtrar t={t} sinDistancia={!pines.length} orden={!pines.length && ordenPuesto(r) === 'distancia' ? '' : ordenPuesto(r)} habla={r.habla} onOrden={(k) => filtrar({ ...sinRapida, orden: k, elegido: true })} onHabla={(k) => filtrar({ habla: k })}
          rapidas={['pronto', 'oferta', 'sorpresa'].map((k) => [k, f(k)])} rapida={r.elegido ? '' : ['sorpresa', 'oferta', 'pronto'].find((k) => r[k]) ?? ''} onRapida={rapida} />
        {/* Cuántas hay lo dicen el mapa y la lista; en voz alta sí se anuncia. Solo se escribe si aclara algo */}
        <p className={res.sinOferta && !r.elegido ? 'fr-hallados' : 'solo-voz'} role="status">{res.sinOferta && !r.elegido ? f('sin_oferta') : r.sorpresa ? f('sorp_t') : res.lista.length === 1 ? f('n1') : f('nn', { n: res.lista.length })}</p>
        {/* Solo los salones van en el mapa: la profesional a domicilio llega hasta la clienta */}
        {pines.length > 0 && <div className="i4-mapa fr-mapa" ref={cajaMapa}><Mapa lang={lang} centro={ubic} radioKm={0} items={pines} seleccionado={abierta?.salon.id} onSelect={(id) => abrir(res.lista.find((c) => c.salon.id === id), true)} /></div>}
        {/* La información amplía el salón con sus fotos (tocarlas abre el perfil, sin un enlace que compita con «Reservar»); el botón va directo a la fecha y la hora */}
        <GuiaReservar lang={lang} />
        <ul className="fr-lista i4-lista">
          {lista.map((c) => (
            <li key={idDe(c)} data-vt={`orden|fila-${c.salon.id}`}>
              <div className={`i4-tarjeta ${c === abierta ? 'sel abierta' : ''}`}>
                <button type="button" className="i4-marcar" aria-expanded={c === abierta} onClick={() => abrir(c)}>
                  <FotoPerfil src={c.salon.foto} nombre={c.salon.nombre} className="i4-ico" data-vt={`salon-${c.salon.id}|foto`}><b>{c.salon.nombre[0]}</b></FotoPerfil>
                  <span className="i4-txt"><b data-vt={`salon-${c.salon.id}|titulo`}>{c.salon.nombre}{c.salon.es_demo && <i className="ejemplo">{f('ejemplo')}</i>}</b>
                    <small className="fr-serv">{c.servicios.map((k) => servicioNombre(k, lang)).join(' + ')} · <b>{dinero(c.total - (c.rebaja ?? 0))}</b>{c.rebaja > 0 && <> <s aria-label={`${f('antes')} ${dinero(c.total)}`}>{dinero(c.total)}</s></>}</small>
                    <small>{c.modalidad === 'domicilio' ? <><b>{cuandoCorto(c, lang, t)}</b> · </> : c.distancia != null && `${c.distancia.toFixed(1)} km · `}{c.prom ? `${c.prom.toFixed(1)} ★` : f('nuevo')} · {f(c.modalidad)}</small>
                    {c.promo && <span className="fr-promo"><I n={c.relampago ? 'pronto' : 'oferta'} s={14} />{c.promo.titulo ?? c.promo.codigo}</span>}</span>
                </button>
                <BotonReservar lang={lang} nombre={c.salon.nombre} puesta={tocado === idDe(c)} onReservar={() => reservar(c)} />
                {c === abierta && <Previa lang={lang} api={api} salon={c.salon} onPerfil={() => onAbrir(conHora(c), false, r.detalles)} />}
              </div>
            </li>
          ))}
        </ul>
        {r.sorpresa ? <button className="btn secundario" onClick={() => buscar(r)}>{f('otra')}</button> : r.servicios.length > 0 && <button className="btn link" onClick={() => onMapa(r)}>{f('todos')}</button>}
      </>}
    </section>
  )
}
