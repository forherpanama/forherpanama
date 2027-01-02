# For Her Panamá

Plataforma de reservas de belleza para Panamá: la clienta encuentra un salón cercano o una profesional que va a su casa. React + Vite sobre AWS Amplify Gen 3 (PostgreSQL, inicio de sesión y API). Node 22.12 o superior.

Responde siempre en español, claro y breve.

## Mapa del código
- `src/`: app de clientas (For Her). Entrada: `src/App.jsx`. Versión: `src/version.js`.
- `src/pro/`: app de profesionales (For Her Pro), en `/pro`.
- `src/salon/`: panel web del salón, en `/salon`.
- `src/admin/`: administración interna, en `/admin`.
- `src/clave/`, `src/alta/`: contraseña olvidada y registro.
- `public/web/`: sitio web. `website/`: archivos del proyecto de Amplify separado para el sitio.
- `server/`: servidor de `/api`. `migrations/`: base de datos. `correos/`, `email-templates/`: correos.
- `infra/`: copia diaria de la base y avisos de uso en AWS (se publica aparte, con `infra/publicar-copias.sh`).
- `scripts/`: comprobaciones que corren antes de compilar. `legal/`: textos legales.
- `amplify.jsonc`: compilación y rutas.

## Comandos
- Instalar: `npm ci`
- Compilar mostrando solo el resumen (máximo 10 líneas): `npm run verificar`. Registro completo: `node_modules/.cache/verificar.log`
- Pruebas automáticas en local, sin tocar preview ni producción: `npm run pruebas` (necesita Docker, AWS CLI v2, `psql` y Playwright)
- «Dilo»: las palabras que entiende están en `src/diccionario.js` y lo que pregunta, en `src/detalles.js`: solo servicio, lugar y cuándo, nunca detalles del servicio. Para sumar una forma de pedir, agrégala ahí y pon su frase en `scripts/prueba-diccionario.mjs`, que corre antes de compilar. En navegador: `scripts/qa-dilo.mjs`, dentro de `npm run pruebas`. Qué negocios ofrece (hora, día, distancia, precio, calificación): `src/opciones.js`; cada filtro se prueba en `scripts/prueba-opciones.mjs`, que corre antes de compilar, y en pantalla en `scripts/qa-filtros.mjs`.
- Revisar las pantallas públicas (web, app, Pro y salón, en 3 idiomas, teléfono y computadora) de una sola vez: `npm run revisar-sitio`, o `npm run revisar-sitio -- <dirección>` para otro sitio. Con `--capturas` deja todas en una sola lámina. Úsalo en vez de abrir pantalla por pantalla.
- Pruebas: al subir una rama, Amplify la publica sola en pruebas. `main` no publica en producción.
- Versión conjunta de pruebas: la rama `pruebas` reúne todos los cambios y conserva las cuentas de prueba. En tu rama, el último commit de cada subida lleva `[skip amplify]` para no reemplazar el sitio; luego une tu rama a `pruebas` con `git merge --no-ff` (sin eso, `pruebas` hereda la marca y no se publica) y súbela sin esa marca. Cada rama que se publica gasta una base de datos (máximo 10 en el plan gratis).

## Producción
- NUNCA despliegues a producción, ni fusiones en `main`, sin la confirmación final de Norelis para ese cambio concreto. Un «sí» a las pruebas no autoriza producción.
- Trabaja en una rama por tarea. Primero pruebas, luego su visto bueno.
- Sube el número de `src/version.js` en cada versión.
- Cuando algo pase a producción, recuerda actualizar mockups, wireframes, manuales y flujos. Los cambios de seguridad van también al manual de ciberseguridad y al BRD/SOW.

## Ahorro de tokens
- Antes de ejecutar, elige la vía con código: un solo script o comando que haga varios pasos y devuelva solo el resumen. Usa MCP solo si no hay comando equivalente.
- Tres o más elementos parecidos (pantallas, archivos, tarjetas, videos): un script con un bucle, no una llamada por elemento. Una sola consulta corta: llama a la herramienta directamente, un script saldría más caro.
- Lo grande va a un archivo y a la conversación vuelve solo el resumen: qué salió bien, qué falló y dónde está el detalle. En `gh api`, pide solo los campos necesarios con `--jq`.
- Si un script envía, publica, borra o cambia datos reales, primero muestra la lista de lo que hará y espera el sí.
- No imprimas archivos ni registros completos: usa `rg`, rangos de líneas y `tail`.
- Capturas de pantalla solo para revisar un cambio visual, una por pantalla.
- Una sesión por tarea.

## Reglas de negocio
- Un salón atiende solo en su local. Una profesional independiente atiende solo a domicilio.
- Una cuenta es de empleada o de negocio propio: quien está en el equipo de un salón ajeno no abre con esa cuenta perfil independiente ni salón. La dueña sí puede tener su salón, su perfil a domicilio y vincularse a su propio equipo.
- La clienta elige salón o domicilio al inicio; después el flujo sigue solo por esa opción, con flecha para volver.
- Nadie puede tener dos citas a la misma hora, ni en For Her ni en For Her Pro.
- For Her es una plataforma: no es dueña de salones, no emplea profesionales y no fija precios.

## Textos y marca
- El nombre es «For Her» (dos palabras) y «For Her Pro». Eslogan: «Tu belleza a un toque».
- Di «plataforma», no «ecosistema». No compares For Her con marcas de transporte. Presenta salón y domicilio con el mismo peso.
- El sitio web cambia siempre en español, inglés y portugués. Los textos de las apps van en sus archivos de idioma.
- For Her usa fucsia `#D9047F`; For Her Pro usa morado `#4C2478`. No mezcles los colores.
- «Powered by AWS» va solo en la pantalla de entrada, abajo y centrado. Nunca en encabezados.
- Manual de marca: todo diseño de correos o de interfaces debe respetarlo (logos, íconos, colores, letra, espacios y textos). Revísalo antes de diseñar. Si permite varias opciones, o el diseño pedido no lo cumple, evalúalo y presenta propuestas a Norelis para que elija.
- Logo: cada fondo lleva su versión oficial. For Her Pro usa su logo horizontal (mariposa, barra y «for her pro» en una línea), con las mismas proporciones y tamaño que el de For Her; nunca solo las letras.
- Correos: todos salen de una sola plantilla, `server/plantilla.mjs`. Los textos de la clienta están en `correos/textos.mjs`; después de un cambio corre `node correos/generar.mjs`.
- Los cambios de logo o identidad se muestran primero en imagen y se espera aprobación.

## Interfaz
- REGLA PRINCIPAL: cada pantalla nueva o rediseñada, en cualquiera de las apps, debe facilitar la interacción de la usuaria, nunca complicarla. Reservar el servicio deseado debe tomar la menor cantidad de toques posible.
- Si un pedido va contra esa regla (más toques, más pasos, más texto, flujo más complejo), aunque lo pida Norelis: no lo ejecutes todavía. Explícale por qué dificulta la experiencia, propón una opción más simple si la hay y pide su autorización para proceder.
- Pocas opciones (deseable, flexible): procura que la usuaria resuelva lo que necesita con un máximo de 3 decisiones o acciones a la vez, y pregunta solo lo que falte. No es una instrucción cerrada: los flujos más complejos (reserva, agendamiento, cancelación, operación) y las listas para buscar o comparar (salones, servicios, horas) pueden tener más, de preferencia agrupadas, ordenadas, con filtro o con una opción recomendada.
- Muy simple: pocos botones y poca fricción. Nada de filas de botones con desplazamiento lateral ni varias líneas de botones.
- Un mismo elemento se ve igual en todas las pantallas; al cambiarlo, busca todos sus usos.
- Imágenes: el proyecto exige AVIF y WebP en `public/`.

## Seguridad y calidad
- Cumple ISO 27001 control 8.28 (codificación segura) e ISO 5055 (calidad del código).
- En auditorías entrega primero el informe con hallazgos y espera la decisión antes de corregir.
- Nunca subas claves, `.env*` ni `.secrets/`. Este repositorio puede hacerse público: no escribas aquí datos personales ni información comercial privada.
- Cambios de base de datos: siempre una migración nueva con permisos y políticas por fila (RLS); nunca edites una ya aplicada.
