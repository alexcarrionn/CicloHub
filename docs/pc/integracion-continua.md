# Pipeline de integración continua
Documento del diseño del pipeline de integración continua. En él se explica cómo se comprueba cada cambio de CicloHub antes de que el Pull Request llegue a `main`, qué herramientas hemos utilizado y por qué. El diseño del despliegue en la nube es un documento aparte.

## 1. Qué queríamos conseguir
CicloHub es un monorepo con una pasarela, cuatro microservicios y una aplicación web que hemos tenido que desarrollar aparte para los transportistas. Trabajamos entre cuatro personas a la vez y todos tocábamos todos los servicios. Esto suponía que un cambio podía afectar o romper el trabajo de otra persona. El pipeline tiene que:

- avisar del error en el propio pull request, antes de fusionar;
- probar contra bases de datos reales, porque parte de las reglas dependen de ellas (índices únicos, transacciones, bloqueos);
- comprobar que las imágenes Docker se construyen y que la pasarela arranca;
- publicar las imágenes sin pasos manuales.

## 2. Visión general

```mermaid
flowchart LR
  A[Commit local] -->|hook pre-commit| B[Pull request]
  B --> T[validate-pr-title]
  B --> L[lint]
  L --> P[test]
  L --> W[transportistas]
  P --> C[build]
  C --> D[docker]
  C --> M[docker-microservicios]
  B --> R[Revisión de un compañero]
  T & W & D & M & R --> F[Fusión en main]
  F --> G[CI otra vez]
  F --> I[Release: imágenes en GHCR]
  F --> H[Pages: documentación]
```
En total se encuentran tres workflows en `.github/workflows/`:

| Workflow | Cuándo se ejecuta | Para qué |
|---|---|---|
| `ci.yml` | En cada pull request y en cada cambio en `main` | Comprobar el código, las pruebas y las imágenes |
| `release.yml` | En cada cambio en `main` y con etiquetas `vX.Y.Z` | Publicar una imagen por servicio en GHCR |
| `pages.yml` | En cada cambio en `main` | Publicar la documentación del código en GitHub Pages |

Todos ellos se han sacado de las diferentes sesiones de prácticas de la asignatura.

## 3. Paso a paso
### 3.1. Antes del commit
Antes del commit tenemos un hook `pre-commit`. Este hook se encarga de pasar Prettier y ESLint a los ficheros que se van a subir. Se activa solo con `npm ci`. Sirve para poder detectar pronto los fallos sencillos, pero se puede saltar, así que la CI los vuelve a comprobar.

### 3.2. Integración continua (`ci.yml`)

| Trabajo | Qué comprueba |
|---|---|
| `validate-pr-title` | El título del pull request sigue Conventional Commits. Fusionamos con *squash*, así que ese título es el mensaje que queda en `main` |
| `lint` | Tipos, formato, ESLint con la guía de Airbnb y que TypeDoc genera la documentación |
| `test` | Pruebas unitarias con cobertura, migraciones y pruebas de API |
| `transportistas` | Tipos, compilación y pruebas de la aplicación web, que tiene sus propias dependencias |
| `build` | Compilan todas las aplicaciones del monorepo |
| `docker` | La imagen de la pasarela se construye, llega a estado *healthy*, no se ejecuta como root y pasa la prueba de humo |
| `docker-microservicios` | La imagen de cada microservicio se construye y no se ejecuta como root |

Los trabajos van encadenados. Si falla `lint`, no se gastan minutos en las pruebas; si fallan las pruebas, no se construyen imágenes. Si se sube otro commit a la misma rama, se cancela la ejecución anterior.

Todo esto se ha hecho a partir de los diferentes boletines de la asignatura. Además, se han cogido las propiedades y configuración de la asignatura de Control de Calidad y Pruebas del Software, adaptando lo que dimos en las diferentes clases al lenguaje con el que se ha programado, en este caso TypeScript.

### 3.3. Entorno de pruebas
El trabajo `test` levanta tres bases de datos que se han utilizado a lo largo de la implementación del proyecto (PostgreSQL, KurrentDB y MongoDB) como servicios de GitHub Actions. Estas son bases vacías que desaparecen al terminar.

En local se usan los mismos servicios con el perfil `pruebas` de Docker Compose:

```bash
cp .test.env.example .test.env
docker compose --profile pruebas up -d
npm run test:e2e
```


Las direcciones están en variables de entorno y los puertos son distintos de los de desarrollo. Además, las pruebas de PostgreSQL y MongoDB se niegan a usar una base cuyo nombre no termine en `_test`. KurrentDB no tiene esa comprobación, pero en las pruebas guarda los datos en memoria. Kafka se sustituye por un bus falso en estas pruebas, por lo que no comprueban la comunicación con un broker real.

Antes de las pruebas de API se aplican todas las migraciones sobre una base vacía y se deshace la última. Así sabemos que se pueden aplicar desde cero y que la más reciente se puede revertir.

### 3.4. Pruebas de regresión

En cada pull request se ejecutan todas las pruebas unitarias y de API, no solo las del código cambiado. Se vuelven a ejecutar al fusionar en `main`. En local, antes de subir un cambio, se seleccionan solo las pruebas a las que puede afectar. La estrategia está en `docs/ccps/pruebas-regresion.md`.

### 3.5. Entrega

Al fusionar en `main`, `release.yml` construye y publica cinco imágenes en GitHub Container Registry, una por aplicación del backend: `ghcr.io/alexcarrionn/ciclohub/<servicio>`. Cada una lleva la etiqueta del commit y `latest`. Con una etiqueta de Git `vX.Y.Z` se publican también las de versión.

La etiqueta del commit permite saber qué código contiene cada imagen y volver a una anterior.

## 4. Protección de la rama main

En la rama `main` se siguió la misma estructura que se vio en clase. Nadie puede subir los cambios directamente a `main`. Además, para poder fusionar un pull request hace falta:

- que todas las comprobaciones de la CI estén en verde;
- que la rama esté al día con `main`;
- la aprobación de otra persona del equipo que sea *code owner*;
- que no queden conversaciones abiertas.

Si se sube un commit después de la aprobación, hay que volver a aprobar.

El cambio que se ha hecho con respecto a la que se vio en clase es la aportación de Codecov, que muestra la cobertura en cada pull request, pero es informativo y no bloquea la fusión. La rama también exige un historial lineal y no permite el push forzado ni borrarla.

## 5. Herramientas elegidas

| Necesidad | Herramienta | Por qué |
|---|---|---|
| Ejecutar el pipeline | GitHub Actions | El código ya está en GitHub y el resultado aparece en el pull request. No hay que mantener un servidor |
| Dependencias y scripts | npm | Es lo habitual en Node.js. `npm ci` instala las versiones exactas del fichero de bloqueo |
| Estilo y formato | ESLint y Prettier | ESLint con la guía de Airbnb lo pide el proyecto. Prettier evita discutir el formato en las revisiones |
| Pruebas | Jest y Supertest | Son las que usa NestJS y las que hemos visto en el máster |
| Cobertura | Codecov | Enseña en cada pull request la cobertura de las líneas nuevas |
| Contenedores | Docker, con una receta para todo el backend | El argumento `APP` elige el servicio, así que no hay cinco ficheros casi iguales |
| Registro de imágenes | GHCR | Usa los permisos de GitHub y no necesita otra cuenta ni otra contraseña |
| Documentación | TypeDoc y GitHub Pages | Se genera desde el código y se actualiza en cada fusión |
| Calidad | SonarQube en local | Lo pide Control de Calidad y Pruebas |

De lo visto en la asignatura, hay dos herramientas que no usamos en este pipeline:

- Maven, porque es para proyectos Java. Su papel lo hacen npm y la CLI de NestJS.
- Ansible, porque la integración continua no configura servidores. Se valora en el diseño del despliegue.

## 6. Problemas que hemos tenido

| Problema | Solución |
|---|---|
| Con la cobertura del 80 % obligatoria escribíamos pruebas solo para llegar al número | Codecov ahora informa y no bloquea (#23). Lo obligatorio es probar cada criterio de aceptación |
| La documentación fallaba en `main` después de fusionar, y la CI no lo avisaba. TypeDoc necesitaba un tipo que no estaba exportado | Se exportó el tipo, y el trabajo `lint` genera ahora la documentación en el pull request (#26) |
| El resumen con IA dejó de arrancar. Usaba `pull_request_target`, que GitHub bloquea por defecto en los repositorios públicos | Primero se pasó a `pull_request` (#26) y al final se quitó (#44)|
| El hook no funcionaba en algunos programas de Git en Windows | Llama directamente a Node en lugar de usar `npx` |

## 7. Resultados
Algunos de los resultados que se han podido obtener de las últimas 100 ejecuciones de GitHub Actions, consultados el día de realización de este documento, 29 de diciembre de 2026, son los siguientes.
De ellas, 45 son del workflow de integración continua:

| Resultado de la CI | En pull request | En `main` |
|---|---|---|
| Correctas | 24 | 11 |
| Fallidas | 4 | 0 |
| Canceladas por un commit posterior | 6 | 0 |

Los cuatro fallos se detectaron en el pull request y ninguno llegó a `main`. Una ejecución correcta tarda unos 7 minutos y medio de media, y la publicación de las imágenes, unos 2 minutos.

Si bien es verdad que durante la realización del trabajo hemos tenido fallos en `main`, sobre todo en lo referente a `pages`, se consiguió llegar al fondo del error y se consiguió arreglarlo.

## 8. Limitaciones y mejoras

- SonarQube no se ejecuta en la CI, porque necesitaría un servidor accesible desde GitHub. Se lanza a mano en local.
- Las pruebas de Cypress también son locales. Necesitan la aplicación y json-server en marcha.
- La aplicación de transportistas se comprueba en la CI, pero no tiene imagen Docker. Habrá que crearla si se despliega.
- `release.yml` no espera a que termine la CI de `main`. El riesgo es pequeño, porque la rama ya ha pasado las comprobaciones y tiene que estar al día para fusionarse, pero sería más seguro encadenarlos.

## 9. Dónde está cada cosa

- Workflows: `.github/workflows/`
- Hook de Git: `.githooks/pre-commit`
- Receta de las imágenes: `Dockerfile`
- Bases de datos de pruebas: perfil `pruebas` de `docker-compose.yml` y `.test.env.example`
- Prueba de humo: `scripts/comprobar-api.sh`
- Guía para el equipo: `.github/CONTRIBUTING.md`