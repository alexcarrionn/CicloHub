# Pruebas de rendimiento (CCPS)

Resultados del plan de JMeter de [`pruebas/rendimiento`](../../pruebas/rendimiento/README.md), que explica cómo ejecutarlo. Sigue el esquema del documento de CCPS: objetivo, técnica, casos, resultado, interpretación y acción tomada.

## Objetivo

Comprobar que la API responde bien en la hora punta y encontrar dónde deja de hacerlo. El enunciado pide que el SaaS esté disponible 24x7 y dé servicio a todos los gestores desde una única instancia.

- **Métrica:** APDEX con T = 500 ms (satisfecho) y F = 1500 ms (frustrado), los umbrales de la sesión 13: APDEX = (satisfechas + tolerables / 2) / total. Una petición con error cuenta como frustrada.
- **Objetivo:** APDEX ≥ 0,85 en la carga pico, sin errores.
- **Criterio de aceptación** (Tema 11): la capacidad máxima conforme tiene que ser mayor o igual que la carga pico esperada.

## Técnica

Pruebas de carga (escenarios normal y pico) y de estrés con JMeter 5.6.3 en línea de comandos, con el *Dashboard Report* HTML. Los casos son las operaciones más frecuentes de cada rol:

| Caso | Petición | Rol | Por qué |
|---|---|---|---|
| Buscar estaciones cercanas | `GET /estaciones/cercanas` | Usuario | La operación más repetida: se consulta antes de cada viaje. |
| Alquilar | `POST /alquileres` | Usuario | Cruza dos servicios: prestamos y, por Kafka, estaciones-bici. |
| Devolver | `POST /alquileres/{id}/devolucion` | Usuario | prestamos llama a estaciones-bici para ocupar el anclaje. |
| Listar estaciones, ver anclajes, histórico de una bici | `GET /estaciones`, `/estaciones/{id}/anclajes`, `/bicicletas/{id}/historial` | Gestor | Consultas del panel del gestor. |
| Emitir y consultar un código de activación | `POST /codigos-activacion`, `GET /codigos-activacion/{id}` | Gestor | Escritura en usuarios. |

## Entorno

Un solo equipo con 4 CPU y 16 GB:

- la pasarela y los microservicios usuarios, estaciones-bici y prestamos con sus relays del Outbox, compilados (`nest build`) y en un proceso de Node cada uno;
- PostgreSQL, Kafka y Redis del `docker-compose.yml`, con los datos de ejemplo;
- JMeter en la misma máquina.

Como JMeter compite por la CPU con el sistema, las cifras absolutas son **orientativas**. Lo que sí vale es la comparación entre escenarios y dónde aparece el cuello de botella. La prueba definitiva se repetirá contra el despliegue en AWS (Prácticas Continuas).

## Resultados

Ejecutados el 29 de diciembre de 2026 sobre `main` (188218d). No incluyen la preparación ni la limpieza.

| Escenario | Usuarios (buscan / alquilan / gestores) | Peticiones | Rendimiento | Media | P90 | P95 | P99 | Errores | **APDEX** |
|---|---|---|---|---|---|---|---|---|---|
| Normal | 20 / 10 / 2 | 1.241 | 10,6/s | 11 ms | 29 ms | 34 ms | 40 ms | 0 % | **1,000** |
| Pico | 100 / 40 / 5 | 8.665 | 48,5/s | 9 ms | 25 ms | 30 ms | 38 ms | 0 % | **1,000** |
| Estrés | hasta 600 / 40 / 5, sin pausas | 197.598 | 820,2/s | 464 ms | 959 ms | 1.335 ms | 1.917 ms | 0,86 % | **0,760** |

APDEX por petición en el estrés:

| Petición | APDEX |
|---|---|
| `GET /estaciones/cercanas` | 0,757 |
| `GET /estaciones` | 0,806 |
| `GET /estaciones/{id}/anclajes` | 0,806 |
| `GET /bicicletas/{id}/historial` | 0,807 |
| `POST /alquileres/{id}/devolucion` | 0,950 |
| `POST /alquileres` | 0,986 |
| `POST /codigos-activacion` | 0,995 |
| `GET /codigos-activacion/{id}` | 0,996 |

Punto de ruptura: APDEX del estrés por tramos de usuarios activos, calculado del `resultados.csv`.

| Usuarios activos | Peticiones | Media | APDEX | Errores |
|---|---|---|---|---|
| 0-49 | 8.026 | 43 ms | 0,997 | 0 |
| 50-99 | 12.770 | 80 ms | 0,998 | 0 |
| 100-149 | 12.125 | 134 ms | 0,998 | 0 |
| 200-249 | 12.121 | 246 ms | 0,998 | 0 |
| 250-299 | 12.694 | 283 ms | 0,998 | 0 |
| 300-349 | 12.619 | 342 ms | 0,998 | 0 |
| 350-399 | 11.900 | 408 ms | **0,953** | 0 |
| 400-449 | 11.585 | 487 ms | **0,795** | 0 |
| 450-499 | 11.126 | 566 ms | 0,594 | 0 |
| 500-549 | 11.458 | 600 ms | 0,549 | 0 |
| 550-599 | 12.106 | 635 ms | 0,506 | 73 |
| 600 o más | 56.588 | 780 ms | 0,494 | 1.632 |

Los errores del estrés son todos de la aserción de duración (más de 1500 ms). Ninguna petición devolvió un código HTTP inesperado.

## Interpretación

- **Carga normal y pico: se cumple el objetivo** (APDEX 1,000, sin errores, P99 de 40 ms o menos). Con pausas de 1 a 4 s, la hora punta supone unas 48 peticiones por segundo, muy lejos del límite.
- **Saturación.** Sin pausas, el rendimiento deja de crecer en torno a **800 peticiones por segundo**. A partir de ahí, más usuarios solo alargan la cola: el tiempo medio sube casi en línea recta con los usuarios activos, como predice la ley de Little.
- **Punto de ruptura.** La capacidad máxima conforme está entre **350 y 399 usuarios simultáneos sin pausa** (APDEX 0,953), y el punto de incumplimiento entre 400 y 449 (0,795). Como la carga pico son 145 usuarios con pausas, el criterio de aceptación se cumple con margen.
- **Cuello de botella: estaciones-bici.** En el estrés empeoran sus peticiones (APDEX en torno a 0,8), mientras que las de usuarios (códigos de activación) y prestamos (alquilar) siguen por encima de 0,98, aunque pasan por la misma pasarela. Por tanto, no es la pasarela: es el proceso de estaciones-bici, que recibe casi toda la carga (el 98 % de las peticiones). En estas pruebas `cercanas` leía el catálogo de Redis (*cache-aside*: 96 % de aciertos), pero el número de bicis disponibles se contaba en PostgreSQL en cada petición, porque tiene que estar al día. Por eso, en E3-203 (#49) se quitó esa caché, que apenas ahorraba, y Redis pasó a guardar en la pasarela el listado de estaciones de cada gestor.
- **Consistencia eventual.** El alquiler llega a estaciones-bici por el Outbox y Kafka en 1 o 2 segundos. En el plan, el viaje dura al menos 3 s y no ha habido ningún 409 por esta causa. Una devolución inmediata, sin embargo, fallaría con 409 `BICICLETA_NO_DEVOLVIBLE`.

## Acciones

- **Ninguna urgente:** el MVP cumple el objetivo en la carga pico.
- **Para escalar** (a valorar en AD y en el despliegue de PC): varias instancias de estaciones-bici detrás de la pasarela, o el modo *cluster* de Node. El servicio no guarda estado en memoria, así que se puede replicar.
- **Riesgo para GAP:** con un solo proceso por servicio, una caída de estaciones-bici deja sin búsqueda, alquiler ni devolución. Esto choca con el requisito 24x7.
- **Deuda detectada:** estaciones-bici trata a todos los gestores como Básico (100 bicis) en `limites-gestor-provisional.ts`, aunque el gestor sea Premium. La prueba lo ha sacado a la luz al crear bicis.
- **Siguiente paso:** ejecutar el plan contra el entorno de AWS y como prueba periódica en el *pipeline* (Prácticas Continuas).
