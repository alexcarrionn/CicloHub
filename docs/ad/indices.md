# Índices y datos de ejemplo de las bases de datos

Qué índices tiene cada base de datos, por qué, y qué se gana con ellos (E3-195).

## Datos de ejemplo

```bash
docker compose --profile ejemplo up --build
```

Antes hay que poner `DATOS_EJEMPLO_CONTRASENA` en el `.env`: es la contraseña de todas las cuentas de ejemplo (`gestor.premium@example.com`, `gestor.basico@example.com`, `lucia@example.com`…). Los datos son ficticios y se pueden cargar varias veces sin que se dupliquen.

| Base de datos | Datos | Consultas de ejemplo |
|---|---|---|
| usuarios (PostgreSQL) | `db/usuarios/datos-ejemplo.sql` | `db/usuarios/consultas.sql` |
| estaciones-bici (PostgreSQL) | `db/estaciones-bici/datos-ejemplo.sql` | `db/estaciones-bici/consultas.sql` |
| prestamos (PostgreSQL) | `db/prestamos/datos-ejemplo.sql` | `db/prestamos/consultas.sql` |
| incidencias (KurrentDB y MongoDB) | `db/incidencias/averias-ejemplo.txt` | `db/incidencias/consultas.js` |

- Se cargan **después** de que cada microservicio aplique sus migraciones, porque son ellas las que crean las tablas. Por eso no van en `docker-entrypoint-initdb.d`, que se ejecuta antes.
- En PostgreSQL también se insertan los eventos en el **Outbox**. Si no, los demás servicios no se enterarían de esos gestores y esas bicis.
- En prestamos hay un **alquiler abierto**, y solo se publica el evento de ese: estaciones-bici lo recibe, marca la bici como `ALQUILADA` y libera su anclaje. La copia de las bicis y los límites de cada gestor no se cargan, porque los rellena prestamos con los eventos.
- En incidencias no se escribe en ninguna base: se publica `AveriaReportada` en **Kafka** y el servicio hace el resto. Así KurrentDB y MongoDB no pueden quedar distintos.

## Índices en PostgreSQL

Toda consulta de un gestor filtra por `gestor_id`, así que cada tabla que tiene esa columna tiene un índice que empieza por ella. Lo comprueban las pruebas `indices.e2e-spec.ts`, que leen el catálogo de PostgreSQL y fallan si una tabla nueva no lo tiene.

| Tabla | Índice | Para qué |
|---|---|---|
| `usuarios` | `gestor_id` | Usuarios de un gestor |
| `usuarios` | `email`, único | Inicio de sesión, y que no haya dos cuentas con el mismo email |
| `codigos_activacion` | `gestor_id` | Códigos de un gestor |
| `codigos_activacion` | `codigo`, único | Activar una cuenta, y que no haya códigos repetidos |
| `solicitudes_alta` | `email`, único y parcial (`estado = 'PENDIENTE'`) | Una sola solicitud pendiente por email |
| `estaciones` | `gestor_id` | Estaciones de un gestor |
| `anclajes` | `(estacion_id, numero)`, único | Anclajes de una estación. No tiene `gestor_id`: se llega siempre por su estación |
| `anclajes` | `bicicleta_id`, único | En qué anclaje está una bici, y que no esté en dos |
| `bicicletas` | `gestor_id` | Bicis de un gestor |
| `bicicletas` | `codigo_bicicleta`, único | Que no haya códigos repetidos |
| `historial_bicicletas` | `(gestor_id, bicicleta_id, llegada_en)` | Histórico de una bici: filtra y además devuelve las filas ya ordenadas |
| `alquileres` | `bicicleta_id`, único y parcial (`fecha_fin IS NULL`) | Que una bici no tenga dos alquileres abiertos, y saber quién la tiene. Solo contiene los abiertos |
| `alquileres` | `usuario_id`, único y parcial (`fecha_fin IS NULL`) | Que un usuario no tenga dos alquileres abiertos (E3-69), aunque lleguen dos peticiones a la vez |
| `alquileres` | `(gestor_id, usuario_id, fecha_inicio)` | Uso de un usuario hoy y esta semana, para los límites, y su histórico ya ordenado |
| `bicicletas_alquilables` | `(gestor_id, id)` | Copia de las bicis de un gestor |
| `limites_uso` | `gestor_id`, clave primaria | Límites de un gestor |
| `outbox` | `(clave, secuencia)`, único, y otro parcial (`publicado_en IS NULL`) | Orden de los eventos de cada agregado. El parcial solo contiene los pendientes, así que no crece con los ya publicados |

La revisión de E3-195 no encontró ninguno que faltara. El índice por usuario de `alquileres` se añadió después, con la migración de E3-69.

### Medición con EXPLAIN ANALYZE

Con pocas filas PostgreSQL lee la tabla entera aunque haya índice, porque es más rápido. Para ver el efecto, los scripts `medir-indices.sql` crean 200 gestores con 500 usuarios y 500 bicis cada uno (y, en prestamos, 300 000 alquileres), miden con índice y sin él, y lo deshacen todo con `ROLLBACK`.

```bash
docker compose exec -T postgres psql -U usuarios -d usuarios < db/usuarios/medir-indices.sql
docker compose exec -T postgres psql -U estaciones_bici -d estaciones_bici < db/estaciones-bici/medir-indices.sql
docker compose exec -T postgres psql -U prestamos -d prestamos < db/prestamos/medir-indices.sql
```

Resultado de una ejecución en local, con PostgreSQL 16 en Docker. Los tiempos cambian de un equipo a otro; las páginas leídas (de 8 KB), casi nada.

| Consulta | Filas en la tabla | Con índice | Sin índice |
|---|---|---|---|
| Usuarios de un gestor | 100 000 | 1,05 ms, 502 páginas | 27,0 ms, 2440 páginas |
| Cuenta de un email | 100 000 | 0,03 ms, 4 páginas | 19,5 ms, 2440 páginas |
| Códigos de un gestor | 100 000 | 0,71 ms, 502 páginas | 7,2 ms, 1137 páginas |
| Estaciones de un gestor | 10 000 | 0,35 ms, 52 páginas | 1,3 ms, 173 páginas |
| Bicis de un gestor | 100 000 | 0,55 ms, 502 páginas | 16,4 ms, 1539 páginas |
| Histórico de una bici | 300 000 | 0,34 ms, 6 páginas | 41,6 ms, 4616 páginas |
| Uso de un usuario en 7 días | 300 000 | 0,03 ms, 4 páginas | 20,7 ms, 3999 páginas |
| Alquiler abierto de una bici | 300 000 | 0,01 ms, 3 páginas | 15,1 ms, 3999 páginas |
| Copia de las bicis de un gestor | 100 000 | 0,76 ms, 507 páginas | 4,8 ms, 935 páginas |

Sin índice PostgreSQL recorre la tabla con todos los gestores (`Seq Scan`) y descarta casi todo. En el histórico, además, tiene que ordenar (`Sort`).

El recuento de bicis disponibles por estación, con 50 estaciones, tarda 6,2 ms y no recorre entera ninguna tabla: entra por el índice de `estaciones`, sigue por el de `anclajes` y termina en la clave primaria de `bicicletas`.

## Índice en MongoDB

La proyección `incidencias` tiene el índice compuesto `{ gestorId: 1, creadaEn: -1 }`. La lista del gestor filtra por `gestorId` y ordena por `creadaEn` descendente, así que sale del índice ya ordenada: `explain` da `IXSCAN` y `FETCH`, sin etapa `SORT`, y lee tantos documentos como devuelve. Lo comprueba `apps/incidencias/test/datos-ejemplo.e2e-spec.ts`.

## Pendiente

- **Particionado mensual de `alquileres`:** el equipo todavía no lo ha decidido. En una tabla particionada, un índice único tiene que incluir la columna de partición, así que dejaría de impedir dos alquileres abiertos de la misma bici o del mismo usuario si empezaron en meses distintos.
