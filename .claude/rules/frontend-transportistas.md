---
paths:
  - "apps/transportistas/**"
  - "frontend/**"
  - "**/*.hbs"
  - "**/*.scss"
  - "db.json"
---

# Front de transportistas (DFS, primer cuatrimestre)

Fuentes: enunciado del frontend de transportistas de DFS, sesión 9 (NestJS con Express y Handlebars), sesión 10 (Chart.js) y sesión 11 (informes PDF con PDFKit).

> Es una aplicación **aparte del backend de CicloHub**. Tiene sus propios datos en **json-server** y llama a la API de CicloHub por la pasarela solo para lo que necesita de las bicis y estaciones. La carpeta exacta en el repo (`apps/transportistas` u otra) la decide el equipo: si no existe, pregunta.

## Qué hace

- Un transportista se registra e inicia sesión.
- Ve las estaciones y las bicis que hay que trasladar, recoge una bici (pasa a `EN_TRANSITO` en CicloHub) y la deja en otra estación (vuelve a `DISPONIBLE`).
- Consulta sus traslados con **gráficas** (Chart.js) y descarga **informes PDF**.
- En la Versión 1 la app trabaja para **un solo gestor**: entra en la API con una cuenta técnica de rol `TRANSPORTISTA` y usa las estaciones y bicis del gestor de esa cuenta. Las peticiones van por `ClienteCiclohub` (E3-89).

## Arquitectura MVC con NestJS (sesión 9)

- `NestFactory.create<NestExpressApplication>(AppModule)`, `app.setBaseViewsDir(...)`, `app.useStaticAssets(...)` y `app.setViewEngine('hbs')`.
- Vistas con **express-handlebars** (layouts y parciales) y `handlebars-helpers` si hacen falta.
- Controladores con `@Render('vista')` que devuelven el modelo de la vista. Sin lógica de negocio en las vistas.
- Mismas capas que el backend: los servicios dependen de **puertos**, y los adaptadores son el cliente de json-server y el cliente de la API de CicloHub (Axios, URL en variable de entorno).

## Sesión y seguridad

- `cookie-parser` y `express-session`. Secreto en variable de entorno. Cookie `httpOnly`, `sameSite` y `secure` en producción.
- Al iniciar sesión, `req.session.regenerate()` (evita la fijación de sesión). Al salir, `req.session.destroy()`.
- Un `SesionGuard implements CanActivate` protege las rutas privadas con `@UseGuards`. El usuario de la sesión se pasa a las vistas con `res.locals.usuario`.
- Contraseñas con **bcryptjs**. Nunca en claro, ni en `db.json`.
- Si hace falta `@Res()`, usa `@Res({ passthrough: true })` para que Nest siga enviando la respuesta.

## Estilos e interfaz

- Antes de crear o cambiar una vista o un estilo, lee `apps/transportistas/DESIGN.md` y síguelo. Si algo choca con esta regla, avisa.
- **Sass** para los estilos propios y **Tailwind con DaisyUI**, *mobile first* (el transportista lo usa en el móvil).
- WCAG 2.2 AA: etiquetas en los formularios, contraste, foco visible y navegación con teclado.
- JavaScript del cliente con **delegación de eventos** (un `addEventListener` en el contenedor, no uno por elemento).
- Textos en español e inglés.

## Gráficas (sesión 10)

- En el navegador, **Chart.js 4** (`chart.umd.min.js`). Antes de volver a dibujar en el mismo `canvas`, `Chart.getChart(canvas)?.destroy()`. Para cambiar datos, `chart.update()`.
- En el servidor, **chartjs-node-canvas**: `renderToBuffer(config)` devuelve un PNG. Se sirve con `StreamableFile` (`type: 'image/png'`) o se mete en un PDF.

## Informes PDF (sesión 11)

- **PDFKit** en el servidor (`pdfkit` y `@types/pdfkit`). Un servicio crea el `PDFDocument` (A4, metadatos `info` con `Title`), añade texto, `table()` e imágenes (la gráfica como `Buffer`) y llama a **`doc.end()` antes de devolverlo**.
- El controlador devuelve `new StreamableFile(doc, { type: 'application/pdf', disposition: 'inline; filename="..."' })`. Con `attachment` se descarga. **No inyectes `@Res()`** en ese método.
- Si el dato es asíncrono, el servicio espera los datos y después crea el documento, para que un error dé 404 o 503 y no un PDF a medias.
- Para caracteres fuera del alfabeto latino (✓, →), registra una fuente TTF con `registerFont`.

## json-server

- `db.json` con los datos propios del front: transportistas, inscripciones, bicis en tránsito y traslados. Sin datos personales reales.
- Se arranca con un script de `package.json` y su URL va en variable de entorno.
- Los datos de bicis y estaciones **no se duplican** en json-server: se piden a la API de CicloHub.

## Pruebas

- Pruebas e2e de las rutas con Supertest (vista renderizada, redirección si no hay sesión, PDF con `content-type` correcto).
- Pruebas **end-to-end con Cypress** de los flujos críticos (login, inscribirse, trasladar una bici), con `data-cy` en los elementos que se prueban y reinicio de datos en el entorno de pruebas. Ver «Pruebas end-to-end» en `pruebas.md`.
