// Diccionario de «Dilo»: cómo piden las clientas cada servicio, en español, inglés y portugués.
// Para sumar una palabra basta con agregarla aquí, en minúsculas y sin tildes. Las pruebas están en scripts/prueba-dilo.mjs
//   DIRECTAS: palabras que por sí solas dicen el servicio («balayage» es mechas)
//   ZONAS + ACCIONES: lo que se hace y dónde («pintarme» + «el pelo» es tinte; «limpiarme» + «las uñas» es manicure)
//   SUGIERE: no alcanza para saber cuál; se ofrecen los más parecidos, del más probable al menos
const CABELLO = ['corte', 'secado', 'tinte', 'mechas', 'tratamiento', 'keratina', 'peinado', 'extensiones'], DEPILA = ['depilacion_piernas', 'depilacion_axilas', 'depilacion_bozo', 'depilacion_brazos', 'depilacion_bikini', 'depilacion_intima', 'depilacion_completa', 'depilacion_rostro', 'cejas']

const DIRECTAS = [
  ['tratamiento', /botox capilar|cirugia capilar|cauteriza\w+|cronograma capilar|(tratamiento|tratamento) (capilar|(para|de|do|no|en) (el |mi |o |meu )?(pelo|cabello|cabelo))|hair (treatment|mask)|mascarilla (capilar|para el (pelo|cabello))|\bfrizz\b/],
  ['keratina', /escova progressiva|\bprogressiva\b|keratin\w*|queratin\w*|straightening|\balisados?\b|alisamento/],
  ['extensiones', /\bextens(ion|iones|ao|oes)\b(?!( |·|de|en|para|nas|das|naturales|pelo|a|con|volumen|las|mis)* ?(pestanas?|unh?as|cilios))|hair extensions?|mega ?hair|(peluca|cabello postizo|pelo postizo)|(alongamento|aplique) (de|do|no) cabelo/],
  ['tinte', /\btint(e|es|ura|uras|urar\w*|ado)\b|\bcanas\b|grey coverage|gr[ae]y hair|cabelos? brancos?|bano de color|banho de (cor|brilho)|\b(rubi[ao]|pelirroj[ao]|blonde|redhead|brunette|loir[ao]|ruiv[ao])\b|coloracion|coloracao|(retoque|retocar\w*|root|roots|raiz|raices)( \w+){0,2} (raiz|raices|touch)|\broots\b|\braices?\b/],
  ['corte', /haircut|corte de (pelo|cabello|cabelo|puntas)|flequillo|\bbangs\b|franjinha|\bfleco\b|despunt\w+|(cut|corte) en capas|\bbob\b|corte pixie/],
  ['secado', /\bblowers?\b|brushing|cepillad[oa]|\bsecado\b|\bescova\b|blow ?outs?|blow ?dry|plancha(do|rme|rse|r)?\b|chapinha|flat iron/],
  ['peinado', /peinad[oa]s?\b|peinar\w*|pentead[oa]s?|pentear|hair ?styl\w+|updo|\bondas\b|\bwaves\b|trenz\w+|trancas?\b|braids?\b|recogido|\bmono alto\b|semirecogido|\bcoque\b|rulos|\bcachos\b/],
  ['unas_acrilicas', /acrilic\w*|acrylics?|(unh?as|nails)( \w+){0,2} (postizas|esculpidas|falsas|fake|posticas|de fibra|alongadas)|(postizas|esculpidas|fake|false) (unh?as|nails)|extension(es)? de unh?as|nail extensions?|alongamento de unhas?|relleno de unh?as|fibra de vidr[io]o/],
  ['unas_gel', /\bunh?as (de |en |con |em )?gel\b|gel (nails?|x)\b|\bgelx\b|polygel|soft ?gel/],
  ['retiro_unas', /\b(retir\w*|quit(ar\w*|en)|remo(ver\w*|cion|cao)|sacar\w*|tirar)( |·|el|la|las|los|mis|de|del|as|minhas|esmalte|gel|semipermanente|acrilico)*(unh?as|acrilicas?|acrilico|gel|semipermanente)\b|(nails?|gel|acrylics?) removal|(remove|take off)( my| the)?( gel| acrylics?)?( nails?| polish)?\b/],
  ['diseno_unas', /\bdisenos?[-· ]+unh?as\b|disenos? (de|en|para) (las |mis )?unh?as|nail art|unh?as (decoradas|disenadas|con diseno|com desenho)|decora\w+ (de )?(las |mis |as |minhas )?unh?as/],
  ['pedicura', /pedicur\w*|\bcallos(idades)?\b|\btalones\b|unh?a encarnada|unh?ero|calluses|unha encravada/],
  ['manicura', /manicur\w*|manicuri\w*|semipermanente|esmalt\w+|nail polish|gel polish|\bfrancesitas?\b|\bcuticulas?\b|cuticles/],
  ['lifting_pestanas', /\blift\w*( |·|de|las|mis|nos|dos)*(pestanas?|cilios)|(pestanas?|cilios|lash(es)?|eyelash(es)?) lift\w*|levantamiento de pestanas|permanente de pestanas/],
  ['pestanas', /pestanas? pelo a pelo|lash\w*|eyelash\w*/],
  ['laminado_cejas', /\blamina\w*( |·|de|las|mis|das|minhas|my)*(cejas|sobrancelhas?|brows?|eyebrows?)|(brows?|eyebrows?|cejas|sobrancelhas?) lamina\w*/],
  ['cejas', /microblading|micropigmentacion|eyebrows?|\bbrows?\b|(henna)( \w+){0,2} cejas|design de sobrancelhas?/],
  ['maquillaje', /maquill\w*|make ?up|maquia\w*|\bmua\b|contour\w*|smokey/],
  ['mechas', /\bmechas?\b|mechitas|mechones|rayitos|balayage|babylights?|\bombre\b|californianas|highlights?|lowlights?|iluminacion(es)?|\bluzes\b/],
  ['limpieza_facial', /\bfacial(es)?\b|limpieza de (cutis|rostro|cara|piel)|limpeza de (pele|rosto)|puntos negros|cravos|blackheads?|espinillas|\bacne\b|\bgranitos\b|barros|hidrafacial|hydrafacial|dermapen|skin ?care|mascarilla facial/],
  ['depilacion_bozo', /\bbozo\b|\bbigotes?\b|\bbuco\b|upper lip|\bmostacho\b|\blip (wax\w*|threading)/],
  ['depilacion_completa', /(depila\w*|cera|waxing|wax)( |·|en|de|del|todo|el|o)*(complet[ao]|enter[ao]|total|cuerpo|corpo)\b(?! (de |en |das |nas )?(las |mis )?(piernas?|pernas?|brazos?|bracos?|axilas?|cara|rostro|rosto))|full[- ]body wax\w*/],
  ['depilacion_rostro', /(depilacion|depilacao) facial|(face|facial) waxing/],
  ['masaje', /masaj\w+|massag\w+|relajar\w*|relajante|\brelax\w*|relaxa\w+|contractur\w+|descontractur\w+|reflexologia|piedras calientes|hot stones?|(dolor|tension|dor|pain|sore)( \w+){0,3} (espalda|cuello|hombros|costas|pescoco|back|neck|shoulders)|(duele|duelen|doi|doem)( \w+){0,2} (espalda|cuello|hombros|costas|pescoco)|(back|neck|shoulder) (pain|hurts|ache)/],
  ['drenaje_linfatico', /\b(drenajes?|drenagem)\b|lymphatic|linfatic[oa]/],
  ['bronceado', /\bbronce(ad\w*|ar\w*|en)|\bbronz(e|ead\w*|eament\w*|ear\w*)\b|(spray|self|fake) ?tan\w*|\btan(ning)?\b|autobronce\w*/],
  ['exfoliacion', /exfolia\w*|esfolia\w*|body scrub|\bscrub\b|peeling corporal/],
]

// Lo que se hace. «hacer» y «arreglar» no dicen qué: con las uñas es manicure, con el pelo hay que preguntar
const ACCIONES = [
  ['pintar', /^(pint(ar\w*|en|e|a|o|ada|adas|ado|ura|armelo|armelas)|ten(ir\w*|ido|ida)|tin(ir\w*|an|a|e|o)|ting(ir|ido|imento)|color(ear\w*|ir|es|ido|ed|ing)?|colour(ed)?|cor|colore|aclarar\w*|clarear|lighten|decolorar\w*|descolorir|bleach(ed)?|oscurecer\w*|escurecer|dark(en|er)|dye(d|ing)?|paint(ed|ing)?|tone|matizar\w*)$/],
  ['cortar', /^(cort(ar\w*|en|e|es|a|ada|ado|arme|armelo|ito)|recort(ar\w*|e)|emparej(ar\w*|e)|rebajar\w*|apar(ar|ada)|cut|cuts|trim(med)?|limar\w*|lixar)$/],
  ['limpiar', /^(limp(iar\w*|ien|ie|ieza|iecita|ar|eza|as|ias)|clean(ed|ing|up)?|cleanse|lavar\w*|lavado|lavagem|wash(ed)?)$/],
  ['depilar', /^(depil\w*|cera|waxing|waxed|wax|rasur\w*|afeit\w*|shav(e|ed|ing)|raspar|vellos?|pelitos|pelos|threading|hilo|linha|laser)$/],
  ['hidratar', /^(hidrat\w*|nutr(ir\w*|icion|icao)|repar(ar\w*|acion|acao)|hydrat\w*|moisturi\w*|repair|tratamiento|tratamento|treatment|tratar\w*|maltratad[oa]|resec[oa]|seco|damaged|dry|quebrad[oa]|quebradizo)$/],
  ['alisar', /^(alis\w*|laci(ar\w*|o)|liso|straight\w*)$/],
  ['rizar', /^(riz\w*|ondul\w*|enrul\w*|cachear|curl\w*|cachead[oa])$/],
  ['hacer', /^(hac(er\w*|en)|haga[ns]?|hech[oa]s?|arregl(ar\w*|en|e|o|ada|adas|ado)|faz(er\w*)|feitas?|arrumar|do|done|fix(ed)?|retocar\w*|retoque|cuidar\w*|embellecer|pon(er\w*|gan)|colocar\w*|extensi(on|ones)|extensions?|lifting|levantamiento|disen(o|ar\w*)|perfilar\w*|design|shape|tint)$/],
]
// Dónde. El orden importa: «las uñas de los pies» son los pies
const ZONAS = [
  ['pies', /\bunh?as (de |en )?(los |mis |dos |do |meus )?(pies|pe|pes)\b|\btoe ?nails?\b|\btoes?\b|\b(los|mis|os|my|meus|el|de|y|e|and|o|do) (pies|pie|pes|pe|feet|foot)\b/],
  ['unas', /\b(unas(?! (mechas|ondas|extensiones|trenzas|amigas|horas|fotos|luces|iluminaciones|puntas|cosas|cejas|pestanas|piernas))|unhas?|unhitas|unitas|nails?)\b( (de |das |on )?(las |mis |as |minhas |my )?(manos?|maos?|hands?)\b)?|\b(las|mis|as|my|minhas|la|a) (manos?|maos?|hands?)\b|\b(manos|maos|hands)\b/],
  ['cejas', /\bcejas?\b|\bsobrancelhas?\b|\beyebrows?\b|\bbrows?\b/], ['pestanas', /\bpestanas?\b|\bcilios\b|\b(eye)?lash(es)?\b/],
  ['cabello', /\b(pelo|pelito|cabellos?|cabellera|melena|cabelos?|hair|puntas|pontas|ends)\b/],
  ['labios', /\b(labios?|lips?)\b/],
  ['rostro', /\b(rostro|rosto|face|cutis|piel|pele|skin|menton|barbilla|queixo|chin|mejillas)\b|\b(la|mi|minha|en|de|a) cara\b/],
  ['piernas', /\b(piernas?|pernas?|legs?|muslos?|coxas?)\b/], ['axilas', /\b(axilas?|sobacos?|underarms?|armpits?)\b/],
  ['bikini', /\b(bikini|biquini|virilha|ingles?)\b/], ['intima', /\b(brasilen[ao]|brasileira|brazilian|(zonas?|partes?|areas?|regiao) intimas?|intim[ao]s?|intimate|pubis|pubic[ao]?)\b/],
  ['brazos', /\b(brazos?|bracos?|arms?|antebrazos?)\b/],
  ['cuerpo', /\b(cuerpo|corpo|body|espalda|costas|cuello|hombros|shoulders|neck)\b/],
]
// Acción en cada zona. Una lista de un servicio lo elige; con más, se pregunta. «solo»: nombró la zona y nada más
const QUE = {
  unas: { solo: ['manicura'] },
  pies: { solo: ['pedicura'] },
  cejas: { solo: ['cejas'] }, pestanas: { solo: ['pestanas'] },
  cabello: { solo: [...CABELLO], pintar: ['tinte'], cortar: ['corte'], limpiar: ['secado'], hidratar: ['tratamiento'], alisar: ['secado', 'keratina'], rizar: ['peinado'], hacer: ['peinado', 'secado', 'corte', 'tinte', 'tratamiento'] },
  labios: { solo: ['maquillaje', 'depilacion_bozo'], pintar: ['maquillaje'], depilar: ['depilacion_bozo'] },
  rostro: { solo: ['limpieza_facial', 'maquillaje', 'cejas', 'pestanas', 'depilacion_rostro'], pintar: ['maquillaje'], limpiar: ['limpieza_facial'], hidratar: ['limpieza_facial'], depilar: ['depilacion_rostro'] },
  piernas: { solo: ['depilacion_piernas', 'masaje', 'exfoliacion'], depilar: ['depilacion_piernas'] },
  axilas: { solo: ['depilacion_axilas'] },
  bikini: { solo: ['depilacion_bikini'] }, intima: { solo: ['depilacion_intima'] }, brazos: { solo: ['depilacion_brazos', 'masaje'], depilar: ['depilacion_brazos'] },
  cuerpo: { solo: ['masaje', 'exfoliacion', ...DEPILA.slice(0, 2)], limpiar: ['exfoliacion'], pintar: ['bronceado'], depilar: ['depilacion_completa'] },
}
// La acción sin la zona
const SIN_ZONA = { cortar: ['corte'], pintar: ['tinte', 'manicura', 'maquillaje'], limpiar: ['limpieza_facial', 'manicura', 'pedicura'], depilar: [...DEPILA], hidratar: ['tratamiento', 'limpieza_facial'], alisar: ['secado', 'keratina'], rizar: ['peinado'] }
const SUGIERE = [
  [/\bspa\b|consentirme|mimarme|pamper/, ['masaje', 'exfoliacion', 'limpieza_facial', 'pedicura']],
  [/cambio de (look|imagen)|cambiar de (look|imagen)|new look|makeover|mudar (o|de) visual/, ['corte', 'tinte', 'peinado', 'maquillaje']],
  [/\b(fiesta|festa|party|gala|cita romantica|date night|ponerme (linda|bella|bonita|guapa)|verme (linda|bella|bonita|guapa)|arreglarme|look (nice|pretty)|ficar (linda|bonita))\b/, ['maquillaje', 'peinado', 'manicura', 'secado']],
]

// «No quiero corte, quiero tinte» y «sin lavado»: lo que descarta no cuenta
const descarta = (q) => q.replace(/corte de honor/g, ' ').replace(/\b(no quiero|nao quero|i don'?t want|no es)\b.*?\b(?=quiero|sino|pero|solo|quero|mas sim|i want|but|just)/g, ' ').replace(/\b(sin|without|sem|nada de) (un |una |el |la |the |o |a )?\w+/g, ' ')

function buscar(frase) {
  const q = ` ${descarta(frase)} `, hallados = new Set(), dudas = []
  let resto = q
  // Zonas con su lugar en la frase; la que ya se contó no se cuenta otra vez
  const zonas = []
  for (const [zona, re] of ZONAS) resto = resto.replace(new RegExp(re.source, 'g'), (x, ...a) => { const i = a.findLast((n) => typeof n === 'number'); zonas.push({ zona, i, fin: i + x.length }); return ' '.repeat(x.length) })
  const acciones = [...resto.matchAll(/[a-z]+/g)].flatMap((m) => { const a = ACCIONES.find(([, re]) => re.test(m[0])); return a ? [{ accion: a[0], i: m.index, usada: false }] : [] })
  // «Tinte de cejas» no es del cabello
  const directo = q.replace(/\b(tinte|corte) (de|en|para) (las |mis )?(?=cejas|pestanas|unh?as)/g, ' ')
  for (const [k, re] of DIRECTAS) if (re.test(directo)) hallados.add(k)

  zonas.sort((a, b) => a.i - b.i)
  for (const z of zonas) {
    // Primero lo dicho antes («pintarme el pelo y las uñas»); si no hay, lo que viene enseguida («my hair dyed»)
    const antes = acciones.filter((a) => a.i < z.i), luego = acciones.filter((a) => a.i >= z.fin && q.slice(z.fin, a.i).trim().split(/\s+/).filter(Boolean).length <= 2)
    const dice = (a) => a && QUE[z.zona][a.accion]
    const preciso = (a) => a && a.accion !== 'hacer'
    const previa = antes.findLast(preciso) ?? antes.at(-1), cerca = luego.find(preciso)
    const a = preciso(previa) && dice(previa) ? previa : cerca && dice(cerca) ? cerca : previa
    // «corte y uñas» son dos servicios; «cortarme las uñas», uno
    const junto = (x) => dice(x) || (x.i > z.i ? true : /^( (de|a|en|me|mi|mis|la|las|el|los|my|the|as|os|minhas|meus|un|una|poco))+ $/.test(q.slice(x.i, z.i).replace(/^[a-z]+/, '')))
    for (const x of [previa, cerca]) if (x && junto(x)) x.usada = true
    const claves = dice(a) || QUE[z.zona].solo
    if (claves.length === 1) hallados.add(claves[0]); else dudas.push(claves)
  }
  // Una acción sin zona: «quiero cortarme», «depilarme»
  for (const a of acciones) if (!a.usada && SIN_ZONA[a.accion] && !(zonas.length && a.accion !== 'cortar')) { const c = SIN_ZONA[a.accion]; if (c.length === 1) hallados.add(c[0]); else dudas.push(c) }
  for (const [re, c] of SUGIERE) if (re.test(q)) dudas.push(c)

  // Lo más concreto manda sobre lo general
  const quita = (k, si) => { if (si) hallados.delete(k) }
  quita('manicura', (hallados.has('unas_acrilicas') || hallados.has('diseno_unas')) && !/manicur/.test(q))
  quita('pedicura', /masaj\w+ (en|de|para) (los |mis )?pies|foot massage|massagem nos pes/.test(q) && !/pedicur/.test(q))
  quita('manicura', zonas.some((z) => z.zona === 'pies') && !zonas.some((z) => z.zona === 'unas') && !/manicur/.test(q))
  quita('exfoliacion', /(exfolia|esfolia)\w* (facial|(de |en |para )?(la |mi |el )?(cara|rostro|rosto))/.test(q))
  quita('tinte', hallados.has('mechas') && !/\btint|\bcanas\b|raiz|raices|\broots?\b/.test(q)) // «pintarme unas mechas rubias» es solo mechas
  // Lo nuevo es más preciso que su servicio general: «laminado de cejas» no es también «cejas»
  quita('manicura', (hallados.has('unas_gel') || hallados.has('retiro_unas')) && !/manicur/.test(q))
  quita('unas_acrilicas', hallados.has('retiro_unas') && !/\b(pon|nuev|relleno|new|nova)/.test(q))
  quita('unas_gel', hallados.has('retiro_unas') && !/\b(pon|nuev|relleno|new|nova)/.test(q))
  quita('cejas', hallados.has('laminado_cejas') && !/depil|microblading|henna|perfil/.test(q))
  quita('pestanas', hallados.has('lifting_pestanas') && !/extens|pelo a pelo/.test(q))
  quita('extensiones', (zonas.some((z) => z.zona === 'pestanas') || /pelo a pelo/.test(q)) && !zonas.some((z) => z.zona === 'cabello'))
  quita('masaje', hallados.has('drenaje_linfatico') && !/relaj|relax|descontract|espalda/.test(q))
  quita('depilacion_completa', hallados.has('depilacion_intima') || hallados.has('depilacion_bikini') || hallados.has('depilacion_piernas'))
  quita('limpieza_facial', /(depila\w*|cera) facial|facial wax/.test(q) && !/limpi|limpeza|cleans/.test(q))
  quita('secado', /progressiva/.test(q) && !/blower|secado|cepillad/.test(q))
  return { servicios: [...hallados], sugiere: hallados.size ? [] : [...new Set(dudas.flat())].slice(0, 5) }
}

// Una letra de más, de menos o cambiada al escribir: «pelicure», «maniqure». Solo si la frase no se entendió
const COMUNES = ['pelo', 'cabello', 'cabelo', 'unas', 'unhas', 'nails', 'pintar', 'pintarme', 'cortar', 'cortarme', 'corte', 'manicure', 'manicura', 'pedicure', 'pedicura', 'maquillaje', 'maquillarme', 'maquiagem', 'makeup', 'blower', 'tinte', 'mechas', 'balayage', 'peinado', 'penteado', 'cejas', 'pestanas', 'sobrancelha', 'masaje', 'massage', 'massagem', 'facial', 'depilacion', 'depilarme', 'bronceado', 'extensiones', 'acrilicas', 'keratina', 'exfoliacion', 'haircut']
function auna(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0; while (i < a.length && a[i] === b[i]) i++
  let x = a.length, y = b.length; while (x > i && y > i && a[x - 1] === b[y - 1]) { x--; y-- }
  return x - i <= 1 && y - i <= 1
}
const NO_TOCAR = new Set(['corre', 'corto', 'parte', 'forte', 'norte', 'porte', 'tarde', 'tener', 'mails'])

/** Servicios que pide la frase (ya sin tildes). `sugiere`: los más parecidos cuando no queda claro cuál es. */
export function serviciosDe(frase) {
  const r = buscar(frase)
  if (r.servicios.length || r.sugiere.length) return r
  const otra = frase.replace(/[a-z]{5,}/g, (w) => (NO_TOCAR.has(w) ? w : COMUNES.find((c) => c.length >= 5 && auna(w, c)) ?? w))
  return otra === frase ? r : buscar(otra)
}
