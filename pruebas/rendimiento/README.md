# Pruebas de rendimiento con JMeter

Plan de JMeter (`ciclohub.jmx`) que mide la API de CicloHub a través de la pasarela (`/api/v1`) con tres escenarios: **carga normal**, **carga pico** y **estrés**. El informe HTML de JMeter calcula el **APDEX** con los umbrales de la sesión 13 de CCPS: satisfecho por debajo de 500 ms, tolerable hasta 1500 ms y frustrado a partir de ahí. Los resultados y su interpretación están en [`docs/ccps/pruebas-rendimiento.md`](../../docs/ccps/pruebas-rendimiento.md).

## Cómo se ejecuta

Hace falta **JMeter 5.6** (se descarga de [jmeter.apache.org](https://jmeter.apache.org/) y necesita Java 8 o superior) y la API en marcha con los datos de ejemplo:

```bash
cp .env.example .env        # la primera vez: JWT_SECRET y DATOS_EJEMPLO_CONTRASENA
docker compose --profile ejemplo up --build
sh pruebas/rendimiento/ejecutar.sh normal    # o pico, o estres
```

La URL base (segundo parámetro, por defecto `http://localhost:3000`) tiene que ser `http://`: el plan no usa HTTPS. Si `jmeter` no está en el `PATH`, se indica su ruta con `JMETER=/ruta/apache-jmeter-5.6.3/bin/jmeter`. El script ejecuta JMeter en línea de comandos (`-n`), como recomienda la sesión 13, y deja en `pruebas/rendimiento/resultados/<escenario>/` (no se sube al repo):

- `resultados.csv`: una fila por petición.
- `informe/index.html`: el *Dashboard Report* con el APDEX, los percentiles y las gráficas.
- `jmeter.log`.

Para abrir el plan en la interfaz y depurarlo: `jmeter -t pruebas/rendimiento/ciclohub.jmx`, con `JWT_SECRET` y `DATOS_EJEMPLO_CONTRASENA` en el entorno. El receptor *Ver árbol de resultados* está deshabilitado: guarda todo en memoria y solo sirve para depurar.

> Entre una ejecución y otra deja pasar un minuto si repites muchas: la preparación inicia sesión una vez, y la pasarela admite 10 inicios de sesión por minuto y por IP.

## Qué hace el plan

| Grupo de hilos | Qué hace | Historias |
|---|---|---|
| **Preparación** (*setUp*, 1 hilo) | Inicia sesión como `gestor.premium@example.com` y crea las estaciones (40 anclajes) y 20 bicis por estación para esta ejecución. | E3-5, E3-20, E3-21 |
| **Usuarios buscan estaciones cercanas** | `GET /estaciones/cercanas` con coordenadas de `coordenadas.csv` (*CSV Data Set*), con una pausa de 1 a 4 s. | E3-83 |
| **Usuarios alquilan y devuelven una bici** | `POST /alquileres` y `POST /alquileres/{id}/devolucion`. Cada usuario virtual usa su propia bici y la devuelve en su estación. | E3-17, E3-72 |
| **Gestor consulta su flota y emite códigos** | En orden aleatorio: estaciones, anclajes, histórico de una bici y emitir y consultar un código de activación. | E3-89, E3-110, E3-132, E3-22 |
| **Limpieza** (*tearDown*, 1 hilo) | Devuelve las bicis que quedaron alquiladas y da de baja las bicis y las estaciones de la preparación. | E3-72, E3-111, E3-109 |

Elementos de JMeter que usa (los de la sesión 13):

- **Variables** del plan (`host`, `puerto`, gestor) y **valores por defecto** de las peticiones HTTP.
- **Controladores**: simple, de orden aleatorio, *If* (no devolver si no se ha alquilado) y bucles en la preparación y la limpieza.
- **Temporizadores** aleatorios uniformes como tiempo de reflexión. La propiedad `factor_pausa` los multiplica: con `0` son usuarios rápidos, sin pausa.
- **Aserciones**: de respuesta (código HTTP y texto del cuerpo) en cada petición y una de **duración** de 1500 ms (el umbral de frustración) en todo el plan.
- **Post procesadores** *JSON Extractor* para el token, los id de las estaciones, bicis, alquileres y códigos, y *JSR223* (Groovy) para compartirlos entre grupos de hilos.
- **Receptores**: reporte resumen, informe agregado y resultado de las aserciones con solo los errores.

## Escenarios

Cada escenario es un fichero de propiedades de `escenarios/`. Las comunes, como los umbrales del APDEX, están en `rendimiento.properties`.

| Escenario | Buscan | Alquilan | Gestores | Pausas | Subida | Duración |
|---|---|---|---|---|---|---|
| `normal` | 20 | 10 | 2 | sí | 20 s | 2 min |
| `pico` (hora punta) | 100 | 40 | 5 | sí | 30 s | 3 min |
| `estres` | 600 | 40 | 5 | no (*) | 3 min | 4 min |

(*) `factor_pausa=0` quita las pausas de los que buscan estaciones. Los que alquilan mantienen las suyas (2-4 s antes de alquilar y 3-5 s de viaje), porque hacen falta para que el alquiler llegue por Kafka antes de devolver. Por eso el estrés carga sobre todo estaciones-bici y no mide el límite de prestamos.

El estrés sube los usuarios poco a poco durante 3 minutos. Así la gráfica de tiempo de respuesta frente a hilos activos del informe muestra el **punto de ruptura**: la primera carga que deja de cumplir el objetivo.

**Objetivo:** APDEX ≥ 0,85 en la carga pico. Siguiendo el Tema 11, el criterio de aceptación es que la capacidad máxima conforme sea igual o mayor que la carga pico esperada.

## Decisiones

- **Los usuarios virtuales no inician sesión.** `POST /sesiones` admite 10 intentos por minuto y por IP (protección contra fuerza bruta, OWASP A07), y cientos de usuarios desde una sola máquina se quedarían en 429. Por eso cada usuario virtual firma su propio token con `JWT_SECRET`, con el mismo algoritmo, emisor y audiencia que `usuarios` (`libs/contratos/src/seguridad/token.ts`). La pasarela sigue comprobando firma, caducidad, emisor y audiencia en cada petición. El gestor sí inicia sesión de verdad, una vez.
- **Los secretos no están en el plan.** `ejecutar.sh` lee `JWT_SECRET` y `DATOS_EJEMPLO_CONTRASENA` del `.env` y JMeter los toma del entorno, así que no aparecen en la línea de comandos ni en el `.jmx`.
- **Cada ejecución crea y da de baja sus estaciones y bicis.** Así el plan no depende de lo que haya en la base, y las bajas no cuentan para el límite de bicis del plan. Sí se quedan en la base los códigos de activación emitidos y los alquileres terminados, porque la API no tiene forma de borrarlos; si molestan, se vuelve a empezar con `docker compose down -v`. Hay que tenerlo en cuenta: estaciones-bici trata de momento a todos los gestores como Básico (100 bicis, `limites-gestor-provisional.ts`). Por eso hay como mucho 80 usuarios alquilando a la vez (4 estaciones de 20 bicis).
- **Hay pausa antes de alquilar y durante el viaje.** Además de simular al usuario, dejan tiempo a que los eventos lleguen por el Outbox y Kafka. El relay sondea cada segundo, y sin esa pausa la devolución respondería 409 porque estaciones-bici aún no sabe que la bici está alquilada.
- **La preparación y la limpieza no cuentan en el informe** (`sample_filter` en `rendimiento.properties`): no son carga de usuarios.
