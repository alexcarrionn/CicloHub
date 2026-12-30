---
paths:
  - "apps/**/*.ts"
  - "libs/**/*.ts"
  - "nest-cli.json"
  - "docker-compose.yml"
---

# Microservicios, eventos y pasarela

Fuentes: enunciado (sección 3.2 de DFS), enunciado del proyecto backend de DFS (primer cuatrimestre), DFS sesión 8 (microservicios, parte 1), **sesión 9 (microservicios, parte 2: eventos de dominio, agregados y pasarela)** y **sesión 10 (bus de eventos detrás de un puerto)** y AD **tema 8 y práctica 8 (Kafka, Event Sourcing y CQRS)**.

## Requisitos de DFS para enero

- Backend en Node.js con TypeScript y NestJS, en **monorepo** (workspace de Nest).
- Arquitectura limpia/hexagonal con DDD: en cada subdominio, **un modelo de dominio y un modelo de persistencia** separados.
- Control de errores con **enfoque funcional** (`Either`). Las excepciones solo de forma ocasional.
- **Al menos dos microservicios**. La funcionalidad se ofrece como **API Web a través de una pasarela** (patrón API Gateway).
- La comunicación entre microservicios se apoya **principalmente en un bus de eventos**.
- La memoria tiene que listar los **eventos de dominio** y los **eventos de integración** (ver `entregables-master.md`).

## Microservicios de este cuatrimestre

`usuarios`, `estaciones-bici`, `prestamos` (solo alquileres) e `incidencias` (versión mínima), más `gateway`. `estadisticas` queda para el segundo cuatrimestre: no le añadas funcionalidad. El alcance exacto está en `dominio-ciclohub.md`.

## Monorepo

- Una app de Nest por servicio (`npx nest g app <nombre>`) y librerías compartidas:
  - `libs/shared`: patrones DDD (`Entity`, `ValueObject`, `AggregateRoot`, `DomainEvent`, `Either`, `Repository`) y el puerto `EventBusPort`.
  - `libs/contratos`: topics, nombres de los eventos de integración, el sobre común `EventoIntegracion` y los *payloads* de cada evento.
  - `libs/kafka`: el adaptador `KafkaEventBus` y `KafkaModule`. Va aparte para que `libs/shared` siga siendo TypeScript puro, sin Nest ni kafkajs.
  - `libs/persistencia`: `PersistenciaModule` (conexión con PostgreSQL y migraciones con TypeORM) para usuarios, estaciones-bici y prestamos. Ver `persistencia.md`.
- Un microservicio **no importa código de otro microservicio**. Solo comparten `libs/shared`, `libs/contratos`, `libs/kafka` y `libs/persistencia`.
- **Cada microservicio tiene su propia base de datos.** Nadie lee la base de datos de otro.

## Pasarela (`apps/gateway`): proxy inverso

Como en la sesión 9, la pasarela es un **proxy inverso** con `http-proxy-middleware`:

- Cada microservicio es una app HTTP de Nest con su propia API REST y su OpenAPI (ver `api-rest.md`). La pasarela es la **única puerta de entrada** desde fuera.
- Un *middleware* por servicio, registrado en el `AppModule` de la pasarela con `consumer.apply(...).forRoutes({ path: 'api/v1/<recurso>/*', method: RequestMethod.ALL })`:
  ```ts
  export class EstacionesProxyMiddleware implements NestMiddleware {
    private proxy = createProxyMiddleware({
      target: urlServicio(SERVICIOS.ESTACIONES_BICI), // nunca la URL escrita en el código
      pathRewrite: { '^/api/v1/estaciones': '/estaciones' },
    });
    use(req: Request, res: Response, next: NextFunction) {
      this.proxy(req, res, next);
    }
  }
  ```
- La URL de cada servicio sale de `urlServicio()` de `libs/contratos`, que la lee de su variable de entorno (`ESTACIONES_BICI_URL`…) o usa localhost con el puerto por defecto.
- La pasarela **comprueba el JWT** antes de reenviar. Las rutas públicas (login, registro con código) son la excepción explícita.
- La pasarela reenvía la cabecera `Authorization`, y cada servicio vuelve a verificar el JWT con un guard propio para sacar el usuario, el rol y el `gestorId`. Ningún servicio confía en cabeceras de identidad que pueda poner el cliente.
- La versión va en la URI (`/api/v1/...`).
- La pasarela no tiene lógica de negocio.
- **Multi-tenant:** el `gestorId` sale siempre del token. Ningún servicio acepta un `gestorId` del cuerpo de la petición.

## Eventos de dominio (dentro de un servicio)

Sesión 9:
- Los **agregados** registran eventos de dominio cuando cambia su estado. Los eventos se nombran en pasado y llevan el instante en que ocurren.
- El dominio no importa NestJS: el `AggregateRoot` de `libs/shared` guarda los eventos y se extraen con `pullDomainEvents()` **después de guardar** el agregado.
- Un servicio de aplicación inyectable `DomainEvents` los despacha al **bus interno de NestJS** (`EventBus` de `@nestjs/cqrs`):
  ```ts
  @Injectable()
  export class DomainEvents {
    constructor(private readonly eventBus: EventBus) {}
    dispatch(events: DomainEvent[]) {
      for (const event of events) this.eventBus.publish(event);
    }
  }
  ```
- Los manejadores internos son clases `@EventsHandler(Evento)` que implementan `IEventHandler`, viven en la **capa de aplicación** y se registran como *providers* del módulo.

## Eventos de integración (entre servicios): `EventBusPort` + Kafka

**Decisión del equipo (9 de diciembre): el único bus de eventos es Apache Kafka.** RabbitMQ se descarta. Fuentes: DFS sesión 10 (bus de eventos detrás de un puerto) y AD tema 8 y práctica 8 (Kafka).

El dominio no se acopla al transporte:

- En **infraestructura** hay manejadores de los eventos de dominio que interesan fuera. Estos los traducen a un **evento de integración** (definido en `libs/contratos`) y lo publican con el puerto:
  ```ts
  export abstract class EventBusPort {
    abstract publish(eventName: string, payload: unknown, key: string): Promise<void>;
    abstract subscribe(eventName: string, handler: (payload: unknown) => Promise<void>, consumerName: string): Promise<void>;
  }
  ```
- El adaptador `KafkaEventBus` (`libs/kafka`) usa **`kafkajs`** directamente (no `Transport.KAFKA` ni `ClientKafka` de Nest, para no atar los servicios al framework):
  - Cada servicio importa una vez `KafkaModule.forRoot(SERVICIOS.<SERVICIO>)` en su `AppModule`. Es global: cualquier módulo inyecta `EventBusPort` sin volver a importarlo.
  - **Las suscripciones se hacen en `onModuleInit`.** El consumidor empieza a leer en `onApplicationBootstrap` y kafkajs no admite suscripciones nuevas con el consumidor en marcha: una suscripción posterior se rechaza.
  - Por defecto, el productor se conecta en `onModuleInit` y todo se desconecta en `onModuleDestroy`. Los brokers salen de `KAFKA_BROKERS` (lista separada por comas) y el `clientId` del nombre del servicio. Los relays Outbox de `estaciones-bici` y `usuarios` configuran `conectarProductorAlInicio: false`: conecta al publicar para poder arrancar aunque Kafka no esté disponible y reintentar más tarde.
  - **Un topic por servicio que publica:** `usuarios.eventos`, `estaciones-bici.eventos`, `prestamos.eventos` e `incidencias.eventos` (constantes en `libs/contratos`). El **nombre del evento va en la cabecera** `tipo`, y el consumidor descarta los tipos que no le interesan.
  - **Clave del mensaje = id del agregado** (`bicicletaId`, `alquilerId`, `gestorId`). Kafka solo ordena dentro de una partición, y la clave garantiza el orden de los eventos de un mismo agregado.
  - Productor con **`acks: -1` (all)** e **idempotente** (`idempotent: true`). `publish` espera a la confirmación del broker.
  - **Un grupo de consumidores por servicio** (`groupId` = `consumerName`, por ejemplo `prestamos`). Varias réplicas del mismo servicio se reparten las particiones; servicios distintos leen el mismo topic por separado, cada uno con su offset.
  - El offset se confirma **después de procesar** (*at-least-once*): `autoCommit: false` y `commitOffsets` cuando el manejador termina bien.
  - Si un mensaje falla tras `INTENTOS_MAXIMOS` (3) intentos, o no es JSON, se publica en **`<topic>.dlq`** con el error en la cabecera `error` y se confirma su offset, para no bloquear la partición. No se reintenta sin fin. Si tampoco se puede escribir en la DLQ, no se confirma y Kafka lo vuelve a entregar.
  - El productor **no crea topics** (`allowAutoTopicCreation: false`): los crea el script de despliegue.
- Los nombres de eventos y topics son **constantes en `libs/contratos`**, nunca cadenas sueltas. Los *payloads* son objetos planos y serializables (JSON) dentro del sobre `EventoIntegracion` (`idEvento`, `tipo`, `ocurridoEn`, `version`, `datos`), que se crea con `crearEventoIntegracion()`. No se envían agregados. La interfaz de los `datos` de cada evento la añade a `libs/contratos` quien lo publica por primera vez.
- Los consumidores son **idempotentes**: guardan los ids de evento ya procesados y no aplican dos veces el mismo. Con *at-least-once* es obligatorio.
- Cuando un servicio necesita datos de otro, mantiene una **copia local mínima** alimentada por eventos. Por ejemplo, `prestamos` guarda una copia de las bicis que se pueden alquilar y de los límites de cada gestor. Como Kafka conserva el log, la copia se puede reconstruir leyendo el topic desde el principio.
- **Patrón Outbox:** un servicio que guarda en su base de datos y después publica no puede perder el evento si se cae entre las dos cosas. El evento se guarda **en la misma transacción y base de datos** que el cambio; un relay separado lo envía a Kafka y lo marca como publicado solo tras el ACK. La implementación actual, el orden por agregado, los reintentos y el alcance están documentados en `persistencia.md`.
- **Docker:** en desarrollo, **un broker en modo KRaft** (`apache/kafka`, sin ZooKeeper). Para la demo de AD, el clúster de la práctica 8 (3 controladores y 3 brokers, factor de replicación 3) en un fichero de Compose aparte. Los topics se crean con un script (`kafka-topics.sh`) con sus particiones y su factor de replicación, no con la creación automática.

### Eventos de integración del primer cuatrimestre

| Evento | Publica | Escucha |
|---|---|---|
| `GestorAutorizado` (con el plan) | usuarios | estaciones-bici |
| `LimitesGestorCambiados` | usuarios | prestamos |
| `BicicletaDadaDeAlta`, `BicicletaDadaDeBaja`, `EstadoBicicletaCambiado` | estaciones-bici | prestamos |
| `BicicletaAlquilada`, `BicicletaDevuelta` | prestamos | estaciones-bici |
| `AveriaReportada` | prestamos | incidencias |
| `EstacionLlena` | estaciones-bici | incidencias |
| `LiberarAnclaje` (compensación) | prestamos | estaciones-bici |

Si una tarea necesita un evento que no está aquí, propónlo y espera el visto bueno.

**El plan del gestor llega por evento, no en el JWT** (decisión del equipo, 18 de diciembre). estaciones-bici guarda una copia del plan de cada gestor con `GestorAutorizado`, y su puerto `LimitesGestor` la lee para aplicar los máximos del plan Básico. Así el token no cambia y no hay planes viejos en tokens ya emitidos. Los límites de uso los fija el gestor y llegan a prestamos con `LimitesGestorCambiados`; si prestamos no tiene límites de un gestor, es que no ha configurado ninguno y se trata como «sin límite».

## Comunicación síncrona

- Solo cuando hace falta una respuesta inmediata, como **ocupar un anclaje al devolver** (`OcuparAnclaje`).
- Se declara un **puerto** en la capa de aplicación del que llama, y un adaptador en infraestructura. Por defecto, un adaptador HTTP con Axios contra la API interna del otro servicio (sesión 10).
- Si la llamada falla después de haber cambiado algo, se compensa con un evento (`LiberarAnclaje`). No hay transacciones distribuidas.

## Event Sourcing y CQRS en incidencias (AD, práctica 8)

`incidencias` aplica **Event Sourcing con CQRS**, como en la práctica 8 de AD:

- **Escritura:** el servicio recibe `AveriaReportada` o `EstacionLlena`, rehidrata el agregado `Incidencia` desde su stream en **KurrentDB** (`incidencia-{id}`) y guarda los eventos nuevos (`IncidenciaCreada`…) con `appendToStream` indicando la **versión esperada** (`NO_STREAM` si es nueva). Si no coincide, KurrentDB lanza `WrongExpectedVersionError` y se responde con un conflicto: es el control de concurrencia optimista.
- Los eventos guardados **no se modifican nunca**. El estado actual es la aplicación de todos los eventos del stream.
- **Idempotencia (E3-18):** el id de la incidencia es un UUID v5 del `idEvento` de `AveriaReportada`, y el stream se crea con `NO_STREAM`. Si el evento llega dos veces, KurrentDB rechaza el segundo stream y no se crea otra incidencia.
- **Una incidencia por estación llena (E3-112):** el id es un UUID v5 de `estacion-llena:` más el `estacionId` de `EstacionLlena`, no del `idEvento`, así que dos avisos distintos de la misma estación dan la misma incidencia. Vale mientras las incidencias no se puedan cerrar: cuando se cierren hay que cambiar ese cálculo.
- **Lectura (decisión de Gloria, 21 de diciembre):** el **proyector** lee directamente de KurrentDB con una suscripción *catch-up* a `$all` filtrada por los streams `incidencia-`, y mantiene en **MongoDB** la lista de incidencias de cada gestor (con `gestorId` indexado). No pasa por Kafka: así no se pierde ningún evento aunque el servicio se caiga y no hace falta Outbox. Es idempotente (`upsert` por `_id`) y se reconstruye vaciando la colección y leyendo desde el principio.
- Publicar los eventos de incidencias en Kafka (`incidencias.eventos`) queda para cuando otro servicio los necesite; entonces se hará desde esa misma suscripción.
- La lectura tiene consistencia eventual. Si una operación necesita el dato al instante, lee del lado de escritura.
- Los comandos van por el `CommandBus` de `@nestjs/cqrs` (`@CommandHandler`), que funciona en memoria; Kafka solo reparte eventos entre servicios.

El resto de servicios **no** usa Event Sourcing. La propuesta de un modelo de lectura de disponibilidad de estaciones en MongoDB es una propuesta sin confirmar: pregunta antes de implementarla.

## Fuera de este cuatrimestre

- **GraphQL** y Event Sourcing en otros servicios son del segundo cuatrimestre de DFS. No los implementes.
- **OAuth2** todavía no se ha dado. Para enero, JWT propio con contraseñas cifradas (ver `seguridad-rgpd.md`).
