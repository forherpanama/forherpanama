// Directorio interno: salones, independientes y equipo de salón, separados. Desde aquí For Her también carga logos y fotos.
import { useCallback, useEffect, useState } from 'react'
import { EditorFotos, FotoPerfil } from '../Fotos.jsx'

const GRUPOS = [['salon', 'Salones'], ['independiente', 'Profesionales independientes'], ['equipo', 'Equipo de salones']]

export function Directorio({ api, setAviso }) {
  const [d, setD] = useState(null)
  const [grupo, setGrupo] = useState('salon')
  const [abierto, setAbierto] = useState(null)
  const cargar = useCallback(async () => {
    const [r, sa, fo] = await Promise.all([api.rpc('directorio'), api.from('salones').select('*').order('nombre'), api.from('fotos_salon').select('id, salon_id, uso')])
    const pe = await api.from('fotos_salon').select('salon_id, archivo').eq('uso', 'perfil')
    if (r.error || sa.error) { setAviso('No se pudo cargar el directorio. Recarga la página.'); return }
    const foto = Object.fromEntries((pe.data ?? []).map((f) => [f.salon_id, f.archivo]))
    setD({ ...r.data, lista: sa.data.map((s) => ({ ...s, foto: foto[s.id], galeria: (fo.data ?? []).filter((f) => f.salon_id === s.id && f.uso === 'galeria').length })) })
  }, [api, setAviso])
  useEffect(() => { cargar() }, [cargar])
  if (!d) return <p className="nota">Cargando…</p>
  const equipo = d.personas.filter((p) => p.relacion !== 'titular')
  const cuantos = { salon: d.salones, independiente: d.independientes, equipo: equipo.length }
  return <>
    <h1>Salones y profesionales</h1>
    <p className="nota">{d.clientas} clientas registradas. Entra a un salón o profesional para poner su logo, su foto o su galería.</p>
    <div className="chips">{GRUPOS.map(([k, x]) => <button key={k} className={`chip ${grupo === k ? 'sel' : ''}`} aria-pressed={grupo === k} onClick={() => { setGrupo(k); setAbierto(null) }}>{x} · {cuantos[k]}</button>)}</div>
    {grupo !== 'equipo' ? <ul className="admin-lista dir">
      {d.lista.filter((s) => s.tipo === grupo).map((s) => (
        <li key={s.id}>
          <button className="dir-fila" aria-expanded={abierto === s.id} onClick={() => { if (abierto === s.id) cargar(); setAbierto(abierto === s.id ? null : s.id) }}>
            <FotoPerfil src={s.foto} key={s.foto?.slice(-30)} className="dir-foto" style={{ background: s.color }}>{s.nombre[0]}</FotoPerfil>
            <span><b>{s.nombre}</b><small>{s.zona_texto} · {s.tipo_salon} · {s.galeria} fotos{s.owner_id ? '' : ' · sin cuenta'}{s.es_demo ? ' · de prueba' : ''}</small></span>
          </button>
          {abierto === s.id && <div className="admin-ficha dir-editor"><EditorFotos api={api} salon={s} setAviso={setAviso} /></div>}
        </li>))}
    </ul> : <ul className="admin-lista dir">
      {equipo.map((p) => (
        <li key={p.id}><b>{p.nombre}</b> {p.salon}<small>{p.especialidad ? `${p.especialidad} · ` : ''}{p.relacion === 'independiente' ? `Independiente que colabora con el salón${p.perfil ? ` · su perfil: ${p.perfil}` : ''}` : 'Trabaja solo para el salón'}{p.cuenta ? ' · con cuenta For Her Pro' : ''}</small></li>))}
    </ul>}
  </>
}
