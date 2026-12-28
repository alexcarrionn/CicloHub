# Guía de Contribución

¡Gracias por querer colaborar en CicloHub! Este repositorio contiene el trabajo común del Máster de Ingeniería del Software de la Universidad de Murcia (grupo 3): una API en **TypeScript** sobre **NestJS**.

---

## 1. Requisitos del entorno

| Herramienta | Versión requerida | Comprobación |
|-------------|-------------------|--------------|
| **Git**     | Versión reciente  | `git --version` |
| **Node.js** | **22 LTS**        | `node -v` |
| **npm**     | 10+               | `npm -v` |
| **Docker**  | Cualquiera reciente (opcional) | `docker compose version` |

> Si usas `nvm`, basta con `nvm use` en la raíz del repositorio: el fichero `.nvmrc` fija la versión.

Instalación de dependencias y primer arranque:

```bash
npm ci                          # instala exactamente lo que fija package-lock.json
npm run start:dev               # arranca la pasarela (gateway) con recarga automática
npm run start:dev -- prestamos  # arranca otra app del monorepo
```

`usuarios` firma los tokens con `JWT_SECRET`, y la pasarela y `estaciones-bici` los comprueban con el mismo valor: ninguno de los tres arranca sin él. Copia `.development.env.example` a `.development.env` y pon un valor de al menos 32 bytes; el propio fichero explica cómo generarlo. Para `docker compose`, pon la misma variable en un fichero `.env`. Ninguno de los dos se sube al repo.

`usuarios`, `estaciones-bici` y `prestamos` se conectan a su base de datos PostgreSQL con `DATABASE_URL` y **no arrancan sin ella**. Los scripts `migration:*` también la necesitan. Con `docker compose` ya se la pasa el `docker-compose.yml`. Para `npm run start:dev` y las migraciones, levanta solo PostgreSQL y exporta la URL del servicio en la terminal, con la contraseña que pusiste en `.env`:

```bash
docker compose up -d postgres
export DATABASE_URL=postgres://usuarios:<POSTGRES_USUARIOS_PASSWORD>@localhost:5432/usuarios
npm run start:dev -- usuarios
npm run migration:run:usuarios
```

Cada servicio tiene su propia base y su propio usuario: `usuarios`, `estaciones_bici` y `prestamos` (con guion bajo), con las contraseñas `POSTGRES_<SERVICIO>_PASSWORD` del `.env`. Si arrancas varios a la vez, exporta en cada terminal la URL de su servicio. En PowerShell se escribe `$env:DATABASE_URL = "postgres://..."`.

Cada app escucha HTTP en su propio puerto: la pasarela en `http://localhost:3000` y los microservicios en 3001 (usuarios), 3002 (estaciones-bici), 3003 (prestamos) y 3004 (incidencias), así que puedes arrancar varias a la vez en terminales distintas. Comprueba que responde:

```bash
curl http://localhost:3000/salud
# {"servicio":"gateway","estado":"ok"}
```

También puedes levantarlo todo en contenedores (la pasarela y los cuatro microservicios), que es como se ejecuta en producción:

```bash
docker compose up --build
curl http://localhost:3000/salud/servicios   # la pasarela llama a GET /salud de cada servicio
```

Para arrancar con **datos de ejemplo** ficticios en las bases de datos, pon `DATOS_EJEMPLO_CONTRASENA` en el `.env` y usa el perfil `ejemplo`. Las cuentas y las consultas de ejemplo están en `docs/ad/indices.md`:

```bash
docker compose --profile ejemplo up --build
```

Si una migración cambia una tabla que tiene datos de ejemplo, actualiza también `db/<servicio>/datos-ejemplo.sql`.

Cada app publica su documentación OpenAPI: Swagger UI en `/api` y la especificación en `/api-json` (por ejemplo, `http://localhost:3003/api` para préstamos).

---

## 2. Configuración inicial del repositorio

Los hooks de Git versionados garantizan que ningún commit entre sin formatear y sin pasar el linter. **Se activan solos al ejecutar `npm ci`** (o `npm install`): el script `prepare` de `package.json` apunta `core.hooksPath` a `.githooks`.

```bash
npm ci

# Solo en Linux/macOS, si el commit avisa de que el hook no es ejecutable
chmod +x .githooks/pre-commit
```

> Los hooks viven normalmente en `.git/hooks/`, que **no se versiona**. Por eso los guardamos en `.githooks/` y apuntamos `core.hooksPath` ahí. El script `prepare` solo lo hace si existe la carpeta `.git`, de modo que no afecta a la construcción de la imagen Docker.

### ¿Qué hace el hook `pre-commit`?

Ejecuta **Prettier** y **ESLint** con autocorrección sobre los ficheros en *staging* y los vuelve a indexar. Si queda algún error de lint que no se puede corregir solo, el commit se cancela.

Puedes lanzar lo mismo a mano en cualquier momento:

```bash
npm run format      # prettier --write
npm run lint        # eslint
npm run lint:fix    # eslint --fix
```

El hook local **no sustituye a la CI**: siempre se puede saltar con `git commit --no-verify`, y por eso el pipeline vuelve a comprobarlo.

---

## 3. Uso de Inteligencia Artificial (IA)

El uso de herramientas de asistencia basada en IA (ChatGPT, GitHub Copilot, Gemini, Claude, etc.) está permitido como apoyo al desarrollo, pero **su uso debe ser transparente y responsable**:

1. **Declaración obligatoria.** Si has utilizado IA para generar código, diseñar tests, redactar documentación o resolver incidencias, **debes declararlo en la descripción del Pull Request**, indicando la herramienta y el alcance de su intervención.
2. **Responsabilidad humana.** Quien envía el PR es responsable al 100 % del código aportado. Debes comprender cada línea generada, verificar que no introduce vulnerabilidades, malas prácticas ni dependencias innecesarias, y asegurar que cumple los estándares del proyecto.
3. **Validación estricta.** El código asistido por IA pasa exactamente las mismas pruebas y revisiones que el escrito a mano.

---

## 4. Flujo de trabajo con Git y GitHub

### 4.1. Reportar problemas o sugerencias (Issues)

Antes de empezar cualquier tarea de cierto alcance, abre o busca una Issue. Al crear una nueva, usa las plantillas disponibles en `.github/ISSUE_TEMPLATE/`:

* **Informe de bug** — para fallos de funcionamiento o regresiones.
* **Petición de funcionalidad** — para nuevas características o mejoras.
* **Tarea técnica** — refactorizaciones, dependencias, CI/CD o Docker.
* **Documentación** — errores o huecos en la documentación.

### 4.2. Ramas de trabajo

Crea una rama descriptiva a partir de `main`, con el formato `<tipo>/<número-issue>-<slug>`:

* `feat/123-alta-usuarios` — nueva funcionalidad.
* `fix/124-error-validacion` — corrección de un bug.
* `refactor/125-modulo-usuarios` — refactorización.
* `docs/126-guia-despliegue` — documentación.

Usa el número del issue que tienes asignado; el *slug* debe ser corto y descriptivo.

### 4.3. Convención de commits

Seguimos [Conventional Commits](https://www.conventionalcommits.org/):

```
tipo(ámbito): descripción clara en imperativo
```

* **Tipos permitidos:** `feat`, `fix`, `docs`, `test`, `refactor`, `build`, `chore`, `ci`.
* **Ejemplos:**
  * `feat(usuarios): añade el alta de usuarios`
  * `fix(api): devuelve 400 cuando falta un campo obligatorio`
  * `test(usuarios): cubre el alta con correo duplicado`
  * `ci(release): publica la imagen en GHCR con etiquetas SemVer`

Los commits deben estar **firmados con el nombre de quien los realiza**. No se aceptan commits cuyo autor sea una herramienta de IA.

---

## 5. Estándares de desarrollo y pruebas

### 5.1. Arquitectura

El repositorio es un **monorepo de NestJS**: cada microservicio es una app en `apps/<app>/` (`gateway`, `usuarios`, `estaciones-bici`, `prestamos`, `incidencias`) y el código compartido va en librerías en `libs/` (`@app/shared` con los patrones DDD y `@app/contratos` con los mensajes y eventos). Dentro de cada app el código se organiza en **módulos**, y cada módulo agrupa sus controladores, servicios y tests unitarios. Una app nunca importa código de otra: solo de las librerías.

* **Los controladores solo hablan HTTP**: reciben la petición, delegan en un servicio y devuelven la respuesta.
* **La lógica de negocio vive en los servicios** (`*.service.ts`), sin dependencias de HTTP.
* Genera las piezas nuevas con la CLI de Nest (`npx nest generate module|controller|service <nombre> --project <app>`) para mantener la estructura y los nombres homogéneos.

### 5.2. Pruebas

Toda contribución de código llega con tests. Sin excepciones.

| Tipo | Dónde | Qué comprueba |
|---|---|---|
| **Unitarios** | `apps/**/*.spec.ts` y `libs/**/*.spec.ts`, junto al código que prueban | Servicios y controladores, de forma aislada. |
| **e2e** | `apps/<app>/test/*.e2e-spec.ts` | Que los endpoints responden lo esperado, con Supertest. |

```bash
npm test                # tests unitarios
npm run test:e2e        # tests e2e
npm run test:watch      # modo interactivo mientras desarrollas
npm run test:coverage   # informe de cobertura
```

Ejecútalos **antes** de abrir el PR. La CI los volverá a ejecutar, pero descubrirlo en local es más rápido.

Las pruebas de API de `usuarios`, `estaciones-bici` y `prestamos` se conectan a una **base de datos de pruebas** (`<servicio>_test`), aparte de la de desarrollo, y las de `incidencias` a un KurrentDB y un MongoDB (`incidencias_test`) de pruebas. La primera vez copia el fichero de entorno, y antes de ejecutarlas levanta las bases de pruebas:

```bash
cp .test.env.example .test.env
docker compose --profile pruebas up -d   # PostgreSQL en 5433, KurrentDB en 2114 y MongoDB en 27018
npm run test:e2e
```

Guarda los datos en memoria, así que se puede parar y arrancar cuando quieras. Cada prueba prepara sus datos y vacía sus tablas con `vaciarTablas()` de `@app/persistencia/pruebas`, que se niega a tocar una base que no termine en `_test`. La CI hace lo mismo con su propio PostgreSQL, y además aplica y revierte las migraciones de cada servicio.

Si añades un endpoint, añade también su comprobación en `scripts/comprobar-api.sh`: es la prueba de humo que la CI lanza contra la imagen Docker.

### 5.3. Análisis de calidad con SonarQube

SonarQube se ejecuta **solo en local**: la CI no lo lanza y no bloquea ningún PR. Analiza `apps/` y `libs/`, incluida la aplicación de transportistas, con la configuración de `sonar-project.properties`.

La primera vez, levántalo y entra en <http://localhost:9000> con `admin` / `admin`. Te pedirá cambiar la contraseña. Después crea un token en _My Account > Security_.

```bash
docker compose --profile calidad up -d sonarqube
```

SonarQube no ejecuta las pruebas, solo importa su cobertura. Por eso, antes de cada análisis hay que generar los dos informes:

```bash
npm run test:coverage
npm --prefix apps/transportistas ci   # solo si no tienes sus dependencias
npm --prefix apps/transportistas run test:coverage

export SONAR_TOKEN=tu-token           # en PowerShell: $env:SONAR_TOKEN = 'tu-token'
npx @sonar/scan
```

Tarda unos minutos. El resultado queda en <http://localhost:9000/dashboard?id=ciclohub>.

- **El token no se sube al repositorio** ni se escribe en `sonar-project.properties`.
- Un aviso no se corrige solo para bajar el contador. Si es un falso positivo o se decide aceptarlo, márcalo en SonarQube con un comentario que explique el motivo. Esas decisiones se guardan en tu SonarQube, no en el repositorio.
- Para pararlo sin perder los datos: `docker compose --profile calidad stop sonarqube`.

---

## 6. Envío y revisión de Pull Requests

### 6.1. Qué incluir

Completa todos los campos de la plantilla (`.github/PULL_REQUEST_TEMPLATE.md`):

* **Enlace a la Issue** correspondiente (`Closes #123`).
* **Resumen del cambio.**
* **Cómo lo has probado**: tests nuevos o actualizados, y comprobación manual con `curl`.
* **Declaración de uso de IA**, si la ha habido.
* **Notas para quien revise**: decisiones discutibles, alternativas descartadas, dudas.

### 6.2. Revisión

GitHub solicitará automáticamente la revisión de los propietarios definidos en `.github/CODEOWNERS`.

Si te piden cambios, súbelos como commits nuevos **a la misma rama**: el PR se actualiza solo y la CI se vuelve a ejecutar. No cierres el PR para abrir otro.

### 6.3. Criterios de aceptación

Un PR se fusiona cuando se cumple **todo** esto:

| Criterio | Cómo se comprueba |
|---|---|
| El pipeline de CI está en verde | Checks `lint`, `test`, `build` y `docker` |
| El código cumple el estilo | `npm run lint` y `npm run format:check` |
| La batería de tests pasa | `npm test` y `npm run test:e2e` |
| Hay tests que cubren el cambio | Revisión manual |
| Al menos una aprobación de un *code owner* | Revisión en GitHub |
| No quedan conversaciones sin resolver | Revisión en GitHub |
| La rama está actualizada respecto a `main` | GitHub lo exige antes de fusionar |

### 6.4. Política de fusión

* **Todo entra en `main` por Pull Request**, sin push directo.
* **Estrategia: _Squash and merge_.** Todo el PR entra en `main` como **un único commit**, cuyo mensaje debe seguir Conventional Commits. Mantiene el historial de `main` legible y evita que se cuelen commits intermedios del tipo "arreglo" o "ahora sí".
* **La rama se borra tras la fusión.**
* Si `main` ha avanzado y tu rama se queda atrás, actualízala con **rebase** y sube con `git push --force-with-lease`:

  ```bash
  git fetch origin
  git rebase origin/main
  # resolver conflictos si los hay
  git push --force-with-lease
  ```

  Usa `--force-with-lease` y no `--force`: aborta el push si alguien ha subido algo a tu rama mientras tanto, en lugar de pisarlo.

---

## 7. Dónde preguntar

Comenta en el issue correspondiente, o abre uno nuevo si no existe.

Gracias por contribuir.
