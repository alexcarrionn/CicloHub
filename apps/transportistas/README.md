# transportistas

Aplicación web independiente del backend de CicloHub, correspondiente a la asignatura de Desarrollo Full-Stack. Es una aplicación MVC con NestJS, Express y Handlebars, en español e inglés. El transportista se registra, inicia sesión, busca estaciones, se inscribe en las que le tocan y traslada bicis entre ellas.

## Tecnologías

- Node.js 22 o superior y NestJS 11.
- Express y `express-handlebars` para renderizar layouts y parciales.
- `express-session` para la sesión y `bcryptjs` para cifrar las contraseñas.
- `json-server` para los datos propios de la app. Las cuentas se guardan en `db.json`.
- `Chart.js` 4 para las gráficas interactivas de la vista de actividad. Se sirve localmente desde la propia aplicación, sin CDN ni bundler de JavaScript.
- Sass para estilos propios, y Tailwind CSS v4 con DaisyUI para utilidades y componentes.
- Textos en español e inglés: se detecta `Accept-Language`, con español como predeterminado; `?lang=es` o `?lang=en` cambia el idioma y lo recuerda en una cookie.

## Instalación y ejecución

Desde esta carpeta (`apps/transportistas`):

```bash
npm ci
cp .development.env.example .development.env   # y cambia SESSION_SECRET
```

`SESSION_SECRET` firma la cookie de sesión y es obligatorio: sin él la aplicación no arranca. Para generar uno:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Después, en dos terminales:

```bash
npm run api                            # json-server, en 127.0.0.1:3006
npm run build && npm run start:prod    # la aplicación, en 127.0.0.1:3005
```

La primera vez, `npm run api` crea `db.json` a partir de `db.example.json`, con las colecciones `transportistas`, `inscripciones`, `bicisEnTransito` y `traslados` vacías. Si ya tenías un `db.json` de antes, añádele las tres últimas (como listas vacías `[]`): sin ellas json-server responde 404 y `/informe` devuelve 503. Ni `db.json` ni `.development.env` se suben al repositorio.

Se puede cambiar el puerto con `PORT`, la interfaz de escucha con `HOST` y la dirección de json-server con `JSON_SERVER_URL`. En el mismo PC, abre <http://127.0.0.1:3005/>.

Para desarrollo, `npm run start:dev` compila los estilos y arranca Nest en modo watch. Si cambias los estilos, vuelve a ejecutar `npm run build:css`.

Si trabajas desde la raíz del repositorio, `./up.sh` configura los ficheros de entorno, levanta CicloHub con datos de ejemplo y arranca json-server y esta aplicación en segundo plano.

## Rutas

| Ruta                                                       | Qué hace                                                        |
| ---------------------------------------------------------- | --------------------------------------------------------------- |
| `GET /`                                                    | Portada, pública                                                |
| `GET /registro` y `POST /registro`                         | Formulario y creación de la cuenta                              |
| `GET /login` y `POST /login`                               | Formulario e inicio de sesión                                   |
| `POST /logout`                                             | Cierra la sesión                                                |
| `GET /estaciones?buscar=`                                  | Listado y búsqueda de estaciones (privada)                      |
| `POST` y `DELETE /estaciones/:estacionId/inscripcion`      | Inscribirse y desinscribirse (privada)                          |
| `POST /estaciones/:estacionId/bicis/:bicicletaId/recogida` | Recoge una bici (privada, JSON)                                 |
| `POST /estaciones/:estacionId/bicis/:bicicletaId/entrega`  | Deja una bici en tránsito (privada, JSON)                       |
| `GET /estaciones/:estacionId`                         | Detalle de una estación inscrita (privada)                      |
| `GET /bicis-en-transito`                              | Bicis pendientes de dejar en una estación (privada)             |
| `GET /traslados`                                      | Historial de traslados del transportista (privada)              |
| `GET /mis-datos`                                      | Vista de gráficas de actividad (privada)                         |
| `GET /mis-datos/datos`                                | Datos JSON de las gráficas (privada)                            |
| `GET /informe` y `GET /informe/descarga`              | Informe en PDF: lo abre en el navegador o lo descarga (privada) |

Cada IP puede hacer 10 intentos de login por minuto y 10 de registro por hora, contando también los correctos. Al pasarse, la app responde 429. Los contadores están en memoria: al reiniciar la app empiezan de cero.

Las vistas privadas se protegen con `@UseGuards(SesionGuard)` en su controlador. Sin sesión, llevan a `/login`. El usuario de la sesión llega a todas las vistas como `usuario`. Las peticiones de datos con `Accept: application/json` sin sesión reciben `401` en JSON en lugar de la redirección, para que el cliente pueda llevar al login sin interpretar HTML como datos.

## Informe en PDF (E3-92)

- `GET /informe` abre en el navegador el informe del transportista que ha iniciado sesión y `GET /informe/descarga` lo descarga. Usan el `SesionGuard`: sin sesión, llevan a `/login`.
- El PDF se genera en el servidor con PDFKit y lleva las estaciones en las que está inscrito, las bicis que tiene en tránsito, el número de traslados y dos gráficas hechas con chartjs-node-canvas. Sale en el mismo idioma que el resto de la app (`?lang=`, la cookie o el navegador).
- Los datos se leen de json-server (colecciones `inscripciones`, `bicisEnTransito` y `traslados`, filtradas por `transportistaId`) con el `HttpService` de Nest y la misma `JSON_SERVER_URL`. Si json-server no responde, la ruta devuelve 503 y no un PDF a medias.
- De cada estación inscrita salen la dirección, el código postal, los anclajes y si tiene huecos libres, pedidos a CicloHub con el mismo `CatalogoEstaciones` que la lista de estaciones. Una estación dada de baja sale con su identificador y «Dada de baja o no encontrada». Si CicloHub no responde, el PDF se genera igual con los identificadores y un aviso: la actividad es de json-server y no tiene por qué perderse.

## Estaciones (E3-89, E3-90)

- `GET /estaciones` enseña las estaciones de CicloHub en dos listas: las del transportista y las demás. Cada tarjeta muestra el estado, si hay huecos libres y si hay bicis disponibles. `buscar` filtra por calle y código postal, sin distinguir mayúsculas ni tildes.
- El botón «Ver como lista» / «Show list view» alterna ambas secciones entre cuadrícula y lista. El modo no se guarda: al recargar o volver a la página se inicia en cuadrícula. El control anuncia el modo actual y mantiene búsqueda e inscripción disponibles.
- Las inscripciones se guardan en json-server (colección `inscripciones`). Los datos de las estaciones no se copian: se piden a CicloHub cada vez.
- Si una de sus estaciones se da de baja, sale en «Mis estaciones» como no disponible, solo con el botón para desinscribirse.
- El detalle (`GET /estaciones/:estacionId`) requiere una inscripción activa y consulta los anclajes a través de `ClienteCiclohub`; también incluye las bicis en tránsito propias. Cada anclaje muestra su estado; una bici se representa con icono y un indicador `status` sin texto, acompañado del estado traducido. Al pasar el ratón o enfocar el icono, el tooltip muestra el ID de la bici.
- `public/js/estaciones.js` usa delegación de eventos: un solo listener para los botones de las dos listas.
- Solo se puede recoger o dejar una bici en una estación en la que se está inscrito. Lo comprueba `EstacionInscritaGuard`, en rutas con `:estacionId` y detrás de `SesionGuard`: `@UseGuards(SesionGuard, EstacionInscritaGuard)`.

## Trasladar una bici (E3-91)

- Las dos rutas `POST` de recoger y dejar las llaman con axios los botones del detalle de la estación (E3-90). Responden 200 con la lista de bicis en tránsito actualizada, o con `{ codigo, mensaje }` si no se puede: 403 `NO_INSCRITO`, 404 `BICI_NO_ENCONTRADA` o `ESTACION_NO_ENCONTRADA`, 409 `BICI_NO_DISPONIBLE` (también si la bici está en otra estación), `BICI_NO_EN_TRANSITO` o `ESTACION_LLENA`. El mensaje sale en el idioma del transportista.
- Solo se opera en estaciones en las que el transportista está inscrito: lo comprueba `EstacionInscritaGuard` (E3-89), y `NoInscritoFilter` convierte su 403 en `NO_INSCRITO`.
- El estado de la bici lo cambia la API de CicloHub (`POST /bicicletas/:id/recogida` y `/entrega`, E3-132) con `ClienteCiclohub` y la cuenta `TRANSPORTISTA` de la app. Las bicis en tránsito y los traslados se guardan en json-server (`bicisEnTransito` y `traslados`). Si CicloHub o json-server no responden, la ruta devuelve 503. La bici se tiene que dejar en una estación distinta de la de origen (409 `MISMA_ESTACION`). Si json-server falla justo después de recoger, la bici se vuelve a anclar en su estación para que no se quede en tránsito sin nadie que la lleve; si falla justo después de dejarla, se vuelve a recoger para que siga en la lista y se pueda reintentar. Al recoger una bici, sale de la lista de cualquier otro transportista en la que se hubiera quedado por un fallo: solo la puede dejar quien la recogió el último.

## Actividad (E3-90)

- `GET /bicis-en-transito` y `GET /traslados` muestran la actividad asociada al identificador de transportista de la sesión.
- La lectura se comparte desde `src/actividad/` y json-server filtra las colecciones por `transportistaId`; los datos de las estaciones y bicicletas no se duplican en la app.
- El endpoint de lectura de anclajes de `estaciones-bici` incluye `bicicletaEstado` (`DISPONIBLE`, `ALQUILADA`, `EN_TRANSITO`, `NO_DISPONIBLE`, `BAJA` o `null` si no hay bici). La consulta se limita al `gestorId` autenticado; el DTO de escritura del `PATCH` no cambia.

## Gráficas de actividad (E3-93)

- `GET /mis-datos` es una vista privada, enlazada desde la cabecera, con dos gráficas hechas con Chart.js 4: una de barras con los traslados realizados por mes y un donut con las bicicletas ancladas y los huecos libres de las estaciones en las que está inscrito el transportista.
- Los traslados se agrupan por `traslado.fecha`, que es el momento de entrega de la bici, en la zona horaria `Europe/Madrid`. Se reutiliza la misma agrupación mensual que el informe PDF (`agruparTrasladosPorMes`): ordena los meses y rellena con `0` los meses intermedios sin traslados.
- La ocupación se calcula consultando los anclajes reales de CicloHub (`GET /estaciones/:id/anclajes`) para todas las estaciones inscritas del transportista. Se cuentan **todas** las bicis ancladas, sea cual sea su estado, y como hueco libre solo los anclajes `OPERATIVO` sin bicicleta. No se usan los indicadores booleanos `tieneHuecosLibres` ni `tieneBicisDisponibles` para calcular cantidades.
- Si CicloHub no está disponible o falta la consulta de anclajes de alguna estación inscrita, la respuesta lleva `ocupacion: null`: la gráfica de traslados se sigue mostrando y la de ocupación se sustituye por un aviso, sin mostrar totales parciales.
- `GET /mis-datos/datos` devuelve el DTO de las gráficas con `Cache-Control: no-store` y siempre con el identificador del transportista sacado de la sesión; ignora cualquier identificador que llegue en la query. La forma de la respuesta es:

  ```json
  {
    "trasladosPorMes": [{ "mes": "2026-12", "total": 2 }],
    "ocupacion": { "bicicletas": 5, "huecosLibres": 3 }
  }
  ```

  `ocupacion` puede ser `null`. Si json-server no responde, la ruta devuelve `503`.
- Chart.js se sirve desde `/vendor/chart.js/chart.umd.min.js` usando la dependencia ya instalada. El script de la vista es `public/js/mis-datos.js`: configura las gráficas, muestra los valores al pasar el ratón o pulsar, actualiza sus resúmenes en texto y vuelve a pedir `/mis-datos/datos` al restaurar la página desde la caché del navegador (`pageshow` con `persisted`), de modo que un traslado nuevo aparece al volver a la vista. Antes de reutilizar un canvas destruye la instancia previa con `Chart.getChart(canvas)?.destroy()`.
- Cada gráfica tiene título, unidades y un resumen textual accesible; los resúmenes usan `aria-live="polite"` para anunciar cambios y el JavaScript valida la forma de la respuesta antes de actualizar. Los textos y las etiquetas de los meses se adaptan a español e inglés. El JSON embebido en la vista escapa `<`, U+2028 y U+2029.

## Conexión con CicloHub (E3-89)

La app consulta las estaciones y las bicis a la API de CicloHub, por la pasarela. Entra con una cuenta propia de rol `TRANSPORTISTA`, la misma para todos los transportistas, que `usuarios` crea al arrancar con estas variables de su entorno: `TRANSPORTISTA_EMAIL`, `TRANSPORTISTA_CONTRASENA` y `TRANSPORTISTA_GESTOR_ID`. En esta app, el email y la contraseña van en `CICLOHUB_EMAIL` y `CICLOHUB_CONTRASENA`, y la dirección en `CICLOHUB_API_URL`.

El gestor de esa cuenta decide qué estaciones se ven: en esta versión, la app trabaja para un solo gestor. CicloHub no sabe qué transportista hace cada petición; eso solo queda en json-server.

Para llamar a la API, importa `CiclohubModule` y usa `ClienteCiclohub.pedir()`. Pone el token y lo renueva si caduca. Si la API rechaza la petición lanza `ErrorCiclohub`, con el estado y el código, y si no está disponible, un 503.

## Estructura

`src/transportistas/` (cuentas) y `src/autenticacion/` (sesión) siguen las capas del backend: `dominio`, `aplicacion`, `infraestructura` y `api`, con errores mediante `Either`. `src/actividad/` contiene el modelo y el puerto compartidos para leer inscripciones, bicis en tránsito y traslados desde json-server; `src/informes/` consume ese puerto para generar el PDF y `src/graficas/` para componer los datos de las gráficas. `src/compartido/` reúne tipos de json-server, la agrupación mensual de traslados, la zona horaria y una copia de `Either`, porque la app no importa `libs/`. Las vistas y scripts de las gráficas están en `views/mis-datos.hbs` y `public/js/mis-datos.js`.

## Comprobaciones

```bash
npm run typecheck
npm run build
npm run test:coverage
```

| Pruebas                                     | Dónde                 |
| ------------------------------------------- | --------------------- |
| Unitarias                                   | `src/**/*.spec.ts`    |
| Rutas, con Supertest y json-server simulado | `test/*.e2e-spec.ts`  |
| Vistas, con jsdom y jest-dom                | `test/*.test.ts`      |
| Navegador, con Cypress                      | `cypress/e2e/*.cy.ts` |
| Mutación, con Stryker                       | `stryker.config.json` |

Las pruebas de las gráficas están en `src/graficas/`, `src/compartido/dominio/traslados-por-mes.spec.ts`, `test/mis-datos.e2e-spec.ts`, `test/vistas-graficas.test.ts` y `cypress/e2e/mis-datos.cy.ts`.

Desde la raíz del repositorio, `./ci.sh` ejecuta las comprobaciones equivalentes al pipeline de CI y guarda la salida de los pasos fallidos en `reports/ci/`.

`npm run test:mutacion` pasa Stryker por los traslados (E3-91) y el dominio y la aplicación del informe (E3-92). Usa el Stryker de la raíz del repositorio, así que antes hay que hacer `npm ci` también allí. El informe queda en `reports/mutation/index.html`.

`npm run test:browser` ejecuta Cypress en modo headless. El flujo de inscripción comprueba la alternancia entre lista y cuadrícula tanto en móvil como en escritorio; el de `mis-datos.cy.ts` comprueba las gráficas, su interacción y que un traslado nuevo aparezca al volver a la vista. Requiere que ya estén en marcha:

- CicloHub con los datos de ejemplo y las variables `TRANSPORTISTA_*`, con el gestor Premium: `docker compose --profile ejemplo up -d`.
- json-server con datos de prueba, que se vacían al arrancar: `npm run api:pruebas`.
- La aplicación, en el puerto `3005`.

Con `npx cypress open` se ven las pruebas paso a paso. El comando `cy.iniciarSesion` entra con una cuenta que ya exista, sin pasar por el formulario. La CI no ejecuta Cypress.
