// For Her Pro · lo que la profesional independiente maneja sola: servicios, promociones y su perfil.
// Usa las mismas tablas y reglas que el panel web del salón.
import { useEffect, useState } from 'react'
import { mover, vibrar } from '../movimiento.jsx'
import { Ico, itemsServ, ZONAS, DIAS, ACTIVAS, dinero, nombreServ, serviciosDe, hoyISO, sumarDias, fechaLarga } from '../salon/comun.jsx'
import { Hoja } from './Hoja.jsx'
import { IconoZona } from '../IconosInicio.jsx'
import { ListaServicios } from '../ListaServicios.jsx'
import { avisarEquipo } from '../alta/Alta.jsx'
import { tx } from '../idiomaPro.js'

const usarHoja = () => {
  const [v, poner] = useState(null)
  return [v, (x) => { vibrar(); mover('hoja', () => poner(x), { clave: 'hoja' }) }]
}
const DURACIONES = [15, 20, 30, 40, 45, 60, 75, 90, 105, 120, 150, 180, 210, 240]
const duracion = (m) => (m < 60 ? tx('{0} min', m) : `${Math.floor(m / 60)} h${m % 60 ? tx(' {0} min', m % 60) : ''}`)

// La foto se reduce en el celular antes de subirla; un PDF va tal cual si es pequeño.
async function leerCertificado(archivo) {
  if (archivo.type === 'application/pdf') {
    if (archivo.size > 1500000) throw new Error(tx('El PDF pesa más de 1.5 MB. Sube una foto del certificado.'))
    return new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => mal(new Error(tx('No se pudo leer el archivo.'))); r.readAsDataURL(archivo) })
  }
  const img = await createImageBitmap(archivo).catch(() => { throw new Error(tx('No se pudo abrir esa foto. Usa una imagen JPG o PNG, o un PDF.')) })
  const k = Math.min(1, 1600 / Math.max(img.width, img.height))
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) })
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', 0.8)
}

function Interruptor({ on, onCambio, etiqueta }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={etiqueta} className={`pro-sw ${on ? 'on' : ''}`} onClick={onCambio}><i /></button>
}

// P18 · P19 · Servicios
// Encabezado de Servicios y Promociones: el número grande y, al lado, qué cuenta en dos líneas. Solo lo encendido
function Cuantos({ n, uno, varios }) {
  const [a, b] = (n === 1 ? uno : varios).split(' ')
  return <h2 className="pro-cuantos"><b>{n}</b> <span>{a} <br />{b}</span></h2>
}

export function Servicios({ api, d, salon, cargar, setAviso, certificados = false }) {
  const [hoja, setHoja] = usarHoja()
  const zonaDe = (k) => d.catalogo.find((c) => c.clave === k)?.zona
  const faltan = d.catalogo.filter((c) => !d.servicios.some((s) => s.servicio_clave === c.clave))
  const veces = {}
  for (const c of d.citas.filter((x) => [...ACTIVAS, 'completada'].includes(x.estado))) for (const k of serviciosDe(c)) veces[k] = (veces[k] || 0) + 1

  async function alternar(s) {
    vibrar()
    const { error } = await api.from('servicios_salon').update({ activo: !s.activo }).eq('salon_id', salon.id).eq('servicio_clave', s.servicio_clave)
    if (error) { setAviso(tx('No se pudo cambiar')); return }
    setAviso(s.activo ? tx('{0}: en pausa, las clientas no lo ven', nombreServ(s.servicio_clave)) : tx('{0}: visible en la app', nombreServ(s.servicio_clave))); cargar()
  }

  return (
    <section>
      <div className="pro-fila">{certificados ? <p className="nota">{salon.verificado ? tx('✓ Tu perfil está verificado.') : salon.alta === 'en_revision' ? tx('Tu perfil se publica con el primer certificado aprobado.') : tx('Tu perfil está suspendido.')}{tx(' Toca un servicio para ver o subir su certificado.')}</p> : d.servicios.length > 0 ? <Cuantos n={d.servicios.filter((s) => s.activo && (s.revision ?? 'aprobado') === 'aprobado').length} uno={tx('servicio activo')} varios={tx('servicios activos')} /> : null}{faltan.length > 0 && d.servicios.length > 0 && <button className="boton primario" onClick={() => setHoja({ nuevo: true })}><Ico n="mas" />{tx('Agregar')}</button>}</div>
      {!d.servicios.length ? (
        <div className="pro-inicio">
          <Ico n="servicios" size={34} />
          <b>{tx('Agrega tu primer servicio')}</b>
          <p>{tx('Elige lo que haces, pon tu precio y cuánto te toma. Sube tu certificado y, cuando For Her lo apruebe, las clientas cerca de ti lo podrán reservar.')}</p>
          <button className="boton primario grande" onClick={() => setHoja({ nuevo: true })}>{tx('Agregar servicio')}</button>
        </div>
      ) : !certificados && <p className="nota pro-intro">{tx('Apaga un servicio cuando no quieras recibir citas de ese tipo. Los nuevos se publican cuando For Her revisa tu certificado.')}</p>}
      {Object.entries(ZONAS).map(([z, nombre]) => {
        const lista = d.servicios.filter((s) => zonaDe(s.servicio_clave) === z)
        if (!lista.length) return null
        return (
          <div key={z}>
            <h2 className="pro-sub con-zona"><IconoZona zona={z} size={26} />{nombre}</h2>
            <ul className="pro-filas">{lista.map((s) => (
              <li key={s.servicio_clave} className={s.activo || s.revision === 'rechazado' ? '' : 'apagado'}>
                <button className="pro-fila-cuerpo" onClick={() => setHoja(s)}>
                  <span><b>{nombreServ(s.servicio_clave)}</b><small>{duracion(s.duracion_min)} · {[s.a_domicilio && tx('A domicilio'), s.en_salon && tx('En mi espacio')].filter(Boolean).join(' y ') || tx('Sin lugar')}{veces[s.servicio_clave] ? ` · ${veces[s.servicio_clave]} ${veces[s.servicio_clave] === 1 ? tx('cita') : tx('citas')}` : ''}</small>{s.revision === 'en_revision' && <em className="pro-revision">{tx('En revisión')}</em>}{s.revision === 'rechazado' && <em className="pro-revision mal">{tx('Falta corregir: ')}{s.revision_nota}</em>}</span>
                  <b className="pro-precio">{dinero(s.precio_centavos)}</b>
                </button>
                {(s.revision ?? 'aprobado') === 'aprobado' && <Interruptor on={s.activo} onCambio={() => alternar(s)} etiqueta={tx('{0} visible en la app', nombreServ(s.servicio_clave))} />}
              </li>))}</ul>
          </div>
        )
      })}
      {hoja && <EditarServicio {...{ api, salon, cargar, setAviso, faltan }} s={hoja} onCerrar={() => setHoja(null)} />}
    </section>
  )
}

function EditarServicio({ api, salon, cargar, setAviso, faltan, s, onCerrar }) {
  const [clave, setClave] = useState(s.nuevo ? '' : s.servicio_clave)
  const [f, setF] = useState(s.nuevo ? null : { precio: String(s.precio_centavos / 100), duracion_min: s.duracion_min, descripcion: s.descripcion ?? '', a_domicilio: !!s.a_domicilio, en_salon: !!s.en_salon, pide_anticipo: !!s.pide_anticipo })
  const [error, setError] = useState('')
  const pendiente = s.nuevo || (s.revision ?? 'aprobado') !== 'aprobado'
  const [subido, setSubido] = useState(null) // certificado que For Her ya tiene
  const [archivo, setArchivo] = useState(null)
  const [enviando, setEnviando] = useState(false)
  useEffect(() => { if (pendiente && !s.nuevo) api.from('certificados').select('nombre, created_at').eq('salon_id', salon.id).eq('servicio_clave', s.servicio_clave).maybeSingle().then(({ data }) => setSubido(data)) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const elegir = (c) => { vibrar(5); setClave(c.clave); setF({ precio: String((c.precio_base_centavos ?? 0) / 100), duracion_min: c.duracion_min ?? 45, descripcion: '', a_domicilio: !!salon.ofrece_domicilio, en_salon: !!salon.ofrece_salon, pide_anticipo: false }) }

  async function guardar(e) {
    e.preventDefault(); setError('')
    const fila = { precio_centavos: Math.round(Number(String(f.precio).replace(',', '.')) * 100), duracion_min: Number(f.duracion_min), descripcion: f.descripcion.trim(), a_domicilio: f.a_domicilio, en_salon: f.en_salon, pide_anticipo: f.pide_anticipo }
    if (!(fila.precio_centavos > 0)) { setError(tx('Escribe un precio mayor que cero.')); return }
    if (!fila.a_domicilio && !fila.en_salon) { setError(tx('Marca al menos un lugar donde lo ofreces.')); return }
    let datos = null
    if (archivo) { try { datos = await leerCertificado(archivo) } catch (er) { setError(er.message); return } }
    setEnviando(true)
    const { error: er } = s.nuevo
      ? await api.from('servicios_salon').insert({ salon_id: salon.id, servicio_clave: clave, activo: true, ...fila })
      : await api.from('servicios_salon').update(fila).eq('salon_id', salon.id).eq('servicio_clave', clave)
    if (er) { setEnviando(false); setError(tx('No se pudo guardar. Intenta de nuevo.')); return }
    let sinCert = false
    if (datos) {
      if (subido) await api.from('certificados').delete().eq('salon_id', salon.id).eq('servicio_clave', clave)
      const r = await api.from('certificados').insert({ salon_id: salon.id, servicio_clave: clave, nombre: archivo.name.slice(0, 120), archivo: datos })
      sinCert = !!r.error
      if (!r.error) avisarEquipo(api, salon.id, 'certificado')
    }
    setEnviando(false); vibrar([10, 40, 16])
    setAviso(sinCert ? tx('Servicio guardado, pero el certificado no subió. Ábrelo y súbelo de nuevo.') : datos ? tx('{0}: certificado enviado a For Her', nombreServ(clave)) : s.nuevo ? tx('{0} guardado: sube tu certificado para publicarlo', nombreServ(clave)) : tx('Servicio guardado'))
    await cargar(); onCerrar()
  }

  return (
    <Hoja titulo={clave ? nombreServ(clave) : tx('Agregar servicio')} onCerrar={onCerrar}>
      {!clave ? (
        <div className="pro-form-hoja">
          <p className="nota">{tx('Elige del catálogo de For Her.')}</p>
          <ListaServicios items={faltan.map((c) => ({ clave: c.clave, zona: c.zona, nombre: nombreServ(c.clave) }))} zonas={Object.entries(ZONAS)} onElegir={(k) => elegir(faltan.find((c) => c.clave === k))} />
        </div>
      ) : (
        <form className="pro-form-hoja" onSubmit={guardar}>
          <div className="dos">
            <label>{tx('Precio ($)')}<input inputMode="decimal" value={f.precio} onChange={(e) => setF({ ...f, precio: e.target.value })} /></label>
            <label>{tx('Duración')}<select value={f.duracion_min} onChange={(e) => setF({ ...f, duracion_min: e.target.value })}>{[...new Set([...DURACIONES, Number(f.duracion_min)])].sort((a, b) => a - b).map((m) => <option key={m} value={m}>{duracion(m)}</option>)}</select></label>
          </div>
          <fieldset><legend>{tx('Dónde lo ofreces')}</legend>
            <label className="pro-check"><input type="checkbox" checked={f.a_domicilio} disabled={!salon.ofrece_domicilio} onChange={(e) => setF({ ...f, a_domicilio: e.target.checked })} />{tx('A domicilio')}</label>
            <label className="pro-check"><input type="checkbox" checked={f.en_salon} disabled={!salon.ofrece_salon} onChange={(e) => setF({ ...f, en_salon: e.target.checked })} />{tx('En mi espacio')}</label>
            {(!salon.ofrece_salon || !salon.ofrece_domicilio) && <small className="nota">{tx('Cambia dónde atiendes en Negocio › Mi perfil.')}</small>}
          </fieldset>
          <label>{tx('Qué incluye (opcional)')}<input maxLength={140} value={f.descripcion} onChange={(e) => setF({ ...f, descripcion: e.target.value })} placeholder={tx('Limado, cutícula y esmalte')} /></label>
          <label className="pro-check"><input type="checkbox" checked={f.pide_anticipo} onChange={(e) => setF({ ...f, pide_anticipo: e.target.checked })} />{tx('Pedir anticipo por Yappy para apartar')}</label>
          {pendiente && <fieldset className="pro-cert"><legend>{tx('Tu certificado')}</legend>
            {s.revision === 'rechazado' && <p className="error">{s.revision_nota}</p>}
            <p className="nota">{subido ? (s.revision === 'rechazado' ? tx('Sube uno corregido para que lo revisemos de nuevo.') : tx('Ya lo recibimos y está en revisión. Puedes reemplazarlo.')) : tx('For Her lo revisa y publica el servicio. Solo lo ve el equipo de For Her.')}</p>
            <label className="boton pro-subir">{archivo ? archivo.name : subido ? tx('Reemplazar foto o PDF') : tx('Subir foto o PDF')}<input type="file" accept="image/*,application/pdf" onChange={(e) => { setError(''); setArchivo(e.target.files[0] ?? null) }} /></label>
          </fieldset>}
          {error && <p className="error" role="alert">{error}</p>}
          <button className="boton primario grande" disabled={enviando}>{enviando ? tx('Guardando…') : s.nuevo ? (archivo ? tx('Enviar a revisión') : tx('Guardar servicio')) : tx('Guardar')}</button>
        </form>
      )}
    </Hoja>
  )
}

// P20 · P21 · Promociones
const TIPOS = { promo_mes: tx('Promoción'), oferta_relampago: tx('Oferta relámpago'), cupon: tx('Cupón'), tarjeta_regalo: tx('Tarjeta de regalo') }
const AYUDA = { promo_mes: tx('La ven todas las clientas en la pestaña Promociones.'), oferta_relampago: tx('Para llenar un hueco: dura pocos días y se destaca en la app.'), cupon: tx('Privado: solo lo usa quien tenga el código promocional. Ideal para clientas fieles.'), tarjeta_regalo: tx('La vendes tú y entregas el código. Se usa hasta agotar el saldo.') }
const desc = (p) => ({ porcentaje: `−${p.valor} %`, monto: `−${dinero(p.valor)}`, precio_fijo: dinero(p.valor), saldo: dinero(p.saldo_centavos) }[p.descuento_tipo])
const codigoNuevo = (pref) => `${pref}-${Array.from(crypto.getRandomValues(new Uint8Array(4))).map((b) => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[b % 31]).join('')}`
const vencida = (p) => p.valida_hasta && p.valida_hasta < hoyISO()

export function Promociones({ api, d, salon, cargar, setAviso }) {
  const [hoja, setHoja] = usarHoja()
  const usos = (p) => d.canjes.filter((c) => c.promocion_id === p.id && c.estado === 'aplicado').length
  const orden = [...d.promociones].sort((a, b) => (vencida(a) ? 1 : 0) - (vencida(b) ? 1 : 0) || b.id - a.id)

  async function alternar(p) {
    vibrar()
    const { error } = await api.from('promociones').update({ activa: !p.activa }).eq('id', p.id)
    if (error) { setAviso(tx('No se pudo cambiar')); return }
    setAviso(p.activa ? tx('Promoción en pausa') : tx('Promoción activa')); cargar()
  }
  async function compartir(p) {
    const texto = `${p.titulo} con ${salon.nombre} en For Her. Usa el código promocional ${p.codigo} al reservar${p.valida_hasta ? ` (hasta el ${fechaLarga(p.valida_hasta)})` : ''}: ${location.origin}/`
    if (navigator.share) navigator.share({ title: p.titulo, text: texto }).catch(() => {})
    else { await navigator.clipboard?.writeText(texto); setAviso(tx('Texto copiado para compartir')) }
  }

  return (
    <section>
      <div className="pro-fila">{d.promociones.length > 0 && <Cuantos n={d.promociones.filter((p) => p.activa && !vencida(p)).length} uno={tx('promoción activa')} varios={tx('promociones activas')} />}{d.promociones.length > 0 && <button className="boton primario" onClick={() => setHoja({ tipo: 'promo_mes' })}><Ico n="mas" />{tx('Crear')}</button>}</div>
      {d.promociones.length > 0 && <p className="nota pro-intro">{tx('Crea promociones para llenar tus días flojos o premiar a tus clientas. Apaga una cuando no quieras que la usen.')}</p>}
      {!d.promociones.length && (
        <div className="pro-inicio">
          <Ico n="promociones" size={34} />
          <b>{tx('Crea tu primera promoción')}</b>
          <p>{tx('Llena los días flojos o premia a tus clientas. Cada promoción tiene un código promocional y el descuento se aplica solo al reservar.')}</p>
          <button className="boton primario grande" onClick={() => setHoja({ tipo: 'promo_mes' })}>{tx('Crear promoción')}</button>
        </div>)}
      {orden.map((p) => (
        <article key={p.id} className={`pro-promo ${p.activa && !vencida(p) ? '' : 'apagado'}`}>
          <button className="pro-promo-cuerpo" onClick={() => setHoja(p)}>
            <span className="pro-promo-desc">{desc(p)}</span>
            <span className="pro-info"><small>{TIPOS[p.tipo]}{vencida(p) ? tx(' · Vencida') : ''}</small><b>{p.titulo}</b><small>{p.servicios?.length ? p.servicios.map(nombreServ).join(', ') : tx('Todos mis servicios')}{p.valida_hasta && !vencida(p) ? tx(' · hasta el {0}/{1}', p.valida_hasta.slice(8), p.valida_hasta.slice(5, 7)) : ''}</small></span>
          </button>
          <footer><code>{p.codigo}</code><small>{usos(p)} {usos(p) === 1 ? tx('uso') : tx('usos')}</small><button className="boton chico" disabled={!p.activa || !!vencida(p)} onClick={() => compartir(p)}>{tx('Compartir')}</button>{!vencida(p) && <Interruptor on={p.activa} onCambio={() => alternar(p)} etiqueta={tx('{0} activa', p.titulo)} />}</footer>
        </article>))}
      {hoja && <EditarPromo {...{ api, d, salon, cargar, setAviso }} p={hoja} onCerrar={() => setHoja(null)} />}
    </section>
  )
}

function EditarPromo({ api, d, salon, cargar, setAviso, p, onCerrar }) {
  const nueva = !p.id
  const pref = salon.nombre.normalize('NFD').replace(/[^A-Za-z]/g, '').slice(0, 6).toUpperCase() || 'FORHER'
  const cent = (t) => ['monto', 'precio_fijo'].includes(t)
  const [f, setF] = useState(nueva
    ? { tipo: 'promo_mes', titulo: '', codigo: codigoNuevo(pref), descuento_tipo: 'porcentaje', valor: '15', saldo: '50', servicios: [], dias_semana: [], valida_hasta: sumarDias(hoyISO(), 30), para_nombre: '' }
    : { ...p, valor: String(cent(p.descuento_tipo) ? p.valor / 100 : p.valor), saldo: String((p.saldo_centavos ?? 0) / 100), valida_hasta: p.valida_hasta ?? '' })
  const [error, setError] = useState('')
  const set = (k, v) => setF({ ...f, [k]: v })
  const regalo = f.tipo === 'tarjeta_regalo'
  const alternar = (k, v) => set(k, f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v])
  const cambiarTipo = (t) => { vibrar(5); setF({ ...f, tipo: t, valida_hasta: sumarDias(hoyISO(), { oferta_relampago: 3, tarjeta_regalo: 365 }[t] ?? 30) }) }

  async function guardar(e) {
    e.preventDefault(); setError('')
    const num = (x) => Number(String(x).replace(',', '.'))
    const titulo = f.titulo.trim() || (regalo ? tx('Tarjeta de regalo {0}', salon.nombre) : '')
    if (!titulo) { setError(tx('Ponle un título, por ejemplo: 15 % en manicure.')); return }
    if (!/^[A-Z0-9-]{4,24}$/.test(f.codigo)) { setError(tx('El código lleva de 4 a 24 letras, números o guiones.')); return }
    if (regalo ? !(num(f.saldo) > 0) : !(num(f.valor) > 0) || (f.descuento_tipo === 'porcentaje' && num(f.valor) > 100)) { setError(tx('Revisa el valor del descuento.')); return }
    const fila = {
      salon_id: salon.id, tipo: f.tipo, titulo, codigo: f.codigo, servicios: f.servicios, dias_semana: f.dias_semana, valida_hasta: f.valida_hasta || null,
      descuento_tipo: regalo ? 'saldo' : f.descuento_tipo, valor: regalo ? 0 : Math.round(num(f.valor) * (cent(f.descuento_tipo) ? 100 : 1)),
      saldo_centavos: regalo ? Math.round(num(f.saldo) * 100) : null, publica: ['promo_mes', 'oferta_relampago'].includes(f.tipo), para_nombre: regalo ? f.para_nombre?.trim() || null : null,
    }
    const { error: er } = nueva ? await api.from('promociones').insert(fila) : await api.from('promociones').update(fila).eq('id', p.id)
    if (er) { setError(/duplicate|unique/i.test(er.message ?? '') ? tx('Ese código ya existe. Usa otro.') : tx('No se pudo guardar. Intenta de nuevo.')); return }
    vibrar([10, 40, 16]); setAviso(nueva ? tx('Lista: código {0}', fila.codigo) : tx('Promoción guardada')); await cargar(); onCerrar()
  }

  return (
    <Hoja titulo={nueva ? tx('Nueva promoción') : tx('Editar promoción')} onCerrar={onCerrar}>
      <form className="pro-form-hoja" onSubmit={guardar}>
        {nueva && <label>{tx('Tipo')}<select value={f.tipo} onChange={(e) => cambiarTipo(e.target.value)}>{Object.entries(TIPOS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>}
        <p className="nota">{AYUDA[f.tipo]}</p>
        <label>{tx('Título')}<input value={f.titulo} maxLength={60} onChange={(e) => set('titulo', e.target.value)} placeholder={regalo ? tx('Tarjeta de regalo {0}', salon.nombre) : tx('15 % en manicure')} /></label>
        {regalo ? <div className="dos"><label>{tx('Saldo ($)')}<input inputMode="decimal" value={f.saldo} disabled={!nueva} onChange={(e) => set('saldo', e.target.value)} /></label><label>{tx('Para (nombre)')}<input value={f.para_nombre ?? ''} onChange={(e) => set('para_nombre', e.target.value)} /></label></div>
          : <div className="dos"><label>{tx('Descuento')}<select value={f.descuento_tipo} onChange={(e) => set('descuento_tipo', e.target.value)}><option value="porcentaje">{tx('Porcentaje (%)')}</option><option value="monto">{tx('Menos $')}</option><option value="precio_fijo">{tx('Precio especial $')}</option></select></label><label>{tx('Valor')}<input inputMode="decimal" value={f.valor} onChange={(e) => set('valor', e.target.value)} /></label></div>}
        {!regalo && d.servicios.length > 0 && <fieldset><legend>{tx('Servicios · ')}{f.servicios.length ? tx('{0} elegidos', f.servicios.length) : tx('todos')}</legend><ListaServicios items={itemsServ(d, d.servicios)} zonas={Object.entries(ZONAS)} valor={f.servicios} onElegir={(k) => alternar('servicios', k)} /></fieldset>}
        {!regalo && <fieldset><legend>{tx('Días · ')}{f.dias_semana.length ? tx('solo los marcados') : tx('todos')}</legend><div className="pro-dias">{[1, 2, 3, 4, 5, 6, 0].map((w) => <button type="button" key={w} className={`chip ${f.dias_semana.includes(w) ? 'sel' : ''}`} onClick={() => alternar('dias_semana', w)}>{DIAS[w]}</button>)}</div></fieldset>}
        <div className="dos"><label>{tx('Vence')}<input type="date" min={hoyISO()} value={f.valida_hasta} onChange={(e) => set('valida_hasta', e.target.value)} /></label><label>{tx('Código promocional')}<input value={f.codigo} autoCapitalize="characters" onChange={(e) => set('codigo', e.target.value.toUpperCase())} /></label></div>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="boton primario grande">{!nueva ? tx('Guardar') : f.tipo === 'cupon' ? tx('Crear cupón') : regalo ? tx('Crear tarjeta') : tx('Publicar')}</button>
      </form>
    </Hoja>
  )
}

