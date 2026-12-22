# CicloHub

Plataforma SaaS **multi-tenant** de préstamo de bicicletas: proyecto común del Equipo 3 del Máster en Ingeniería del Software (UMU, curso 2026/27). Es **el repositorio común de todo el máster**: aquí van el código y los entregables de todas las asignaturas, y los profesores lo consultan.

Las reglas detalladas están en `.claude/rules/`. Se cargan solas, y las de código solo cuando tocas los ficheros a los que se aplican. Este fichero es el resumen: **con qué herramientas se trabaja y cómo, según lo que piden las asignaturas**.

## Cómo trabajas en este repo

- **Trabajas para la persona del equipo que te está usando**, sobre la historia o la tarea que ella te pida. No decides qué entra en el proyecto, cómo se reparte ni en qué orden: eso lo gestiona el equipo en Jira (proyecto **E3**).
- Si la tarea no está clara, no tiene criterios de aceptación o choca con algo ya decidido en `.claude/rules/`, **pregunta en vez de suponer**.
- Sigues **las técnicas que se han dado en clase**, no otras que conozcas. Si una tarea necesita algo que todavía no se ha visto, pide el material de la asignatura antes de implementarlo.
- Explicas las decisiones al terminar: en la entrevista de cada asignatura preguntan a cada persona por lo que ha subido, y tiene que poder defenderlo.

## Herramientas

| Ámbito | Herramientas |
| --- | --- |
| Backend | Node.js 22, TypeScript, **NestJS 11** en monorepo (`apps/` y `libs/`) |
| Bases de datos | **PostgreSQL** con TypeORM, **MongoDB** con Mongoose, **KurrentDB** (almacén de eventos), **Redis** (caché *cache-aside*) |
| Eventos | **Apache Kafka** con `kafkajs` detrás del puerto `EventBusPort`. Eventos internos con `EventBus` y `CommandBus` de `@nestjs/cqrs` |
| API | Pasarela con `http-proxy-middleware` en `/api/v1`, **JWT**, **OpenAPI** con `@nestjs/swagger`, validación con `class-validator` |
| Pruebas | **Jest**, **Supertest**, ficheros **`.rest`** (REST Client), Insomnia, Stryker, JMeter, Cypress |
| Front MVC (transportistas) | NestJS con **Handlebars**, express-session, **Tailwind con DaisyUI**, **Sass**, **Chart.js**, **PDFKit**, **json-server** y Axios |
| Infraestructura | **Docker Compose** en local, CI en GitHub Actions, imágenes en GHCR. Despliegue previsto en AWS |
| Gestión | **Jira** (proyecto E3) y GitHub (issues y PR) |

## Forma de trabajar (técnicas de las asignaturas)

**Desarrollo Full-Stack**
- **DDD con arquitectura hexagonal**: `dominio`, `aplicacion`, `infraestructura` y `api`, con la dependencia siempre hacia dentro. El dominio no importa NestJS ni librerías de persistencia. → `arquitectura-ddd.md`
- **Modelo de dominio y modelo de persistencia separados**, con un mapper entre ellos. → `persistencia.md`
- **Errores con `Either`**; las excepciones solo para fallos inesperados. → `arquitectura-ddd.md`
- **Microservicios** con su propia base de datos, una **pasarela** como única entrada y comunicación **por eventos**: eventos de dominio dentro del servicio y de integración por Kafka, consumidores idempotentes y patrón **Outbox**. → `microservicios-eventos.md`, `api-rest.md`
- **Front MVC** con sesión, guards, gráficas e informes PDF. → `frontend-transportistas.md`

**Arquitectura de Datos**
- **Persistencia políglota** justificada, **CQRS y Event Sourcing** donde se haya decidido, consistencia, replicación (replica set de MongoDB, réplicas de Kafka) y particionamiento. → `persistencia.md`, `microservicios-eventos.md`

**Control de Calidad y Pruebas del Software**
- Pruebas unitarias de **caja blanca y caja negra**, pruebas de API con **Supertest** contra una base de datos de pruebas, pruebas de datos y de integración, `.rest` por endpoint, mutación y cobertura. → `pruebas.md`, `calidad-codigo.md`

**Prácticas Continuas**
- **Conventional Commits**, ramas por historia, PR con la CI en verde y revisión de otra persona del equipo. → `git-y-proceso.md`

**Gestión Ágil de Proyectos**
- Historias *Como… quiero… para…* con criterios de aceptación en **Gherkin**: cada criterio es al menos una prueba. **Definición de Hecho** antes de dar algo por terminado. → `git-y-proceso.md` y skill `revisar-dod`

**Transversal:** multi-tenant (el `gestorId` sale siempre del token), OWASP Top 10, RGPD, español e inglés. → `seguridad-rgpd.md`

## Estructura (monorepo de Nest)

```
apps/
├─ gateway/          # pasarela: proxy inverso y comprobación del JWT
├─ usuarios/         # cada microservicio: src/<contexto>/{dominio,aplicacion,infraestructura,api}/
├─ estaciones-bici/
├─ prestamos/
├─ incidencias/
libs/
├─ shared/           # @app/shared: patrones DDD (Entity, ValueObject, AggregateRoot, Either, Repository) y EventBusPort
├─ contratos/        # @app/contratos: servicios, puertos y URL, ruta de salud, topics y eventos de integración
├─ kafka/            # @app/kafka: KafkaEventBus (kafkajs) y KafkaModule.forRoot(servicio)
└─ persistencia/     # @app/persistencia: PersistenciaModule.forRoot(migraciones), PostgreSQL con TypeORM
request/             # ficheros .rest para probar los endpoints a mano
docs/                # entregables e informes por asignatura (docs/gap, docs/ad…)
```

> **Estado actual:** los 4 microservicios son apps HTTP en los puertos 3001–3004, y la pasarela escucha en el 3000 con `/salud` y `/salud/servicios`. Cada app publica su OpenAPI en `/api` (Swagger UI) y `/api-json`. El bus de eventos está en las librerías (E3-137), pero todavía no hay Kafka en el `docker-compose.yml` ni script de topics (E3-139). La pasarela comprueba el JWT y reenvía `/api/v1/sesiones` a `usuarios` (E3-138); cada historia añade las rutas de sus recursos.

## Comandos

```bash
npm ci
npm run start:dev [-- app] # desarrollo; sin app arranca gateway (ej.: npm run start:dev -- prestamos)
                          # usuarios, estaciones-bici y prestamos (y migration:*) necesitan DATABASE_URL: ver CONTRIBUTING.md
npm run lint              # ESLint (sin --fix, igual que la CI)
npm run format:check      # Prettier (igual que la CI)
npm test                  # unitarias (Jest)
npm run test:coverage
npm run test:e2e          # pruebas de API con Supertest; antes: cp .test.env.example .test.env
                          # y docker compose --profile pruebas up -d (PostgreSQL, KurrentDB y MongoDB de pruebas)
npm run test:api          # prueba de humo contra la API arrancada
npm run build             # compila todas las apps (nest build --all)
npm run migration:generate:<servicio> -- apps/<servicio>/src/persistencia/migraciones/<Nombre>  # usuarios, estaciones-bici o prestamos
npm run migration:run:<servicio>   # aplica las migraciones pendientes
cp .env.example .env     # la primera vez: contraseñas locales de las bases de datos
docker compose up --build # pasarela, 4 microservicios e infraestructura
```

Antes de dar una tarea por terminada, ejecuta `npm run lint`, `npm run format:check`, `npm test` y `npm run test:e2e`, y comprueba que pasan.

## Normas que no se saltan

- **No hagas commits ni push.** Cada persona firma sus commits y `CONTRIBUTING.md` no acepta commits hechos por una IA. Prepara los cambios y propón el mensaje de commit.
- Recuerda que en el PR hay que **declarar el uso de IA**.
- Código, comentarios y mensajes en **español**, con el lenguaje del dominio: `Bicicleta`, `Estacion`, `Anclaje`, `Alquiler`, `Incidencia`, `Gestor`, `Usuario`.
- No añadas dependencias, ni toques `libs/` u otro microservicio, sin avisar antes.
- Si una regla choca con lo que te piden, avisa del conflicto en vez de saltártela.
