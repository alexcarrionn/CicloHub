---
paths:
  - "**/*.spec.ts"
  - "**/*.e2e-spec.ts"
  - "test/**"
  - "apps/**/test/**"
  - "request/**"
  - "cypress/**"
  - "**/cypress/**"
  - "**/*.cy.ts"
  - "**/*.cy.js"
  - "cypress.config.*"
  - "**/.test.env*"
  - "pruebas/**"
  - "scripts/comprobar-api.sh"
  - "stryker.config.*"
---

# Pruebas

Fuentes: enunciado (sección 3.4, Control de Calidad y Pruebas del Software), temas 1 a 10 y prácticas de CCPS (**tema 8: pruebas de integración**, **tema 9: pruebas end-to-end**, **tema 10: pruebas metamórficas**; **sesiones 8 a 10: REST Client, Insomnia, Jest, Supertest y pruebas con base de datos**; **sesión 11: Cypress**), y `CONTRIBUTING.md`.

## Lo que pide CCPS (entregable del 11 de enero)

| Prueba | Herramienta | Dónde | Qué se exige |
|---|---|---|---|
| Plan de pruebas | — | `docs/ccps/plan-de-pruebas.md` | Estructura de la **plantilla de plan de pruebas ágil** de la asignatura |
| Unitarias | **Jest** | `**/*.spec.ts`, junto al código | **Caja blanca**: caminos básicos, condiciones y bucles, en al menos un módulo |
| Mutación | **Stryker** | `stryker.config.*` | Sobre las unitarias. Interpretar los mutantes vivos y **matar o marcar como equivalente** al menos uno |
| Backend (endpoints) | **ficheros `.rest`** y **Supertest** | `request/*.rest` y `test/` o `apps/*/test/` | Asertos sobre el comportamiento de los endpoints, con **base de datos de pruebas configurada por variables de entorno** |
| Frontend | **jest-dom** | junto a los componentes | Pruebas de la interfaz con el DOM simulado |
| e2e | **Cypress** | `cypress/e2e/` de la app de transportistas | **Al menos un caso de uso** completo de la aplicación (ver «Pruebas end-to-end») |
| Rendimiento | **JMeter** | `pruebas/rendimiento/*.jmx` | Plan completo (listeners, aserciones, controladores) con **límites de métricas, por ejemplo APDEX**, comprobados |
| Metamórficas | Jest | `**/*.metamorficas.spec.ts` | Plan de pruebas metamórficas a nivel unitario o de front, con una estrategia definida (ver «Pruebas metamórficas») |
| Regresión | — | `docs/ccps/` | Estrategia por **selección, minimización o priorización** y casos basados en ella |

Además: el informe final de CCPS, con formato de guion, interpreta los resultados, documenta los problemas y sus soluciones, y lleva referencias bibliográficas actuales. Ver `entregables-master.md`.

> En este proyecto, **«e2e» quiere decir Cypress**. Las pruebas de endpoints con Supertest son **«pruebas backend»**, aunque el script de Nest se llame `test:e2e`.

## Pruebas unitarias: diseño de casos

**Caja blanca** (lo que pide el enunciado). Indica la técnica en el `describe` o en un comentario:
- **Caminos básicos:** calcula la complejidad ciclomática del método y escribe un caso por cada camino independiente.
- **Condiciones:** cada condición simple de una decisión compuesta toma los valores verdadero y falso al menos una vez.
- **Bucles:** 0 iteraciones, 1, 2, una típica, y n-1, n y n+1 si hay un máximo. Por ejemplo, el límite diario de uso o las 10 estaciones del plan Básico.

**Caja negra**, como complemento en valores y reglas:
- Particiones de equivalencia válidas e inválidas.
- Valores límite: el límite, uno por debajo y uno por encima. Por ejemplo: 59, 60 y 61 minutos de uso con un límite diario de 1 hora; un alquiler que empieza el domingo a las 23:59 y otro el lunes a las 00:00 (hora de Madrid); 99, 100 y 101 bicicletas en el plan Básico; justo antes y justo después del fin del plazo de reserva.
- Tablas de decisión cuando se combinan condiciones (bici disponible × alquiler activo × límite diario × límite semanal).

## Estilo

- **AAA** (Arrange, Act, Assert), con las partes separadas por una línea en blanco. Una conducta por prueba.
- Nombres en español que describen la conducta: `it('impide alquilar si el usuario ya ha agotado su límite semanal', ...)`.
- Pruebas independientes: la preparación va en `beforeEach`, sin estado compartido ni dependencia del orden.
- Con `Either`, comprueba el lado (`isLeft()` o `isRight()`) **y** el tipo de error con `toBeInstanceOf`.
- Comprueba también los **eventos de dominio** emitidos.
- Para el tiempo (plazos de reserva, límites diarios y semanales, 2 horas extra), usa un **reloj inyectable** o `jest.useFakeTimers()`. Nunca dependas de la hora real.
- Nada de `it.only`, `describe.only` ni `skip` sin justificar.

## Dobles de prueba

- **Stub** (`mockResolvedValue` y `mockRejectedValue`) para controlar entradas indirectas; **spy** (`jest.spyOn`) para verificar llamadas a una implementación real; **mock** (`toHaveBeenCalledWith`) solo cuando lo que se prueba es la interacción.
- Usa dobles solo de lo que está fuera del sistema bajo prueba: repositorios, reloj, generador de códigos, `ClientProxy` de otros microservicios. **No hagas doble del dominio.**
- En Nest: `Test.createTestingModule({ providers: [{ provide: Puerto, useValue: doble }] })`.
- Limpia los dobles entre pruebas en `afterEach` con **`jest.resetAllMocks()`** (sesión 9): borra el historial **y** la implementación, para que cada caso configure la suya. `clearAllMocks()` solo borra el historial.
- Métodos asíncronos: `mockResolvedValue()` y `mockRejectedValue()`; síncronos: `mockReturnValue()` y `mockImplementation(() => { throw ... })`.

## Niveles de prueba en cada microservicio

| Nivel | Fichero | Qué comprueba | Dobles |
|---|---|---|---|
| Dominio | `*.spec.ts` | Reglas de agregados y valores (caja blanca y negra) | Ninguno (solo el reloj) |
| Servicio de aplicación | `*.spec.ts` | Casos de uso, `Either`, eventos publicados | Repositorio en memoria, `EventBusPort` y clientes HTTP de otros servicios |
| Controlador | `*.controller.spec.ts` | Que delega en el puerto del servicio con los argumentos correctos (`toHaveBeenCalledWith` y `toHaveBeenCalledTimes(1)`) y traduce el `Either` | Servicio con `jest.fn()` en `useValue` |
| API (integración) | `apps/<servicio>/test/*.e2e-spec.ts` | Endpoint completo con Supertest: rutas, `@Param`/`@Body`, validación, códigos HTTP, cabeceras y cuerpo | Solo lo externo al servicio |

Las pruebas del controlador **no** comprueban el código HTTP ni la serialización: eso lo cubren las de API (sesión 9, apartado 3.1). No dupliques el mismo caso en los dos niveles.

## Pruebas de API con Supertest (sesión 9)

- Módulo con `Test.createTestingModule({ imports: [ContextoModule] })`, `app = moduleFixture.createNestApplication()` y `await app.init()` en `beforeEach`; **`await app.close()` en `afterEach`**.
- `createNestApplication()` **no ejecuta `main.ts`**: aplica en la prueba lo mismo que se configure allí (`ValidationPipe` global, prefijos, filtros de excepciones). Mejor aún, saca esa configuración a una función `configurarApp(app)` que usen los dos.
- ``request(app.getHttpServer()).post(url).set('Authorization', `Bearer ${token}`).send(body).expect(HttpStatus.CREATED).expect('Content-Type', /json/)``. Usa `HttpStatus`, no números sueltos.
- Asertos sobre lo relevante, no sobre todo el cuerpo: `toMatchObject` para lo que se envió, y el id, la cabecera `Location` y los campos que decide el sistema.
- **Tras un POST, PATCH o DELETE, comprueba el estado**: con un GET posterior o consultando la base de datos de pruebas. Una respuesta 201 no garantiza que se haya guardado (tema 8, pruebas de datos).
- Entradas inválidas con **pruebas parametrizadas**: `it.each([...])('rechaza la entrada %j', async (dto) => { ... })`. Una función, un caso por dato.
- Cada caso es **independiente**: no supone que otro haya creado, cambiado o borrado datos. Lo que necesita lo prepara él (Arrange).
- Casos mínimos por endpoint: el feliz, 400 (validación), 401, 403 (rol, plan o límite de uso), 404 (incluido el recurso de **otro gestor**) y 409 (conflicto de estado).

## Integración con dependencias (tema 8)

- **Base de datos:** real y de pruebas, nunca la de producción ni un mock del ORM. Se configura como explica «Pruebas con base de datos (sesión 10)».
  En este repo: `postgres-pruebas` y `@app/persistencia/pruebas`, ver `persistencia.md`.
- **Otros microservicios y Kafka:** dobles del puerto (`EventBusPort`, cliente HTTP de `OcuparAnclaje`). Prueba el **flujo positivo y el negativo**: el otro servicio responde bien, devuelve error o no responde (por ejemplo, que se publique `LiberarAnclaje` como compensación).
- **Estrategia incremental** (nada de *big bang*). Por defecto *bottom-up*: primero el repositorio contra la base de datos real, después servicio y API encima.

## Pruebas con base de datos (sesión 10)

**Entornos separados por `NODE_ENV`:**
- Un fichero de variables por entorno: `.development.env` y `.test.env`, con **las mismas variables y distinto valor** (`DATABASE_URL`, `MONGODB_URI`, `KURRENTDB_URL`…). En el repo solo van los `*.example`, sin secretos.
- ``ConfigModule.forRoot({ envFilePath: `.${process.env.NODE_ENV}.env`, isGlobal: true })`` en el `AppModule` de cada servicio.
- Scripts con `cross-env`: `start:dev` con `NODE_ENV=development`, `test:e2e` con `NODE_ENV=test` y **`--runInBand`**, para que las suites no se pisen sobre la misma base de datos. `start:testing` (`NODE_ENV=test`) levanta el servicio contra la base de datos de pruebas para las pruebas end-to-end.
- Con los entornos separados, la prueba de API importa el **propio `AppModule`**, no un módulo montado a mano.

**Estructura de una prueba de API con base de datos:**
- `beforeAll`: crear la app una vez (`createNestApplication`, la misma configuración que `main.ts` e `init`) y obtener el acceso a los datos de prueba (el `DataSource` o el repositorio de TypeORM, o el modelo con `getModelToken`).
- **Comprobación de seguridad** al final del `beforeAll`: si el nombre de la base de datos no es el de pruebas, lanzar un error y no seguir. Antes de cada caso se borra todo, y un error de configuración no puede borrar los datos de desarrollo.
- `beforeEach`: **dejar la base de datos en un estado conocido**: vaciar las tablas o colecciones del caso e insertar los datos predefinidos (fichero de datos de prueba compartido junto a las pruebas). Guardar los ids generados para usarlos en los casos.
- `afterAll`: `await app.close()`, que también cierra la conexión.
- Los datos de prueba **se preparan en las pruebas**, no con scripts de inicialización de Docker: así el estado inicial es repetible, aislado por caso y se ve al leer la prueba. El *seed* de Docker es para la demo, no para las pruebas.

**Qué se comprueba:**
- La respuesta HTTP **y el efecto en la base de datos**: tras crear, el registro existe con los datos enviados; tras actualizar, cambian solo los campos enviados; tras borrar, ya no existe.
- **Las operaciones rechazadas no cambian nada**: crear con datos no válidos no inserta (`count` antes y después), actualizar con datos no válidos deja los valores originales.
- Los identificadores: **válido y existente** → 2xx; **válido e inexistente** → 404 (un UUID nuevo, nunca `'999'`); **con formato no válido** → 400, y sin llegar a consultar la base de datos.
- La respuesta mantiene **el contrato de la API** (DTO), aunque cambie cómo se guarda.

**Pruebas unitarias del servicio de aplicación:** el repositorio se sustituye por su implementación en memoria o por un doble con `jest.fn()` en `useValue`. Se comprueban también las llamadas al repositorio (`toHaveBeenCalledWith`) y que no se llama cuando la entrada no es válida.

## Pruebas end-to-end (tema 9 y sesión 11)

- **Qué son:** un flujo completo, de la interfaz a la base de datos, en un navegador real. Detectan lo que no se ve por partes: peticiones mal formadas, respuestas que el front no entiende, sesión, navegación y persistencia. Una misma prueba puede ser end-to-end y de aceptación.
- **Dónde:** en la **app de transportistas**, que es el único front de este cuatrimestre. Solo para los **flujos críticos** o laboriosos de probar a mano: iniciar sesión, inscribirse en una estación y trasladar una bici. Lo pequeño se prueba en niveles inferiores.
- **Herramienta:** **Cypress** (`npm install cypress -D`), con los ficheros `cypress/e2e/*.cy.ts` y `cypress/support/commands.ts`.
- **Entorno:** el front, la API de CicloHub y json-server levantados **en modo de pruebas** (`NODE_ENV=test`), con bases de datos de pruebas.
- **Estado inicial conocido en cada caso:**
  - un endpoint `POST /api/testing/reset` que vacía los datos;
  - el módulo que lo expone **solo se importa si `NODE_ENV === 'test'`**: `...(process.env.NODE_ENV === 'test' ? [TestingModule] : [])`. Nunca está en desarrollo ni en producción;
  - `beforeEach(() => { cy.request('POST', '<api>/testing/reset'); cy.visit('/'); })`;
  - y en json-server, restaurar su `db.json` de pruebas.
- **Buenas prácticas:**
  - `baseUrl` en `cypress.config.ts` y `cy.visit('/')`;
  - **comandos propios** (`Cypress.Commands.add`) para preparar datos o iniciar sesión **por la API** cuando eso no es lo que se prueba;
  - **alias** (`.as('x')` y `cy.get('@x')`) en vez de guardar elementos en variables;
  - **selectores estables** (`data-cy="..."`), no clases de estilos ni textos que cambian con el idioma;
  - **nunca esperas fijas** (`cy.wait(2000)`), porque Cypress reintenta las consultas y los asertos;
  - un flujo completo por caso, con varios asertos;
  - comprobar la persistencia recargando la página (`cy.reload()`).
- **Pruebas inestables (flaky):** si una prueba falla a veces, se busca la causa (asincronía, dependencia entre casos, datos variables o selectores frágiles). Reintentarla no es la solución.
- **ESLint:** `eslint-plugin-cypress` con su configuración recomendada para `cypress/**`. Es una dependencia nueva: avisa antes.
- **CI:** `cypress run --browser chrome` en modo *headless*, con `video: true` para revisar los fallos.

## Pruebas metamórficas (tema 10)

Sirven cuando es difícil saber la salida exacta esperada (el **problema del oráculo**). En lugar de comprobar una salida, se ejecuta el sistema **dos o más veces** con entradas relacionadas y se comprueba una **relación metamórfica** entre las salidas.

**Proceso:**
1. **Identificar las relaciones metamórficas** a partir del dominio. Dos enfoques:
   - **por las entradas:** ¿cómo debería cambiar la salida si añado, quito, reordeno o sustituyo algo?
   - **por los resultados:** ¿qué cambio en la entrada debería dar una salida igual, equivalente, subconjunto, disjunta o proporcional?
2. **Casos de origen**, con cualquier técnica o reutilizando pruebas que ya existan.
3. **Casos de seguimiento**: transformar los de origen según la relación.
4. **Implementar**: el sistema bajo prueba se llama dos veces y el aserto relaciona las dos salidas.
5. **Verificar**: si la relación no se cumple, hay un defecto.

**Relaciones que encajan en CicloHub** (proponlas; el plan lo decide quien lleve CCPS):
- **Estaciones cercanas:** filtrar por «con bicis libres» devuelve un **subconjunto** de la búsqueda sin filtro. Cambiar el orden de la consulta devuelve **las mismas estaciones** (equivalencia).
- **Multi-tenant:** añadir datos de **otro gestor** no cambia ningún resultado del primero (igualdad).
- **Límites de uso:** el uso semanal no depende del orden en que se registran los alquileres (permutación). Partir un alquiler de 60 minutos en dos de 30 en el mismo día da el mismo uso diario.
- **Event Sourcing de incidencias:** reconstruir la proyección reproduciendo los eventos da el mismo modelo de lectura (igualdad). Recibir dos veces el mismo evento deja la proyección igual (idempotencia).
- **Informe PDF del transportista:** añadir un traslado aumenta en uno el total del informe (proporcionalidad).

El potencial aumenta si se **generan las entradas automáticamente** (datos aleatorios con semilla fija, para poder repetir un fallo): de una sola relación salen muchos casos. Las pruebas metamórficas van en ficheros `*.metamorficas.spec.ts` y el `describe` dice qué relación prueban.

## Pruebas de datos (tema 8)

Además del CRUD, en PostgreSQL y MongoDB:
- Restricciones del esquema: claves, `UNIQUE`, `NOT NULL`, `CHECK`, longitudes. Que una violación se traduzca en un error claro y no en un 500.
- **Transacciones:** que un fallo a mitad hace *rollback* y no deja datos a medias.
- **Concurrencia:** dos alquileres simultáneos de la misma bici, o dos devoluciones al mismo anclaje: solo uno gana (índices únicos parciales y `UPDATE` condicional de `persistencia.md`).
- Valores límite y caracteres especiales (un nombre con apóstrofe).

## Pruebas de contrato

- Útiles entre microservicios: comprueban que productor y consumidor respetan el mismo contrato sin desplegar los dos. **Pact no se ve en prácticas**: no lo añadas sin preguntar.
- Mientras tanto, el contrato son los tipos de `libs/contratos`. Si cambias un *payload*, cambia su versión y avisa del servicio consumidor afectado.

## Pruebas manuales de endpoints (sesión 8)

- **REST Client:** `request/<contexto>.rest`, varias peticiones por fichero separadas con `###`, la URL base como variable (`@baseUrl = http://localhost:3000/api/v1`) y un comentario con el resultado esperado de cada una. El `Content-Type` va en la línea siguiente a la petición y hay una línea en blanco antes del cuerpo.
- **Insomnia** (opcional): se importa la especificación OpenAPI (`/api-yaml` de cada servicio) para generar la colección. Los cambios hechos en Insomnia **no vuelven al código**: si se mejora la especificación, se hace con los decoradores de `@nestjs/swagger`.
- La especificación OpenAPI **documenta pero no valida**: un `@ApiPropertyOptional({ default: false })` no pone el valor por defecto. Las pruebas comprueban que el comportamiento cumple lo documentado.

## Análisis estático de las pruebas

La sesión 8 añade **`eslint-plugin-jest`** con `jest.configs['flat/recommended']` para `**/*.{test,spec}.{js,ts}` y `**/*.e2e-spec.ts`: detecta pruebas sin aserciones y `skip` olvidados. Todavía no está en `eslint.config.mjs`; si una tarea lo necesita, propón añadirlo (es una dependencia nueva).

## Mutación (Stryker)

- Se aplica a la lógica de dominio que tiene pruebas de caja blanca.
- Si un mutante sobrevive, analiza por qué: si es **equivalente**, márcalo con `// Stryker disable next-line <Mutador>: <motivo>`; si es por **falta de calidad de los casos**, añade el caso que lo mata. Documenta el análisis para el informe.

## Umbrales

- **Cobertura:** objetivo orientativo del 70-80 % en el proyecto y del 80 % en el código nuevo. En `codecov.yaml` los dos estados son informativos: Codecov da el porcentaje en cada PR, pero no bloquea la fusión. Lo obligatorio son las pruebas de cada criterio de aceptación y los tipos de prueba de la tabla de arriba, no llegar a un porcentaje. No escribas pruebas solo para subir la cobertura; si el código nuevo queda muy por debajo, revisa si falta probar algo importante. La cobertura de **ramas** importa más que la de líneas.
- **Mutación:** puntuación de 0,8 o más en el módulo que se analice.
- **Rendimiento:** los límites (APDEX, tiempos de respuesta) se fijan en el plan de pruebas de rendimiento y se comprueban con aserciones de JMeter.
