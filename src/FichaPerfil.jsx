// Ficha del negocio que ve la clienta: calificación a primera vista, datos clave, reseñas, certificación e información
import { ComoLlegar } from './ComoLlegar.jsx'
import { listaIdiomas } from './Idiomas.jsx'
import { dinero, hora12, promedio } from './util.js'
import { servicioNombre, IDIOMAS } from './i18n.js'
import { mediosDe } from './negocio.js'

const T = {
  es: {
    indep: 'Profesional independiente', salon: 'Salón', va: 'Va a tu casa', nuevo: 'Nuevo en For Her', aun: 'Aún sin reseñas', n1: '1 reseña', nn: '{n} reseñas', destacan: 'Lo que más destacan', de: '{a} de {b} clientas',
    sv1: '1 servicio', svn: '{n} servicios', desde: 'Desde {x}', hoy: 'Hoy', habla: 'Habla', ver_resenas: 'Ver las reseñas', estrellas: '{x} de 5 estrellas', basado: 'Según {n}', todas_citas: 'Solo opina quien tuvo una cita con For Her.',
    equipo_q: '¿Con quién quieres atenderte?', equipo_txt: 'Es opcional. Si no tienes preferencia, el salón asigna a quien esté disponible.',
    c_ver: 'Verificación', c_ver_si: 'Verificada por For Her', c_ver_txt_i: 'Revisamos que la profesional exista y sea quien dice ser antes de publicar su perfil.', c_ver_txt_s: 'Revisamos que el salón exista y sea quien dice ser antes de publicar su perfil.', c_ver_no: 'Verificación en proceso',
    c_serv: 'Certificados por servicio', c_serv_txt: 'Cada servicio se publica solo cuando For Her revisó el certificado que lo respalda.', c_rev: 'Certificado revisado · {f}', c_sin: 'Sin fecha de revisión publicada',
    c_demo: 'Este es un perfil de ejemplo: no tiene certificados reales.', c_nivel: 'Nivel For Her', c_nivel_no: 'Todavía no tiene un nivel. Se gana con evaluación y buen historial; no se compra.', c_nivel_txt: 'Es igual para salones e independientes.',
    n1t: 'Certificada', n1d: 'Cumple el estándar de técnica, higiene y servicio.', n2t: 'Experta', n2d: 'Prueba práctica, 6 meses en For Her y 30 reseñas con 4,5 o más.', n3t: 'Excelencia', n3d: 'Auditada en persona, 12 meses y 100 reseñas con 4,7 o más.',
    i_zona: 'Zona', i_dir: 'Dirección', i_llega: 'Llega hasta', i_hor: 'Horario', i_pago: 'Recibe pagos con', i_tel: 'Teléfono', i_contacto: 'El teléfono y la ubicación exacta se comparten cuando tu cita está aceptada.', i_como: 'Cómo llegar',
  },
  en: {
    indep: 'Independent professional', salon: 'Salon', va: 'Comes to you', nuevo: 'New on For Her', aun: 'No reviews yet', n1: '1 review', nn: '{n} reviews', destacan: 'What clients praise most', de: '{a} of {b} clients',
    sv1: '1 service', svn: '{n} services', desde: 'From {x}', hoy: 'Today', habla: 'Speaks', ver_resenas: 'See the reviews', estrellas: '{x} out of 5 stars', basado: 'Based on {n}', todas_citas: 'Only people who had a For Her appointment can review.',
    equipo_q: 'Who would you like to see?', equipo_txt: 'Optional. With no preference, the salon assigns whoever is available.',
    c_ver: 'Verification', c_ver_si: 'Verified by For Her', c_ver_txt_i: 'We check that the professional exists and is who they say they are before publishing the profile.', c_ver_txt_s: 'We check that the salon exists and is who it says it is before publishing the profile.', c_ver_no: 'Verification in progress',
    c_serv: 'Certificates by service', c_serv_txt: 'Each service is published only after For Her reviews the certificate behind it.', c_rev: 'Certificate reviewed · {f}', c_sin: 'No published review date',
    c_demo: 'This is a sample profile: it has no real certificates.', c_nivel: 'For Her level', c_nivel_no: 'No level yet. It is earned through evaluation and a good track record; it cannot be bought.', c_nivel_txt: 'The same scale applies to salons and independent professionals.',
    n1t: 'Certified', n1d: 'Meets the standard for technique, hygiene and service.', n2t: 'Expert', n2d: 'Practical test, 6 months on For Her and 30 reviews at 4.5 or higher.', n3t: 'Excellence', n3d: 'Audited in person, 12 months and 100 reviews at 4.7 or higher.',
    i_zona: 'Area', i_dir: 'Address', i_llega: 'Travels up to', i_hor: 'Hours', i_pago: 'Accepts', i_tel: 'Phone', i_contacto: 'The phone number and exact location are shared once your appointment is accepted.', i_como: 'Directions',
  },
  pt: {
    indep: 'Profissional independente', salon: 'Salão', va: 'Vai até você', nuevo: 'Novo no For Her', aun: 'Ainda sem avaliações', n1: '1 avaliação', nn: '{n} avaliações', destacan: 'O que mais elogiam', de: '{a} de {b} clientes',
    sv1: '1 serviço', svn: '{n} serviços', desde: 'A partir de {x}', hoy: 'Hoje', habla: 'Fala', ver_resenas: 'Ver as avaliações', estrellas: '{x} de 5 estrelas', basado: 'Com base em {n}', todas_citas: 'Só avalia quem teve um horário pelo For Her.',
    equipo_q: 'Com quem você quer ser atendida?', equipo_txt: 'É opcional. Sem preferência, o salão indica quem estiver disponível.',
    c_ver: 'Verificação', c_ver_si: 'Verificado pelo For Her', c_ver_txt_i: 'Conferimos que a profissional existe e é quem diz ser antes de publicar o perfil.', c_ver_txt_s: 'Conferimos que o salão existe e é quem diz ser antes de publicar o perfil.', c_ver_no: 'Verificação em andamento',
    c_serv: 'Certificados por serviço', c_serv_txt: 'Cada serviço só é publicado depois que o For Her confere o certificado.', c_rev: 'Certificado conferido · {f}', c_sin: 'Sem data de revisão publicada',
    c_demo: 'Este é um perfil de exemplo: não tem certificados reais.', c_nivel: 'Nível For Her', c_nivel_no: 'Ainda não tem nível. Conquista-se com avaliação e bom histórico; não se compra.', c_nivel_txt: 'A escala é a mesma para salões e independentes.',
    n1t: 'Certificada', n1d: 'Cumpre o padrão de técnica, higiene e serviço.', n2t: 'Especialista', n2d: 'Prova prática, 6 meses no For Her e 30 avaliações com 4,5 ou mais.', n3t: 'Excelência', n3d: 'Auditada pessoalmente, 12 meses e 100 avaliações com 4,7 ou mais.',
    i_zona: 'Região', i_dir: 'Endereço', i_llega: 'Atende até', i_hor: 'Horário', i_pago: 'Aceita', i_tel: 'Telefone', i_contacto: 'O telefone e a localização exata são compartilhados quando seu horário é aceito.', i_como: 'Como chegar',
  },
}
export const textoFicha = (lang) => (k, v = {}) => Object.entries(v).reduce((s, [a, b]) => s.replace(`{${a}}`, b), T[lang]?.[k] ?? T.es[k])
const LOC = { es: 'es-PA', en: 'en-US', pt: 'pt-BR' }
const cifra = (x, lang) => x.toLocaleString(LOC[lang] ?? 'es-PA', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const cuantas = (n, f) => (n === 1 ? f('n1') : f('nn', { n }))
const rangoHoras = (s, lang) => [s.hora_apertura, s.hora_cierre].map((h) => hora12(h.slice(0, 5), lang).join(' ').trim()).join(' – ')

const ICO = {
  pin: 'M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11zM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', reloj: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7.5V12l3 2',
  escudo: 'M12 3l7 2.8v5.4c0 4.6-2.9 8-7 9.8-4.1-1.8-7-5.2-7-9.8V5.8zM9 12l2.2 2.2L15.2 10', check: 'M5 12l5 5 9-10',
}
const Ico = ({ n, s = 16 }) => <svg viewBox="0 0 24 24" width={s} height={s} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICO[n]} /></svg>
const ESTRELLA = 'M12 2.6l2.9 6 6.5.9-4.7 4.6 1.1 6.5L12 17.5l-5.8 3.1 1.1-6.5L2.6 9.5l6.5-.9z'
const Cinco = ({ s }) => [0, 1, 2, 3, 4].map((i) => <svg key={i} viewBox="0 0 24 24" width={s} height={s} aria-hidden="true"><path d={ESTRELLA} fill="currentColor" /></svg>)
// Estrellas con relleno exacto: 4,6 se ve como 4,6 y no como 5
export function EstrellasExactas({ valor, s = 18, nombre }) {
  return <span className="fp-estrellas" role="img" aria-label={nombre}><span><Cinco s={s} /></span><span style={{ width: `${(valor / 5) * 100}%` }}><Cinco s={s} /></span></span>
}

// Lo que más marcan las clientas al calificar
function destacado(resenas) {
  const n = {}
  for (const r of resenas) if (r.estrellas >= 4) for (const e of (r.etiquetas ?? []).filter((x) => x.startsWith('etq_'))) n[e] = (n[e] ?? 0) + 1
  return Object.entries(n).sort((a, b) => b[1] - a[1])[0]
}

export function CabeceraFicha({ t, lang, salon, resenas, precios, distancia, onPestana }) {
  const f = textoFicha(lang), indep = salon.tipo === 'independiente', prom = promedio(resenas), mejor = resenas.length > 2 ? destacado(resenas) : null // con una o dos opiniones no hay tendencia
  const desde = precios.length ? Math.min(...precios.map((p) => p.precio_centavos)) : null
  const habla = IDIOMAS.filter((i) => (salon.idiomas ?? ['es']).includes(i.code))
  return (
    <div className="fp">
      <div className="fp-puntaje">
        <button onClick={() => onPestana('resenas')} aria-label={prom ? `${f('estrellas', { x: cifra(prom, lang) })}. ${f('ver_resenas')}` : f('aun')}>
          {prom ? <><b className="fp-cifra">{cifra(prom, lang)}</b><span><EstrellasExactas valor={prom} /><small>{cuantas(resenas.length, f)}</small></span></>
            : <span><b>{f('nuevo')}</b><small>{f('aun')}</small></span>}
        </button>
        <i aria-hidden="true" />
        {mejor ? <button onClick={() => onPestana('resenas')}><span><small>{f('destacan')}</small><b>{t(mejor[0])}</b><small>{f('de', { a: mejor[1], b: resenas.length })}</small></span></button>
          : <button onClick={() => onPestana('servicios')}><span><small>{precios.length === 1 ? f('sv1') : f('svn', { n: precios.length })}</small><b>{desde != null && f('desde', { x: dinero(desde) })}</b></span></button>}
      </div>
      <ul className="fp-datos">
        <li><Ico n="pin" />{distancia.toFixed(1)} {t('km')}{salon.zona_texto && <span> · {salon.zona_texto}</span>}</li>
        <li><Ico n="reloj" />{f('hoy')} {rangoHoras(salon, lang)}</li>
        {salon.verificado && !salon.es_demo && <li><button onClick={() => onPestana('certificacion')}><Ico n="escudo" />{f('c_ver_si')}</button></li>}
      </ul>
      <p className="fp-habla"><span>{f('habla')}</span>{habla.map((i) => <b key={i.code} lang={i.code}>{i.nombre}</b>)}{indep && <em>{f('va')}</em>}</p>
    </div>
  )
}
export const tipoFicha = (salon, lang) => textoFicha(lang)(salon.tipo === 'independiente' ? 'indep' : 'salon')

// Resumen de reseñas: promedio, reparto por estrellas y lo que más destacan
export function ResumenResenas({ t, lang, resenas }) {
  const f = textoFicha(lang), prom = promedio(resenas), n = {}
  if (!prom) return null
  for (const r of resenas) for (const e of (r.etiquetas ?? []).filter((x) => x.startsWith('etq_'))) n[e] = (n[e] ?? 0) + 1
  const marcas = Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 4)
  return (
    <div className="fp-resumen">
      <div className="fp-reparto">
        <div><b className="fp-cifra">{cifra(prom, lang)}</b><EstrellasExactas valor={prom} s={16} /><small>{f('basado', { n: cuantas(resenas.length, f) })}</small></div>
        <ul>{[5, 4, 3, 2, 1].map((k) => { const pct = Math.round((resenas.filter((r) => r.estrellas === k).length / resenas.length) * 100); return <li key={k}><span>{k} ★</span><i><u style={{ width: `${pct}%` }} /></i><span>{pct} %</span></li> })}</ul>
      </div>
      {marcas.length > 0 && <p className="fp-marcas">{marcas.map(([k, c]) => <span key={k}>{t(k)} <b>{c}</b></span>)}</p>}
      <small>{f('todas_citas')}</small>
    </div>
  )
}

const Mariposas = ({ n }) => <span className="fp-nivel-ico" aria-hidden="true">{Array.from({ length: n }, (_, i) => <svg key={i} viewBox="0 0 24 24" width="14" height="14"><path d={ESTRELLA} fill="currentColor" /></svg>)}</span>

export function Certificacion({ lang, salon, precios }) {
  const f = textoFicha(lang), indep = salon.tipo === 'independiente'
  const fecha = (x) => new Date(x).toLocaleDateString(LOC[lang] ?? 'es-PA', { timeZone: 'America/Panama', month: 'long', year: 'numeric' })
  return (
    <div className="fp-cert">
      {salon.es_demo ? <p className="i4-aviso">{f('c_demo')}</p> : (
        <section><h3>{f('c_ver')}</h3><p className={salon.verificado ? 'fp-si' : ''}><Ico n="escudo" s={20} /><span><b>{f(salon.verificado ? 'c_ver_si' : 'c_ver_no')}</b><small>{f(indep ? 'c_ver_txt_i' : 'c_ver_txt_s')}</small></span></p></section>
      )}
      {indep && <section><h3>{f('c_serv')}</h3><small>{f('c_serv_txt')}</small>
        {!salon.es_demo && <ul>{precios.map((p) => <li key={p.servicio_clave} className={p.revision_en ? 'fp-si' : ''}><Ico n={p.revision_en ? 'check' : 'reloj'} s={18} /><span><b>{servicioNombre(p.servicio_clave, lang)}</b><small>{p.revision_en ? f('c_rev', { f: fecha(p.revision_en) }) : f('c_sin')}</small></span></li>)}</ul>}
      </section>}
      <section><h3>{f('c_nivel')}</h3><small>{!salon.es_demo && `${f('c_nivel_no')} `}{f('c_nivel_txt')}</small>
        <ol>{[1, 2, 3].map((k) => <li key={k}><Mariposas n={k} /><span><b>{f(`n${k}t`)}</b><small>{f(`n${k}d`)}</small></span></li>)}</ol>
      </section>
    </div>
  )
}

export function InfoFicha({ t, lang, salon }) {
  const f = textoFicha(lang), indep = salon.tipo === 'independiente'
  const filas = [
    [f(indep ? 'i_zona' : 'i_dir'), salon.direccion || salon.zona_texto],
    salon.ofrece_domicilio && Number(salon.radio_km) > 0 && [f('i_llega'), `${Number(salon.radio_km)} ${t('km')}`],
    [f('i_hor'), rangoHoras(salon, lang)], [f('i_pago'), mediosDe(salon).map((k) => t(`mp_${k}`)).join(', ')], [f('habla'), listaIdiomas(salon.idiomas)],
    salon.telefono && [f('i_tel'), salon.telefono], salon.yappy && ['Yappy', salon.yappy],
  ].filter(Boolean)
  return (
    <div className="info-salon">
      {salon.descripcion && <p>{salon.descripcion}</p>}
      <dl>{filas.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
      {!indep && <ComoLlegar t={t} salon={salon} className="btn secundario con-mapa" />}
      {indep && !salon.telefono && <small>{f('i_contacto')}</small>}
    </div>
  )
}
