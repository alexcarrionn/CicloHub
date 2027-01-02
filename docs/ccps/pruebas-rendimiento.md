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

Ejecutados el 2 de enero de 2027 sobre `main` (f169935), es decir, ya con la caché de Redis en la pasarela de E3-203 (#49). Los percentiles se calculan con todas las peticiones (`jmeter.reportgenerator.statistic_window=-1`; por defecto JMeter solo usa las últimas 20.000). No incluyen la preparación ni la limpieza.

| Escenario | Usuarios (buscan / alquilan / gestores) | Peticiones | Rendimiento | Media | P90 | P95 | P99 | Errores | **APDEX** |
|---|---|---|---|---|---|---|---|---|---|
| Normal | 20 / 10 / 2 | 1.252 | 10,6/s | 13 ms | 35 ms | 41 ms | 48 ms | 0 % | **1,000** |
| Pico | 100 / 40 / 5 | 8.686 | 48,8/s | 10 ms | 24 ms | 32 ms | 44 ms | 0 % | **1,000** |
| Estrés | hasta 600 / 40 / 5 (*) | 192.020 | 797,7/s | 476 ms | 729 ms | 832 ms | 1.825 ms | 2,64 % | **0,743** |

(*) Los 600 que buscan estaciones no tienen pausa (`factor_pausa=0`). Los 40 que alquilan sí la tienen, porque sus pausas (2-4 s antes de alquilar y 3-5 s de viaje) no dependen de `factor_pausa`: dejan tiempo a que el alquiler llegue por Kafka antes de devolver.

APDEX por petición en el estrés:

| Petición | Servicio | APDEX |
|---|---|---|
| `GET /estaciones/cercanas` | estaciones-bici | 0,736 |
| `GET /bicicletas/{id}/historial` | estaciones-bici | 0,782 |
| `GET /estaciones/{id}/anclajes` | estaciones-bici | 0,786 |
| `POST /alquileres/{id}/devolucion` | prestamos (y estaciones-bici) | 0,981 |
| `GET /estaciones` | pasarela (Redis) | 1,000 |
| `POST /alquileres` | prestamos | 1,000 |
| `POST /codigos-activacion` | usuarios | 1,000 |
| `GET /codigos-activacion/{id}` | usuarios | 1,000 |

Punto de ruptura: APDEX del estrés por tramos de usuarios activos, calculado del `resultados.csv`.

| Usuarios activos | Peticiones | Media | APDEX | Errores |
|---|---|---|---|---|
| 0-49 | 8.179 | 46 ms | 0,997 | 3 |
| 50-99 | 11.669 | 88 ms | 0,998 | 3 |
| 100-149 | 11.617 | 139 ms | 0,998 | 4 |
| 150-199 | 12.215 | 189 ms | 0,998 | 6 |
| 200-249 | 12.168 | 245 ms | 0,998 | 5 |
| 250-299 | 11.377 | 313 ms | 0,998 | 0 |
| 300-349 | 10.996 | 392 ms | 0,955 | 0 |
| 350-399 | 10.590 | 457 ms | **0,899** | 2 |
| 400-449 | 11.305 | 497 ms | **0,805** | 6 |
| 450-499 | 11.672 | 538 ms | 0,663 | 2 |
| 500-549 | 11.289 | 610 ms | 0,514 | 18 |
| 550-599 | 11.303 | 682 ms | 0,501 | 264 |
| 600 o más | 57.640 | 761 ms | 0,472 | 4.750 |

Los errores del estrés son todos de la aserción de duración (más de 1500 ms): todas esas peticiones respondieron 200. Los pocos que aparecen con poca carga son picos sueltos de `cercanas`, y es probable que se deban a que JMeter comparte la CPU con los servicios.

## Interpretación

- **Carga normal y pico: se cumple el objetivo** (APDEX 1,000, sin errores, P99 de 48 ms o menos). Con pausas de 1 a 4 s, la hora punta supone unas 49 peticiones por segundo, muy lejos del límite.
- **Saturación.** Sin pausas, el rendimiento deja de crecer en torno a **800 peticiones por segundo**. A partir de ahí, más usuarios solo alargan la cola: el tiempo medio sube casi en línea recta con los usuarios activos, como predice la ley de Little.
- **Punto de ruptura.** La capacidad máxima conforme está entre **350 y 399 usuarios simultáneos sin pausa** (APDEX 0,899), y el punto de incumplimiento entre 400 y 449 (0,805). Como la carga pico son 145 usuarios con pausas, el criterio de aceptación se cumple con margen.
- **Cuello de botella: estaciones-bici, con un matiz.** Empeoran las tres peticiones que atiende estaciones-bici (APDEX entre 0,74 y 0,79), mientras que `GET /estaciones`, que desde E3-203 sale de Redis en la pasarela, se queda en 1,000 con 7 ms de media aunque pasa por la misma pasarela. Por tanto, lo que se satura no es la pasarela, sino el proceso de estaciones-bici, que recibe el 98 % de las peticiones. En cambio, **no se puede concluir que prestamos aguante más**: los que alquilan mantienen sus pausas y prestamos solo recibe unas 1.700 peticiones en toda la prueba. Para medirlo haría falta un escenario de estrés propio de alquileres.
- **Efecto de E3-203 (#49).** Comparado con la ejecución del 29 de diciembre (antes de la #49), `GET /estaciones` pasa de un APDEX de 0,806 a 1,000, porque ya no llega a estaciones-bici. `cercanas` se queda igual (0,757 entonces y 0,736 ahora, dentro del ruido de una sola máquina): contaba las bicis disponibles en PostgreSQL en cada petición, y la caché que se quitó apenas le ahorraba trabajo.
- **Consistencia eventual.** El alquiler llega a estaciones-bici por el Outbox y Kafka en 1 o 2 segundos. En el plan, el viaje dura al menos 3 s y no ha habido ningún 409 por esta causa (los errores de la devolución son de duración). Una devolución inmediata, sin embargo, fallaría con 409 `BICICLETA_NO_DEVOLVIBLE`.

## Acciones

- **Ninguna urgente:** el MVP cumple el objetivo en la carga pico.
- **Para escalar** (a valorar en AD y en el despliegue de PC): varias instancias de estaciones-bici detrás de la pasarela, o el modo *cluster* de Node. El servicio no guarda estado en memoria, así que se puede replicar.
- **Riesgo para GAP:** con un solo proceso por servicio, una caída de estaciones-bici deja sin búsqueda, alquiler ni devolución. Esto choca con el requisito 24x7.
- **Deuda detectada:** estaciones-bici trata a todos los gestores como Básico (100 bicis) en `limites-gestor-provisional.ts`, aunque el gestor sea Premium. La prueba lo ha sacado a la luz al crear bicis.
- **Siguiente paso:** ejecutar el plan contra el entorno de AWS y como prueba periódica en el *pipeline* (Prácticas Continuas), y añadir un escenario de estrés de alquileres para medir prestamos.
