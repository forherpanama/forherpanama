// Dibujo de una silla: vacía, con la silueta de quien viene o con la clienta sentada. Cuánto falta lo dice el medidor, no el dibujo.
const SILUETA = 'M194 160H226C262 166 280 210 312 254L292 268L254 226V310C268 320 264 340 252 394H168C156 340 152 320 166 310V226L128 268L108 254C140 210 158 166 194 160Z'

export default function DibujoSilla({ estado, ancho, herramienta = false }) {
  const ocupada = estado === 'ocupada', pend = estado === 'pend', espera = pend || estado === 'reservada'
  return (
    <svg className="dibujo-silla" viewBox="60 0 300 452" width={ancho} aria-hidden="true">
      <defs><linearGradient id="cuero" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#6A4B70" /><stop offset="1" stopColor="#2B1B2E" /></linearGradient><linearGradient id="cromo" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#9C8FA0" /><stop offset=".45" stopColor="#F7F2F7" /><stop offset="1" stopColor="#8A7C8E" /></linearGradient><linearGradient id="espejo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFFFFF" /><stop offset=".5" stopColor="#F6EAF1" /><stop offset="1" stopColor="#FFFFFF" /></linearGradient></defs>
      <path d="M112 262V104a98 98 0 0 1 196 0V262Z" fill="url(#espejo)" stroke="#E3D3DE" strokeWidth="6" />
      <path d="M150 236L236 34M176 236L262 48" stroke="#fff" strokeWidth="9" opacity=".8" />
      <g fill={ocupada ? '#FFC24D' : '#E3D3DE'}><circle cx="112" cy="222" r="6" /><circle cx="112" cy="172" r="6" /><circle cx="113" cy="122" r="6" /><circle cx="126" cy="66" r="6" /><circle cx="162" cy="24" r="6" /><circle cx="210" cy="8" r="6" /><circle cx="258" cy="24" r="6" /><circle cx="294" cy="66" r="6" /><circle cx="307" cy="122" r="6" /><circle cx="308" cy="172" r="6" /><circle cx="308" cy="222" r="6" /></g>
      <ellipse cx="210" cy="436" rx="108" ry="12" fill="#2B1B2E" opacity=".12" />
      <ellipse cx="210" cy="428" rx="74" ry="13" fill="url(#cromo)" /><rect x="199" y="352" width="22" height="74" fill="url(#cromo)" />
      <path d="M172 404H248" stroke="url(#cromo)" strokeWidth="1" /><rect x="164" y="396" width="92" height="11" rx="5.5" fill="#5A4560" />
      <rect x="172" y="136" width="76" height="40" rx="17" fill="url(#cuero)" />
      <rect x="136" y="166" width="148" height="172" rx="30" fill="url(#cuero)" />
      <path d="M172 184V318M210 180V320M248 184V318" stroke="#fff" strokeWidth="2" opacity=".14" />
      <rect x="124" y="312" width="172" height="48" rx="21" fill="url(#cuero)" /><rect x="138" y="318" width="144" height="9" rx="4.5" fill="#fff" opacity=".14" />
      <rect x="108" y="276" width="13" height="56" rx="5" fill="url(#cromo)" /><rect x="299" y="276" width="13" height="56" rx="5" fill="url(#cromo)" />
      <rect x="96" y="260" width="38" height="20" rx="10" fill="#2B1B2E" /><rect x="286" y="260" width="38" height="20" rx="10" fill="#2B1B2E" />
      {ocupada && <g>
      <g className="respira">
      <path d="M168 112C164 66 184 46 210 46s46 20 42 66c4 40 14 62 6 84H162c-8-22 2-44 6-84Z" fill="#4A2C2A" />
      <rect x="197" y="136" width="26" height="34" rx="12" fill="#E3AE86" />
      <path d="M179 104c0-28 12-42 31-42s31 14 31 42c0 27-14 46-31 46s-31-19-31-46Z" fill="#E3AE86" />
      <path d="M176 108c2-34 16-52 38-52 20 0 32 18 31 50-18-6-32-17-40-32-5 16-15 27-29 34Z" fill="#4A2C2A" />
      <path d="M190 111q6 5 12 0M218 111q6 5 12 0M202 131q8 7 16 0" fill="none" stroke="#3A2230" strokeWidth="2.4" strokeLinecap="round" /></g>
      <path d="M166 402H196M224 402H254" stroke="#2B1B2E" strokeWidth="15" strokeLinecap="round" />
      <path d="M172 306H248C264 308 268 326 262 342L252 394H224L212 346H208L196 394H168L158 342C152 326 156 308 172 306Z" fill="#CDB6DE" />
      <path d="M210 312V344" stroke="#A98CC0" strokeWidth="3" strokeLinecap="round" />
      <path d="M170 186C152 206 140 232 122 256M250 186C268 206 280 232 298 256" fill="none" stroke="#E3AE86" strokeWidth="19" strokeLinecap="round" />
      <path d="M194 160Q210 182 226 160C250 164 266 178 274 208L252 226L254 316H166L168 226L146 208C154 178 170 164 194 160Z" fill="#D9047F" strokeLinejoin="round" />
      <path d="M168 226L172 204M252 226L248 204" stroke="#A30260" strokeWidth="3" strokeLinecap="round" />
      </g>}
    {espera && <g className="espera" fill={pend ? '#FFF3CD' : '#FCE6F1'} stroke={pend ? '#B87A00' : '#D9047F'} strokeWidth="5" strokeDasharray="11 9" strokeLinecap="round"><path d={SILUETA} /><circle cx="210" cy="106" r="42" /></g>}
    {herramienta && ocupada && <g className="tijera"><circle cx="322" cy="118" r="30" fill="#fff" stroke="#ECE3E9" strokeWidth="2" /><path d="M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8.1 7.9L20 18M8.1 16.1L20 6" transform="translate(304 100) scale(1.5)" fill="none" stroke="#D9047F" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></g>}
    </svg>
  )
}
