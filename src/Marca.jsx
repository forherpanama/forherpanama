// Mariposa de For Her
import { useEffect, useState } from 'react'

const ALA_SUP = 'M67.9,27.9 C114.3,25.0 154.2,44.2 181.0,74.3 C207.5,104.8 221.9,154.2 206.0,193.8 C145.4,185.9 116.4,161.2 93.3,130.5 C70.4,97.2 65.2,64.7 67.9,27.9 Z'
const ALA_INF = 'M101.8,262.0 C100.6,220.9 114.4,192.5 134.9,170.7 C155.8,149.7 186.6,134.5 210.6,136.5 C214.2,155.8 213.2,175.8 206.0,193.8 C202.3,203.1 193.2,218.7 186.6,225.9 C166.8,247.6 142.1,260.3 101.8,262.0 Z'
const ESPEJO = 'translate(431.5 0) scale(-1 1)'
const UNION = 'M135.2 170.4C156.1 149.6 186.7 134.5 210.6 136.5C214.2 155.8 213.2 175.8 206 193.8C175.5 189.8 152.9 181.6 135.2 170.4Z'
const ALAS = [[ALA_SUP, ''], [ALA_INF, ''], [ALA_SUP, ESPEJO], [ALA_INF, ESPEJO]]
// Alas al 80 % de opacidad. Donde se cruzan: tono propio en la fucsia y la rosa; la blanca se deja natural (manual de marca, «Las alas»)
const CRUCE = { '#D9047F': '#CE097A', '#F2B8D8': '#E8BDC4', '#5B2E8C': '#4C2478' }
// Color de la mariposa cuando no se indica otro: fucsia en For Her, morado en For Her Pro
let base = '#D9047F'
export const colorMarca = (c) => { base = c }
// Mientras la bienvenida da su vuelta, la primera pantalla no la repite
let enBienvenida = false
export function Mariposa({ size = 40, color = base, aletea = false, gira = false, entra = false, onAnimationEnd }) {
  useEffect(() => {
    if (!gira) return undefined
    enBienvenida = true
    return () => { enBienvenida = false }
  }, [gira])
  return (
    <svg viewBox="65 24 301 240" width={size} height={size * 0.8} className={gira ? 'gira' : aletea ? 'aletea' : entra ? 'giro-corto' : undefined} onAnimationEnd={onAnimationEnd} data-vt="marca|marca" aria-hidden="true">
      <g fill={color} fillOpacity="0.8">
        {ALAS.map(([d, tr], k) => <path key={k} d={d} transform={tr || undefined} />)}
      </g>
      {CRUCE[color] && <g fill={CRUCE[color]}><path d={UNION} /><path d={UNION} transform={ESPEJO} /></g>}
    </svg>
  )
}

// La del encabezado: una vuelta rápida al entrar a cada pantalla y se queda quieta
export function MariposaCabeza({ entra = true, ...resto }) {
  const [girando, setGirando] = useState(() => entra && !enBienvenida)
  return <Mariposa {...resto} entra={girando} onAnimationEnd={(e) => { if (e.target === e.currentTarget) setGirando(false) }} />
}

// Marca de For Her Pro: «for her» igual al de la app de clientas y «pro» debajo, centrado, en cursiva, coral y en el mismo tamaño de letra
export function MarcaPro({ ancho = 131 }) {
  return (
    <svg className="marca-pro" viewBox="3.4 0.9 130.7 80.3" width={ancho} height={Math.round(ancho * 0.6144)} role="img" aria-label="for her pro">
      <path fill="#fff" d="M12.8 0.9Q14.6 0.9 16 1.2Q17.4 1.5 18.1 1.8L17.1 6.2Q16.4 5.8 15.4 5.6Q14.4 5.4 13.2 5.4Q12 5.4 11.1 5.8Q10.2 6.1 9.7 6.8Q9.2 7.5 8.9 8.4Q8.7 9.3 8.7 10.4V12H17.1V16.4H8.7V35H3.4V10.4Q3.4 5.9 5.7 3.4Q8.1 0.9 12.8 0.9ZM40.8 23.5Q40.8 26.2 40 28.4Q39.2 30.7 37.8 32.3Q36.3 33.9 34.3 34.7Q32.2 35.6 29.8 35.6Q27.3 35.6 25.3 34.7Q23.2 33.9 21.8 32.3Q20.3 30.7 19.5 28.4Q18.7 26.2 18.7 23.5Q18.7 20.7 19.5 18.5Q20.3 16.3 21.8 14.7Q23.3 13.1 25.3 12.3Q27.3 11.4 29.8 11.4Q32.2 11.4 34.2 12.3Q36.3 13.1 37.7 14.7Q39.2 16.3 40 18.5Q40.8 20.7 40.8 23.5ZM35.3 23.5Q35.3 20 33.9 18Q32.4 16 29.8 16Q27.1 16 25.6 18Q24.2 20 24.2 23.5Q24.2 26.9 25.6 29Q27.1 31 29.8 31Q32.4 31 33.9 29Q35.3 26.9 35.3 23.5ZM58.4 16.8Q57.8 16.6 56.6 16.3Q55.4 16.1 53.9 16.1Q53 16.1 52 16.3Q51 16.4 50.6 16.6V35H45.3V13.1Q46.8 12.5 49.1 12Q51.5 11.5 54.3 11.5Q54.8 11.5 55.5 11.6Q56.2 11.6 56.9 11.7Q57.6 11.9 58.3 12Q58.9 12.2 59.3 12.3ZM71.3 35V1.7L76.6 0.9V12.3Q77.5 11.9 78.7 11.7Q79.8 11.5 81 11.5Q83.7 11.5 85.6 12.3Q87.4 13 88.5 14.4Q89.6 15.8 90 17.8Q90.5 19.7 90.5 22.1V35H85.2V22.9Q85.2 21.1 84.9 19.8Q84.7 18.5 84.2 17.6Q83.6 16.8 82.7 16.5Q81.8 16.1 80.4 16.1Q79.3 16.1 78.2 16.3Q77.1 16.5 76.6 16.7V35ZM94.6 23.6Q94.6 20.6 95.5 18.3Q96.4 16 97.9 14.5Q99.4 13 101.3 12.2Q103.3 11.4 105.3 11.4Q110.1 11.4 112.7 14.4Q115.4 17.3 115.4 23.2Q115.4 23.6 115.4 24.2Q115.3 24.7 115.3 25.1H100.1Q100.3 27.9 102.1 29.4Q103.8 31 107.1 31Q109 31 110.7 30.6Q112.3 30.2 113.2 29.9L113.9 34.2Q113.4 34.4 112.7 34.7Q111.9 34.9 110.9 35.1Q109.9 35.3 108.8 35.4Q107.6 35.6 106.5 35.6Q103.4 35.6 101.2 34.7Q98.9 33.8 97.5 32.2Q96 30.6 95.3 28.4Q94.6 26.2 94.6 23.6ZM110.1 21.2Q110.1 20.1 109.8 19.1Q109.4 18.1 108.8 17.4Q108.3 16.7 107.4 16.3Q106.5 15.9 105.4 15.9Q104.1 15.9 103.2 16.3Q102.3 16.8 101.6 17.5Q101 18.3 100.6 19.2Q100.3 20.2 100.2 21.2ZM133.1 16.8Q132.5 16.6 131.3 16.3Q130.1 16.1 128.6 16.1Q127.7 16.1 126.7 16.3Q125.7 16.4 125.3 16.6V35H120V13.1Q121.6 12.5 123.9 12Q126.2 11.5 129 11.5Q129.5 11.5 130.2 11.6Q130.9 11.6 131.6 11.7Q132.3 11.9 133 12Q133.7 12.2 134.1 12.3Z" />
      <path fill="#E8BDC4" d="M44.6 68.9Q45 69 45.5 69Q46 69 46.4 69Q48.6 69 50.2 68.2Q51.9 67.4 53.1 66Q54.3 64.6 55 62.7Q55.6 60.9 55.6 58.7Q55.6 57.8 55.4 56.9Q55.2 56.1 54.6 55.4Q54.1 54.7 53.3 54.3Q52.4 53.9 51.1 53.9Q50.2 53.9 49.4 54.1Q48.6 54.2 48 54.3ZM60.9 58.3Q60.9 61.4 59.9 64.1Q58.9 66.9 57 69Q55.1 71 52.4 72.2Q49.6 73.4 46 73.4Q45.4 73.4 44.8 73.4Q44.2 73.3 43.5 73.2L41.6 81.1H36.3L43.5 50.9Q45.3 50.3 47.6 49.9Q49.8 49.5 52 49.5Q54.3 49.5 56 50.1Q57.7 50.8 58.8 52Q59.9 53.2 60.4 54.8Q60.9 56.4 60.9 58.3ZM79.1 54.7Q78.2 54.4 77.2 54.2Q76.2 54 74.8 54Q74 54 73.2 54.1Q72.4 54.3 71.8 54.4L67.4 73H62L67.3 51Q69.2 50.4 71.3 50Q73.5 49.5 76 49.5Q76.5 49.5 77.2 49.6Q77.8 49.6 78.5 49.7Q79.1 49.8 79.7 49.9Q80.2 50.1 80.6 50.3ZM88 73.6Q84 73.6 81.8 71.2Q79.6 68.8 79.6 64.8Q79.6 62.3 80.4 59.5Q81.2 56.8 82.9 54.6Q84.5 52.3 86.9 50.9Q89.4 49.4 92.8 49.4Q96.8 49.4 99 51.8Q101.2 54.2 101.2 58.2Q101.2 60.8 100.4 63.5Q99.6 66.2 98 68.5Q96.4 70.7 93.9 72.2Q91.4 73.6 88 73.6ZM92.1 53.9Q90.4 53.9 89 54.9Q87.7 55.9 86.8 57.4Q85.9 59 85.4 60.8Q84.9 62.6 84.9 64.3Q84.9 66.5 85.8 67.8Q86.6 69.1 88.7 69.1Q90.4 69.1 91.8 68.1Q93.1 67.1 94 65.6Q94.9 64.1 95.4 62.2Q95.9 60.4 95.9 58.7Q95.9 56.5 95 55.2Q94.2 53.9 92.1 53.9Z" />
    </svg>
  )
}
