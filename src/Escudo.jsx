// Niveles de certificación For Her: 0 Asociada, 1 Certificada, 2 Experta, 3 Maestra. Mismo escudo, mismo check y mismo diámetro
// en los cuatro: solo línea, línea fina con rosado, línea gruesa y sello oscuro de 20 puntas doradas.
// Nunca estrellas: esas son de las reseñas. El sitio web usa los mismos dibujos en public/web/img/nivel-N.svg
import { useId } from 'react'

const FORMA = 'M24 3.5C29.5 7.2 35.5 9 42 9.2V22.5C42 33.5 35 40.8 24 45C13 40.8 6 33.5 6 22.5V9.2C12.5 9 18.5 7.2 24 3.5Z'
const SOL = 'M24.00 -7.30L28.26 -3.27L33.55 -5.79L36.35 -0.64L42.16 -1.40L43.23 4.37L49.00 5.44L48.24 11.25L53.39 14.05L50.87 19.34L54.90 23.60L50.87 27.86L53.39 33.15L48.24 35.95L49.00 41.76L43.23 42.83L42.16 48.60L36.35 47.84L33.55 52.99L28.26 50.47L24.00 54.50L19.74 50.47L14.45 52.99L11.65 47.84L5.84 48.60L4.77 42.83L-1.00 41.76L-0.24 35.95L-5.39 33.15L-2.87 27.86L-6.90 23.60L-2.87 19.34L-5.39 14.05L-0.24 11.25L-1.00 5.44L4.77 4.37L5.84 -1.40L11.65 -0.64L14.45 -5.79L19.74 -3.27Z'
const CHECK = 'M14.47 26.23L14.85 26.62 15.24 27.02 15.62 27.42 16.01 27.83 16.39 28.25 16.77 28.67 17.15 29.09 17.53 29.52 17.91 29.94 18.28 30.37 18.65 30.80 19.02 31.22 19.38 31.64 19.74 32.06A2.35 2.35 0 0 0 23.06 28.74L22.64 28.38 22.22 28.01 21.78 27.64 21.34 27.27 20.90 26.89 20.45 26.51 20.00 26.13 19.54 25.76 19.08 25.38 18.61 25.01 18.15 24.64 17.68 24.27 17.21 23.92 16.73 23.57A1.75 1.75 0 0 0 14.47 26.23ZM23.43 31.59L23.95 30.59 24.50 29.59 25.09 28.61 25.72 27.64 26.38 26.67 27.08 25.72 27.82 24.78 28.59 23.86 29.40 22.95 30.24 22.05 31.12 21.18 32.03 20.32 32.98 19.48 33.96 18.65A1.3 1.3 0 0 0 32.44 16.55L31.31 17.29 30.21 18.06 29.13 18.86 28.09 19.69 27.07 20.54 26.09 21.42 25.13 22.32 24.21 23.24 23.32 24.18 22.46 25.15 21.64 26.14 20.85 27.14 20.09 28.17 19.37 29.21A2.35 2.35 0 0 0 23.43 31.59Z'
const TONOS = { 1: ['#FDE3F0', '#F9C9E1', '#F4B0D3', '#FBD8E9'], 2: ['#F0349B', '#D9047F', '#A8035F', '#D9047F'], 3: ['#F3CF6B', '#CF9A26', '#A87310', '#E2B548'] }
// Los cuatro escudos miden lo mismo de alto a la vista. La talla cambia porque el borde del 2 y del 3 queda por fuera
const TALLA = { 1: .98, 2: .9265, 3: .9265 }
const POSE = 'translate(24.1 23) scale(.84) translate(-24.25 -24.5)'
const dentro = (k) => `translate(24 23.6) scale(${k}) translate(-24 -23.6)`

export function Escudo({ n, s = 46 }) {
  const id = useId()
  if (!n) return (
    <svg className="escudo" viewBox="0 0 48 48" width={s} height={s} aria-hidden="true">
      <circle cx="24" cy="23.6" r="30" fill="#fff" stroke="#EE86BC" strokeWidth="1.6" />
      <g transform={dentro(.935)}>
        <path d={FORMA} fill="#fff" stroke="#D9047F" strokeWidth="2" strokeLinejoin="round" />
        <path d={CHECK} fill="#D9047F" transform={POSE} />
      </g>
    </svg>
  )
  const relleno = `url(#${id})`, borde = n === 3 ? relleno : '#fff'
  return (
    <svg className="escudo" viewBox="0 0 48 48" width={s} height={s} aria-hidden="true">
      <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1">{[0, .38, .62, 1].map((o, i) => <stop key={o} offset={o} stopColor={TONOS[n][i]} />)}</linearGradient></defs>
      {n === 3 ? <><path d={SOL} fill={relleno} stroke={relleno} strokeWidth=".7" strokeLinejoin="round" /><circle cx="24" cy="23.6" r="25.3" fill="#2B1B2E" /></>
        : <><circle cx="24" cy="23.6" r={n === 1 ? 30.5 : 29.8} fill="none" stroke={n === 1 ? '#EE86BC' : relleno} strokeWidth={n === 1 ? 1 : 2.4} /><circle cx="24" cy="23.6" r="26.6" fill={relleno} /></>}
      <g transform={dentro(TALLA[n])}>
      <path d={FORMA} fill={borde} stroke={borde} strokeWidth="2.4" strokeLinejoin="round" />
      {n === 1 && <path d={FORMA} fill="#D9047F" />}
      <path d={FORMA} fill={['#fff', '#D9047F', '#2B1B2E'][n - 1]} transform={dentro(n === 1 ? .84 : .82)} />
      <path d={CHECK} fill={['#D9047F', '#fff', '#F3CF6B'][n - 1]} transform={n === 3 ? POSE.replace('.84', '.88') : POSE} />
      </g>
    </svg>
  )
}
