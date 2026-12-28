// Dibujo del puesto según el servicio: silla de peluquería, mesa de uñas, silla de pedicure o camilla de spa.
// Vacío, con la silueta de quien viene o con la clienta. Cuánto falta lo dice el medidor, no el dibujo.
const Fondo = ({ encendido }) => <>
      <defs><linearGradient id="cuero" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#6A4B70" /><stop offset="1" stopColor="#2B1B2E" /></linearGradient><linearGradient id="cromo" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#9C8FA0" /><stop offset=".45" stopColor="#F7F2F7" /><stop offset="1" stopColor="#8A7C8E" /></linearGradient><linearGradient id="espejo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFFFFF" /><stop offset=".5" stopColor="#F6EAF1" /><stop offset="1" stopColor="#FFFFFF" /></linearGradient></defs>
      <path d="M112 262V104a98 98 0 0 1 196 0V262Z" fill="url(#espejo)" stroke="#E3D3DE" strokeWidth="6" />
      <path d="M150 236L236 34M176 236L262 48" stroke="#fff" strokeWidth="9" opacity=".8" />
      <g fill={encendido ? '#FFC24D' : '#E3D3DE'}><circle cx="112" cy="222" r="6" /><circle cx="112" cy="172" r="6" /><circle cx="113" cy="122" r="6" /><circle cx="126" cy="66" r="6" /><circle cx="162" cy="24" r="6" /><circle cx="210" cy="8" r="6" /><circle cx="258" cy="24" r="6" /><circle cx="294" cy="66" r="6" /><circle cx="307" cy="122" r="6" /><circle cx="308" cy="172" r="6" /><circle cx="308" cy="222" r="6" /></g>
      <ellipse cx="210" cy="436" rx="108" ry="12" fill="#2B1B2E" opacity=".12" />
    </>

const Cabeza = () => <>
      <g className="respira">
      <path d="M168 112C164 66 184 46 210 46s46 20 42 66c4 40 14 62 6 84H162c-8-22 2-44 6-84Z" fill="#4A2C2A" />
      <rect x="197" y="136" width="26" height="34" rx="12" fill="#E3AE86" />
      <path d="M179 104c0-28 12-42 31-42s31 14 31 42c0 27-14 46-31 46s-31-19-31-46Z" fill="#E3AE86" />
      <path d="M176 108c2-34 16-52 38-52 20 0 32 18 31 50-18-6-32-17-40-32-5 16-15 27-29 34Z" fill="#4A2C2A" />
      <path d="M190 111q6 5 12 0M218 111q6 5 12 0M202 131q8 7 16 0" fill="none" stroke="#3A2230" strokeWidth="2.4" strokeLinecap="round" /></g>
    </>

// Silla de corte, color, peinado y maquillaje
const Silla = () => <>
      <ellipse cx="210" cy="428" rx="74" ry="13" fill="url(#cromo)" /><rect x="199" y="352" width="22" height="74" fill="url(#cromo)" />
      <path d="M172 404H248" stroke="url(#cromo)" strokeWidth="1" /><rect x="164" y="396" width="92" height="11" rx="5.5" fill="#5A4560" />
      <rect x="172" y="136" width="76" height="40" rx="17" fill="url(#cuero)" />
      <rect x="136" y="166" width="148" height="172" rx="30" fill="url(#cuero)" />
      <path d="M172 184V318M210 180V320M248 184V318" stroke="#fff" strokeWidth="2" opacity=".14" />
      <rect x="124" y="312" width="172" height="48" rx="21" fill="url(#cuero)" /><rect x="138" y="318" width="144" height="9" rx="4.5" fill="#fff" opacity=".14" />
      <rect x="108" y="276" width="13" height="56" rx="5" fill="url(#cromo)" /><rect x="299" y="276" width="13" height="56" rx="5" fill="url(#cromo)" />
      <rect x="96" y="260" width="38" height="20" rx="10" fill="#2B1B2E" /><rect x="286" y="260" width="38" height="20" rx="10" fill="#2B1B2E" />
    </>
const EnSilla = () => <>
      <Cabeza />
      <path d="M166 402H196M224 402H254" stroke="#2B1B2E" strokeWidth="15" strokeLinecap="round" />
      <path d="M172 306H248C264 308 268 326 262 342L252 394H224L212 346H208L196 394H168L158 342C152 326 156 308 172 306Z" fill="#CDB6DE" />
      <path d="M210 312V344" stroke="#A98CC0" strokeWidth="3" strokeLinecap="round" />
      <path d="M170 186C152 206 140 232 122 256M250 186C268 206 280 232 298 256" fill="none" stroke="#E3AE86" strokeWidth="19" strokeLinecap="round" />
      <path d="M194 160Q210 182 226 160C250 164 266 178 274 208L252 226L254 316H166L168 226L146 208C154 178 170 164 194 160Z" fill="#D9047F" strokeLinejoin="round" />
      <path d="M168 226L172 204M252 226L248 204" stroke="#A30260" strokeWidth="3" strokeLinecap="round" />
    </>

// Mesa de uñas: la clienta apoya las manos sobre la toalla
const Respaldo = () => <><rect x="146" y="176" width="128" height="150" rx="30" fill="url(#cuero)" /><path d="M210 318V420" stroke="url(#cuero)" strokeWidth="14" /><ellipse cx="210" cy="424" rx="50" ry="8" fill="url(#cromo)" /></>
const Mesa = () => <>
      <rect x="98" y="318" width="13" height="112" rx="6" fill="url(#cromo)" />
      <rect x="258" y="318" width="66" height="112" rx="9" fill="#F6EAF1" stroke="#D9BFD0" strokeWidth="3" /><path d="M260 354H322M260 390H322" stroke="#D9BFD0" strokeWidth="3" /><path d="M282 337H300M282 372H300M282 408H300" stroke="#8A7C8E" strokeWidth="5" strokeLinecap="round" />
      <path d="M102 274H318L342 312H78Z" fill="#FFFFFF" stroke="#D9BFD0" strokeWidth="3" strokeLinejoin="round" /><rect x="76" y="310" width="268" height="17" rx="8" fill="#5A4560" />
      <path d="M154 280H266L276 306H144Z" fill="#F9D3E6" />
      <path d="M94 284V222Q94 200 106 200" fill="none" stroke="#5A4560" strokeWidth="7" strokeLinecap="round" /><path d="M94 192H124Q130 206 126 214H92Q88 202 94 192Z" fill="#5A4560" /><path d="M96 218H122" stroke="#FFC24D" strokeWidth="6" strokeLinecap="round" /><ellipse cx="100" cy="286" rx="13" ry="5" fill="#5A4560" />
      <rect x="284" y="276" width="15" height="22" rx="4" fill="#D9047F" /><rect x="288" y="258" width="7" height="20" rx="3" fill="#2B1B2E" /><rect x="304" y="282" width="15" height="22" rx="4" fill="#FFC24D" /><rect x="308" y="264" width="7" height="20" rx="3" fill="#2B1B2E" />
    </>
const Mano = ({ x }) => <g transform={`translate(${x} 0)`}>
      <path d="M-12 292V300M-4 294V304M4 294V304M12 292V300" stroke="#E3AE86" strokeWidth="7" strokeLinecap="round" /><ellipse cx="0" cy="286" rx="16" ry="11" fill="#E3AE86" />
      <path d="M-12 300V302M-4 304V306M4 304V306M12 300V302" stroke="#D9047F" strokeWidth="6" strokeLinecap="round" />
    </g>
const EnMesa = () => <>
      <Cabeza />
      <path d="M194 160Q210 182 226 160C250 164 266 178 274 208L254 228V274H166V228L146 208C154 178 170 164 194 160Z" fill="#D9047F" />
      <path d="M156 206C146 232 146 254 178 280M264 206C274 232 274 254 242 280" fill="none" stroke="#E3AE86" strokeWidth="18" strokeLinecap="round" />
      <path d="M160 188L154 214M260 188L266 214" stroke="#D9047F" strokeWidth="24" strokeLinecap="round" />
      <path d="M176 412H198M222 412H244" stroke="#2B1B2E" strokeWidth="15" strokeLinecap="round" /><path d="M172 326H248L240 404H220L212 350H208L200 404H180Z" fill="#CDB6DE" />
    </>
const Manos = () => <><Mano x={180} /><Mano x={240} /></>

// Silla de pedicure: los pies van en la tina
const SillaPedicure = () => <>
      <rect x="166" y="122" width="88" height="46" rx="20" fill="url(#cuero)" /><rect x="130" y="152" width="160" height="200" rx="34" fill="url(#cuero)" />
      <path d="M172 178V312M210 174V314M248 178V312" stroke="#fff" strokeWidth="2" opacity=".14" />
      <rect x="120" y="306" width="180" height="58" rx="22" fill="url(#cuero)" /><rect x="138" y="313" width="144" height="9" rx="4.5" fill="#fff" opacity=".14" />
      <rect x="90" y="254" width="42" height="118" rx="19" fill="#2B1B2E" /><rect x="288" y="254" width="42" height="118" rx="19" fill="#2B1B2E" />
      <rect x="112" y="358" width="196" height="26" rx="10" fill="#5A4560" />
    </>
const EnPedicure = () => <>
      <Cabeza />
      <path d="M186 350V398M234 350V398" stroke="#E3AE86" strokeWidth="19" strokeLinecap="round" />
      <path d="M172 306H248C264 308 270 330 260 362H216L212 340H208L204 362H160C150 330 156 308 172 306Z" fill="#CDB6DE" />
      <path d="M170 186C152 206 138 226 114 252M250 186C268 206 282 226 306 252" fill="none" stroke="#E3AE86" strokeWidth="19" strokeLinecap="round" />
      <path d="M194 160Q210 182 226 160C250 164 266 178 274 208L252 226L254 316H166L168 226L146 208C154 178 170 164 194 160Z" fill="#D9047F" />
      <path d="M168 226L172 204M252 226L248 204" stroke="#A30260" strokeWidth="3" strokeLinecap="round" />
    </>
const Tina = () => <>
      <ellipse cx="210" cy="394" rx="80" ry="13" fill="#CFE9F1" stroke="#D9BFD0" strokeWidth="4" />
      <path d="M130 396Q210 420 290 396L276 428Q274 436 264 436H156Q146 436 144 428Z" fill="#FFFFFF" stroke="#D9BFD0" strokeWidth="4" strokeLinejoin="round" />
      <g fill="#fff" stroke="#9CCBDA" strokeWidth="2"><circle cx="210" cy="392" r="6" /><circle cx="158" cy="393" r="5" /><circle cx="262" cy="393" r="5" /></g>
    </>

// Camilla de spa: faciales, pestañas, depilación y masajes
const Camilla = () => <>
      <rect x="146" y="150" width="128" height="8" rx="4" fill="#5A4560" /><g fill="#FCE6F1" stroke="#D9047F" strokeWidth="3"><circle cx="168" cy="136" r="12" /><circle cx="194" cy="136" r="12" /><circle cx="181" cy="115" r="12" /></g><rect x="222" y="122" width="16" height="27" rx="5" fill="#D9047F" /><rect x="226" y="110" width="8" height="14" rx="3" fill="#2B1B2E" /><rect x="246" y="130" width="16" height="19" rx="4" fill="#fff" stroke="#D9BFD0" strokeWidth="3" /><path d="M254 126Q248 118 254 109Q260 118 254 126Z" fill="#FFC24D" />
      <path d="M176 330H244L232 420H188Z" fill="url(#cromo)" /><rect x="142" y="416" width="136" height="15" rx="7" fill="#5A4560" />
      <rect x="70" y="300" width="280" height="36" rx="17" fill="url(#cuero)" /><rect x="74" y="290" width="272" height="17" rx="8" fill="#fff" stroke="#E3D3DE" strokeWidth="3" />
      <rect x="78" y="264" width="82" height="29" rx="14" fill="#FCE6F1" stroke="#E9BCD3" strokeWidth="3" />
    </>
const EnCamilla = () => <g className="respira-suave">
      <path d="M142 252H176V288H142Z" fill="#E3AE86" />
      <path d="M98 246C98 222 112 212 126 212L131 203Q137 205 137 213C150 216 156 230 154 246C152 264 140 272 126 272C110 272 98 264 98 246Z" fill="#E3AE86" />
      <path d="M118 208C94 204 76 222 78 246C80 270 98 282 120 276C106 262 102 226 118 208Z" fill="#fff" stroke="#D9047F" strokeWidth="3.5" strokeLinejoin="round" /><path d="M92 222Q86 244 98 266" fill="none" stroke="#F3B5D3" strokeWidth="3" strokeLinecap="round" />
      <circle cx="132" cy="240" r="6" fill="#D9047F" opacity=".22" /><path d="M116 222Q113 229 119 233M147 226Q142 230 144 235" fill="none" stroke="#3A2230" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M160 292C158 254 172 240 198 240C236 240 262 256 296 250C304 230 326 226 334 244C340 258 340 278 340 292Z" fill="#D9047F" /><path d="M186 254C222 254 256 270 298 264" fill="none" stroke="#A30260" strokeWidth="3" strokeLinecap="round" /><path d="M162 270C164 250 176 240 198 240" fill="none" stroke="#FCE6F1" strokeWidth="9" strokeLinecap="round" />
    </g>

const PUESTOS = {
  silla: { silueta: 'M194 160H226C262 166 280 210 312 254L292 268L254 226V310C268 320 264 340 252 394H168C156 340 152 320 166 310V226L128 268L108 254C140 210 158 166 194 160ZM252 106A42 42 0 1 1 168 106A42 42 0 1 1 252 106Z', icono: 'M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8.1 7.9L20 18M8.1 16.1L20 6' },
  mesa: { silueta: 'M194 160H226C262 166 278 206 270 272H150C142 206 158 166 194 160ZM252 106A42 42 0 1 1 168 106A42 42 0 1 1 252 106Z', icono: 'M10 3h4v7h-4zM7 10h10v9a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2z' },
  pedicure: { silueta: 'M194 160H226C262 166 280 210 312 254L292 268L254 226V310C268 320 264 340 252 394H168C156 340 152 320 166 310V226L128 268L108 254C140 210 158 166 194 160ZM252 106A42 42 0 1 1 168 106A42 42 0 1 1 252 106Z', icono: 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z' },
  camilla: { silueta: 'M158 244A34 34 0 1 1 90 244A34 34 0 1 1 158 244ZM166 288C164 254 176 240 200 240C238 240 262 256 296 250C306 230 326 228 334 246C340 260 338 276 338 288Z', icono: 'M5 19C4 10 10 4 20 4c0 10-6 16-15 15zM5 19L14 10' },
}

export default function DibujoSilla({ tipo = 'silla', estado, ancho, herramienta = false }) {
  const ocupada = estado === 'ocupada', pend = estado === 'pend', espera = pend || estado === 'reservada', { silueta, icono } = PUESTOS[tipo]
  return (
    <svg className={`dibujo-silla de-${tipo}`} viewBox="60 0 300 452" width={ancho} aria-hidden="true">
      <Fondo encendido={ocupada} />
      {tipo === 'silla' && <><Silla />{ocupada && <EnSilla />}</>}
      {tipo === 'mesa' && <><Respaldo />{ocupada && <EnMesa />}<Mesa />{ocupada && <Manos />}</>}
      {tipo === 'pedicure' && <><SillaPedicure />{ocupada && <EnPedicure />}<Tina /></>}
      {tipo === 'camilla' && <><Camilla />{ocupada && <EnCamilla />}</>}
      {espera && <path className="espera" d={silueta} fill={pend ? '#FFF3CD' : '#FCE6F1'} stroke={pend ? '#B87A00' : '#D9047F'} strokeWidth="5" strokeDasharray="11 9" strokeLinecap="round" />}
      {herramienta && ocupada && <g className="tijera"><circle cx="322" cy="118" r="30" fill="#fff" stroke="#ECE3E9" strokeWidth="2" /><path d={icono} transform="translate(304 100) scale(1.5)" fill="none" stroke="#D9047F" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></g>}
    </svg>
  )
}
