// Lo que «Dilo» pregunta (servicio, lugar y cuándo; nada más) y los detalles que la clienta dice por su cuenta.
// Los detalles no se preguntan: si los dijo («balayage», «solo las puntas»), se guardan en español para que el negocio los lea, junto con lo que ella escriba.
const LARGO = ['largo', [
  ['corto', { es: 'Cabello corto', en: 'Short hair', pt: 'Cabelo curto' }, /(pelo|cabello|cabelo) (muy )?(corto|curto)|short hair/],
  ['medio', { es: 'Cabello medio', en: 'Medium hair', pt: 'Cabelo médio' }, /(pelo|cabello|cabelo) (medio|a los hombros)|medium( length)? hair/],
  ['largo', { es: 'Cabello largo', en: 'Long hair', pt: 'Cabelo comprido' }, /(pelo|cabello|cabelo) (muy )?(largo|longo|comprido)|long hair/]]]
const ESMALTE = [
  ['normal', { es: 'Esmalte normal', en: 'Regular polish', pt: 'Esmalte comum' }, /esmalte (normal|tradicional|comum)|regular polish/],
  ['gel', { es: 'Gel o semipermanente', en: 'Gel polish', pt: 'Esmalte em gel' }, /semipermanente|\bgel\b/],
  ['limpieza', { es: 'Solo limpieza, sin esmalte', en: 'No polish', pt: 'Sem esmalte' }, /sin esmalte|no polish|sem esmalte|solo limpieza/]]

// servicio → [[grupo, [[clave, texto, cómo lo dice en la frase]]]]
export const DETALLES = {
  tinte: [['tipo', [
    ['completo', { es: 'Color completo', en: 'Full color', pt: 'Cor completa' }, /color completo|full color|cor completa|todo el (pelo|cabello)/],
    ['raiz', { es: 'Retoque de raíz', en: 'Root touch-up', pt: 'Retoque de raiz' }, /\b(raiz|raices|roots?)\b/],
    ['canas', { es: 'Cubrir canas', en: 'Cover grays', pt: 'Cobrir fios brancos' }, /\bcanas\b|gr[ae]y|brancos/]]], LARGO],
  mechas: [['tipo', [
    ['balayage', { es: 'Balayage', en: 'Balayage', pt: 'Balayage' }, /balayage/],
    ['babylights', { es: 'Babylights', en: 'Babylights', pt: 'Babylights' }, /babylight/],
    ['rayitos', { es: 'Rayitos', en: 'Classic highlights', pt: 'Luzes' }, /rayitos|\bluzes\b/],
    ['ombre', { es: 'Ombré o californianas', en: 'Ombré', pt: 'Ombré ou californianas' }, /\bombre\b|californianas/]]], LARGO],
  corte: [['tipo', [
    ['puntas', { es: 'Solo las puntas', en: 'Just the ends', pt: 'Só as pontas' }, /puntas|pontas|despunt|\btrim|\bends\b/],
    ['capas', { es: 'Capas o forma', en: 'Layers or shape', pt: 'Camadas ou forma' }, /\bcapas\b|layers|camadas/],
    ['cambio', { es: 'Un cambio grande', en: 'A big change', pt: 'Uma grande mudança' }, /cambio|corto|\bbob\b|pixie|makeover/]]]],
  secado: [['tipo', [
    ['liso', { es: 'Liso', en: 'Straight', pt: 'Liso' }, /\blis[oa]|alis|lacio|plancha|straight|chapinha/], ['ondas', { es: 'Con ondas', en: 'With waves', pt: 'Com ondas' }, /\bondas|ondulad|waves|wavy/], ['volumen', { es: 'Con volumen', en: 'With volume', pt: 'Com volume' }, /volume/]]]],
  tratamiento: [['tipo', [
    ['hidratar', { es: 'Hidratación', en: 'Moisture', pt: 'Hidratação' }, /hidrat|hydrat|moistur|\bsec[oa]\b|resec|\bdry\b/], ['alisar', { es: 'Keratina o alisado', en: 'Keratin or straightening', pt: 'Queratina ou alisamento' }, /[kq]u?erati|alisa|progressiva|straighten|frizz/],
    ['reparar', { es: 'Reparar daño', en: 'Repair damage', pt: 'Reparar danos' }, /repar|maltrat|quebrad|cauteriza|damaged|cirugia/]]], LARGO],
  peinado: [['tipo', [
    ['suelto', { es: 'Suelto', en: 'Down', pt: 'Solto' }, /suelto|solto|\bondas\b|waves|rizos|rulos|cachos|curl/], ['recogido', { es: 'Recogido', en: 'Updo', pt: 'Preso' }, /recogido|updo|\bmono\b|coque|preso/], ['trenzas', { es: 'Trenzas', en: 'Braids', pt: 'Tranças' }, /trenz|tranca|braid/]]]],
  maquillaje: [['tipo', [
    ['natural', { es: 'Natural', en: 'Natural', pt: 'Natural' }, /natural|suave|de dia/], ['noche', { es: 'De noche', en: 'Evening glam', pt: 'Para a noite' }, /glam|smokey|maquillaje de noche/], ['evento', { es: 'Para un evento', en: 'For an event', pt: 'Para um evento' }, /boda|fiesta|festa|evento|wedding|party|graduacion|quince/]]]],
  cejas: [['tipo', [
    ['forma', { es: 'Forma y depilación', en: 'Shape and wax', pt: 'Design e depilação' }, /depil|cera|perfil|forma|wax|shape|design|hilo|thread/], ['color', { es: 'Henna o tinte', en: 'Henna or tint', pt: 'Henna ou tinta' }, /henna|tint|pint/], ['laminado', { es: 'Laminado', en: 'Lamination', pt: 'Laminação' }, /lamina/]]]],
  pestanas: [['tipo', [
    ['naturales', { es: 'Extensiones naturales', en: 'Natural extensions', pt: 'Extensão natural' }, /natural|pelo a pelo|classic/], ['volumen', { es: 'Extensiones con volumen', en: 'Volume extensions', pt: 'Extensão com volume' }, /volume/], ['lifting', { es: 'Lifting', en: 'Lash lift', pt: 'Lifting' }, /lift/]]]],
  limpieza_facial: [['tipo', [
    ['grasa', { es: 'Piel grasa', en: 'Oily skin', pt: 'Pele oleosa' }, /(piel|cara) grasa|oily|oleosa/], ['seca', { es: 'Piel seca', en: 'Dry skin', pt: 'Pele seca' }, /(piel|pele|cara) seca|dry skin/], ['sensible', { es: 'Piel sensible', en: 'Sensitive skin', pt: 'Pele sensível' }, /sensi[bt]/]]]],
  depilacion_rostro: [['tipo', [
    ['bozo', { es: 'Bozo', en: 'Upper lip', pt: 'Buço' }, /bozo|bigote|buco|lip|labio/], ['menton', { es: 'Mentón', en: 'Chin', pt: 'Queixo' }, /menton|barbilla|chin|queixo/], ['completo', { es: 'Rostro completo', en: 'Full face', pt: 'Rosto completo' }, /(rostro|cara|rosto) complet|full face/]]]],
  manicura: [['manos', ESMALTE]],
  pedicura: [['pies', ESMALTE]],
  unas_acrilicas: [['tipo', [
    ['nuevas', { es: 'Juego nuevo', en: 'New set', pt: 'Aplicação nova' }, /nuev|new|nova/], ['relleno', { es: 'Relleno', en: 'Refill', pt: 'Manutenção' }, /relleno|refill|retoque|manutencao/], ['retiro', { es: 'Retiro', en: 'Removal', pt: 'Remoção' }, /retir|quitar|remov|remocao/]]]],
  diseno_unas: [['tipo', [
    ['sencillo', { es: 'Sencillo', en: 'Simple', pt: 'Simples' }, /sencill|simple|frances|french/], ['elaborado', { es: 'Elaborado', en: 'Detailed', pt: 'Elaborado' }, /elaborad|detailed/]]]],
  depilacion_piernas: [['tipo', [
    ['completas', { es: 'Piernas completas', en: 'Full legs', pt: 'Pernas completas' }, /complet|full/], ['media', { es: 'Media pierna', en: 'Half legs', pt: 'Meia perna' }, /\bmedias?\b|half|meia/]]]],
  masaje: [['tipo', [
    ['relajante', { es: 'Relajante', en: 'Relaxing', pt: 'Relaxante' }, /relaj|relax/], ['descontracturante', { es: 'Para aliviar tensión', en: 'For muscle tension', pt: 'Para aliviar tensão' }, /contractur|dolor|duele|tension|pain|hurt|ache|\bdor\b|doi/]]]],
}
const gruposDe = (servicios) => servicios.flatMap((s) => (DETALLES[s] ?? []).map(([g, opciones]) => ({ clave: g === 'largo' ? 'largo' : `${s}.${g}`, opciones }))).filter((x, i, xs) => xs.findIndex((y) => y.clave === x.clave) === i)

/** Los detalles que ya venían en la frase (sin tildes): { 'mechas.tipo': 'balayage' } */
export function detallesDe(frase, servicios) {
  const r = {}
  for (const g of gruposDe(servicios)) { const o = g.opciones.find(([, , re]) => re.test(frase)); if (o) r[g.clave] = o[0] }
  return r
}
/** Detalles elegidos, listos para mostrar o guardar. Solo cuentan los de los servicios de la cita */
export const textoDetalles = (detalles = {}, servicios = [], lang = 'es') => gruposDe(servicios).flatMap((g) => { const o = g.opciones.find(([k]) => k === detalles[g.clave]); return o ? [o[1][lang] ?? o[1].es] : [] })
export const NOTA_MAX = 200
/** La nota de la cita: lo elegido, en español, y lo que ella escribió */
export const notaDe = (detalles, servicios, escrito = '') => [...textoDetalles(detalles, servicios), escrito.trim().slice(0, 2 * NOTA_MAX)].filter(Boolean).join(' · ') || null

const contestada = (r, clave) => (clave === 'servicio' ? r.servicios.length > 0 : clave === 'lugar' ? !!r.modalidad : clave === 'dia' ? r.dias.length > 0 || r.pronto
  : !!(r.hora || r.franja || r.desde || r.hasta || r.pronto))
function filas(r, lugares) {
  const atajo = !r.editar && (r.sorpresa || r.oferta) && !r.servicios.length
  return [
    // «Mejor oferta» con una frase a medias también pregunta: si no, ofrecería cualquier servicio
    (r.editar || !(r.sorpresa || (r.oferta && !r.sugiere.length))) && { clave: 'servicio' },
    lugares.length > 1 && { clave: 'lugar' }, { clave: 'dia' }, !atajo && { clave: 'hora' },
  ].filter(Boolean)
}
/** Lo que ya dijo antes de ver las preguntas: eso no se pregunta */
export const sabidoDe = (r, lugares) => filas(r, lugares).map((x) => x.clave).filter((k) => contestada(r, k))
/**
 * Las preguntas de la pantalla, en orden: servicio, lugar, día y parte del día. Vacía si ya se pueden mostrar opciones.
 * Lo que no conteste vale como «me da igual»; solo el servicio hace falta. `r.sabido` se fija al entender la frase, para que una
 * pregunta contestada siga a la vista. `r.listo`: ya pidió ver opciones.
 * `r.editar`: tocó «Cambiar»; salen todas, con lo que ya dijo marcado. lugares: dónde se ofrece lo que pidió
 */
export function preguntasDe(r, { lugares = ['salon', 'domicilio'] } = {}) {
  if (!r || r.evento) return []
  // Si quitó el servicio que había dicho, se vuelve a preguntar
  const sabido = r.editar ? [] : (r.sabido ?? sabidoDe(r, lugares)).filter((k) => k !== 'servicio' || r.servicios.length)
  const todas = filas(r, lugares).filter((x) => !sabido.includes(x.clave)).map((x) => ({ ...x, lista: contestada(r, x.clave) }))
  if (r.editar) return todas
  const servicio = todas.filter((x) => x.clave === 'servicio')
  if (r.listo) return servicio.some((x) => !x.lista) ? servicio : []
  return todas.every((x) => x.lista) ? [] : todas
}
