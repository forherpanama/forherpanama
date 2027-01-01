// Niveles de certificación For Her: 0 Asociada, 1 Certificada, 2 Experta, 3 Maestra. Mismo escudo, mismo check y mismo diámetro
// en los cuatro: solo línea, línea fina con rosado, línea gruesa y puntas doradas.
// Nunca estrellas: esas son de las reseñas. El sitio web usa los mismos dibujos en public/web/img/nivel-N.svg
import { useId } from 'react'

const FORMA = 'M24 3.5C29.5 7.2 35.5 9 42 9.2V22.5C42 33.5 35 40.8 24 45C13 40.8 6 33.5 6 22.5V9.2C12.5 9 18.5 7.2 24 3.5Z'
const SOL = 'M24.0 -7.0L26.4 -3.6L29.3 -6.6L31.1 -2.8L34.5 -5.2L35.5 -1.1L39.3 -2.9L39.7 1.2L43.7 0.1L43.3 4.3L47.5 3.9L46.4 7.9L50.5 8.3L48.7 12.1L52.8 13.1L50.4 16.5L54.2 18.3L51.2 21.2L54.6 23.6L51.2 26.0L54.2 28.9L50.4 30.7L52.8 34.1L48.7 35.1L50.5 38.9L46.4 39.3L47.5 43.3L43.3 42.9L43.7 47.1L39.7 46.0L39.3 50.1L35.5 48.3L34.5 52.4L31.1 50.0L29.3 53.8L26.4 50.8L24.0 54.2L21.6 50.8L18.7 53.8L16.9 50.0L13.5 52.4L12.5 48.3L8.7 50.1L8.3 46.0L4.3 47.1L4.7 42.9L0.5 43.3L1.6 39.3L-2.5 38.9L-0.7 35.1L-4.8 34.1L-2.4 30.7L-6.2 28.9L-3.2 26.0L-6.6 23.6L-3.2 21.2L-6.2 18.3L-2.4 16.5L-4.8 13.1L-0.7 12.1L-2.5 8.3L1.6 7.9L0.5 3.9L4.7 4.3L4.3 0.1L8.3 1.2L8.7 -2.9L12.5 -1.1L13.5 -5.2L16.9 -2.8L18.7 -6.6L21.6 -3.6Z'
const CHECK = 'M14.47 26.23L14.85 26.62 15.24 27.02 15.62 27.42 16.01 27.83 16.39 28.25 16.77 28.67 17.15 29.09 17.53 29.52 17.91 29.94 18.28 30.37 18.65 30.80 19.02 31.22 19.38 31.64 19.74 32.06A2.35 2.35 0 0 0 23.06 28.74L22.64 28.38 22.22 28.01 21.78 27.64 21.34 27.27 20.90 26.89 20.45 26.51 20.00 26.13 19.54 25.76 19.08 25.38 18.61 25.01 18.15 24.64 17.68 24.27 17.21 23.92 16.73 23.57A1.75 1.75 0 0 0 14.47 26.23ZM23.43 31.59L23.95 30.59 24.50 29.59 25.09 28.61 25.72 27.64 26.38 26.67 27.08 25.72 27.82 24.78 28.59 23.86 29.40 22.95 30.24 22.05 31.12 21.18 32.03 20.32 32.98 19.48 33.96 18.65A1.3 1.3 0 0 0 32.44 16.55L31.31 17.29 30.21 18.06 29.13 18.86 28.09 19.69 27.07 20.54 26.09 21.42 25.13 22.32 24.21 23.24 23.32 24.18 22.46 25.15 21.64 26.14 20.85 27.14 20.09 28.17 19.37 29.21A2.35 2.35 0 0 0 23.43 31.59Z'
const TONOS = { 1: ['#FDE3F0', '#F9C9E1', '#F4B0D3', '#FBD8E9'], 2: ['#F0349B', '#D9047F', '#A8035F', '#D9047F'], 3: ['#F6DF9A', '#D9AC45', '#C08F2A', '#EBCB78'] }
// El escudo ocupa lo mismo en los tres. El 2 se reduce un poco más porque su borde blanco queda por fuera
const TALLA = { 1: .935, 2: .877, 3: .935 }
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
  const relleno = `url(#${id})`
  return (
    <svg className="escudo" viewBox="0 0 48 48" width={s} height={s} aria-hidden="true">
      <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1">{[0, .38, .62, 1].map((o, i) => <stop key={o} offset={o} stopColor={TONOS[n][i]} />)}</linearGradient></defs>
      {n === 3 ? <><path d={SOL} fill={relleno} stroke={relleno} strokeWidth=".7" strokeLinejoin="round" /><circle cx="24" cy="23.6" r="25.6" fill="none" stroke="#fff" strokeWidth=".9" /></>
        : <><circle cx="24" cy="23.6" r={n === 1 ? 30.5 : 29.8} fill="none" stroke={n === 1 ? '#EE86BC' : relleno} strokeWidth={n === 1 ? 1 : 2.4} /><circle cx="24" cy="23.6" r="26.6" fill={relleno} /></>}
      <g transform={dentro(TALLA[n])}>
      <path d={FORMA} fill="#fff" stroke="#fff" strokeWidth="2.4" strokeLinejoin="round" />
      {n !== 2 && <path d={FORMA} fill={n === 1 ? '#D9047F' : '#2B1B2E'} />}
      {n === 3 ? <path d={FORMA} fill="none" stroke="#E9C46A" strokeWidth="2.1" strokeLinejoin="round" transform={dentro(.8)} /> : <path d={FORMA} fill={n === 1 ? '#fff' : '#D9047F'} transform={dentro(n === 1 ? .84 : .82)} />}
      <path d={CHECK} fill={n === 1 ? '#D9047F' : '#fff'} transform={POSE} />
      </g>
    </svg>
  )
}
