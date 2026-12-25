// Niveles de certificación For Her: el mismo escudo en los tres; Maestra suma un sello dorado de puntas. Nunca estrellas: esas son de las reseñas
import { useId } from 'react'

const FORMA = 'M24 3.5C29.5 7.2 35.5 9 42 9.2V22.5C42 33.5 35 40.8 24 45C13 40.8 6 33.5 6 22.5V9.2C12.5 9 18.5 7.2 24 3.5Z'
const SOL = 'M24.0 -7.4L26.4 -3.9L29.4 -6.9L31.1 -3.1L34.6 -5.5L35.7 -1.4L39.5 -3.2L39.8 1.0L43.9 -0.1L43.5 4.1L47.7 3.7L46.6 7.8L50.8 8.1L49.0 11.9L53.1 13.0L50.7 16.5L54.5 18.2L51.5 21.2L55.0 23.6L51.5 26.0L54.5 29.0L50.7 30.7L53.1 34.2L49.0 35.3L50.8 39.1L46.6 39.4L47.7 43.5L43.5 43.1L43.9 47.3L39.8 46.2L39.5 50.4L35.7 48.6L34.6 52.7L31.1 50.3L29.4 54.1L26.4 51.1L24.0 54.6L21.6 51.1L18.6 54.1L16.9 50.3L13.4 52.7L12.3 48.6L8.5 50.4L8.2 46.2L4.1 47.3L4.5 43.1L0.3 43.5L1.4 39.4L-2.8 39.1L-1.0 35.3L-5.1 34.2L-2.7 30.7L-6.5 29.0L-3.5 26.0L-7.0 23.6L-3.5 21.2L-6.5 18.2L-2.7 16.5L-5.1 13.0L-1.0 11.9L-2.8 8.1L1.4 7.8L0.3 3.7L4.5 4.1L4.1 -0.1L8.2 1.0L8.5 -3.2L12.3 -1.4L13.4 -5.5L16.9 -3.1L18.6 -6.9L21.6 -3.9Z'
const dentro = (k) => `translate(24 23.6) scale(${k}) translate(-24 -23.6)`

export function Escudo({ n, s = 46 }) {
  const id = useId(), oro = n === 3
  return (
    <svg className="escudo" viewBox="0 0 48 48" width={s} height={s} aria-hidden="true">
      {oro && <><defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#F6DF9A" /><stop offset=".38" stopColor="#D9AC45" /><stop offset=".62" stopColor="#C08F2A" /><stop offset="1" stopColor="#EBCB78" /></linearGradient></defs>
        <path d={SOL} fill={`url(#${id})`} /><circle cx="24" cy="23.6" r="25.6" fill="none" stroke="#fff" strokeWidth=".9" /><path d={FORMA} fill="#fff" stroke="#fff" strokeWidth="2.4" strokeLinejoin="round" /></>}
      <path d={FORMA} fill={oro ? '#2B1B2E' : '#D9047F'} />
      {n === 1 ? <path d={FORMA} fill="#fff" transform={dentro(.84)} /> : <path d={FORMA} fill="none" stroke={oro ? '#E9C46A' : '#fff'} strokeWidth="2.1" strokeLinejoin="round" transform={dentro(.8)} />}
      <path d="M15.5 24.5l6 6L33 18.5" fill="none" stroke={n === 1 ? '#D9047F' : '#fff'} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
