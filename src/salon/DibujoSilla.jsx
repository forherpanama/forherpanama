// Dibujo del puesto según el servicio: silla de peluquería, mesa de uñas, silla de pedicure o camilla de spa.
// Libre, con la silueta de quien viene (reservada o por confirmar) o con la clienta. Cuánto falta lo dice el medidor.
const IMAGEN = { ocupada: 'ocupada', reservada: 'reservada', pend: 'pend' }

export default function DibujoSilla({ tipo = 'silla', estado, ancho }) {
  const archivo = `/puestos/${tipo}-${IMAGEN[estado] ?? 'libre'}`
  return (
    <picture className="dibujo-silla" style={{ width: ancho }}>
      <source srcSet={`${archivo}.avif`} type="image/avif" />
      <img src={`${archivo}.webp`} alt="" width="372" height="440" className={estado === 'reservada' || estado === 'pend' ? 'espera' : undefined} />
    </picture>
  )
}
