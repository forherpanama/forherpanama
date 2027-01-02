// Modo de demostración: /salon?demo y /pro/?demo
// Muestra el panel y For Her Pro con datos de ejemplo guardados solo en la memoria del navegador.
// No usa la base de datos ni necesita cuenta; al recargar, todo vuelve al inicio.
import { tx } from './idiomaPro.js'
import { hoyISO, sumarDias, instante, minDelDia, aHHMM } from './salon/comun.jsx'

const ruta = typeof window === 'undefined' ? '' : window.location.pathname
export const DEMO = /^\/(salon|pro)(\/|$)/.test(ruta) && new URLSearchParams(window.location.search).has('demo')
const PRO = ruta.startsWith('/pro')

function crearDatos() {
  const YO = 'demo'
  const dia = (n) => sumarDias(hoyISO(), n)
  const a = (n, hora) => instante(dia(n), hora).toISOString()
  const SERV = { corte: ['cabello', 15, 45], secado: ['cabello', 12, 40], tinte: ['cabello', 45, 120], mechas: ['cabello', 65, 180], peinado: ['cabello', 25, 60], maquillaje: ['rostro', 35, 60], cejas: ['rostro', 10, 45], pestanas: ['rostro', 30, 75], manicura: ['manos_pies', 12, 45], pedicura: ['manos_pies', 18, 60], diseno_unas: ['manos_pies', 22, 60], limpieza_facial: ['rostro', 35, 60], masaje: ['cuerpo', 40, 60] }
  // Del catálogo, lo que este negocio todavía no ofrece
  const OTROS = { tratamiento: ['cabello', 35, 60], keratina: ['cabello', 120, 180], extensiones: ['cabello', 150, 180], laminado_cejas: ['rostro', 30, 45], lifting_pestanas: ['rostro', 40, 60], depilacion_rostro: ['rostro', 10, 30], depilacion_bozo: ['rostro', 6, 15], unas_gel: ['manos_pies', 30, 75], unas_acrilicas: ['manos_pies', 35, 90], retiro_unas: ['manos_pies', 10, 30], depilacion_piernas: ['cuerpo', 30, 45], depilacion_brazos: ['cuerpo', 20, 30], depilacion_axilas: ['cuerpo', 12, 30], depilacion_bikini: ['cuerpo', 20, 30], depilacion_intima: ['cuerpo', 35, 45], depilacion_completa: ['cuerpo', 90, 150], drenaje_linfatico: ['cuerpo', 60, 60], exfoliacion: ['cuerpo', 40, 60], bronceado: ['cuerpo', 45, 45] }
  const servicios = Object.entries({ ...SERV, ...OTROS }).map(([clave, [zona, precio, min]], i) => ({ clave, zona, orden: i, duracion_min: min, precio_base_centavos: precio * 100, solo_adultas: ['depilacion_bikini', 'depilacion_intima', 'depilacion_completa'].includes(clave) }))
  const salon = PRO
    ? { id: 1, nombre: 'Valeria Nails', tipo: 'independiente', ofrece_salon: false, ofrece_domicilio: true, zona_texto: 'Bella Vista', direccion: '', radio_km: 10, color: '#A8035F', descripcion: tx('Uñas y cejas a domicilio.') }
    : { id: 1, nombre: 'Casa Lirio', tipo: 'salon', ofrece_salon: true, ofrece_domicilio: false, zona_texto: 'Bella Vista', direccion: 'Calle 50', radio_km: 0, color: '#D9047F', descripcion: tx('Cabello, uñas y maquillaje.') }
  Object.assign(salon, { owner_id: YO, idiomas: ['es', 'en'], activo: true, verificado: true, lat: 8.985, lng: -79.52, hora_apertura: '08:00:00', hora_cierre: '19:00:00', telefono: '6000-0000', yappy: '@ejemplo', created_at: a(-75, '09:00') })
  const mios = PRO ? ['manicura', 'pedicura', 'diseno_unas', 'cejas'] : Object.keys(SERV).filter((k) => k !== 'masaje' && k !== 'pestanas')
  const servicios_salon = mios.map((k) => ({ salon_id: 1, servicio_clave: k, precio_centavos: SERV[k][1] * 100, duracion_min: SERV[k][2], preparacion_min: 0, activo: true, revision: PRO && k === 'cejas' ? 'en_revision' : 'aprobado', revision_nota: '', descripcion: '', en_salon: !PRO, a_domicilio: PRO, pide_anticipo: false, profesionales: [] }))
  const equipo = PRO ? [] : [[8, 'Rita', tx('Uñas'), ['manicura', 'diseno_unas']], [9, 'Daniela', tx('Cabello'), ['corte', 'secado', 'tinte', 'mechas', 'peinado']], [10, 'Yuli', tx('Uñas'), ['manicura', 'pedicura', 'diseno_unas']], [11, 'Karen', tx('Maquillaje'), ['maquillaje', 'cejas']], [12, 'Milena', tx('Cabello'), ['corte', 'secado', 'tinte', 'mechas', 'peinado']], [13, 'Sara', tx('Uñas'), ['manicura', 'pedicura', 'diseno_unas']], [14, 'Nadia', tx('Rostro'), ['limpieza_facial']], [15, 'Lía', tx('Uñas'), ['pedicura']]]
    .map(([id, nombre, especialidad, especialidades]) => ({ id, salon_id: 1, nombre, especialidad, especialidades, activo: true, telefono: '', horario: {}, descanso: '', ausencias: '', rol: 'estilista', desde: dia(-200) }))
  const CLIENTAS = ['Mariela Soto', 'Andrea Ríos', 'Paola Vega', 'Kenia Batista', 'Laura Pérez', 'Ivette Chong', 'Dayana Ruiz', 'Marta Lam', 'Rosa Díaz', 'Yadira Gil']
  let n = 0
  // La próxima cita siempre queda un rato después de la hora en que se abre la demostración
  const luego = (min) => aHHMM(Math.min(22 * 60 + min / 4, Math.ceil(minDelDia(new Date().toISOString()) / 30) * 30 + min))
  // En el salón, cinco puestos siempre tienen movimiento a la hora en que se abre y uno espera confirmación
  const enVivo = (min) => aHHMM(Math.min(21 * 60, Math.max(10 * 60, Math.round(minDelDia(new Date().toISOString()) / 5) * 5)) + min)
  const cita = (d, hora, claves, estado, quien, extra = {}) => {
    const total = claves.reduce((s, k) => s + SERV[k][1] * 100, 0), min = claves.reduce((s, k) => s + SERV[k][2], 0), ini = a(d, hora)
    return { id: ++n, salon_id: 1, estado, inicio: ini, fin: new Date(+new Date(ini) + min * 60000).toISOString(), servicio_clave: claves[0], servicios: claves, clienta_id: `c${quien}`, clienta_nombre: CLIENTAS[quien], profesional_id: null, modalidad: PRO ? 'domicilio' : 'salon', direccion_servicio: PRO ? 'Calle 74, San Francisco' : null, precio_centavos: total, subtotal_centavos: total, descuento_centavos: 0, pagada: estado === 'completada', metodo_pago: estado === 'completada' ? 'yappy' : null, origen: 'app', nota: '', created_at: a(Math.min(d, 0) - 2, '10:00'), ...extra }
  }
  // La semana que viene, con la agenda casi llena; los huecos dejan sitio a las dos citas por confirmar
  const TURNOS = [['09:00', ['corte', 'secado'], 9], ['10:30', ['manicura'], 10], ['12:00', ['limpieza_facial'], 14], ['13:30', ['peinado'], 12], ['15:00', ['pedicura'], 15], ['16:30', ['maquillaje'], 11]]
  const proximas = PRO ? [] : [1, 2, 3, 4, 5, 6].flatMap((d) => TURNOS.map(([hora, claves, pro], i) => ({ d, hora, claves, pro, i })))
    .filter(({ d, i }) => !(d === 1 && [1, 2].includes(i)) && !(d === 2 && i === 5) && (d * 2 + i) % 9 !== 0)
    .map(({ d, hora, claves, pro, i }) => cita(d, hora, claves, 'aceptada', (d * 3 + i) % CLIENTAS.length, { profesional_id: pro }))
  const citas = PRO
    ? [cita(0, luego(60), ['pedicura'], 'aceptada', 0), cita(0, luego(180), ['manicura'], 'aceptada', 1), cita(2, '11:00', ['manicura', 'pedicura'], 'solicitada', 4), cita(3, '15:00', ['diseno_unas'], 'solicitada', 2), cita(1, '16:00', ['pedicura'], 'solicitada', 6), cita(4, '09:30', ['manicura'], 'solicitada', 7), cita(1, '14:00', ['manicura'], 'solicitada', 8, { nota: tx('Gel o semipermanente, uñas cortas'), reprogramada_de: 1 }), cita(2, '16:30', ['manicura', 'diseno_unas'], 'solicitada', 3), cita(3, '10:00', ['pedicura'], 'solicitada', 9), cita(5, '11:00', ['manicura', 'pedicura', 'diseno_unas'], 'solicitada', 1), cita(6, '15:30', ['manicura'], 'solicitada', 0), cita(7, '17:00', ['pedicura'], 'solicitada', 5), cita(1, '10:00', ['diseno_unas'], 'aceptada', 5),
      ...Array.from({ length: 12 }, (_, i) => cita(-2 - i * 2, '10:00', [['manicura', 'pedicura', 'diseno_unas'][i % 3]], 'completada', i % 9))]
    : [cita(0, enVivo(35), ['manicura'], 'solicitada', 0, { profesional_id: 8 }), cita(0, enVivo(-25), ['limpieza_facial'], 'aceptada', 4, { profesional_id: 14 }), cita(0, enVivo(-50), ['pedicura'], 'aceptada', 3, { profesional_id: 15 }), cita(0, enVivo(-40), ['corte', 'secado'], 'aceptada', 8, { profesional_id: 12 }), cita(0, enVivo(60), ['peinado'], 'aceptada', 9, { profesional_id: 12 }), cita(0, enVivo(-10), ['manicura', 'pedicura'], 'aceptada', 7, { profesional_id: 13 }), cita(0, [enVivo(30), '15:00'].sort()[1], ['peinado'], 'aceptada', 5, { profesional_id: 9 }), cita(0, '09:00', ['corte'], 'aceptada', 0, { profesional_id: 9 }), cita(0, '10:30', ['tinte'], 'aceptada', 1, { profesional_id: 9 }), cita(0, '14:00', ['secado'], 'aceptada', 2, { profesional_id: 9 }), cita(0, '09:30', ['manicura'], 'aceptada', 3, { profesional_id: 10 }), cita(0, '11:00', ['pedicura'], 'aceptada', 4, { profesional_id: 10 }), cita(0, '15:00', ['diseno_unas'], 'aceptada', 5, { profesional_id: 10 }), cita(0, enVivo(-20), ['maquillaje'], 'aceptada', 6, { profesional_id: 11 }),
      ...proximas,
      cita(1, '11:00', ['manicura', 'pedicura'], 'solicitada', 8), cita(2, '16:00', ['corte'], 'solicitada', 9),
      ...Array.from({ length: 24 }, (_, i) => cita(-1 - i, ['10:00', '11:00', '15:00'][i % 3], [['corte', 'manicura', 'maquillaje', 'tinte'][i % 4]], 'completada', i % 9, { profesional_id: [9, 10, 11, 9][i % 4] }))]
  const hechas = citas.filter((c) => c.estado === 'completada')
  // Lo de hoy avanza con el reloj: lo que ya pasó sale atendido y lo de ahora, en curso
  const ahora = new Date().toISOString()
  for (const c of citas) if (c.estado === 'aceptada' && c.inicio < ahora) Object.assign(c, c.fin < ahora ? { estado: 'completada', pagada: true, metodo_pago: 'yappy', pagada_en: c.fin } : { estado: 'en_curso' })
  const resenas = [[5, tx('Llegó puntual y quedaron perfectas.'), tx('¡Gracias! Te esperamos pronto.')], [5, tx('Muy amable, volveré.'), null], [4, tx('Todo bien, solo tardó un poco.'), null]]
    .map(([estrellas, comentario, respuesta], i) => ({ id: i + 1, cita_id: hechas[i].id, salon_id: 1, autora_id: hechas[i].clienta_id, autora_nombre: hechas[i].clienta_nombre.split(' ')[0], estrellas, etiquetas: [], comentario, respuesta_salon: respuesta, visible: true, created_at: a(-1 - i * 3, '18:00') }))
  const pref = PRO ? 'VALERI' : 'LIRIO'
  const promo = (id, tipo, titulo, codigo, descuento_tipo, valor, dias, extra = {}) => ({ id, salon_id: 1, tipo, titulo, codigo, descuento_tipo, valor, descripcion: '', servicios: [], saldo_centavos: null, minimo_centavos: 0, solo_primera_cita: false, solo_domicilio: false, dias_semana: [], hora_desde: null, hora_hasta: null, valida_desde: dia(-5), valida_hasta: dia(dias), usos_max: null, usos_por_clienta: 1, publica: tipo === 'promo_mes', activa: true, para_nombre: null, created_at: a(-5, '09:00'), ...extra })
  return {
    salones: [salon], servicios, servicios_salon, equipo, citas, resenas,
    promociones: [promo(1, 'promo_mes', tx('15 % en manicure'), `${pref}-15`, 'porcentaje', 15, 30, { servicios: ['manicura'] }), promo(2, 'cupon', tx('Clientas fieles'), `${pref}-FIEL`, 'monto', 500, 60), promo(3, 'tarjeta_regalo', tx('Tarjeta de regalo'), `${pref}-REGALO`, 'saldo', 0, 365, { saldo_centavos: 5000, para_nombre: 'Laura' })],
    canjes: [{ id: 1, promocion_id: 1, cita_id: hechas[0].id, salon_id: 1, clienta_id: 'c0', descuento_centavos: 180, estado: 'aplicado', created_at: a(-2, '10:00') }],
    notas_clienta: [{ salon_id: 1, clienta_id: hechas[0].clienta_id, nota: tx('Prefiere tonos nude y uñas cortas.') }],
    eventos: PRO ? [{ id: 1, salon_id: 1, solicitud_id: 1, clienta_id: 'c4', tipo: 'cumpleanos', titulo: tx('Cumpleaños de Kenia'), fecha: dia(18), hora: '17:00:00', lugar: 'domicilio', zona: 'San Francisco', direccion: null, personas: 5, grupos: [{ rol: 'cumpleanera', cantidad: 1, servicios: ['manicura', 'pedicura'] }, { rol: 'invitada', cantidad: 4, servicios: ['manicura'] }], pide_prueba: false, presupuesto_centavos: 12000, nota_clienta: tx('Queremos tonos rosados. Hay mesa y buena luz.'), contacto_nombre: 'Kenia Batista', contacto: '6000-0000', idioma: 'es', estado: 'nueva', detalle: [], cronograma: [], estilistas: 1, total_centavos: 0, anticipo_centavos: 0, anticipo_recibido: false, mensaje: '', condiciones: '', notas: '', created_at: a(-1, '12:00') }]
      : [{ id: 2, salon_id: 1, solicitud_id: 1, clienta_id: 'c1', tipo: 'quince', titulo: tx('15 años de Sofía'), fecha: dia(32), hora: '16:00:00', lugar: 'salon', zona: '', direccion: null, personas: 4, grupos: [{ rol: 'quinceanera', cantidad: 1, servicios: ['peinado', 'maquillaje'] }, { rol: 'mama', cantidad: 1, servicios: ['peinado', 'maquillaje'] }, { rol: 'dama', cantidad: 2, servicios: ['peinado'] }], pide_prueba: true, presupuesto_centavos: null, nota_clienta: tx('Sofía quiere un peinado recogido.'), contacto_nombre: 'Andrea Ríos', contacto: '6000-0000', idioma: 'es', estado: 'nueva', detalle: [], cronograma: [], estilistas: 1, total_centavos: 0, anticipo_centavos: 0, anticipo_recibido: false, mensaje: '', condiciones: '', notas: '', created_at: a(-1, '15:00') }, { id: 1, salon_id: 1, clienta_id: 'c4', tipo: 'boda', titulo: tx('Boda de Laura'), fecha: dia(40), hora: '10:00', lugar: 'salon', direccion: null, personas: 5, contacto_nombre: 'Laura Pérez', contacto: '6000-0000', prueba_fecha: null, estado: 'nueva', detalle: [], total_centavos: 0, anticipo_centavos: 0, anticipo_recibido: false, notas: tx('Novia y cuatro damas'), created_at: a(-1, '12:00') }],
    visitas_perfil: Array.from({ length: 260 }, (_, i) => ({ id: i + 1, salon_id: 1, tipo: i % 4 ? 'perfil' : 'reserva', created_at: a(-(i % 28), '12:00') })),
    nps: [{ id: 1, salon_id: 1, periodo: hoyISO().slice(0, 7), nota: 9 }], certificados: PRO ? mios.map((k) => ({ salon_id: 1, servicio_clave: k, nombre: 'certificado.jpg', created_at: a(-1, '10:00') })) : [], documentos_negocio: (PRO ? ['identidad', 'ruc_aviso'] : ['aviso_operacion', 'ruc', 'identidad']).map((tipo) => ({ salon_id: 1, tipo, estado: 'aprobado', nota: '', subido_en: a(-75, '10:00'), revisado_en: a(-74, '10:00') })), bloqueos: [], vinculos_pro: [], invitaciones_pro: [], ajustes_avisos: [], dispositivos_push: [],
    notificaciones: [...hechas.slice(0, 1).map((c) => ({ tipo: 'resena', cita_id: c.id, datos: { estrellas: 5, nombre: c.clienta_nombre.split(' ')[0] }, min: 1500, leida: true })),
      ...citas.filter((c) => c.estado === 'solicitada').slice(0, 2).map((c, i) => ({ tipo: 'solicitud', cita_id: c.id, datos: { nombre: c.clienta_nombre.split(' ')[0], servicios: c.servicios, inicio: c.inicio, modalidad: c.modalidad }, min: 40 - i * 32 }))]
      .map(({ min, leida, ...x }, i) => { const en = new Date(Date.now() - min * 60000).toISOString(); return { id: i + 1, salon_id: 1, usuario_id: YO, rol: 'negocio', evento_id: null, creada: en, enviada_en: en, leida_en: leida ? en : null, ...x } }),
  }
}

let T
const datos = () => (T ??= crearDatos())
const copia = (x) => structuredClone(x)

function consulta(tabla) {
  const filtros = []
  let accion = 'leer', carga = null, una = false, orden = null
  const f = (prueba) => { filtros.push(prueba); return q }
  const q = {
    select: () => q, limit: () => q,
    order: (k, o = {}) => { orden = [k, o.ascending === false ? -1 : 1]; return q },
    single: () => { una = true; return q }, maybeSingle: () => { una = true; return q },
    eq: (k, v) => f((r) => r[k] === v), neq: (k, v) => f((r) => r[k] !== v), in: (k, v) => f((r) => v.includes(r[k])),
    is: (k, v) => f((r) => (r[k] ?? null) === v), gte: (k, v) => f((r) => r[k] >= v), gt: (k, v) => f((r) => r[k] > v), lte: (k, v) => f((r) => r[k] <= v), lt: (k, v) => f((r) => r[k] < v),
    insert: (x) => { accion = 'crear'; carga = x; return q }, update: (x) => { accion = 'cambiar'; carga = x; return q },
    upsert: (x, o) => { const l = (datos()[tabla] ??= []), i = l.findIndex((r) => r[o.onConflict] === x[o.onConflict]); if (i < 0) l.push(copia(x)); else l[i] = copia(x); return Promise.resolve({ data: null, error: null }) }, delete: () => { accion = 'borrar'; return q },
    then: (bien, mal) => Promise.resolve().then(() => {
      const lista = (datos()[tabla] ??= [])
      const pasa = (r) => filtros.every((p) => p(r))
      let filas
      if (accion === 'crear') { filas = [carga].flat().map((x) => completar(tabla, x, lista)); lista.push(...filas) }
      else if (accion === 'cambiar') { filas = lista.filter(pasa); filas.forEach((r) => { if (carga.pagada && !r.pagada) r.pagada_en = new Date().toISOString(); if (tabla === 'citas') alTerminar(r, carga); if (tabla === 'eventos' && carga.estado === 'cotizada') r.cotizada_en = new Date().toISOString(); Object.assign(r, copia(carga)) }) }
      else if (accion === 'borrar') { filas = []; datos()[tabla] = lista.filter((r) => !pasa(r)) }
      else { filas = lista.filter(pasa); if (orden) filas = [...filas].sort((x, y) => (x[orden[0]] > y[orden[0]] ? 1 : x[orden[0]] < y[orden[0]] ? -1 : 0) * orden[1]) }
      filas = copia(filas)
      return { data: una ? filas[0] ?? null : filas, error: null }
    }).then(bien, mal),
  }
  return q
}

// Igual que la base de datos: al terminar la última cita de hoy, la independiente vuelve a «Disponible»
function alTerminar(r, carga) {
  if (!PRO || !['completada', 'no_show'].includes(carga.estado) || !['aceptada', 'en_curso'].includes(r.estado)) return
  const dia = (x) => new Date(x).toLocaleDateString('en-CA', { timeZone: 'America/Panama' })
  if (!datos().citas.some((c) => c.id !== r.id && ['aceptada', 'en_curso'].includes(c.estado) && dia(c.inicio) === hoyISO())) datos().salones[0].activo = true
}

// Valores que en la app real pone la base de datos
function completar(tabla, x, lista) {
  const fila = { id: Math.max(0, ...lista.map((r) => r.id ?? 0)) + 1, created_at: new Date().toISOString(), activo: true, activa: true, ...copia(x) }
  if (tabla === 'citas') {
    const claves = fila.servicios?.length ? fila.servicios : [fila.servicio_clave]
    const mios = claves.map((k) => datos().servicios_salon.find((s) => s.servicio_clave === k)).filter(Boolean)
    const total = mios.reduce((s, m) => s + m.precio_centavos, 0)
    Object.assign(fila, { servicios: claves, servicio_clave: claves[0], precio_centavos: total, subtotal_centavos: total, descuento_centavos: 0, pagada: false, fin: new Date(+new Date(fila.inicio) + mios.reduce((s, m) => s + m.duracion_min, 0) * 60000).toISOString() })
    fila.clienta_id ??= `n${fila.id}`; fila.estado ??= 'aceptada'
  }
  if (tabla === 'reportes') Object.assign(fila, { usuario_id: 'demo', estado: 'recibido' })
  if (tabla === 'servicios_salon') fila.revision = PRO ? 'en_revision' : 'aprobado'
  if (tabla === 'eventos') Object.assign(fila, { estado: 'nueva', detalle: [], total_centavos: 0, anticipo_centavos: 0, anticipo_recibido: false, notas: '', ...copia(x) })
  if (tabla === 'equipo') Object.assign(fila, { especialidades: [], horario: {}, descanso: '', ausencias: '', rol: 'estilista', desde: hoyISO(), telefono: '', ...copia(x) })
  if (tabla === 'promociones') Object.assign(fila, { descripcion: '', minimo_centavos: 0, usos_max: null, usos_por_clienta: 1, valida_desde: hoyISO(), hora_desde: null, hora_hasta: null, dias_semana: [], servicios: [], ...copia(x) })
  if (tabla === 'invitaciones_pro') Object.assign(fila, { codigo: 'DEMO24', usada_en: null, vence: new Date(Date.now() + 7 * 864e5).toISOString(), ...copia(x) })
  return fila
}

const noDisponible = async () => ({ data: null, error: { message: tx('No disponible en la demostración'), code: 'DEMO' } })
export const apiDemo = {
  from: consulta,
  rpc: async (nombre, p) => {
    if (nombre === 'guardar_sillas') {
      datos().sillas = p.p_sillas.map((s, i) => ({ id: s.id ?? Date.now() + i, salon_id: 1, nombre: s.nombre, orden: i + 1 }))
      datos().sillas_equipo = p.p_sillas.flatMap((s, i) => s.equipo.map((e) => ({ equipo_id: e, silla_id: datos().sillas[i].id, salon_id: 1 })))
      return { data: null, error: null }
    }
    if (nombre === 'celular_de_cita') return { data: '6000-0000', error: null }
    if (nombre === 'lugar_de_cita') return { data: 'Casa', error: null }
    if (nombre === 'atender_ahora') {
      const c = datos().citas.find((x) => x.id === p.p_cita), salto = +new Date(c.inicio) - Date.now(), antes = (x) => new Date(+new Date(x) - salto).toISOString()
      for (const t of (datos().cita_tareas ?? []).filter((x) => x.cita_id === c.id)) Object.assign(t, { inicio: antes(t.inicio), fin: antes(t.fin) })
      Object.assign(c, { estado: 'en_curso', inicio_agendado: c.inicio, inicio: antes(c.inicio), fin: antes(c.fin) })
      return { data: null, error: null }
    }
    if (nombre !== 'validar_codigo') return noDisponible()
    const x = datos().promociones.find((r) => r.codigo === String(p.p_codigo).toUpperCase() && r.activa)
    return { data: x ? { valido: true, titulo: x.titulo, salon: datos().salones[0].nombre, saldo_centavos: x.saldo_centavos, valida_hasta: x.valida_hasta } : { valido: false, motivo: tx('Ese código no existe en la demostración') }, error: null }
  },
  auth: {
    getSession: async () => ({ data: { session: { user: { id: 'demo', name: PRO ? 'Valeria' : tx('Dueña de ejemplo'), email: tx('demostración'), twoFactorEnabled: true } } } }),
    getMethods: async () => ({ data: null }),
    signOut: async () => { window.location.href = '/web/negocios/' },
    signIn: { email: noDisponible, social: noDisponible }, signUp: { email: noDisponible }, requestPasswordReset: noDisponible,
    twoFactor: { disable: noDisponible, enable: noDisponible, generateBackupCodes: noDisponible, sendOtp: noDisponible, verifyOtp: noDisponible, verifyBackupCode: noDisponible, verifyTotp: noDisponible },
  },
}
