// Notificaciones de la clienta: lo que el negocio respondió sobre sus citas y eventos. La campanita va junto a su foto.
import { useCallback, useEffect, useRef, useState } from 'react'
import { vibrar } from './movimiento.jsx'
import { useRefrescar } from './barraSuperior.js'
import { fechaHora } from './util.js'
import { cadaTanto } from './cadaTanto.js'
import './avisos.css'

const TXT = {
  es: { titulo: 'Notificaciones', sin_leer: '{n} sin leer', todas: 'Marcar todas como leídas', nada: 'Aquí verás cuando un negocio confirme, cambie o cancele tus citas, y las cotizaciones de tus eventos.', ahora: 'ahora', min: 'hace {n} min', h: 'hace {n} h', d: 'hace {n} d',
    cita_en_camino: ['Va en camino', '{negocio} va en camino. Llega cerca de las {l}.'], cita_tarde: ['Va con retraso', '{negocio} llega cerca de las {l}. Te avisó para que no te preocupes.'],
    cita_confirmada: ['Cita confirmada', '{negocio} te espera: {f}.'], cita_recordatorio: ['Recuerda tu cita', '{negocio} te espera: {f}.'], cita_rechazada: ['Solicitud no aceptada', '{negocio} no pudo aceptar tu cita: {f}.'], cita_cancelada: ['Cita cancelada', '{negocio} canceló tu cita: {f}.'], cita_completada: ['Califica tu experiencia', 'Tu cita en {negocio} terminó. Son unos segundos.'],
    cita_adelantada: ['Tu cita empezó antes', '{negocio} marcó que ya te está atendiendo. Era: {f}. Si no es así, escríbele desde Citas.'],
    cita_sin_respuesta: ['Cita no confirmada', '{negocio} no respondió a tiempo: {f}. Puedes elegir otra opción.'], cita_sin_cierre: ['Cita cancelada', '{negocio} no registró tu cita: {f}. Si te atendieron, escríbenos desde Ayuda.'], cotizacion: ['Tienes una cotización', '{negocio} cotizó tu evento.'], evento_cancelado: ['Evento cancelado', '{negocio} canceló tu evento.'] },
  en: { titulo: 'Notifications', sin_leer: '{n} unread', todas: 'Mark all as read', nada: 'Here you will see when a business confirms, changes or cancels your bookings, and the quotes for your events.', ahora: 'now', min: '{n} min ago', h: '{n} h ago', d: '{n} d ago',
    cita_en_camino: ['On the way', '{negocio} is on the way. Arriving around {l}.'], cita_tarde: ['Running late', '{negocio} will arrive around {l}. They let you know so you don’t worry.'],
    cita_confirmada: ['Booking confirmed', '{negocio} is expecting you: {f}.'], cita_recordatorio: ['Remember your booking', '{negocio} is expecting you: {f}.'], cita_rechazada: ['Request not accepted', '{negocio} could not take your booking: {f}.'], cita_cancelada: ['Booking cancelled', '{negocio} cancelled your booking: {f}.'], cita_completada: ['Rate your experience', 'Your booking at {negocio} is over. It takes seconds.'],
    cita_adelantada: ['Your booking started early', '{negocio} marked that they are already seeing you. It was: {f}. If not, message them from Bookings.'],
    cita_sin_respuesta: ['Booking not confirmed', '{negocio} did not reply in time: {f}. You can choose another option.'], cita_sin_cierre: ['Booking cancelled', '{negocio} did not record your booking: {f}. If you were seen, write to us from Help.'], cotizacion: ['You have a quote', '{negocio} sent a quote for your event.'], evento_cancelado: ['Event cancelled', '{negocio} cancelled your event.'] },
  pt: { titulo: 'Notificações', sin_leer: '{n} não lidas', todas: 'Marcar todas como lidas', nada: 'Aqui você verá quando um negócio confirmar, mudar ou cancelar seus horários, e os orçamentos dos seus eventos.', ahora: 'agora', min: 'há {n} min', h: 'há {n} h', d: 'há {n} d',
    cita_en_camino: ['A caminho', '{negocio} está a caminho. Chega por volta de {l}.'], cita_tarde: ['Com atraso', '{negocio} chega por volta de {l}. Avisou para você não se preocupar.'],
    cita_confirmada: ['Horário confirmado', '{negocio} espera você: {f}.'], cita_recordatorio: ['Lembre do seu horário', '{negocio} espera você: {f}.'], cita_rechazada: ['Pedido não aceito', '{negocio} não pôde aceitar seu horário: {f}.'], cita_cancelada: ['Horário cancelado', '{negocio} cancelou seu horário: {f}.'], cita_completada: ['Avalie sua experiência', 'Seu horário em {negocio} terminou. Leva segundos.'],
    cita_adelantada: ['Seu horário começou antes', '{negocio} marcou que já está atendendo você. Era: {f}. Se não for assim, escreva em Horários.'],
    cita_sin_respuesta: ['Horário não confirmado', '{negocio} não respondeu a tempo: {f}. Você pode escolher outra opção.'], cita_sin_cierre: ['Horário cancelado', '{negocio} não registrou seu horário: {f}. Se você foi atendida, escreva para nós em Ajuda.'], cotizacion: ['Você tem um orçamento', '{negocio} enviou um orçamento para seu evento.'], evento_cancelado: ['Evento cancelado', '{negocio} cancelou seu evento.'] },
}
const de = (lang) => TXT[lang] ?? TXT.es
const hace = (x, t) => { const m = Math.max(0, Math.round((Date.now() - new Date(x)) / 60000)); return m < 1 ? t.ahora : m < 60 ? t.min.replace('{n}', m) : m < 1440 ? t.h.replace('{n}', Math.round(m / 60)) : t.d.replace('{n}', Math.round(m / 1440)) }
const texto = (n, lang) => { const [a, b] = de(lang)[n.tipo] ?? [de(lang).titulo, '']; return { titulo: a, detalle: b.replace('{negocio}', n.datos?.negocio ?? 'For Her').replace('{f}', n.datos?.inicio ? fechaHora(n.datos.inicio, lang) : '').replace('{l}', n.datos?.llega ? new Date(n.datos.llega).toLocaleTimeString({ es: 'es-PA', en: 'en-US', pt: 'pt-BR' }[lang] ?? 'es-PA', { timeZone: 'America/Panama', hour: 'numeric', minute: '2-digit' }) : '').replace(/\.\.$/, '.') } }

export function useAvisosClienta({ api, sesion, lang, onAviso }) {
  const [lista, setLista] = useState([])
  const ultimo = useRef(null), f = useRef(onAviso); f.current = onAviso
  const uid = sesion?.user?.id
  const cargar = useCallback(async () => {
    if (!api || !uid) return
    const { data, error } = await api.from('notificaciones').select('id, tipo, cita_id, evento_id, datos, creada, leida_en').eq('rol', 'clienta').order('id', { ascending: false }).limit(50)
    if (error || !data) return
    const tope = data[0]?.id ?? 0
    // Lo rechazado o cancelado ya tiene su propio mensaje en la app («Hay novedades en tus citas»); lo atendido abre la hoja de calificar
    const nueva = ultimo.current !== null && data.find((n) => n.id > ultimo.current && !n.leida_en && !['cita_rechazada', 'cita_cancelada', 'cita_completada'].includes(n.tipo))
    if (nueva) { const x = texto(nueva, lang); vibrar([60, 40, 60]); f.current?.(`${x.titulo}. ${x.detalle}`) }
    ultimo.current = tope; setLista(data)
  }, [api, uid, lang])
  useEffect(() => { ultimo.current = null; setLista([]) }, [uid])
  useEffect(() => {
    cargar()
    return cadaTanto(cargar, 30000)
  }, [cargar])
  useRefrescar(cargar)
  const sinLeer = lista.filter((n) => !n.leida_en)
  const leer = useCallback(async (ids) => {
    if (!ids.length) return
    const en = new Date().toISOString()
    setLista((xs) => xs.map((n) => (ids.includes(n.id) ? { ...n, leida_en: n.leida_en ?? en } : n)))
    await api.from('notificaciones').update({ leida_en: en }).in('id', ids)
  }, [api])
  return { lista, sinLeer: sinLeer.length, leer, leerTodo: () => leer(sinLeer.map((n) => n.id)) }
}

export const tituloCampana = (n, lang) => { const t = de(lang); return n ? `${t.titulo}: ${t.sin_leer.replace('{n}', n)}` : t.titulo }

export function BandejaClienta({ avisos, lang, cerrar, onCerrar, onVer }) {
  const t = de(lang)
  useEffect(() => { const tecla = (e) => { if (e.key === 'Escape') onCerrar() }; document.addEventListener('keydown', tecla); return () => document.removeEventListener('keydown', tecla) }, [onCerrar])
  return (
    <div className="hoja-fondo" onClick={onCerrar}>
      <div className="hoja" data-vt="hoja|hoja" role="dialog" aria-modal="true" aria-label={t.titulo} onClick={(e) => e.stopPropagation()}>
        <div className="hoja-cab"><h3>{t.titulo}</h3><button className="cerrar-x" aria-label={cerrar} onClick={onCerrar}>×</button></div>
        <div className="av-bandeja av-clienta">
          {avisos.sinLeer > 0 && <button type="button" className="av-leer" onClick={avisos.leerTodo}>{t.todas}</button>}
          {!avisos.lista.length && <p className="nota">{t.nada}</p>}
          <ul>{avisos.lista.map((n) => { const x = texto(n, lang); return <li key={n.id} className={n.leida_en ? '' : 'nueva'}><button type="button" onClick={() => { avisos.leer(n.leida_en ? [] : [n.id]); onVer(n) }}><span><b>{x.titulo}</b><small>{x.detalle}</small></span><time dateTime={n.creada}>{hace(n.creada, t)}</time></button></li> })}</ul>
        </div>
      </div>
    </div>
  )
}
