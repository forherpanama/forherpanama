import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'

// Amplify Gen 3 define AMPLIFY_BACKEND_URL y AMPLIFY_BACKEND_PUBLISHABLE_KEY
// durante el build de cada despliegue. Se insertan en el código del navegador:
// la clave publicable es segura en el cliente (las reglas RLS protegen los datos).
export default defineConfig({
  plugins: [react()],
  define: {
    'import.meta.env.AMPLIFY_BACKEND_URL': JSON.stringify(process.env.AMPLIFY_BACKEND_URL ?? ''),
    'import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY': JSON.stringify(process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? ''),
    // API key de Amazon Location Service (solo mosaicos de mapa, restringida a los dominios de la app)
    'import.meta.env.AMAZON_LOCATION_API_KEY': JSON.stringify(process.env.AMAZON_LOCATION_API_KEY ?? ''),
  },
  // Un backend: For Her (/), panel del salón (/salon/), For Her Pro (/pro/), contraseña (/clave/) y revisión interna (/admin/)
  build: {
    target: 'es2022',
    rollupOptions: { input: { app: resolve(import.meta.dirname, 'index.html'), salon: resolve(import.meta.dirname, 'salon/index.html'), pro: resolve(import.meta.dirname, 'pro/index.html'), clave: resolve(import.meta.dirname, 'clave/index.html'), admin: resolve(import.meta.dirname, 'admin/index.html') } },
  },
  worker: { format: 'es' },
})
