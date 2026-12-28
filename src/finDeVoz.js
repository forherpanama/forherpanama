// Avisa cuando la persona terminó de hablar, por el volumen del micrófono: no espera a que el navegador entregue las palabras.
// Solo mide el volumen dentro del equipo; no graba ni envía audio.
const CADA = 50
const VENTANA = 6000

// Solo Chrome y Edge de computadora: en un celular, medir el volumen le quitaría el micrófono al dictado
export const puedeMedir = () => {
  const n = navigator.userAgentData
  return !!n && !n.mobile && n.platform !== 'Android' && !!navigator.mediaDevices?.getUserMedia && !!window.AudioContext
}

// `muestras`: [ms, volumen] en orden. Con ruido parejo o voz apenas audible no decide: quedan las esperas fijas
export function termino(muestras, ahora, pausa) {
  if (muestras.length < 10) return false
  const orden = muestras.map((m) => m[1]).sort((a, b) => a - b)
  const fondo = orden[Math.floor(orden.length * 0.1)], voz = orden[Math.floor(orden.length * 0.95)]
  if (voz < 0.005 || voz < fondo * 5) return false
  const corte = Math.max(fondo * 2.5, voz * 0.08), altas = muestras.filter((m) => m[1] > corte)
  return altas.length >= 5 && ahora - altas.at(-1)[0] >= pausa
}

// Devuelve la función que suelta el micrófono. `pausa()` da los milisegundos de silencio que cuentan como final; `alCallar` se llama mientras dure
export function medirVoz(pausa, alCallar) {
  let suelto = false, flujo, audio, reloj
  const soltar = () => { suelto = true; clearInterval(reloj); flujo?.getTracks().forEach((x) => x.stop()); audio?.close().catch(() => {}); flujo = audio = null }
  navigator.mediaDevices.getUserMedia({ audio: { autoGainControl: false, noiseSuppression: true, echoCancellation: false } }).then((s) => {
    flujo = s
    if (suelto) { soltar(); return }
    audio = new AudioContext()
    const mide = audio.createAnalyser(), datos = new Float32Array(mide.fftSize), muestras = []
    audio.createMediaStreamSource(s).connect(mide)
    reloj = setInterval(() => {
      if (audio.state !== 'running') return
      mide.getFloatTimeDomainData(datos)
      const ahora = performance.now()
      muestras.push([ahora, Math.sqrt(datos.reduce((n, x) => n + x * x, 0) / datos.length)])
      while (ahora - muestras[0][0] > VENTANA) muestras.shift()
      if (termino(muestras, ahora, pausa())) alCallar()
    }, CADA)
  }).catch(() => {}) // sin volumen, quedan las esperas fijas
  return soltar
}
