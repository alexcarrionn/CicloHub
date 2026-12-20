---
name: nuevo-contexto
description: Crea la estructura de un nuevo microservicio o de un contexto del dominio de CicloHub con las capas DDD-hexagonales, y las librerías compartidas si aún no existen. Úsala cuando haga falta un microservicio, módulo o contexto nuevo.
---

# Crear un microservicio o un contexto del dominio

## 0. Comprobar el estado del repo

- Si todavía **no es monorepo** (no hay `apps/`), no lo conviertas por tu cuenta. Avisa de que hace falta y pregunta. Convertirlo (`nest g app gateway` y uno por servicio) es una tarea propia que el equipo tiene que acordar, porque cambia la CI, el `Dockerfile` y `docker-compose.yml`.
- Comprueba en `.claude/rules/dominio-ciclohub.md` y `persistencia.md` en qué microservicio va este contexto. Si no lo está, pregunta.

## 1. Librerías compartidas (si no existen)

```bash
npx nest g library shared
npx nest g library contratos
npx nest g library kafka
npx nest g library persistencia
```

`libs/shared/src/dominio/`, un fichero por clase y con sus pruebas unitarias:

```
unique-entity-id.ts   entity.ts   value-object.ts   aggregate-root.ts
domain-event.ts       domain-error.ts       unexpected-error.ts
either.ts             repository.ts (abstract Repository<T>)
                      repositorio-de-gestor.ts (abstract RepositorioDeGestor<T>)
repositorio-en-memoria.ts (doble para las pruebas de aplicación)
```

`libs/contratos/src/eventos/`: topics, nombres de los eventos de integración y el sobre `EventoIntegracion`. Las interfaces de los *payloads* de cada evento van junto a ellos.

`libs/shared` también tiene el puerto `EventBusPort` (ver `microservicios-eventos.md`). El adaptador `KafkaEventBus` con `kafkajs` está en `libs/kafka`: un microservicio nuevo solo importa `KafkaModule.forRoot(SERVICIOS.<SERVICIO>)` en su `AppModule`. Si usa PostgreSQL, importa también `PersistenciaModule.forRoot(MIGRACIONES)` de `libs/persistencia` y crea `src/persistencia/` con `data-source.ts` y `migraciones/` como en `usuarios` (ver `persistencia.md`).

Las dependencias nuevas (`uuid`, `kafkajs`, `@nestjs/cqrs`, `http-proxy-middleware`, `typeorm`…) se instalan **solo después de avisar**.

## 2. Microservicio nuevo (si hace falta)

```bash
npx nest g app <servicio>
```

- `main.ts` con `NestFactory.create` (app HTTP propia), su puerto en variable de entorno, `ValidationPipe` global y Swagger.
- `CqrsModule` para el `EventBus` interno, y el `KafkaEventBus` registrado como implementación de `EventBusPort` (brokers en `KAFKA_BROKERS`), su topic `<servicio>.eventos` en el script de creación de topics y, si guarda y publica, su tabla `outbox`.
- Su propia base de datos (la de la tabla de `persistencia.md`) y su servicio en `docker-compose.yml`, con datos de ejemplo.
- En la pasarela, un *middleware* proxy con `http-proxy-middleware` para `/api/v1/<recurso>` (URL del servicio en variable de entorno).

## 3. Contexto dentro del servicio

`npx nest g module <contexto> --project <servicio>`, y después la estructura a mano. **No uses `nest g resource`**, porque genera un CRUD anémico:

```
apps/<servicio>/src/<contexto>/
├─ dominio/          <agregado>.ts, <valor>.ts, eventos/, errores/, repositorio-<contexto>.ts (abstracta)
├─ aplicacion/       servicio-<contexto>.ts (puerto) y servicio-<contexto>.impl.ts
├─ infraestructura/  entidad o esquema, mapper de persistencia, repositorio de la BD, repositorio en memoria,
│                    manejadores de eventos de integración (publican y consumen por EventBusPort)
├─ api/              controlador REST, dto/ y mapper a DTO
└─ <contexto>.module.ts
```

Los manejadores de eventos de dominio internos (`@EventsHandler`) van en `aplicacion/`.

Enlaza los puertos en el módulo:

```ts
providers: [
  { provide: RepositorioBicicletas, useClass: RepositorioBicicletasMongo },
  { provide: ServicioBicicletas, useClass: ServicioBicicletasImpl },
]
```

Crea también `request/<contexto>.rest` vacío, con la URL base como variable.

## 4. Comprobar

`npm run lint && npm run build` (y `nest build <app>` para cada app tocada). El servicio tiene que arrancar.
