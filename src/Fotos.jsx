// Fotos de un salón o profesional: logo o retrato, carrusel del perfil y cargador para quien lo administra.
import { useEffect, useRef, useState } from 'react'
import './fotos.css'
import { tx } from './idiomaPro.js'

const cache = new Map()

// AVIF primero (pesa cerca de la mitad) y WebP de respaldo. Las fotos subidas por salones y profesionales ya vienen en WebP.
function Foto({ src, ...resto }) {
  const avif = src?.startsWith('/fotos/') && src.endsWith('.webp') ? src.replace(/webp$/, 'avif') : null
  return <picture>{avif && <source type="image/avif" srcSet={avif} />}<img src={src} {...resto} /></picture>
}

// Logo del salón o foto de la profesional. Si aún no tiene, se ve lo que venga en children.
export function FotoPerfil({ src, nombre: _n, className = '', children, ...resto }) {
  const [falla, setFalla] = useState(false)
  return <span className={`${className} foto-perfil ${src && !falla ? 'con-foto' : ''}`} {...resto}>{src && !falla ? <Foto src={src} alt="" onError={() => setFalla(true)} /> : children}</span>
}

export function useGaleria(api, salonId) {
  const [fotos, setFotos] = useState(() => cache.get(salonId) ?? null)
  useEffect(() => {
    if (!api || !salonId) return
    let vivo = true
    api.from('fotos_salon').select('id, archivo').eq('salon_id', salonId).eq('uso', 'galeria').order('orden')
      .then(({ data }) => { if (data) cache.set(salonId, data); if (vivo) setFotos(data ?? []) })
    return () => { vivo = false }
  }, [api, salonId])
  return fotos
}

// Vista rápida dentro de una lista: hasta cuatro fotos pequeñas. El espacio se reserva mientras cargan, para que nada salte.
export function FotosPequenas({ api, salonId, vacio }) {
  const fotos = useGaleria(api, salonId), cuatro = fotos?.slice(0, 4)
  if (fotos && !fotos.length) return <span className="fotos-sin">{vacio}</span>
  return <span className="fotos-mini" data-n={cuatro?.length ?? 4}>{(cuatro ?? [1, 2, 3, 4]).map((f) => (f.id ? <Foto key={f.id} src={f.archivo} alt="" draggable="false" /> : <i key={f} />))}</span>
}

// Carrusel deslizable: con el dedo en el teléfono, con flechas en la computadora.
export function Carrusel({ fotos, nombre }) {
  const pista = useRef(null)
  const [i, setI] = useState(0)
  const ir = (n) => { const p = pista.current; p.scrollTo({ left: n * p.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) }
  return (
    <div className="carrusel" role="group" aria-roledescription="carrusel" aria-label={tx('Fotos de {0}', nombre)}>
      <div className="carrusel-pista" ref={pista} tabIndex={0} onScroll={(e) => setI(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
        {fotos.map((f, n) => <Foto key={f.id} src={f.archivo} alt={tx('{0}, foto {1} de {2}', nombre, n + 1, fotos.length)} loading={n ? 'lazy' : 'eager'} draggable="false" />)}
      </div>
      {fotos.length > 1 && <>
        {i > 0 && <button className="carrusel-flecha izq" aria-label={tx('Foto anterior')} onClick={() => ir(i - 1)}>‹</button>}
        {i < fotos.length - 1 && <button className="carrusel-flecha der" aria-label={tx('Foto siguiente')} onClick={() => ir(i + 1)}>›</button>}
        <div className="carrusel-puntos">{fotos.map((f, n) => <button key={f.id} className={n === i ? 'sel' : ''} aria-label={tx('Ver foto {0}', n + 1)} aria-current={n === i} onClick={() => ir(n)} />)}</div>
      </>}
    </div>
  )
}

// Todo se guarda en WebP. Safari no sabe crearlo solo: ahí se carga un codificador aparte.
async function aWebp(c, q) {
  const u = c.toDataURL('image/webp', q)
  if (u.startsWith('data:image/webp')) return u
  const { default: encode } = await import('@jsquash/webp/encode')
  const b = new Uint8Array(await encode(c.getContext('2d').getImageData(0, 0, c.width, c.height), { quality: Math.round(q * 100) }))
  let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192))
  return `data:image/webp;base64,${btoa(s)}`
}

// La foto se recorta y se reduce en el dispositivo antes de subirla.
export async function preparar(archivo, ancho, alto, tope) {
  const img = await createImageBitmap(archivo).catch(() => { throw new Error(tx('No se pudo abrir esa foto. Usa una imagen JPG o PNG.')) })
  const c = Object.assign(document.createElement('canvas'), { width: ancho, height: alto })
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, ancho, alto)
  const k = Math.max(ancho / img.width, alto / img.height), w = img.width * k, h = img.height * k
  g.drawImage(img, (ancho - w) / 2, (alto - h) / 2, w, h)
  for (const q of [0.82, 0.7, 0.58, 0.45, 0.3]) { const u = await aWebp(c, q); if (u.length <= tope) return u }
  throw new Error(tx('Esa foto pesa demasiado. Prueba con otra.'))
}

// Se usa igual en el panel del salón, en For Her Pro y en la administración de For Her.
export function EditorFotos({ api, salon, setAviso }) {
  const [filas, setFilas] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const indep = salon.tipo === 'independiente'
  const cargar = async () => { const { data } = await api.from('fotos_salon').select('*').eq('salon_id', salon.id).order('orden'); setFilas(data ?? []); cache.delete(salon.id) }
  useEffect(() => { cargar() }, [salon.id])
  const perfil = filas?.find((f) => f.uso === 'perfil')
  const galeria = (filas ?? []).filter((f) => f.uso === 'galeria')
  async function hacer(tarea, listo) {
    setOcupado(true)
    try { const r = await tarea(); if (r?.error) throw new Error(r.error.message || tx('No se pudo guardar')); setAviso(listo) } catch (e) { setAviso(e.message || tx('No se pudo guardar. Intenta de nuevo.')) }
    await cargar(); setOcupado(false)
  }
  const ponerPerfil = (a) => a && hacer(async () => {
    const archivo = await preparar(a, 320, 320, 90000)
    return perfil ? api.from('fotos_salon').update({ archivo }).eq('id', perfil.id) : api.from('fotos_salon').insert({ salon_id: salon.id, uso: 'perfil', archivo })
  }, indep ? tx('Tu foto ya se ve en la app') : tx('El logo ya se ve en la app'))
  const agregar = (lista) => lista.length && hacer(async () => {
    let orden = Math.max(0, ...galeria.map((f) => f.orden))
    for (const a of [...lista].slice(0, 8 - galeria.length)) {
      const r = await api.from('fotos_salon').insert({ salon_id: salon.id, uso: 'galeria', orden: ++orden, archivo: await preparar(a, 1080, 720, 450000) })
      if (r.error) return r
    }
  }, tx('Fotos agregadas: ya se ven en la app'))
  const quitar = (f) => hacer(() => api.from('fotos_salon').delete().eq('id', f.id), tx('Foto quitada'))
  const portada = (f) => hacer(() => api.from('fotos_salon').update({ orden: Math.min(...galeria.map((x) => x.orden)) - 1 }).eq('id', f.id), tx('Esa foto es ahora la portada'))
  return (
    <div className="fotos-editor" aria-busy={ocupado}>
      <div className="fotos-perfil">
        <FotoPerfil src={perfil?.archivo} key={perfil?.archivo?.slice(-40)} className="fotos-perfil-img" style={{ background: salon.color }}>{salon.nombre[0]}</FotoPerfil>
        <div><b>{indep ? tx('Foto de perfil') : tx('Logo del salón')}</b><small>{indep ? tx('Un retrato claro, de frente. Sale en la lista y en tu perfil.') : tx('Cuadrado. Sale en la lista junto al mapa y en el perfil.')}</small>
          <label className="boton">{perfil ? tx('Cambiar') : tx('Subir')}<input type="file" accept="image/*" disabled={ocupado} onChange={(e) => { ponerPerfil(e.target.files[0]); e.target.value = '' }} /></label></div>
      </div>
      <div><b>{tx('Galería')}</b><small className="fotos-nota">{galeria.length}{tx(' de 8 fotos. La primera es la portada. ')}{indep ? tx('Orden recomendado: tú atendiendo, trabajos terminados, tus herramientas e implementos, y tu espacio.') : tx('Orden recomendado: el salón, el equipo atendiendo, trabajos terminados, y los productos e implementos.')}</small></div>
      <ul className="fotos-galeria">
        {galeria.map((f, n) => (
          <li key={f.id}><Foto src={f.archivo} alt={tx('Foto {0} de {1}', n + 1, salon.nombre)} />
            <span>{n ? <button type="button" disabled={ocupado} onClick={() => portada(f)}>{tx('Usar de portada')}</button> : <em>{tx('Portada')}</em>}<button type="button" disabled={ocupado} aria-label={tx('Quitar la foto {0}', n + 1)} onClick={() => quitar(f)}>{tx('Quitar')}</button></span></li>
        ))}
        {filas && galeria.length < 8 && <li className="fotos-mas"><label>{ocupado ? tx('Subiendo…') : tx('+ Agregar fotos')}<input type="file" accept="image/*" multiple disabled={ocupado} onChange={(e) => { agregar([...e.target.files]); e.target.value = '' }} /></label></li>}
      </ul>
      <small className="fotos-nota">{tx('Usa fotos tuyas o con permiso de quien aparece. No subas fotos de depilación íntima. For Her puede retirar las que no correspondan.')}</small>
    </div>
  )
}
