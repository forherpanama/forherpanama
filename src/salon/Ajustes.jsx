// Ajustes: perfil del salón que ven las clientas en la app
import { linkYappy, linkYappyValido } from '../negocio.js'
import { useState } from 'react'
import { ElegirIdiomas } from '../Idiomas.jsx'
import { EditorFotos } from '../Fotos.jsx'
import { ConfigurarDosPasos } from './Acceso.jsx'
import { MisPasskeys } from '../passkeys.jsx'
import { Modal } from './comun.jsx'
import { ElegirLugar } from '../alta/Alta.jsx'
import { lugar } from '../zonas.js'

export default function Ajustes({ api, salon, setAviso, onSalonCambiado, sesion }) {
  const [f, setF] = useState({
    nombre: salon.nombre, descripcion: salon.descripcion ?? '', direccion: salon.direccion ?? '', zona_texto: salon.zona_texto ?? '',
    telefono: salon.telefono ?? '', yappy: salon.yappy ?? '', yappy_link: salon.yappy_link ?? '', hora_apertura: (salon.hora_apertura ?? '09:00').slice(0, 5), hora_cierre: (salon.hora_cierre ?? '18:00').slice(0, 5),
    ofrece_salon: salon.ofrece_salon, ofrece_domicilio: salon.ofrece_domicilio, radio_km: salon.radio_km ?? 0, color: salon.color ?? '#D9047F', idiomas: salon.idiomas ?? ['es'], medios_pago: salon.medios_pago ?? ['efectivo', 'tarjeta_local'],
  })
  const [punto, setPunto] = useState(null)
  async function guardar(e) {
    e.preventDefault()
    const yl = linkYappy(f.yappy_link)
    if (yl && !linkYappyValido(yl)) { setAviso('Ese enlace no es de Yappy. Debe empezar con https://link.yappy.com.pa/'); return }
    const { error } = await api.from('salones').update({ ...f, yappy_link: yl || null, radio_km: Number(f.radio_km) || 0, ...(punto ?? (f.zona_texto !== salon.zona_texto ? lugar(f.zona_texto) ?? {} : {})) }).eq('id', salon.id)
    if (error) { setAviso('No se pudo guardar: ' + (error.message ?? '')); return }
    setAviso('Perfil actualizado: ya se ve así en la app'); onSalonCambiado()
  }
  return (
    <section className="vista">
      <header className="vista-cab"><div><h1>Ajustes del salón</h1><p className="nota">Esto es lo que ven las clientas en tu perfil de la app.</p></div></header>
      <form className="tarjeta formulario" onSubmit={guardar}>
        <div className="dos"><label>Nombre<input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} required /></label>
          <label>Color de portada<input type="color" value={f.color} onChange={(e) => setF({ ...f, color: e.target.value })} /></label></div>
        <label>Descripción<textarea rows={3} value={f.descripcion} onChange={(e) => setF({ ...f, descripcion: e.target.value })} maxLength={400} /></label>
        <div className="dos"><label>Dirección<input value={f.direccion} onChange={(e) => setF({ ...f, direccion: e.target.value })} /></label>
          <div><ElegirLugar valor={f.zona_texto} onCambio={(v) => setF({ ...f, zona_texto: v })} punto={punto} onPunto={setPunto} conPunto /></div></div>
        <div className="cuatro"><label>Teléfono<input value={f.telefono} onChange={(e) => setF({ ...f, telefono: e.target.value })} /></label>
          <label>Yappy<input value={f.yappy} onChange={(e) => setF({ ...f, yappy: e.target.value })} /></label>
          <label>Abre<input type="time" value={f.hora_apertura} onChange={(e) => setF({ ...f, hora_apertura: e.target.value })} /></label>
          <label>Cierra<input type="time" value={f.hora_cierre} onChange={(e) => setF({ ...f, hora_cierre: e.target.value })} /></label></div>
        <fieldset><legend>Modalidades</legend><div className="chips">
          <label className="check"><input type="checkbox" checked={f.ofrece_salon} onChange={(e) => setF({ ...f, ofrece_salon: e.target.checked })} />Atiendo en el salón</label>
          <label className="check"><input type="checkbox" checked={f.ofrece_domicilio} onChange={(e) => setF({ ...f, ofrece_domicilio: e.target.checked })} />Voy a domicilio</label>
          {f.ofrece_domicilio && <label>Radio (km)<input className="corto" inputMode="decimal" value={f.radio_km} onChange={(e) => setF({ ...f, radio_km: e.target.value })} /></label>}
        </div></fieldset>
        <fieldset><legend>Medios de pago que aceptas</legend><div className="chips">{[['efectivo', 'Efectivo'], ['tarjeta_local', 'Tarjeta en persona'], ['transferencia', 'Transferencia bancaria'], ['ach_xpress', 'ACH Xpress']].map(([k, txt]) => <label key={k} className="check"><input type="checkbox" checked={f.medios_pago.includes(k)} onChange={(e) => setF({ ...f, medios_pago: e.target.checked ? [...f.medios_pago, k] : f.medios_pago.filter((x) => x !== k) })} />{txt}</label>)}</div><label>Link de pago de Yappy (opcional)<input inputMode="url" value={f.yappy_link} maxLength={320} onChange={(e) => setF({ ...f, yappy_link: e.target.value })} placeholder="https://link.yappy.com.pa/…" /></label><p className="nota">En Yappy Comercial, abre Link de pago y copia tu enlace. Con él, la clienta paga con un toque. Yappy te cobra 1 % + ITBMS por cada pago recibido.</p><p className="nota">Yappy aparece solo cuando escribes tu número o tu link. La clienta elige uno al reservar y te paga directo a ti.</p></fieldset>
        <fieldset><legend>Idiomas en los que atiende tu equipo</legend><div className="chips"><ElegirIdiomas valor={f.idiomas} onCambio={(x) => setF({ ...f, idiomas: x })} /></div></fieldset>
        <p className="nota">La verificación del salón la hace el equipo de For Her; no se edita aquí.</p>
        <div className="acciones"><button className="boton primario" disabled={!f.idiomas.length}>Guardar cambios</button></div>
      </form>
      <div className="tarjeta"><h2>Logo y fotos</h2><EditorFotos api={api} salon={salon} setAviso={setAviso} /></div>
      <Seguridad api={api} sesion={sesion} setAviso={setAviso} />
    </section>
  )
}

export function Seguridad({ api, sesion, setAviso }) {
  const [activa, setActiva] = useState(!!sesion?.user?.twoFactorEnabled)
  const [modal, setModal] = useState(null)
  const [pass, setPass] = useState('')
  const [codigos, setCodigos] = useState(null)
  const [error, setError] = useState('')
  async function desactivar(e) {
    e.preventDefault(); setError('')
    const r = await api.auth.twoFactor.disable({ password: pass })
    if (r.error) { setError('La contraseña no es correcta.'); return }
    setActiva(false); setModal(null); setPass(''); setAviso('Verificación en 2 pasos desactivada')
  }
  async function nuevos(e) {
    e.preventDefault(); setError('')
    const r = await api.auth.twoFactor.generateBackupCodes({ password: pass })
    if (r.error) { setError('La contraseña no es correcta.'); return }
    setCodigos(r.data?.backupCodes ?? []); setPass('')
  }
  const cerrar = () => { setModal(null); setPass(''); setError(''); setCodigos(null) }
  return (
    <div className="tarjeta seguridad">
      <h2>Seguridad de la cuenta</h2>
      <MisPasskeys api={api} setAviso={setAviso} />
      <div className="fila-seguridad">
        <div><b>Verificación en 2 pasos</b><p className="nota">Al entrar desde un equipo nuevo te pedimos, además de tu contraseña, un código de tu app autenticadora.</p></div>
        <span className={`estado ${activa ? 'es-aceptada' : 'es-solicitada'}`}>{activa ? 'Activada' : 'Desactivada'}</span>
        {activa ? <><button className="boton" onClick={() => setModal('codigos')}>Nuevos códigos de respaldo</button><button className="boton texto" onClick={() => setModal('desactivar')}>Desactivar</button></>
          : <button className="boton primario" onClick={() => setModal('activar')}>Activar</button>}
      </div>
      <div className="fila-seguridad"><div><b>Cuenta</b><p className="nota">{sesion?.user?.email}</p></div></div>
      {modal === 'activar' && <Modal titulo="Verificación en 2 pasos" onCerrar={cerrar} ancho={720}>
        <ConfigurarDosPasos api={api} enPanel onListo={() => { setActiva(true); cerrar(); setAviso('Verificación en 2 pasos activada') }} /></Modal>}
      {(modal === 'desactivar' || modal === 'codigos') && <Modal titulo={modal === 'desactivar' ? 'Desactivar la verificación en 2 pasos' : 'Nuevos códigos de respaldo'} onCerrar={cerrar}>
        {codigos ? <div className="formulario"><p className="nota">Los códigos anteriores ya no sirven. Guarda estos:</p><ul className="codigos-respaldo">{codigos.map((c) => <li key={c}><code>{c}</code></li>)}</ul>
          <div className="acciones"><button className="boton" onClick={() => navigator.clipboard?.writeText(codigos.join('\n')).then(() => setAviso('Códigos copiados'))}>Copiar</button><button className="boton primario" onClick={cerrar}>Listo</button></div></div>
          : <form className="formulario" onSubmit={modal === 'desactivar' ? desactivar : nuevos}>
            {modal === 'desactivar' && <p className="nota">Tu cuenta quedará protegida solo con la contraseña. No lo recomendamos.</p>}
            <label>Contraseña<input type="password" required value={pass} onChange={(e) => setPass(e.target.value)} autoFocus /></label>
            {error && <p className="error">{error}</p>}
            <div className="acciones"><button className={`boton ${modal === 'desactivar' ? '' : 'primario'}`}>{modal === 'desactivar' ? 'Desactivar' : 'Generar códigos'}</button><button type="button" className="boton texto" onClick={cerrar}>Cancelar</button></div>
          </form>}
      </Modal>}
    </div>
  )
}
