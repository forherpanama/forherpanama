// Lo que comparten las dos listas de negocios («Dilo» y elegir salón o profesional): la casilla que reserva y el negocio ampliado con sus fotos.
import { useEffect, useRef, useState } from 'react'
import { FotosPequenas } from './Fotos.jsx'
import { vibrar } from './movimiento.jsx'

const TX = {
  es: { guia: 'Marca dónde quieres reservar', guia_dom: 'Marca con quién quieres reservar', reservar: 'Reservar', perfil: 'Ver perfil', sin_fotos: 'Aún no tiene fotos. Toca para ver sus servicios' },
  en: { guia: 'Check where you want to book', guia_dom: 'Check who you want to book with', reservar: 'Book', perfil: 'View profile', sin_fotos: 'No photos yet. Tap to see services' },
  pt: { guia: 'Marque onde você quer reservar', guia_dom: 'Marque com quem você quer reservar', reservar: 'Reservar', perfil: 'Ver perfil', sin_fotos: 'Ainda não tem fotos. Toque para ver os serviços' },
}
const de = (lang) => TX[lang] ?? TX.es

export const GuiaCasilla = ({ lang, domicilio }) => <p className="fr-hallados">{de(lang)[domicilio ? 'guia_dom' : 'guia']}</p>

// Se ve marcada un instante antes de abrir la fecha y la hora. Un segundo toque no abre dos veces
export function useCasilla() {
  const [puesta, setPuesta] = useState('')
  return [puesta, (id, seguir) => { if (puesta) return; vibrar(); setPuesta(id); setTimeout(() => { setPuesta(''); seguir() }, 180) }]
}

export const Casilla = ({ lang, nombre, puesta, onMarcar }) => (
  <button type="button" className={`fr-casilla ${puesta ? 'puesta' : ''}`} aria-label={`${de(lang).reservar}: ${nombre}`} onClick={onMarcar}>
    <span aria-hidden="true"><svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span>
  </button>
)

// Las fotos del negocio ampliado. Tocarlas abre su perfil, sin un enlace que compita con la casilla
export function Previa({ lang, api, salon, onPerfil }) {
  const caja = useRef(null)
  // Cuando termina de subir al primer lugar, queda entera por encima de la barra de abajo
  useEffect(() => { const id = setTimeout(() => caja.current?.closest('.i4-tarjeta').scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 450); return () => clearTimeout(id) }, [])
  return <button ref={caja} type="button" className="fr-previa" aria-label={`${de(lang).perfil}: ${salon.nombre}`} onClick={onPerfil}><FotosPequenas api={api} salonId={salon.id} vacio={de(lang).sin_fotos} /></button>
}
