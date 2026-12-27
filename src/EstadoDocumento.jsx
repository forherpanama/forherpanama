// Estado de un documento, siempre con icono, color y palabra: se distingue también sin ver los colores.
import './documentos.css'

const ICONO = {
  en_revision: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18',
  aprobado: 'M5 12.5l4.5 4.5L19 7.5',
  rechazado: 'M7 7l10 10M17 7L7 17',
  sin_entregar: 'M12 16V5M7.5 9.5L12 5l4.5 4.5M5 19h14',
}
export function EstadoDocumento({ estado, children }) {
  return <span className={`doc-estado doc-${estado}`}>
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONO[estado]} /></svg>{children}</span>
}
