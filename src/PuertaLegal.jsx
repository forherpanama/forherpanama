// Pide aceptar los textos legales vigentes y guarda la prueba (tabla aceptaciones).
import { useEffect, useState } from 'react'
import { VERSION_LEGAL, ruta, textosLegales } from './legal.js'
import { DEMO } from './demo.js'
import { Mariposa } from './Marca.jsx'
import './legal.css'

const YA = 'fh-acepto' // casilla marcada al crear la cuenta: se registra en el primer ingreso
export const recordarAceptacion = () => { try { localStorage.setItem(YA, VERSION_LEGAL) } catch { /* sin almacenamiento */ } }

// quien: clienta · salon · pro. Devuelve los hijos cuando todo está aceptado.
export function PuertaLegal({ api, sesion, quien, salonId = null, lang = 'es', onSalir, onListo, children }) {
  const docs = quien === 'clienta' ? ['terminos', 'privacidad'] : [quien === 'salon' ? 'contrato-salon' : 'contrato-profesional', 'privacidad']
  // La política es parte del contrato: se muestra junto a él y queda aceptada con su misma versión
  const visibles = (ds) => ds.flatMap((k) => (k.startsWith('contrato-') ? [k, k.replace('contrato-', 'politica-')] : [k]))
  const sello = `${sesion?.user?.id}:${VERSION_LEGAL}:${quien}:${salonId ?? ''}` // en este teléfono ya consta: no se hace esperar
  const [faltan, setFaltan] = useState(() => (DEMO || !api || !sesion || localStorage.getItem('fh-legal') === sello ? [] : null))
  const [si, setSi] = useState(false)
  const [declara, setDeclara] = useState(quien !== 'pro') // solo la independiente declara que no es empleada de un salón: queda en su aceptación del contrato
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const x = textosLegales(lang), uid = sesion?.user?.id
  const guardar = (ds) => api.from('aceptaciones').insert(ds.map((documento) => ({ documento, version: VERSION_LEGAL, idioma: lang, salon_id: documento.startsWith('contrato') ? salonId : null })))
  useEffect(() => {
    if (faltan?.length === 0) return
    let vivo = true
    const leer = async () => {
      const { data, error: er } = await api.from('aceptaciones').select('documento, salon_id').eq('usuario_id', uid).eq('version', VERSION_LEGAL)
      return er ? null : docs.filter((k) => !data.some((d) => d.documento === k && (!k.startsWith('contrato') || d.salon_id === salonId))) // sin respuesta no se bloquea: se pide en el próximo ingreso
    }
    leer().then(async (falta) => {
      let f = falta
      if (f?.length && quien === 'clienta' && localStorage.getItem(YA) === VERSION_LEGAL) { await guardar(f); f = await leer() }
      localStorage.removeItem(YA)
      if (f && !f.length) localStorage.setItem('fh-legal', sello)
      if (vivo) setFaltan(f ?? [])
    })
    return () => { vivo = false }
  }, [api, uid, salonId])
  useEffect(() => { if (faltan?.length === 0) onListo?.() }, [faltan])
  if (faltan === null) return <div className="legal-espera"><Mariposa size={72} /></div>
  if (!faltan.length) return children ?? null
  async function aceptar(e) {
    e.preventDefault()
    if (!si || !declara) { setError(quien === 'pro' ? x.marca_todas : x.marca); return }
    setOcupado(true); const { error: er } = await guardar(faltan); setOcupado(false)
    if (er) setError(x.falla); else { localStorage.setItem('fh-legal', sello); setFaltan([]) }
  }
  return (
    <main className="legal-puerta">
      <Mariposa size={44} />
      <h1>{x.titulo}</h1>
      <ul className="legal-puntos">{(quien === 'clienta' ? x.p_clienta : [x[`donde_${quien}`], ...x.p_salon]).map((p) => <li key={p}>{p}</li>)}</ul>
      <p>{x.intro}</p>
      <ul className="legal-docs">{visibles(faltan).map((k) => <li key={k}><a href={ruta(k, lang)} target="_blank" rel="noreferrer">{x[k]}<span aria-hidden="true">↗</span></a></li>)}</ul>
      <form onSubmit={aceptar}>
        <label><input type="checkbox" checked={si} onChange={(e) => { setSi(e.target.checked); setError('') }} /><span>{x[`si_${quien}`]}</span></label>
        {quien === 'pro' && <label><input type="checkbox" checked={declara} onChange={(e) => { setDeclara(e.target.checked); setError('') }} /><span>{x.declara_pro}</span></label>}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="legal-si" disabled={ocupado}>{x.boton}</button>
        <button type="button" className="legal-no" onClick={onSalir}>{x.salir}</button>
      </form>
      <small>{x.borrador} v{VERSION_LEGAL}</small>
    </main>
  )
}
