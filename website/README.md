# Website de For Her Panamá

Portada para clientas y página de Negocios, en español, inglés y portugués. Se publica en su propio proyecto de AWS Amplify, `forherpanama-website`, en www.forherpanama.com.

**Por qué está separado de la app.** La app (`forherpanama`) tiene la base de datos y las reservas. El website solo tiene páginas. Al separarlos, un cambio de mercadeo no puede afectar una cita. Los dos viven en este repositorio y en el plan Basic de $0.

## Publicar

El contenido se edita en `public/web`. Desde la raíz del repositorio:

    node scripts/website.mjs ../forherpanama-website
    cd ../forherpanama-website
    aws amplifygen3 deploy                  # prueba
    aws amplifygen3 deploy -e production    # www.forherpanama.com
