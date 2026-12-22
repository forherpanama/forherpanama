import { useId } from 'react'

// Mariposa de For Her. Donde las alas se cruzan, el color es más oscuro para que se lea la superposición.
const ALA_SUP = 'M67.9,27.9 C114.3,25.0 154.2,44.2 181.0,74.3 C207.5,104.8 221.9,154.2 206.0,193.8 C145.4,185.9 116.4,161.2 93.3,130.5 C70.4,97.2 65.2,64.7 67.9,27.9 Z'
const ALA_INF = 'M101.8,262.0 C100.6,220.9 114.4,192.5 134.9,170.7 C155.8,149.7 186.6,134.5 210.6,136.5 C214.2,155.8 213.2,175.8 206.0,193.8 C202.3,203.1 193.2,218.7 186.6,225.9 C166.8,247.6 142.1,260.3 101.8,262.0 Z'
const ESPEJO = 'translate(431.5 0) scale(-1 1)'
const ALAS = [[ALA_SUP, ''], [ALA_INF, ''], [ALA_SUP, ESPEJO], [ALA_INF, ESPEJO]]
// Como el logo de Claude Design: alas al 80 % de opacidad. En la mariposa fucsia,
// el cruce de las alas va además en un fucsia más intenso.
const CRUCE = { '#D9047F': '#BC036E' }
export function Mariposa({ size = 40, color = '#D9047F', aletea = false, gira = false }) {
  const id = useId().replace(/:/g, '')
  const cruce = CRUCE[color]
  return (
    <svg viewBox="65 24 301 240" width={size} height={size * 0.8} className={gira ? 'gira' : aletea ? 'aletea' : undefined} data-vt="marca|marca" aria-hidden="true">
      {cruce && (
        <defs>
          {ALAS.map(([d, tr], k) => (
            <clipPath key={k} id={`${id}-a${k}`}><path d={d} transform={tr || undefined} /></clipPath>
          ))}
        </defs>
      )}
      <g fill={color} fillOpacity="0.8">
        {ALAS.map(([d, tr], k) => <path key={k} d={d} transform={tr || undefined} />)}
      </g>
      {cruce && (
        <g fill={cruce}>
          {ALAS.flatMap(([d, tr], k) => ALAS.map((_, m) => m > k && (
            <g key={`${k}-${m}`} clipPath={`url(#${id}-a${m})`}><path d={d} transform={tr || undefined} /></g>
          )))}
        </g>
      )}
    </svg>
  )
}
