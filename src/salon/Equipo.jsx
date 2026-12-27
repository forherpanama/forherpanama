// Equipo: colaboradoras, especialidades, horarios, reglas de agenda y acceso
import { useState } from 'react'
import { Ico, itemsServ, ZONAS, Kpi, nombreServ, diaDe, hoyISO, sumarDias, diaSemana, minDelDia, aMin, DIAS, ROLES, ACTIVAS, inicioMes } from './comun.jsx'
import { hace, tareasDe } from './Cita.jsx'
import { ListaServicios } from '../ListaServicios.jsx'
import { tx, LOCALE } from '../idiomaPro.js'

const ORDEN_DIAS = [1, 2, 3, 4, 5, 6, 0]
const suya = (d, c, e) => tareasDe(d, c).some((t) => t.equipo_id === e.id)
const rango = (h) => (Array.isArray(h) && h[0] && h[1] ? h : null)
const corto = (h) => (rango(h) ? `${h[0].replace(':00', '')}-${h[1].replace(':00', '')}` : '—')

export default function Equipo({ api, d, salon, recargar, setAviso }) {
  const [elegida, setElegida] = useState(d.equipo[0]?.id ?? null)
  const activas = d.equipo.filter((e) => e.activo)
  const lunes = sumarDias(hoyISO(), -((diaSemana(hoyISO()) + 6) % 7))
  const semana = [0, 1, 2, 3, 4, 5, 6].map((i) => sumarDias(lunes, i))
  const citasDe = (e, dias) => d.citas.filter((c) => suya(d, c, e) && dias.includes(diaDe(c.inicio)) && [...ACTIVAS, 'completada'].includes(c.estado))
  const minutosCitas = (xs) => xs.reduce((n, c) => n + Math.max(0, (c.fin ? minDelDia(c.fin) : minDelDia(c.inicio) + 30) - minDelDia(c.inicio)), 0)
  const disponibles = (e) => semana.reduce((n, dia) => { const h = rango(e.horario?.[diaSemana(dia)]); return n + (h ? aMin(h[1]) - aMin(h[0]) : 0) }, 0)
  const ocupacion = (() => { const disp = activas.reduce((n, e) => n + disponibles(e), 0); const usados = activas.reduce((n, e) => n + minutosCitas(citasDe(e, semana)), 0); return disp ? Math.round((usados / disp) * 100) : null })()
  const cubiertos = d.servicios.filter((s) => s.activo && activas.some((e) => hace(d, e, s.servicio_clave)))
  const sinQuien = d.servicios.filter((s) => s.activo && !cubiertos.includes(s))
  const ficha = d.equipo.find((e) => e.id === elegida)

  async function agregar() {
    const { data, error } = await api.from('equipo').insert({ salon_id: salon.id, nombre: tx('Nueva colaboradora'), especialidad: '' }).select().single()
    if (error) { setAviso(tx('No se pudo agregar')); return }
    await recargar(); setElegida(data.id)
  }
  return (
    <section className="vista">
      <header className="vista-cab">
        <div><h1>{tx('Equipo')}</h1><p className="nota">{tx('Las especialidades deciden qué citas puede recibir cada colaboradora.')}</p></div>
        <div className="herramientas"><a className="boton" href="/pro/" target="_blank" rel="noreferrer">{tx('Abrir For Her Pro')}</a><button className="boton primario" onClick={agregar}><Ico n="mas" />{tx('Agregar colaboradora')}</button></div>
      </header>
      <div className="kpis">
        <Kpi valor={activas.length} txt={tx('Colaboradoras activas')} />
        <Kpi valor={`${cubiertos.length}/${d.servicios.filter((s) => s.activo).length}`} txt={tx('Servicios cubiertos')} />
        <Kpi valor={ocupacion == null ? '—' : `${ocupacion}%`} txt={tx('Ocupación de la semana')} nota={ocupacion == null ? tx('define horarios para calcularla') : ''} />
        <Kpi valor={sinQuien.length} txt={tx('Servicios sin quién los haga')} />
      </div>

      <div className="tarjetas-equipo">
        {d.equipo.map((e) => {
          const hoy = rango(e.horario?.[diaSemana(hoyISO())])
          const n = citasDe(e, [hoyISO()]).length
          return (
            <button key={e.id} className={`tarjeta-pro ${elegida === e.id ? 'sel' : ''} ${e.activo ? '' : 'pausada'}`} onClick={() => setElegida(e.id)}>
              <span className="avatar grande">{e.nombre[0]}</span>
              <b>{e.nombre}</b><small>{e.especialidad || ROLES[e.rol]}</small>
              {e.relacion === 'independiente' && <span className="chip mini">{tx('Independiente')}</span>}
              {(d.vinculos ?? []).some((v) => v.equipo_id === e.id) && <span className="chip mini sel">For Her Pro</span>}
              <span className="chips">{(e.especialidades ?? []).slice(0, 3).map((k) => <span key={k} className="chip">{nombreServ(k)}</span>)}{(e.especialidades ?? []).length > 3 && <span className="chip">+{e.especialidades.length - 3}</span>}</span>
              <small>{!e.activo ? tx('Pausada') : hoy ? tx('Hoy: {0} a {1} · {2} cita{3}', hoy[0], hoy[1], n, n === 1 ? '' : 's') : Object.keys(e.horario ?? {}).length ? tx('Hoy: libre · día de descanso') : tx('Hoy: {0} cita{1} · sin horario definido', n, n === 1 ? '' : 's')}</small>
            </button>
          )
        })}
      </div>

      <div className="tarjeta">
        <h2>{tx('Horarios de la semana')}</h2>
        <table className="tabla horarios">
          <thead><tr><th>{tx('Colaboradora')}</th>{ORDEN_DIAS.map((w) => <th key={w}>{DIAS[w]}</th>)}<th>{tx('Ocupación')}</th></tr></thead>
          <tbody>{activas.map((e) => { const disp = disponibles(e); const oc = disp ? Math.round((minutosCitas(citasDe(e, semana)) / disp) * 100) : null; return (
            <tr key={e.id}><td>{e.nombre}</td>{ORDEN_DIAS.map((w) => <td key={w} className={rango(e.horario?.[w]) ? '' : 'libre'}>{corto(e.horario?.[w])}</td>)}<td>{oc == null ? '—' : `${oc}%`}</td></tr>) })}</tbody>
        </table>
      </div>

      {sinQuien.length > 0 && (
        <div className="tarjeta alerta"><b><Ico n="alerta" size={16} />{tx(' Servicios sin quién los haga')}</b>
          <p className="nota">{sinQuien.map((s) => `«${nombreServ(s.servicio_clave)}»`).join(', ')}{tx(' no tienen colaboradora con esa especialidad. Márcala en la ficha de alguien de tu equipo.')}</p></div>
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
  const mes = d.citas.filter((c) => suya(d, c, e) && diaDe(c.inicio) >= `${inicioMes(0)}-01`)
  const setDia = (w, i, v) => { const h = [...(rango(f.horario[w]) ?? ['09:00', '17:00'])]; h[i] = v; setF({ ...f, horario: { ...f.horario, [w]: h } }) }
  const alternarDia = (w) => setF({ ...f, horario: { ...f.horario, [w]: rango(f.horario[w]) ? null : ['09:00', '17:00'] } })

  async function guardar() {
    const { telefono, ausencias, ...ficha } = f
    let { error } = await api.from('equipo').update(ficha).eq('id', e.id)
    if (!error && (telefono !== (e.telefono ?? '') || ausencias !== (e.ausencias ?? ''))) ({ error } = await api.from('equipo_privado').upsert({ equipo_id: e.id, telefono: telefono.trim(), ausencias: ausencias.trim() }, { onConflict: 'equipo_id' }))
    if (error) { setAviso(tx('No se pudo guardar: ') + (error.message ?? '')); return }
    setAviso(tx('Ficha guardada')); recargar()
  }
  async function pausar() {
    const { error } = await api.from('equipo').update({ activo: !e.activo }).eq('id', e.id)
    if (!error) { setAviso(e.activo ? tx('Colaboradora pausada: ya no aparece en la app') : tx('Colaboradora activa')); recargar() }
  }

  return (
    <div className="tarjeta ficha">
      <div className="ficha-cab"><span className="avatar grande">{e.nombre[0]}</span><div><h2>{tx('Ficha de ')}{e.nombre}</h2><small>{ROLES[e.rol]}{tx(' · activa desde ')}{e.desde}</small></div></div>
      <div className="formulario">
        <div className="tres">
          <label>{tx('Nombre para la app')}<input value={f.nombre} onChange={(x) => setF({ ...f, nombre: x.target.value })} /></label>
          <label>{tx('Contacto (WhatsApp)')}<input value={f.telefono} maxLength={20} onChange={(x) => setF({ ...f, telefono: x.target.value })} placeholder="6000-0000" /></label>
          <label>{tx('Título')}<input value={f.especialidad} onChange={(x) => setF({ ...f, especialidad: x.target.value })} placeholder={tx('Estilista · corte y peinado')} /></label>
        </div>
        <fieldset><legend>{tx('Especialidades (servicios que puede hacer)')}</legend>
          <ListaServicios items={itemsServ(d, d.servicios)} zonas={Object.entries(ZONAS)} valor={f.especialidades}
            onElegir={(k) => setF({ ...f, especialidades: f.especialidades.includes(k) ? f.especialidades.filter((x) => x !== k) : [...f.especialidades, k] })} />
          <p className="nota">{tx('Solo recibe las citas de los servicios que tiene marcados. Sin ninguno marcado, puede recibir cualquiera.')}</p>
        </fieldset>
        <fieldset><legend>{tx('Horario semanal')}</legend>
          <div className="horario-edit">{ORDEN_DIAS.map((w) => { const h = rango(f.horario[w]); return (
            <div key={w} className="dia-edit">
              <label className="check"><input type="checkbox" checked={!!h} onChange={() => alternarDia(w)} />{DIAS[w]}</label>
              {h ? <><input type="time" value={h[0]} onChange={(x) => setDia(w, 0, x.target.value)} aria-label={tx('{0} desde', DIAS[w])} /><input type="time" value={h[1]} onChange={(x) => setDia(w, 1, x.target.value)} aria-label={tx('{0} hasta', DIAS[w])} /></> : <small>{tx('Libre')}</small>}
            </div>) })}</div>
        </fieldset>
        <div className="tres">
          <label>{tx('Descanso')}<input value={f.descanso} onChange={(x) => setF({ ...f, descanso: x.target.value })} placeholder="13:00-14:00" /></label>
          <label>{tx('Ausencias')}<input value={f.ausencias} maxLength={300} onChange={(x) => setF({ ...f, ausencias: x.target.value })} placeholder={tx('Vacaciones: 2-9 enero')} /></label>
          <label>{tx('Acceso al panel')}<select value={f.rol} onChange={(x) => setF({ ...f, rol: x.target.value })}>{Object.entries(ROLES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
        </div>
        {salon.tipo !== 'independiente' && <label>{tx('Relación con el salón')}<select value={f.relacion} onChange={(x) => setF({ ...f, relacion: x.target.value })}><option value="empleada">{tx('Trabaja solo para el salón')}</option><option value="independiente">{tx('Profesional independiente que colabora con el salón')}</option></select></label>}
        <AccesoPro api={api} d={d} e={e} salon={salon} recargar={recargar} setAviso={setAviso} />
        <div className="desempeno"><b>{tx('Desempeño del mes')}</b><span>{tx('Citas: ')}{mes.filter((c) => [...ACTIVAS, 'completada'].includes(c.estado)).length}</span><span>{tx('Atendidas: ')}{mes.filter((c) => c.estado === 'completada').length}</span><span>{tx('No shows: ')}{mes.filter((c) => c.estado === 'no_show').length}</span></div>
        <div className="acciones"><button className="boton primario" onClick={guardar}>{tx('Guardar cambios')}</button><button className="boton" onClick={pausar}>{e.activo ? tx('Pausar colaboradora') : tx('Reactivar colaboradora')}</button></div>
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
    if (error) { setAviso(tx('No se pudo crear el código')); return }
    setAviso(tx('Código creado: vale 7 días y una sola vez')); recargar()
  }
  async function desvincular() {
    if (!window.confirm(tx('¿Quitar el acceso de {0} a For Her Pro? Su cuenta sigue existiendo, pero deja de ver tu salón.', e.nombre))) return
    const { error } = await api.from('vinculos_pro').delete().eq('equipo_id', e.id)
    if (error) setAviso(tx('No se pudo desvincular')); else { setAviso(tx('Acceso quitado')); recargar() }
  }
  function whatsapp() {
    const txt = encodeURIComponent(`¡Hola ${e.nombre}! Te sumé al equipo de ${salon.nombre} en For Her. Abre For Her Pro en ${window.location.origin}/pro/ , elige "En un salón" y escribe este código: ${inv.codigo} (vale 7 días).`)
    const tel = (e.telefono ?? '').replace(/\D/g, '')
    window.open(`https://wa.me/${tel ? (tel.length === 8 ? `507${tel}` : tel) : ''}?text=${txt}`, '_blank', 'noopener')
  }
  return (
    <fieldset className="acceso-pro"><legend>{tx('For Her Pro (su agenda en el celular)')}</legend>
      {vinculo ? <>
        <p className="nota"><b>{tx('Vinculada')}</b>{tx(' desde ')}{new Date(vinculo.created_at).toLocaleDateString(LOCALE)}{tx('. Ve solo sus citas, las inicia y las termina. Precios, solicitudes y cobros siguen en este panel.')}</p>
        <button type="button" className="boton" onClick={desvincular}>{tx('Desvincular')}</button>
      </> : inv ? <>
        <p className="nota">{tx('Código de invitación vigente hasta el ')}{new Date(inv.vence).toLocaleDateString(LOCALE, { day: 'numeric', month: 'long' })}:</p>
        <p className="codigo-pro" aria-label={tx('Código de invitación')}>{inv.codigo}</p>
        <div className="acciones"><button type="button" className="boton primario" onClick={whatsapp}>{tx('Enviar por WhatsApp')}</button><button type="button" className="boton" onClick={invitar}>{tx('Generar otro')}</button></div>
      </> : <>
        <p className="nota">{tx('Genera un código para que ')}{e.nombre}{tx(' vea su agenda en For Her Pro con su propia cuenta.')} {tx('Esa cuenta será solo para tu salón: si ya tiene un negocio propio en For Her, el código no la vincula.')}</p>
        <button type="button" className="boton primario" onClick={invitar}>{tx('Invitar a For Her Pro')}</button>
      </>}
    </fieldset>
  )
}
