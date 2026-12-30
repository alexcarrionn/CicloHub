---
paths:
  - "apps/prestamos/src/alquileres/**"
  - "apps/prestamos/src/outbox/**"
  - "apps/estaciones-bici/src/bicicletas/**"
  - "apps/estaciones-bici/src/persistencia/migraciones/*EventosProcesadosEstacionesBici*"
  - "apps/gateway/src/proxy/prestamos-proxy.middleware.ts"
  - "apps/gateway/src/gateway.module.ts"
  - "apps/prestamos/test/alquileres.e2e-spec.ts"
  - "apps/prestamos/test/persistencia-alquileres.e2e-spec.ts"
  - "apps/estaciones-bici/test/alquiler-bicicleta.e2e-spec.ts"
  - "request/alquileres.rest"
  - "scripts/comprobar-api.sh"
---

# E3-17: notas de implementación de alquileres

Esta nota complementa las reglas generales; Jira y las decisiones de dominio siguen siendo la autoridad. Si cambian los criterios, no conviertas estas notas en una regla nueva sin confirmar el cambio.

## Contrato HTTP actual

- `POST /alquileres` recibe solo `{ "bicicletaId": "<uuid-v4>" }`. El `usuarioId`, el rol y el `gestorId` salen del JWT; nunca se aceptan como campos del cuerpo.
- Solo lo puede invocar `USUARIO`. La bici inexistente o de otro gestor se oculta con 404.
- 201 devuelve `{ id, bicicletaId, usuarioId, inicio, fin: null }` y `Location`.
- Los errores usan `{ codigo, mensaje }`: `codigo` es la clave traducible; `mensaje` conserva el texto de diagnóstico acordado para la historia. No expongas errores internos.
- `BICICLETA_NO_DISPONIBLE` y `LIMITE_USO_DIARIO` responden 409; el criterio de Jira fija literalmente el mensaje de bici y de límite diario. El semanal usa 409 y `LIMITE_USO_SEMANAL`; Jira no fija su texto, así que consulta al Product Owner antes de presentarlo como un literal aprobado.
- La imagen de CI de gateway no levanta `prestamos`: la prueba de humo para esta ruta verifica 401 sin token. El flujo feliz y los errores de dominio se comprueban con Supertest contra `prestamos` y su PostgreSQL de pruebas.

## Reglas y límites de alcance

- Las bicicletas `ALQUILADA`, `EN_TRANSITO`, `NO_DISPONIBLE` y `BAJA` no se alquilan. El modelo de dominio vigente no tiene `AVERIADA`: el criterio de Jira se interpreta con `NO_DISPONIBLE`; no añadas un estado nuevo sin una decisión explícita.
- El día natural y la semana de lunes a domingo se calculan en `Europe/Madrid`. El alquiler cuenta en la fecha local en que empieza. La implementación acumula duración real en milisegundos, sin redondeo.
- Si no hay fila local de límites, se interpreta como «sin límite», conforme a E3-17/E3-86.
- Un usuario con un alquiler sin devolver no puede iniciar otro (E3-69): 409 `ALQUILER_ACTIVO`. El servicio lo comprueba lo primero, antes de bloquear la bici, y el índice único parcial `UQ_alquileres_usuario_activo` lo garantiza si llegan dos peticiones a la vez.
- Devolución, reparación/avería, `BicicletaDevuelta`, `LiberarAnclaje`, reservas y bloqueo/reactivación de usuarios quedan fuera de esta historia.

## Persistencia y eventos

- `prestamos` es dueño de su PostgreSQL y mantiene copias locales mínimas de bicicletas y límites; nunca consulta la base de otro microservicio.
- La creación del alquiler, el registro de `BicicletaAlquilada` en `outbox` y sus secuencias por `bicicletaId` van en la misma transacción. No publiques desde el caso de uso ni elimines filas pendientes si Kafka falla.
- `prestamos-outbox` se ejecuta como proceso independiente mediante `OUTBOX_RELAY=true`; Compose espera a que el HTTP de `prestamos` aplique migraciones y a que existan los topics.
- `estaciones-bici` consume `BicicletaAlquilada` idempotentemente. En una transacción local marca `eventos_procesados`, bloquea la bici, la cambia a `ALQUILADA`, libera el anclaje y guarda `EstadoBicicletaCambiado` en su propio Outbox.
- Si `EstadoBicicletaCambiado` llega antes de `BicicletaDadaDeAlta`, el consumidor no confirma el evento: debe reintentarse y, si persiste, quedar visible en la DLQ. No marques como procesado un evento que no se pudo aplicar.
- `LimitesGestorCambiados` tiene consumidor en `prestamos`, pero su productor/API corresponde a E3-86. `BicicletaDadaDeBaja` lo publica `estaciones-bici` desde E3-111 (`DatosBicicletaDadaDeBaja`: `bicicletaId` y `gestorId`, sin el motivo). `prestamos` no lo consume: se entera de la baja con `EstadoBicicletaCambiado` a `BAJA`.

## Pruebas y ejecución

- Unitarias: `npm test -- --runTestsByPath ...` sobre dominio, servicio de alquiler, proyecciones y mappers.
- PostgreSQL real: `DATABASE_URL_PRESTAMOS` / `DATABASE_URL_ESTACIONES_BICI` deben terminar en `_test`; prepara `.test.env` desde `.test.env.example` y levanta `postgres-pruebas` con perfil `pruebas`.
- Las pruebas de carreras, rollback del Outbox e idempotencia deben usar el repositorio TypeORM real, no un mock del ORM.
- Para el flujo REST manual, usa `request/alquileres.rest` a través del gateway con JWT de usuario. Para probar el estado del anclaje después del 201, recuerda que el evento entre servicios es eventual.
- Kafka se sustituye por `EventBusPort` falso en las pruebas backend; no confundas esas pruebas con una prueba de integración con un broker real.
