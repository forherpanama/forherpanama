import { useEffect, useRef } from 'react'

// Las apps comparten la sesión del navegador: si en otra pestaña se cierra o entra otra cuenta, esta pantalla se entera.
// Solo avisa cuando ya había una cuenta aquí; entrar y salir en esta misma pestaña lo maneja cada app (`propio`).
export function useCuentaAlDia(api, sesion, alCambiar) {
  const actual = useRef({}), propio = useRef(false)
  actual.current = { id: sesion?.user?.id, alCambiar }
  useEffect(() => {
    // $store es el estado de sesión que el cliente de Amplify mantiene al día entre pestañas
    return api?.auth.$store?.subscribe(({ data, isPending, isRefetching, error }) => {
      const { id, alCambiar: avisar } = actual.current, nueva = data?.session ?? null
      if (id && !propio.current && !isPending && !isRefetching && !error && nueva?.user?.id !== id) avisar(nueva)
    })
  }, [api])
  return async () => { propio.current = true; try { await api?.auth.signOut() } finally { propio.current = false } }
}
