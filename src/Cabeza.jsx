// Encabezado de las pantallas principales de la clienta: mariposa a la izquierda y su foto a la derecha, siempre en el mismo sitio.
import { createContext, useContext, useEffect, useState } from 'react'
import { MariposaCabeza } from './Marca.jsx'
import { FotoPerfil, preparar } from './Fotos.jsx'
import { vibrar } from './movimiento.jsx'

export const CuentaCtx = createContext({ foto: '', letra: '', activo: false, etiqueta: 'Mi cuenta', ir: () => {} })
const Persona = () => <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0" /></svg>

const Campana = () => <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 16v-5a6 6 0 0 1 12 0v5l1.6 2H4.4zM10 21h4" /></svg>

// Con sesión, primero la campanita. Foto de la clienta; si no tiene, su inicial; sin sesión, un ícono que la lleva a entrar
export function BotonCuenta() {
  const { foto, letra, activo, etiqueta, ir, avisos } = useContext(CuentaCtx)
  return <>{avisos && <button type="button" className="av-campana cta-campana" aria-label={avisos.etiqueta} onClick={() => { vibrar(5); avisos.abrir() }}><Campana />{avisos.n > 0 && <em>{avisos.n > 9 ? '9+' : avisos.n}</em>}</button>}<button type="button" className={`cta-foto ${activo ? 'activo' : ''}`} aria-label={etiqueta} aria-current={activo ? 'page' : undefined} onClick={() => { vibrar(6); ir() }}>
    <FotoPerfil src={foto} key={foto?.slice(-40)}>{letra || <Persona />}</FotoPerfil></button></>
}

// `sola`: solo la mariposa. La pestaña de abajo ya dice dónde estás; el título queda para lectores de pantalla
export function CabezaMarca({ titulo, sola = false }) {
  return <header className="cabecera cab-marca"><MariposaCabeza size={30} />{!sola && <i aria-hidden="true" />}<h1 data-vt="cabecera|titulo" className={sola ? 'solo-lector' : undefined}>{titulo}</h1><BotonCuenta /></header>
}

// La foto es privada: solo la clienta la lee y la cambia (tabla fotos_clienta)
export function useFotoPropia(api, uid) {
  const [foto, setFoto] = useState('')
  useEffect(() => {
    if (!api || !uid) { setFoto(''); return }
    let vivo = true
    api.from('fotos_clienta').select('archivo').eq('usuario_id', uid).maybeSingle().then(({ data }) => { if (vivo) setFoto(data?.archivo ?? '') })
    return () => { vivo = false }
  }, [api, uid])
  const guardar = async (archivo) => {
    const nueva = archivo ? await preparar(archivo, 240, 240, 60000) : ''
    const { error } = nueva ? await api.from('fotos_clienta').upsert({ usuario_id: uid, archivo: nueva }, { onConflict: 'usuario_id' }) : await api.from('fotos_clienta').delete().eq('usuario_id', uid)
    if (error) throw new Error('err')
    setFoto(nueva)
  }
  return [foto, guardar]
}

// En el perfil: la foto grande, con cambiar y quitar
export function MiFoto({ t, letra, setAviso, children }) {
  const { foto, guardar } = useContext(CuentaCtx)
  const [ocupado, setOcupado] = useState(false)
  const hacer = async (a) => { setOcupado(true); try { await guardar(a); setAviso(t(a ? 'foto_lista' : 'foto_quitada')) } catch { setAviso(t('foto_error')) } setOcupado(false) }
  return (
    <>
      <FotoPerfil src={foto} key={foto?.slice(-40)} className="avatar grande">{letra}</FotoPerfil>
      <div aria-busy={ocupado}>{children}<span className="mi-foto-acc">
        <label>{t(foto ? 'foto_cambiar' : 'foto_agregar')}<input type="file" accept="image/*" disabled={ocupado} onChange={(e) => { const a = e.target.files[0]; e.target.value = ''; if (a) hacer(a) }} /></label>
        {foto && <button type="button" disabled={ocupado} onClick={() => hacer(null)}>{t('foto_quitar')}</button>}
      </span></div>
    </>
  )
}
