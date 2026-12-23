# transportistas

Aplicación web independiente del backend de CicloHub, correspondiente a la asignatura de Desarrollo Full-Stack. Implementa la estructura MVC con NestJS, Express y Handlebars, una interfaz inicial bilingüe y su pipeline de estilos. No incluye todavía registro, inicio de sesión ni traslados.

## Informe en PDF (E3-92)

- `GET /informe` abre en el navegador el informe del transportista que ha iniciado sesión y `GET /informe/descarga` lo descarga. Sin sesión, las dos redirigen a `/login`.
- El PDF se genera en el servidor con PDFKit y lleva las estaciones en las que está inscrito, las bicis que tiene en tránsito, el número de traslados y dos gráficas hechas con chartjs-node-canvas. Sale en español o inglés, igual que el resto de la app (`?lang=en`).
- Los datos se leen de json-server (colecciones `inscripciones`, `bicisEnTransito` y `traslados`, filtradas por `transportistaId`). Su URL va en `JSON_SERVER_URL` (por defecto `http://127.0.0.1:3006`). Si json-server no responde, la ruta devuelve 503 y no un PDF a medias.


## Tecnologías

- Node.js 22 o superior y NestJS 11.
- Express y `express-handlebars` para renderizar layouts y parciales.
- Sass para estilos propios, y Tailwind CSS v4 con DaisyUI para utilidades y componentes.
- Textos en español e inglés: se detecta `Accept-Language`, con español como predeterminado; `?lang=es` o `?lang=en` cambia el idioma para esa petición.

## Instalación y ejecución

Desde esta carpeta (`apps/transportistas`):

```bash
npm ci
npm run build
npm run start:prod
```

La aplicación escucha en `127.0.0.1:3005` por defecto. Se puede cambiar el puerto con `PORT` y la interfaz de escucha con `HOST`. En el mismo PC, abre <http://127.0.0.1:3005/>.

Para desarrollo, `npm run start:dev` compila los estilos y arranca Nest en modo watch. Si cambias los estilos, vuelve a ejecutar `npm run build:css`.

## Comprobaciones

```bash
npm run build
npm run test:coverage
npm run test:e2e
```

`npm run test:browser` ejecuta Cypress en modo headless y comprueba el cambio de idioma, los CSS servidos y el layout móvil/escritorio. Requiere que la aplicación ya esté ejecutándose en el puerto `3005`.
