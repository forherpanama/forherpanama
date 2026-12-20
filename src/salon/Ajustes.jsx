// Ajustes: perfil del salón que ven las clientas en la app
import { useState } from 'react'

export default function Ajustes({ api, salon, setAviso, onSalonCambiado }) {
  const [f, setF] = useState({
    nombre: salon.nombre, descripcion: salon.descripcion ?? '', direccion: salon.direccion ?? '', zona_texto: salon.zona_texto ?? '',
    telefono: salon.telefono ?? '', yappy: salon.yappy ?? '', hora_apertura: (salon.hora_apertura ?? '09:00').slice(0, 5), hora_cierre: (salon.hora_cierre ?? '18:00').slice(0, 5),
    ofrece_salon: salon.ofrece_salon, ofrece_domicilio: salon.ofrece_domicilio, radio_km: salon.radio_km ?? 0, color: salon.color ?? '#D9047F',
  })
  async function guardar(e) {
    e.preventDefault()
    const { error } = await api.from('salones').update({ ...f, radio_km: Number(f.radio_km) || 0 }).eq('id', salon.id)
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
          <label>Zona o barrio<input value={f.zona_texto} onChange={(e) => setF({ ...f, zona_texto: e.target.value })} /></label></div>
        <div className="cuatro"><label>Teléfono<input value={f.telefono} onChange={(e) => setF({ ...f, telefono: e.target.value })} /></label>
          <label>Yappy<input value={f.yappy} onChange={(e) => setF({ ...f, yappy: e.target.value })} /></label>
          <label>Abre<input type="time" value={f.hora_apertura} onChange={(e) => setF({ ...f, hora_apertura: e.target.value })} /></label>
          <label>Cierra<input type="time" value={f.hora_cierre} onChange={(e) => setF({ ...f, hora_cierre: e.target.value })} /></label></div>
        <fieldset><legend>Modalidades</legend><div className="chips">
          <label className="check"><input type="checkbox" checked={f.ofrece_salon} onChange={(e) => setF({ ...f, ofrece_salon: e.target.checked })} />Atiendo en el salón</label>
          <label className="check"><input type="checkbox" checked={f.ofrece_domicilio} onChange={(e) => setF({ ...f, ofrece_domicilio: e.target.checked })} />Voy a domicilio</label>
          {f.ofrece_domicilio && <label>Radio (km)<input className="corto" inputMode="decimal" value={f.radio_km} onChange={(e) => setF({ ...f, radio_km: e.target.value })} /></label>}
        </div></fieldset>
        <p className="nota">La verificación del salón la hace el equipo de For Her; no se edita aquí.</p>
        <div className="acciones"><button className="boton primario">Guardar cambios</button></div>
      </form>
    </section>
  )
}
