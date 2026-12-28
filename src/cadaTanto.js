// Vuelve a consultar cada `ms`, solo con la pestaña a la vista, y al volver a ella.
// Una pestaña olvidada en segundo plano no debe mantener despierta la base de datos.
export function cadaTanto(consultar, ms) {
  const ver = () => { if (!document.hidden) consultar() }
  const id = setInterval(ver, ms)
  document.addEventListener('visibilitychange', ver)
  return () => { clearInterval(id); document.removeEventListener('visibilitychange', ver) }
}
