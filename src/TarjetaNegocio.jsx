// Lo que comparten las dos listas de negocios («Dilo» y elegir salón o profesional): el botón «Reservar» y el negocio ampliado con sus fotos.
import { useEffect, useRef, useState } from 'react'
import { FotosPequenas } from './Fotos.jsx'
import { vibrar } from './movimiento.jsx'

const TX = {
  es: { guia: 'Elige dónde reservar', guia_dom: 'Elige con quién reservar', reservar: 'Reservar', perfil: 'Ver perfil', sin_fotos: 'Aún no tiene fotos. Toca para ver sus servicios' },
  en: { guia: 'Choose where to book', guia_dom: 'Choose who to book with', reservar: 'Book', perfil: 'View profile', sin_fotos: 'No photos yet. Tap to see services' },
  pt: { guia: 'Escolha onde reservar', guia_dom: 'Escolha com quem reservar', reservar: 'Reservar', perfil: 'Ver perfil', sin_fotos: 'Ainda não tem fotos. Toque para ver os serviços' },
}
const de = (lang) => TX[lang] ?? TX.es

export const GuiaReservar = ({ lang, domicilio }) => <p className="fr-hallados">{de(lang)[domicilio ? 'guia_dom' : 'guia']}</p>

// Se ve tocado un instante antes de abrir la fecha y la hora. Un segundo toque no abre dos veces
export function useReservar() {
  const [puesta, setPuesta] = useState('')
  return [puesta, (id, seguir) => { if (puesta) return; vibrar(); setPuesta(id); setTimeout(() => { setPuesta(''); seguir() }, 180) }]
}

// Suave en la lista y fucsia lleno en la tarjeta ampliada, para que se vea cuál sigue
export const BotonReservar = ({ lang, nombre, puesta, onReservar }) => (
  <button type="button" className={`n-reservar ${puesta ? 'puesta' : ''}`} aria-label={`${de(lang).reservar}: ${nombre}`} onClick={onReservar}><span>{de(lang).reservar}</span></button>
)

// Las fotos del negocio ampliado. Tocarlas abre su perfil, sin un enlace que compita con «Reservar»
export function Previa({ lang, api, salon, onPerfil }) {
  const caja = useRef(null)
  // Cuando termina de subir al primer lugar, queda entera por encima de la barra de abajo
  useEffect(() => { const id = setTimeout(() => caja.current?.closest('.i4-tarjeta').scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 450); return () => clearTimeout(id) }, [])
  return <button ref={caja} type="button" className="fr-previa" aria-label={`${de(lang).perfil}: ${salon.nombre}`} onClick={onPerfil}><FotosPequenas api={api} salonId={salon.id} vacio={de(lang).sin_fotos} /></button>
}

/** Hasta dónde desplazar la página para que la tarjeta recién ampliada se vea entera, entre la barra de arriba y la de abajo. Lo mínimo; si ya se ve, no se mueve */
export function verAbierta() {
  const a = document.querySelector('.i4-tarjeta.abierta')?.getBoundingClientRect()
  if (!a) return null
  const techo = Math.max(0, document.querySelector('.i4 .i3-cab')?.getBoundingClientRect().bottom ?? 0) + 8, piso = (document.querySelector('.dock')?.getBoundingClientRect().top ?? window.innerHeight) - 8
  const mueve = a.top < techo || a.height > piso - techo ? a.top - techo : Math.max(0, a.bottom - piso)
  return Math.max(0, window.scrollY + mueve)
}
