// Ficha del negocio que ve la clienta: calificación y distancia a primera vista, reseñas, certificación e información
import { Escudo } from './Escudo.jsx'
import { ComoLlegar } from './ComoLlegar.jsx'
import { listaIdiomas } from './Idiomas.jsx'
import { dinero, hora12, promedio } from './util.js'
import { servicioNombre } from './i18n.js'
import { mediosDe } from './negocio.js'

const T = {
  es: {
    indep: 'Profesional independiente', salon: 'Salón', va: 'Va a tu casa', nuevo: 'Nuevo en For Her', aun: 'Aún sin reseñas', n1: '1 reseña', nn: '{n} reseñas',
    habla: 'Habla', ver_resenas: 'Ver las reseñas', estrellas: '{x} de 5 estrellas', basado: 'Según {n}', todas_citas: 'Solo opina quien tuvo una cita con For Her.',
    equipo_q: '¿Con quién quieres atenderte?', equipo_txt: 'Es opcional. Si no tienes preferencia, el salón asigna a quien esté disponible.',
    c_ver: 'Verificación', c_ver_si: 'Verificada por For Her', c_ver_txt_i: 'Revisamos que la profesional exista y sea quien dice ser antes de publicar su perfil.', c_ver_txt_s: 'Revisamos que el salón exista y sea quien dice ser antes de publicar su perfil.', c_ver_no: 'Verificación en proceso',
    c_serv: 'Certificados por servicio', c_serv_txt: 'Cada servicio se publica solo cuando For Her revisó el certificado que lo respalda.', c_rev: 'Certificado revisado · {f}', c_sin: 'Sin fecha de revisión publicada',
    c_demo: 'Este es un perfil de ejemplo: no tiene certificados reales.', c_nivel: 'Nivel For Her', c_nivel_no: 'Empieza en Asociada y sube con evaluación y buen historial; no se compra. Todavía no mostramos cuál tiene cada servicio.', c_nivel_txt: 'El nivel es por servicio, igual para salones e independientes.',
    n0t: 'Asociada', n0d: 'For Her revisó y aprobó los documentos que lo respaldan.', n1t: 'Certificada', n1d: 'Cumple el estándar de técnica, higiene y servicio.', n2t: 'Experta', n2d: 'Prueba práctica, 6 meses en For Her y 30 reseñas con 4,5 o más.', n3t: 'Maestra', n3d: 'Auditada en persona, 12 meses y 100 reseñas con 4,7 o más.',
    i_zona: 'Zona', i_dir: 'Dirección', i_llega: 'Llega hasta', i_hor: 'Horario', i_pago: 'Recibe pagos con', i_tel: 'Teléfono', i_contacto: 'El teléfono se comparte cuando tu cita está aceptada.', i_como: 'Cómo llegar',
  },
  en: {
    indep: 'Independent professional', salon: 'Salon', va: 'Comes to you', nuevo: 'New on For Her', aun: 'No reviews yet', n1: '1 review', nn: '{n} reviews',
    habla: 'Speaks', ver_resenas: 'See the reviews', estrellas: '{x} out of 5 stars', basado: 'Based on {n}', todas_citas: 'Only people who had a For Her appointment can review.',
    equipo_q: 'Who would you like to see?', equipo_txt: 'Optional. With no preference, the salon assigns whoever is available.',
    c_ver: 'Verification', c_ver_si: 'Verified by For Her', c_ver_txt_i: 'We check that the professional exists and is who they say they are before publishing the profile.', c_ver_txt_s: 'We check that the salon exists and is who it says it is before publishing the profile.', c_ver_no: 'Verification in progress',
    c_serv: 'Certificates by service', c_serv_txt: 'Each service is published only after For Her reviews the certificate behind it.', c_rev: 'Certificate reviewed · {f}', c_sin: 'No published review date',
    c_demo: 'This is a sample profile: it has no real certificates.', c_nivel: 'For Her level', c_nivel_no: 'They start at Associate and rise with evaluation and a good track record; they cannot be bought. We do not show yet which one each service has.', c_nivel_txt: 'Levels are per service, the same for salons and independent professionals.',
    n0t: 'Associate', n0d: 'For Her reviewed and approved the documents behind it.', n1t: 'Certified', n1d: 'Meets the standard for technique, hygiene and service.', n2t: 'Expert', n2d: 'Practical test, 6 months on For Her and 30 reviews at 4.5 or higher.', n3t: 'Master', n3d: 'Audited in person, 12 months and 100 reviews at 4.7 or higher.',
    i_zona: 'Area', i_dir: 'Address', i_llega: 'Travels up to', i_hor: 'Hours', i_pago: 'Accepts', i_tel: 'Phone', i_contacto: 'The phone number is shared once your appointment is accepted.', i_como: 'Directions',
  },
  pt: {
    indep: 'Profissional independente', salon: 'Salão', va: 'Vai até você', nuevo: 'Novo no For Her', aun: 'Ainda sem avaliações', n1: '1 avaliação', nn: '{n} avaliações',
    habla: 'Fala', ver_resenas: 'Ver as avaliações', estrellas: '{x} de 5 estrelas', basado: 'Com base em {n}', todas_citas: 'Só avalia quem teve um horário pelo For Her.',
    equipo_q: 'Com quem você quer ser atendida?', equipo_txt: 'É opcional. Sem preferência, o salão indica quem estiver disponível.',
    c_ver: 'Verificação', c_ver_si: 'Verificado pelo For Her', c_ver_txt_i: 'Conferimos que a profissional existe e é quem diz ser antes de publicar o perfil.', c_ver_txt_s: 'Conferimos que o salão existe e é quem diz ser antes de publicar o perfil.', c_ver_no: 'Verificação em andamento',
    c_serv: 'Certificados por serviço', c_serv_txt: 'Cada serviço só é publicado depois que o For Her confere o certificado.', c_rev: 'Certificado conferido · {f}', c_sin: 'Sem data de revisão publicada',
    c_demo: 'Este é um perfil de exemplo: não tem certificados reais.', c_nivel: 'Nível For Her', c_nivel_no: 'Começa em Associada e sobe com avaliação e bom histórico; não se compra. Ainda não mostramos qual cada serviço tem.', c_nivel_txt: 'O nível é por serviço, igual para salões e independentes.',
    n0t: 'Associada', n0d: 'O For Her conferiu e aprovou os documentos que o respaldam.', n1t: 'Certificada', n1d: 'Cumpre o padrão de técnica, higiene e serviço.', n2t: 'Especialista', n2d: 'Prova prática, 6 meses no For Her e 30 avaliações com 4,5 ou mais.', n3t: 'Mestra', n3d: 'Auditada pessoalmente, 12 meses e 100 avaliações com 4,7 ou mais.',
    i_zona: 'Região', i_dir: 'Endereço', i_llega: 'Atende até', i_hor: 'Horário', i_pago: 'Aceita', i_tel: 'Telefone', i_contacto: 'O telefone é compartilhado quando seu horário é aceito.', i_como: 'Como chegar',
  },
}
export const textoFicha = (lang) => (k, v = {}) => Object.entries(v).reduce((s, [a, b]) => s.replace(`{${a}}`, b), T[lang]?.[k] ?? T.es[k])
const LOC = { es: 'es-PA', en: 'en-US', pt: 'pt-BR' }
const cifra = (x, lang) => x.toLocaleString(LOC[lang] ?? 'es-PA', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const cuantas = (n, f) => (n === 1 ? f('n1') : f('nn', { n }))
const rangoHoras = (s, lang) => [s.hora_apertura, s.hora_cierre].map((h) => hora12(h.slice(0, 5), lang).join(' ').trim()).join(' – ')

const ICO = {
  reloj: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7.5V12l3 2',
  escudo: 'M12 3l7 2.8v5.4c0 4.6-2.9 8-7 9.8-4.1-1.8-7-5.2-7-9.8V5.8zM9 12l2.2 2.2L15.2 10', check: 'M5 12l5 5 9-10',
}
const Ico = ({ n, s = 16 }) => <svg viewBox="0 0 24 24" width={s} height={s} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICO[n]} /></svg>
const ESTRELLA = 'M12 2.6l2.9 6 6.5.9-4.7 4.6 1.1 6.5L12 17.5l-5.8 3.1 1.1-6.5L2.6 9.5l6.5-.9z'
const Cinco = ({ s }) => [0, 1, 2, 3, 4].map((i) => <svg key={i} viewBox="0 0 24 24" width={s} height={s} aria-hidden="true"><path d={ESTRELLA} fill="currentColor" /></svg>)
// Estrellas con relleno exacto: 4,6 se ve como 4,6 y no como 5
export function EstrellasExactas({ valor, s = 18, nombre }) {
  return <span className="fp-estrellas" role="img" aria-label={nombre}><span><Cinco s={s} /></span><span style={{ width: `${(valor / 5) * 100}%` }}><Cinco s={s} /></span></span>
}

// Debajo del nombre solo va lo que ayuda a decidir; idiomas, horario y zona están en «Info», para que los servicios se vean sin bajar
export function LineaFicha({ t, lang, resenas, distancia, onPestana }) {
  const f = textoFicha(lang), prom = promedio(resenas)
  return (
    <p className="fp-linea">
      <button type="button" onClick={() => onPestana('resenas')} aria-label={prom ? `${f('estrellas', { x: cifra(prom, lang) })}. ${f('ver_resenas')}` : f('aun')}>
        {prom ? <><b>{cifra(prom, lang)} ★</b> {cuantas(resenas.length, f)}</> : f('nuevo')}
      </button>
      <span>· {distancia.toFixed(1)} {t('km')}</span>
    </p>
  )
}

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
      <section><h3>{f('c_nivel')}</h3><small>{f('c_nivel_txt')}{!salon.es_demo && ` ${f('c_nivel_no')}`}</small>
        <ol>{[0, 1, 2, 3].map((k) => <li key={k}><Escudo n={k} /><span><b>{f(`n${k}t`)}</b><small>{f(`n${k}d`)}</small></span></li>)}</ol>
      </section>
    </div>
  )
}

export function InfoFicha({ t, lang, salon, distancia }) {
  const f = textoFicha(lang), indep = salon.tipo === 'independiente'
  const filas = [
    [f(indep ? 'i_zona' : 'i_dir'), [salon.direccion || salon.zona_texto, `${distancia.toFixed(1)} ${t('km')}`].filter(Boolean).join(' · ')],
    salon.ofrece_domicilio && Number(salon.radio_km) > 0 && [f('i_llega'), `${Number(salon.radio_km)} ${t('km')}`],
    [f('i_hor'), rangoHoras(salon, lang)], [f('i_pago'), mediosDe(salon).map((k) => t(`mp_${k}`)).join(', ')], [f('habla'), listaIdiomas(salon.idiomas)],
    salon.telefono && [f('i_tel'), salon.telefono], salon.yappy && ['Yappy', salon.yappy],
  ].filter(Boolean)
  return (
    <div className="info-salon">
      <p><b>{f(indep ? 'indep' : 'salon')}</b>{indep && ` · ${f('va')}`}</p>
      {salon.descripcion && <p>{salon.descripcion}</p>}
      <dl>{filas.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
      {!indep && <ComoLlegar t={t} salon={salon} className="btn secundario con-mapa" />}
      {indep && !salon.telefono && <small>{f('i_contacto')}</small>}
    </div>
  )
}
