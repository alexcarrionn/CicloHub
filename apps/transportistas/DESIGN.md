# DESIGN.md: app de transportistas

Guía visual de `apps/transportistas`. Síguela al crear o cambiar cualquier vista (`views/**/*.hbs`) o estilo (`src/estilos/**`). Si algo no está aquí, pregunta antes de inventarlo.

## Idea general

- Herramienta de trabajo para transportistas que la usan en el móvil, a menudo en la calle: clara, con poco texto y botones grandes.
- Cabecera verde oscuro, fondo verde pálido y tarjetas blancas.
- **Solo tema claro.** No añadas tema oscuro ni selector de tema.
- Referencia de paleta: https://styles.refero.design/style/367c0c6e-73a7-441c-a8ff-91d139ac60dc. Se usan los colores y el tono. No copies su logo, textos, imágenes ni tipografía de marca.

## Tecnología

- Handlebars, Tailwind 4 con DaisyUI 5 y Sass. No añadas otra librería de estilos, iconos o componentes sin avisar.
- El tema `transportistas` está en `src/estilos/tailwind.css` y es la única fuente de los colores de DaisyUI. Las variables de Sass están en `src/estilos/_variables.scss`.
- Usa primero componentes de DaisyUI (`btn`, `card`, `input`, `badge`, `alert`, `table`) y utilidades de Tailwind. Sass solo para lo que no se resuelva así.
- En las vistas no escribas colores hexadecimales ni `style="..."`: usa los nombres del tema (`bg-primary`, `text-error`).

## Colores

| Nombre en el tema | Valor     | Uso                                           |
| ----------------- | --------- | --------------------------------------------- |
| `base-100`        | `#ffffff` | Tarjetas, formularios y tablas                |
| `base-200`        | `#e2f6d5` | Fondo de la página                            |
| `base-300`        | `#e8ebe6` | Separadores y zonas secundarias               |
| `base-content`    | `#0e0f0c` | Texto principal                               |
| `primary`         | `#163300` | Cabecera, enlaces y foco. Texto blanco encima |
| `secondary`       | `#054d28` | Botones secundarios. Texto blanco encima      |
| `accent`          | `#9fe870` | Botón principal. Texto `#163300` encima       |
| `info`            | `#0b4c72` | Información y bici en tránsito                |
| `success`         | `#166534` | Correcto y disponible                         |
| `warning`         | `#854d0e` | Avisos y mantenimiento                        |
| `error`           | `#b91c1c` | Errores y acciones de borrar                  |

- Texto secundario: `text-base-content/80`, nunca más claro.
- La lima (`accent`) es solo fondo de botón. No la uses para texto, iconos o bordes sobre blanco, porque no se lee.
- Un estado nunca se indica solo con color: lleva siempre su texto.

## Tipografía

- `system-ui, sans-serif`. No cargues fuentes desde servidores externos.
- Título de página (`h1`): `text-2xl sm:text-3xl font-bold`. Uno por página.
- Título de sección o tarjeta: `text-lg font-semibold`.
- Texto: `text-base` (16 px). Texto auxiliar: `text-sm`. Nada por debajo de 14 px.
- Cifras destacadas: `text-3xl font-bold`.

## Espacio y forma

- Primero el móvil (`mobile first`): una columna, y a partir de `sm` o `lg` dos o tres (`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4`).
- Contenido centrado con ancho máximo de `72rem`. Formularios: `max-w-md`.
- Espacio entre tarjetas `gap-4`, relleno interior de 24 px (el de `card-body`), entre secciones `mb-8`.
- Radios del tema: 10 px en tarjetas, campos y botones. No uses otros.
- Sombra solo en tarjetas: `shadow-md`. Sin degradados ni sombras de color.

## Componentes

### Botones

- **Principal:** `btn btn-accent`. Uno por pantalla o formulario: «Iniciar sesión», «Recoger bici», «Dejar bici».
- **Secundario:** `btn btn-secondary` o `btn btn-outline`.
- **Borrar o cancelar algo que no se puede deshacer:** `btn btn-error`, con confirmación.
- En móvil, el botón principal ocupa todo el ancho: `w-full sm:w-auto`.
- Altura mínima de 44 px en todo lo que se pueda pulsar (`min-h-11`).
- El texto es un verbo que dice lo que pasa. Nada de «Enviar» o «Aceptar» a secas.

### Cabecera

- Fondo `#163300` y texto blanco (`.cabecera-aplicacion`).
- Dentro no uses `btn-primary` ni `btn-secondary`, porque no se distinguen del fondo. Lo activo (idioma, sección) va con `btn` y lo demás con `btn btn-ghost`.

### Tarjetas

```hbs
<article class='card bg-base-100 shadow-md'>
  <div class='card-body'>
    <h2 class='text-lg font-semibold'>{{nombre}}</h2>
    <p class='text-sm text-base-content/80'>{{direccion}}</p>
  </div>
</article>
```

### Formularios

- Cada campo tiene su `<label>` visible encima. El `placeholder` no sustituye a la etiqueta.
- El error va debajo de su campo, con texto, y el campo lleva `input-error`, `aria-invalid="true"` y `aria-describedby`.
- El borde de los campos es `#868685`, para que se distinga del fondo. Lo pone `_componentes.scss`: no lo repitas en la vista.

```hbs
<div class="mb-4">
  <label class="mb-1 block font-medium" for="email">{{textos.email}}</label>
  <input class="input w-full {{#if errores.email}}input-error{{/if}}" id="email" name="email"
    type="email" autocomplete="email" value="{{valores.email}}" required data-cy="email"
    {{#if errores.email}}aria-invalid="true" aria-describedby="error-email"{{/if}}>
  {{#if errores.email}}
    <p class="mt-1 text-sm text-error" id="error-email" data-cy="error-email">{{errores.email}}</p>
  {{/if}}
</div>
```

- Nunca devuelvas la contraseña en `value`.
- Los errores generales (por ejemplo, credenciales no válidas) van arriba del formulario: `<div class="alert alert-error" role="alert">`.

### Estados de una bici

| Estado        | Indicador `status`      |
| ------------- | ----------------------- |
| DISPONIBLE    | `status status-success` |
| EN_TRANSITO   | `status status-info`    |
| ALQUILADA     | `status status-neutral` |
| NO_DISPONIBLE | `status status-warning` |
| BAJA          | `status status-error`   |

El indicador es un punto sin texto; al lado se muestra el estado traducido, no el código en mayúsculas. El tooltip muestra solo el ID de la bici y también se abre al enfocar con teclado.

### Listas y tablas

- En móvil, lista de tarjetas. Usa `table` solo a partir de `lg` y para comparar datos.
- Si no hay datos, di qué pasa y qué se puede hacer: «No tienes bicis en tránsito. Recoge una en una de tus estaciones.»

### Gráficas (Chart.js)

- Usa Chart.js 4 servido localmente desde `/vendor/chart.js/chart.umd.min.js`; no cargues librerías desde CDN ni añadas un bundler.
- Colores en este orden: `#163300`, `#0b4c72`, `#854d0e`, `#054d28`. La lima no se usa en líneas finas.
- Cada gráfica va en una tarjeta con título, unidades y un resumen en texto para lectores de pantalla. El `<canvas>` lleva `role="img"`, `aria-label` y `aria-describedby` apuntando a su resumen; los resúmenes actualizables usan `aria-live="polite"` y `aria-atomic="true"`.
- El contenedor del canvas mantiene una altura fija con utilidades de Tailwind (`relative h-72 w-full`) y la gráfica se configura con `responsive: true` y `maintainAspectRatio: false`.
- Los valores se muestran con tooltips al pasar el ratón o pulsar. No uses el color como único indicador: el resumen textual y las etiquetas deben explicar los datos.
- Antes de crear una gráfica sobre un canvas, destruye la instancia anterior con `Chart.getChart(canvas)?.destroy()`. Para actualizar datos reutiliza la instancia y llama a `update()`.
- Si faltan datos de una fuente (por ejemplo, CicloHub no responde), oculta la gráfica dependiente y muestra un aviso textual; no dibujes una gráfica con datos parciales como si fueran completos.
- Los textos, etiquetas y unidades deben existir en español e inglés y salir de `textos` o de atributos `data-*` preparados para el script.

## Accesibilidad (WCAG 2.2 AA)

- Contraste mínimo de 4,5 en texto y de 3 en bordes de campos, iconos y texto grande.
- Foco visible: contorno de 3 px, `#163300` sobre fondo claro y blanco en la cabecera. No lo quites.
- Todo se puede usar con teclado, y los iconos sueltos llevan `aria-label`.
- HTML semántico: `header`, `nav`, `main`, `section`, `article`, `footer`.
- Animaciones cortas y sin ellas con `prefers-reduced-motion`.

## Textos

- Todos los textos pasan por `textos` (español e inglés). No escribas texto fijo en las vistas.
- Frases cortas y de tú. Sin emojis.
- Los elementos que se prueban llevan `data-cy`.

## Antes de dar una vista por terminada

- [ ] Se ve bien a 360 px y a 1280 px, sin desplazamiento horizontal.
- [ ] Hay un solo botón `btn-accent`.
- [ ] No hay colores hexadecimales ni `style` en la vista.
- [ ] Cada campo tiene etiqueta y su error se lee sin depender del color.
- [ ] Se puede recorrer con el tabulador y se ve el foco.
- [ ] Funciona en español y en inglés.
