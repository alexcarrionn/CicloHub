---
paths:
  - "apps/**/infraestructura/**/*.ts"
  - "apps/**/*.entity.ts"
  - "apps/**/*.schema.ts"
  - "apps/**/app.module.ts"
  - "docker-compose.yml"
  - "docs/ad/**"
---

# Persistencia

Fuentes: DFS (repositorios, NestJS con MongoDB), Arquitectura de Datos (Práctica 4 con Mongoose, **tema 6: persistencia políglota**, **tema 7: replicación, particionamiento y transacciones**, **Práctica 7: replica set de MongoDB**).

## Bases de datos de cada microservicio (decidido)

| Servicio | Base de datos | Por qué (resumen para la memoria de AD) |
|---|---|---|
| usuarios | PostgreSQL + TypeORM | Datos con relaciones fijas (admin, gestor, plan, código, usuario). Unicidad del email y del código. |
| estaciones-bici | PostgreSQL + TypeORM | Invariantes de capacidad y anclajes que necesitan transacción y bloqueo de fila. |
| prestamos | PostgreSQL + TypeORM | ACID para no alquilar dos veces la misma bici. Consultas por rangos de fecha para los límites. |
| incidencias | **KurrentDB** (almacén de eventos) + **MongoDB** con Mongoose (modelo de lectura) | Event Sourcing y CQRS de la práctica 8 de AD: el historial de cada incidencia es la fuente de verdad y la lista del gestor es una proyección (ver `microservicios-eventos.md`). |
| (caché) | Redis | Solo caché *cache-aside* de la pasarela, para el listado de estaciones (ver abajo). |

Cambiar de base de datos o añadir otra es una decisión del equipo: pregunta antes.

## Reglas generales (cualquier base de datos)

- El **modelo de persistencia y el de dominio son clases distintas**, y un mapper con métodos estáticos `aDominio()` y `aPersistencia()` convierte entre ellos. Al reconstruir se reutiliza el `id` y no se generan eventos.
- El repositorio implementa el puerto del dominio y devuelve agregados, nunca filas ni documentos.
- **Multi-tenant:** toda consulta, actualización o borrado de datos de un gestor filtra por `gestorId`, y hay un índice que empieza por ese campo.
- Las operaciones que tocan varios registros y tienen que ser consistentes van en una **transacción** local. Entre microservicios no hay transacciones: la consistencia es **eventual**, con eventos y compensaciones.
- La conexión sale de variables de entorno (`DATABASE_URL`, `MONGODB_URI`, `REDIS_URL`). **Nunca en el código.** Las pruebas usan otra base de datos.
- No se construyen filtros ni SQL con datos de la petición sin validar (inyección SQL o NoSQL).

## PostgreSQL con TypeORM

- La entidad de TypeORM (`@Entity`) vive en `infraestructura/` como `<Entidad>Entity` en `<entidad>.entity.ts`. El agregado no lleva decoradores.
- Id `uuid` generado en el dominio, no por la base de datos.
- Esquema con **migraciones**, no con `synchronize: true` fuera de las pruebas. Es una iniciativa del equipo aprobada por la profesora (no sale del material de clase); fuente: documentación oficial de TypeORM y de `@nestjs/typeorm`. Ver «Migraciones» más abajo.
- **Concurrencia en préstamos y anclajes** (el caso típico de la entrevista):
  - Índices únicos parciales: `UNIQUE (bici_id) WHERE fin IS NULL` y `UNIQUE (usuario_id) WHERE fin IS NULL`. Así la base de datos impide dos alquileres activos de la misma bici o del mismo usuario.
  - `SELECT ... FOR UPDATE` sobre la bici dentro de la transacción del alquiler.
  - Ocupar un anclaje con un `UPDATE` condicional atómico (`... WHERE estado = 'OPERATIVO' AND bici_id IS NULL`) y comprobar las filas afectadas.
- Nivel de aislamiento por defecto `READ COMMITTED`. Si una operación necesita una foto estable de varias lecturas, `REPEATABLE READ` (en PostgreSQL es aislamiento por instantánea con MVCC). Documenta en el código por qué se sube.
- La tabla `alquiler` se puede **particionar por rango** de `fecha_inicio` (una partición por mes) para la memoria de AD. Es una propuesta: no la apliques sin confirmación.

## Migraciones (usuarios, estaciones-bici y prestamos)

- Lo común está en **`libs/persistencia`** (`@app/persistencia`): `PersistenciaModule.forRoot(MIGRACIONES)` conecta el servicio con su PostgreSQL usando `DATABASE_URL`, sin `synchronize`; `dataSourceCli()` es la conexión de la CLI, y `migracionesDeCarpeta()` sirve para la prueba de guarda.
- Cada servicio tiene `src/persistencia/`: `migraciones/` (las migraciones, su lista `MIGRACIONES` y la prueba de guarda) y `data-source.ts` (solo para la CLI). El `AppModule` importa `PersistenciaModule.forRoot(MIGRACIONES)`.
- Las pruebas e2e que montan el `AppModule` entero pero aún no usan la base de datos (p. ej. el inicio de sesión con el repositorio en memoria) sustituyen la conexión con `.overrideModule(PERSISTENCIA_<SERVICIO>).useModule(...)`. Por eso el módulo exporta la constante `PERSISTENCIA_<SERVICIO>` en vez de llamar a `forRoot` dentro de `imports`: `overrideModule` solo reconoce un módulo dinámico por su referencia.
- **Cada historia que crea o cambia tablas añade su migración** en el mismo PR. Se genera a partir de las entidades, con la base de datos levantada y `DATABASE_URL` apuntando a ella:
  ```bash
  npm run migration:generate:usuarios -- apps/usuarios/src/persistencia/migraciones/CrearGestor
  npm run migration:run:usuarios      # aplica las pendientes
  npm run migration:revert:usuarios   # deshace la última
  ```
- **La migración nueva se importa y se añade al final de `MIGRACIONES`** (`migraciones/index.ts`). Las apps se compilan con webpack en un único `main.js` y dentro del contenedor no hay carpeta que buscar: con un patrón de ficheros no se aplicaría ninguna y no daría error. La prueba `migraciones/migraciones.spec.ts` falla si hay un fichero de migración que no está en la lista.
- Al arrancar, la app aplica las migraciones pendientes (`migrationsRun: true`). Se hace así porque cada servicio tiene una sola instancia. TypeORM no bloquea la tabla de migraciones, así que si un servicio llega a tener varias réplicas hay que sacarlas a un paso aparte del despliegue, antes de arrancar la app. Las entidades las registra cada contexto con `TypeOrmModule.forFeature` (`autoLoadEntities`).
- Revisa siempre el SQL generado antes de subirlo. Una migración ya fusionada en `main` no se edita: se corrige con otra nueva.

## MongoDB con Mongoose

- El esquema (`@Schema`, `@Prop`) vive en `infraestructura/` como `<Entidad>Entity`. `_id` es **string** con el UUID del agregado.
- Tipos complejos declarados (`@Prop({ type: Object })`) o con subesquemas.
- El modelo se inyecta con `@InjectModel(XxxEntity.name)` y se registra con `MongooseModule.forFeature([...])`. Las consultas terminan en `.exec()`.
- **Replica set** (Práctica 7): en `docker-compose.yml`, tres nodos `mongod --replSet rs0 --bind_ip_all` y un servicio que ejecuta `rs.initiate({ _id: 'rs0', members: [...] })`. La URI lleva `?replicaSet=rs0`.
- Escrituras importantes con `writeConcern: { w: 'majority', j: true, wtimeout: 5000 }`.
- **Transacciones** de Mongoose solo con replica set: `connection.startSession()`, `session.startTransaction()`, `commitTransaction()` o `abortTransaction()` y siempre `endSession()` en un `finally`.

## KurrentDB (incidencias)

- Cliente `@kurrent/kurrentdb-client`. Cadena de conexión en `KURRENTDB_URL` (en local `kurrentdb://localhost:2113?tls=false`).
- Un stream por agregado: `incidencia-{id}`. Eventos con `jsonEvent({ type, data })`, con `gestorId` dentro de `data`.
- Escritura con `appendToStream(stream, eventos, { streamState })`: `NO_STREAM` si es nuevo o la revisión con la que se rehidrató. `WrongExpectedVersionError` = conflicto (409).
- Lectura con `readStream(stream, { direction: 'forwards', fromRevision: 'start' })`. Un stream que no existe (`stream-not-found`) es un 404, no un error interno.
- El dominio no importa el cliente: el repositorio de eventos implementa el puerto del dominio.

## Outbox

En PostgreSQL, una tabla `outbox` (id del evento, topic, clave, tipo, payload, fecha y fecha de envío) que se escribe **en la misma transacción** que el cambio de negocio. Un relay lee los pendientes en orden, publica en Kafka y los marca como publicados solo tras el ACK. No sustituye a la idempotencia de consumidores ni a la DLQ de mensajes consumidos.

### Implementación vigente en CicloHub (E3-140 y E3-85)

- El alcance implementado es **`estaciones-bici`** (E3-140): alta de bicicletas (`BicicletaDadaDeAlta`), baja (`BicicletaDadaDeBaja`, E3-111) y cambios de estado (`EstadoBicicletaCambiado`) al recoger, entregar, alquilar, reparar o dar de baja; y **`usuarios`** (E3-85): `GestorAutorizado` al autorizar una solicitud de alta, con clave `gestorId`. No se presupone que préstamos o incidencias estén cubiertos por este Outbox.
- Cada servicio tiene su propia tabla `outbox` en su base (`estaciones_bici` y `usuarios`), con su migración en `apps/<servicio>/src/persistencia/migraciones/`. La entidad `MensajeOutboxEntity` es común (`libs/persistencia`), y la CLI de migraciones de cada servicio la recibe en su `data-source.ts`. Guarda `id_evento`, `tipo`, `topic`, `clave` (id del agregado: la bicicleta o el gestor), `secuencia`, el sobre de integración completo en `payload`, `creado_en`, `publicado_en`, `intentos` y `ultimo_error`.
- El agregado se guarda y el evento se inserta usando el mismo `EntityManager` de TypeORM. Los eventos se traducen a los contratos de `libs/contratos` y el `idEvento` del sobre se conserva al publicar/reintentar.
- `secuencia` es creciente por `clave`, se asigna dentro de la transacción y tiene una restricción única `(clave, secuencia)`. Las operaciones de recogida/entrega conservan el bloqueo de la fila de la bicicleta hasta confirmar la transacción; el relay lee por `clave, secuencia` para preservar el orden por agregado.
- Lo común está en `libs/persistencia/src/outbox/`: el relay `PublicadorOutbox`, `crearMensajeOutbox()` (la fila a partir del sobre de integración) y `guardarEnOutbox()` (numera la secuencia por clave y guarda con la tabla de la transacción). Cada servicio solo pone su mapeador de eventos de dominio a contratos y su registro del Outbox dentro de su transacción.
- El relay es un proceso Nest separado del servidor HTTP: la imagen del servicio ejecutada con `OUTBOX_RELAY=true`, servicios `estaciones-bici-outbox` y `usuarios-outbox` en Compose. Consulta lotes de hasta 100 mensajes cada segundo; ante fallos incrementa `intentos`, persiste `ultimo_error`, conserva el mensaje pendiente y aplica backoff exponencial con tope de 30 segundos. Al reiniciar vuelve a consultar PostgreSQL, sin repetir la operación de negocio.
- El relay aplaza la conexión del productor Kafka hasta publicar. Así puede arrancar si Kafka está caído; los demás módulos conservan la conexión temprana predeterminada de `KafkaModule`.
- La entrega es **al menos una vez**: si Kafka confirma y el proceso cae antes de actualizar `publicado_en`, el mensaje puede duplicarse con el mismo `idEvento`. Cada consumidor futuro debe deduplicar ese id en su propio contexto. No se envían los fallos de publicación a la DLQ de consumidores.
- El healthcheck HTTP heredado está desactivado para el proceso worker porque no escucha HTTP. Aún no hay métricas/alertas de backlog; acordar su umbral y mecanismo antes de añadir monitorización.
- Para aplicar Outbox a otro microservicio, confirmar alcance y adaptar su propia transacción, base, contratos y relay. Incidencias usa KurrentDB y requiere una decisión específica; no reutilizar automáticamente la tabla PostgreSQL.

## Redis: caché *cache-aside*

- Vive en la **pasarela** (`apps/gateway/src/cache/`), no en los microservicios: si el dato está, se responde sin llamarlos.
- Solo guarda la respuesta 200 de `GET /estaciones`. Clave con el gestor del token siempre: `gateway:gestor:{gestorId}:estaciones`.
- Lo que cambia con cada alquiler va en `GET /estaciones/disponibilidad`, que no se guarda.
- Antes de responder desde la caché se comprueba el rol (GESTOR o TRANSPORTISTA). A los demás les responde el microservicio.
- TTL de 10 minutos. **Al escribir** (alta, edición y baja de una estación) se borra la clave.
- Si Redis no responde, la petición va al microservicio y se registra el fallo. La caché nunca es obligatoria.
- Para cachear otra ruta: que se lea mucho, que cambie poco y que no lleve datos personales.
- **Nunca** se cachean bicis libres ni alquileres: cambian demasiado y un dato viejo provoca errores de negocio.

## CQRS (propuesta, pendiente de confirmar)

Tema 6 de AD: modelo de escritura en PostgreSQL, evento, **proyector**, modelo de lectura en MongoDB. La propuesta es una colección `disponibilidad_estaciones` con índice `2dsphere` para las bicis cercanas. Consistencia eventual: lo que el usuario acaba de escribir se lee del lado de escritura. No lo implementes sin confirmación.

## Lo que pide la memoria de AD

- Cada base de datos tiene en `docs/ad/` o en `db/<servicio>/`: **datos de ejemplo** que se cargan con Docker y un fichero de **consultas de ejemplo** comentadas (y su optimización con índices o `EXPLAIN`).
  - **Implementado (E3-195):** `db/<servicio>/` tiene los datos y las consultas, se cargan con `docker compose --profile ejemplo up` y la explicación está en `docs/ad/indices.md`. Si una migración cambia una tabla, actualiza sus datos de ejemplo: lo comprueban las pruebas `datos-ejemplo.e2e-spec.ts`.
- Justificación con criterios del tema 6: modelo de datos, escalabilidad, consistencia y CAP (MongoDB CP, Redis asíncrono), ACID frente a BASE, carga de trabajo y costes.
- Consistencia, replicación y particionamiento de cada base de datos (tema 7), y de Kafka: particiones, clave, factor de replicación, `acks` y garantías de entrega (tema 8).

## Pruebas

- Pruebas unitarias con un **repositorio en memoria** (`Map`) o un doble con `jest.fn()`.
- Los repositorios reales se prueban en integración o e2e contra la base de datos de pruebas, no con mocks del ORM.
- **Base de datos de pruebas:** el servicio `postgres-pruebas` del `docker-compose.yml` (perfil `pruebas`, puerto 5433, datos en memoria) y el PostgreSQL del job `test` de la CI tienen una base por servicio: `usuarios_test`, `estaciones_bici_test` y `prestamos_test` (`db/postgres-pruebas/`). Su URL va en `.test.env` (copia de `.test.env.example`) en una variable por servicio, `DATABASE_URL_<SERVICIO>`, porque las pruebas de API de todos los servicios se ejecutan en el mismo proceso de Jest.
- **incidencias:** `kurrentdb-pruebas` (puerto 2114, `--mem-db`) y `mongo-pruebas` (puerto 27018, sin replica set), con `KURRENTDB_URL_INCIDENCIAS` y `MONGODB_URI_INCIDENCIAS` en `.test.env`. Los eventos de KurrentDB no se borran: cada prueba usa un `gestorId` nuevo para no pisarse.
- La prueba de API pone `process.env.DATABASE_URL = urlBaseDePruebas('DATABASE_URL_USUARIOS')` antes de compilar el módulo, llama a `comprobarBaseDePruebas(dataSource)` al final del `beforeAll` y `vaciarTablas(dataSource, [...])` en el `beforeEach`. Las tres están en `@app/persistencia/pruebas` y fallan si la base no termina en `_test`.
- `npm run test:e2e` va con `--runInBand` para que las suites no se pisen sobre la misma base. No hace falta `cross-env`: Jest ya pone `NODE_ENV=test`, y con eso el `ConfigModule` carga `.test.env`.
- La CI aplica y revierte las migraciones de cada servicio sobre una base vacía antes de las pruebas de API: así se comprueba que el `down` de la última migración funciona.
