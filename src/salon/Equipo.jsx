// Equipo: colaboradoras, especialidades, horarios, reglas de agenda y acceso
import { useState } from 'react'
import { Ico, Kpi, nombreServ, diaDe, hoyISO, sumarDias, diaSemana, minDelDia, aMin, DIAS, ROLES, ACTIVAS, inicioMes } from './comun.jsx'

const ORDEN_DIAS = [1, 2, 3, 4, 5, 6, 0]
const rango = (h) => (Array.isArray(h) && h[0] && h[1] ? h : null)
const corto = (h) => (rango(h) ? `${h[0].replace(':00', '')}-${h[1].replace(':00', '')}` : '—')

export default function Equipo({ api, d, salon, recargar, setAviso }) {
  const [elegida, setElegida] = useState(d.equipo[0]?.id ?? null)
  const activas = d.equipo.filter((e) => e.activo)
  const lunes = sumarDias(hoyISO(), -((diaSemana(hoyISO()) + 6) % 7))
  const semana = [0, 1, 2, 3, 4, 5, 6].map((i) => sumarDias(lunes, i))
  const citasDe = (e, dias) => d.citas.filter((c) => c.profesional_id === e.id && dias.includes(diaDe(c.inicio)) && [...ACTIVAS, 'completada'].includes(c.estado))
  const minutosCitas = (xs) => xs.reduce((n, c) => n + Math.max(0, (c.fin ? minDelDia(c.fin) : minDelDia(c.inicio) + 30) - minDelDia(c.inicio)), 0)
  const disponibles = (e) => semana.reduce((n, dia) => { const h = rango(e.horario?.[diaSemana(dia)]); return n + (h ? aMin(h[1]) - aMin(h[0]) : 0) }, 0)
  const ocupacion = (() => { const disp = activas.reduce((n, e) => n + disponibles(e), 0); const usados = activas.reduce((n, e) => n + minutosCitas(citasDe(e, semana)), 0); return disp ? Math.round((usados / disp) * 100) : null })()
  const cubiertos = d.servicios.filter((s) => s.activo && activas.some((e) => !(e.especialidades ?? []).length || e.especialidades.includes(s.servicio_clave)))
  const sinQuien = d.servicios.filter((s) => s.activo && !cubiertos.includes(s))
  const ficha = d.equipo.find((e) => e.id === elegida)

  async function agregar() {
    const { data, error } = await api.from('equipo').insert({ salon_id: salon.id, nombre: 'Nueva colaboradora', especialidad: '' }).select().single()
    if (error) { setAviso('No se pudo agregar'); return }
    await recargar(); setElegida(data.id)
  }
  return (
    <section className="vista">
      <header className="vista-cab">
        <div><h1>Equipo</h1><p className="nota">Las especialidades deciden qué citas puede recibir cada colaboradora.</p></div>
        <div className="herramientas"><a className="boton" href="/pro/" target="_blank" rel="noreferrer">Abrir For Her Pro</a><button className="boton primario" onClick={agregar}><Ico n="mas" />Agregar colaboradora</button></div>
      </header>
      <div className="kpis">
        <Kpi valor={activas.length} txt="Colaboradoras activas" />
        <Kpi valor={`${cubiertos.length}/${d.servicios.filter((s) => s.activo).length}`} txt="Servicios cubiertos" />
        <Kpi valor={ocupacion == null ? '—' : `${ocupacion}%`} txt="Ocupación de la semana" nota={ocupacion == null ? 'define horarios para calcularla' : ''} />
        <Kpi valor={sinQuien.length} txt="Servicios sin quién los haga" />
      </div>

      <div className="tarjetas-equipo">
        {d.equipo.map((e) => {
          const hoy = rango(e.horario?.[diaSemana(hoyISO())])
          const n = citasDe(e, [hoyISO()]).length
          return (
            <button key={e.id} className={`tarjeta-pro ${elegida === e.id ? 'sel' : ''} ${e.activo ? '' : 'pausada'}`} onClick={() => setElegida(e.id)}>
              <span className="avatar grande">{e.nombre[0]}</span>
              <b>{e.nombre}</b><small>{e.especialidad || ROLES[e.rol]}</small>
              {e.relacion === 'independiente' && <span className="chip mini">Independiente</span>}
              {(d.vinculos ?? []).some((v) => v.equipo_id === e.id) && <span className="chip mini sel">For Her Pro</span>}
              <span className="chips">{(e.especialidades ?? []).slice(0, 3).map((k) => <span key={k} className="chip">{nombreServ(k)}</span>)}{(e.especialidades ?? []).length > 3 && <span className="chip">+{e.especialidades.length - 3}</span>}</span>
              <small>{!e.activo ? 'Pausada' : hoy ? `Hoy: ${hoy[0]} a ${hoy[1]} · ${n} cita${n === 1 ? '' : 's'}` : Object.keys(e.horario ?? {}).length ? 'Hoy: libre · día de descanso' : `Hoy: ${n} cita${n === 1 ? '' : 's'} · sin horario definido`}</small>
            </button>
          )
        })}
      </div>

      <div className="tarjeta">
        <h2>Horarios de la semana</h2>
        <table className="tabla horarios">
          <thead><tr><th>Colaboradora</th>{ORDEN_DIAS.map((w) => <th key={w}>{DIAS[w]}</th>)}<th>Ocupación</th></tr></thead>
          <tbody>{activas.map((e) => { const disp = disponibles(e); const oc = disp ? Math.round((minutosCitas(citasDe(e, semana)) / disp) * 100) : null; return (
            <tr key={e.id}><td>{e.nombre}</td>{ORDEN_DIAS.map((w) => <td key={w} className={rango(e.horario?.[w]) ? '' : 'libre'}>{corto(e.horario?.[w])}</td>)}<td>{oc == null ? '—' : `${oc}%`}</td></tr>) })}</tbody>
        </table>
      </div>

      {sinQuien.length > 0 && (
        <div className="tarjeta alerta"><b><Ico n="alerta" size={16} /> Servicios sin quién los haga</b>
          <p className="nota">{sinQuien.map((s) => `«${nombreServ(s.servicio_clave)}»`).join(', ')} no tienen colaboradora con esa especialidad. Márcala en la ficha de alguien de tu equipo.</p></div>
      )}

      {ficha && <Ficha key={ficha.id} api={api} d={d} e={ficha} salon={salon} recargar={recargar} setAviso={setAviso} />}
    </section>
  )
}

function Ficha({ api, d, e, salon, recargar, setAviso }) {
  const [f, setF] = useState({
    nombre: e.nombre, telefono: e.telefono ?? '', especialidad: e.especialidad ?? '', especialidades: e.especialidades ?? [],
    horario: e.horario ?? {}, descanso: e.descanso ?? '', ausencias: e.ausencias ?? '', rol: e.rol ?? 'estilista', relacion: e.relacion ?? 'empleada',
  })
  const mes = d.citas.filter((c) => c.profesional_id === e.id && diaDe(c.inicio) >= `${inicioMes(0)}-01`)
  const setDia = (w, i, v) => { const h = [...(rango(f.horario[w]) ?? ['09:00', '17:00'])]; h[i] = v; setF({ ...f, horario: { ...f.horario, [w]: h } }) }
  const alternarDia = (w) => setF({ ...f, horario: { ...f.horario, [w]: rango(f.horario[w]) ? null : ['09:00', '17:00'] } })

  async function guardar() {
    const { telefono, ausencias, ...ficha } = f
    let { error } = await api.from('equipo').update(ficha).eq('id', e.id)
    if (!error && (telefono !== (e.telefono ?? '') || ausencias !== (e.ausencias ?? ''))) ({ error } = await api.from('equipo_privado').upsert({ equipo_id: e.id, telefono: telefono.trim(), ausencias: ausencias.trim() }, { onConflict: 'equipo_id' }))
    if (error) { setAviso('No se pudo guardar: ' + (error.message ?? '')); return }
    setAviso('Ficha guardada'); recargar()
  }
  async function pausar() {
    const { error } = await api.from('equipo').update({ activo: !e.activo }).eq('id', e.id)
    if (!error) { setAviso(e.activo ? 'Colaboradora pausada: ya no aparece en la app' : 'Colaboradora activa'); recargar() }
  }

  return (
    <div className="tarjeta ficha">
      <div className="ficha-cab"><span className="avatar grande">{e.nombre[0]}</span><div><h2>Ficha de {e.nombre}</h2><small>{ROLES[e.rol]} · activa desde {e.desde}</small></div></div>
      <div className="formulario">
        <div className="tres">
          <label>Nombre para la app<input value={f.nombre} onChange={(x) => setF({ ...f, nombre: x.target.value })} /></label>
          <label>Contacto (WhatsApp)<input value={f.telefono} maxLength={20} onChange={(x) => setF({ ...f, telefono: x.target.value })} placeholder="6000-0000" /></label>
          <label>Título<input value={f.especialidad} onChange={(x) => setF({ ...f, especialidad: x.target.value })} placeholder="Estilista · corte y peinado" /></label>
        </div>
        <fieldset><legend>Especialidades (servicios que puede hacer)</legend>
          <div className="chips">{d.servicios.map((s) => { const on = f.especialidades.includes(s.servicio_clave); return (
            <button type="button" key={s.servicio_clave} className={`chip ${on ? 'sel' : ''}`} aria-pressed={on}
              onClick={() => setF({ ...f, especialidades: on ? f.especialidades.filter((k) => k !== s.servicio_clave) : [...f.especialidades, s.servicio_clave] })}>{nombreServ(s.servicio_clave)}</button>) })}</div>
          <p className="nota">Solo recibe las citas de los servicios que tiene marcados. Sin ninguno marcado, puede recibir cualquiera.</p>
        </fieldset>
        <fieldset><legend>Horario semanal</legend>
          <div className="horario-edit">{ORDEN_DIAS.map((w) => { const h = rango(f.horario[w]); return (
            <div key={w} className="dia-edit">
              <label className="check"><input type="checkbox" checked={!!h} onChange={() => alternarDia(w)} />{DIAS[w]}</label>
              {h ? <><input type="time" value={h[0]} onChange={(x) => setDia(w, 0, x.target.value)} aria-label={`${DIAS[w]} desde`} /><input type="time" value={h[1]} onChange={(x) => setDia(w, 1, x.target.value)} aria-label={`${DIAS[w]} hasta`} /></> : <small>Libre</small>}
            </div>) })}</div>
        </fieldset>
        <div className="tres">
          <label>Descanso<input value={f.descanso} onChange={(x) => setF({ ...f, descanso: x.target.value })} placeholder="13:00-14:00" /></label>
          <label>Ausencias<input value={f.ausencias} maxLength={300} onChange={(x) => setF({ ...f, ausencias: x.target.value })} placeholder="Vacaciones: 2-9 enero" /></label>
          <label>Acceso al panel<select value={f.rol} onChange={(x) => setF({ ...f, rol: x.target.value })}>{Object.entries(ROLES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
        </div>
        {salon.tipo !== 'independiente' && <label>Relación con el salón<select value={f.relacion} onChange={(x) => setF({ ...f, relacion: x.target.value })}><option value="empleada">Trabaja solo para el salón</option><option value="independiente">Profesional independiente que colabora con el salón</option></select></label>}
        <AccesoPro api={api} d={d} e={e} salon={salon} recargar={recargar} setAviso={setAviso} />
        <div className="desempeno"><b>Desempeño del mes</b><span>Citas: {mes.filter((c) => [...ACTIVAS, 'completada'].includes(c.estado)).length}</span><span>Atendidas: {mes.filter((c) => c.estado === 'completada').length}</span><span>No shows: {mes.filter((c) => c.estado === 'no_show').length}</span></div>
        <div className="acciones"><button className="boton primario" onClick={guardar}>Guardar cambios</button><button className="boton" onClick={pausar}>{e.activo ? 'Pausar colaboradora' : 'Reactivar colaboradora'}</button></div>
      </div>
    </div>
  )
}

// Acceso de la colaboradora a For Her Pro con su propia cuenta (solo ve sus citas)
function AccesoPro({ api, d, e, salon, recargar, setAviso }) {
  const vinculo = (d.vinculos ?? []).find((v) => v.equipo_id === e.id)
  const inv = (d.invitaciones ?? []).filter((i) => i.equipo_id === e.id).sort((a, b) => b.created_at.localeCompare(a.created_at))[0]
  async function invitar() {
    const { error } = await api.from('invitaciones_pro').insert({ equipo_id: e.id, salon_id: salon.id })
    if (error) { setAviso('No se pudo crear el código'); return }
    setAviso('Código creado: vale 7 días y una sola vez'); recargar()
  }
  async function desvincular() {
    if (!window.confirm(`¿Quitar el acceso de ${e.nombre} a For Her Pro? Su cuenta sigue existiendo, pero deja de ver tu salón.`)) return
    const { error } = await api.from('vinculos_pro').delete().eq('equipo_id', e.id)
    if (error) setAviso('No se pudo desvincular'); else { setAviso('Acceso quitado'); recargar() }
  }
  function whatsapp() {
    const txt = encodeURIComponent(`¡Hola ${e.nombre}! Te sumé al equipo de ${salon.nombre} en For Her. Abre For Her Pro en ${window.location.origin}/pro/ , elige "En un salón" y escribe este código: ${inv.codigo} (vale 7 días).`)
    const tel = (e.telefono ?? '').replace(/\D/g, '')
    window.open(`https://wa.me/${tel ? (tel.length === 8 ? `507${tel}` : tel) : ''}?text=${txt}`, '_blank', 'noopener')
  }
  return (
    <fieldset className="acceso-pro"><legend>For Her Pro (su agenda en el celular)</legend>
      {vinculo ? <>
        <p className="nota"><b>Vinculada</b> desde {new Date(vinculo.created_at).toLocaleDateString('es-PA')}. Ve solo sus citas, las inicia y las termina. Precios, solicitudes y cobros siguen en este panel.</p>
        <button type="button" className="boton" onClick={desvincular}>Desvincular</button>
      </> : inv ? <>
        <p className="nota">Código de invitación vigente hasta el {new Date(inv.vence).toLocaleDateString('es-PA', { day: 'numeric', month: 'long' })}:</p>
        <p className="codigo-pro" aria-label="Código de invitación">{inv.codigo}</p>
        <div className="acciones"><button type="button" className="boton primario" onClick={whatsapp}>Enviar por WhatsApp</button><button type="button" className="boton" onClick={invitar}>Generar otro</button></div>
      </> : <>
        <p className="nota">Genera un código para que {e.nombre} vea su agenda en For Her Pro con su propia cuenta.</p>
        <button type="button" className="boton primario" onClick={invitar}>Invitar a For Her Pro</button>
      </>}
    </fieldset>
  )
}
