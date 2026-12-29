# Pruebas de regresión (E3-204)

Comprueban que un cambio no ha roto lo que ya funcionaba. No son pruebas nuevas: se vuelven a pasar las que ya había.

## Estrategia: selección

De las tres estrategias habituales (selección, minimización y priorización) [1] se usa la **selección**: ante un cambio se ejecutan solo las pruebas a las que puede afectar.

- **Minimización:** descartada. Obliga a borrar pruebas, y cada una comprueba un criterio de aceptación distinto.
- **Priorización:** descartada. Las unitarias tardan unos 10 segundos, así que importa poco en qué orden vayan.

La selección se usa **en local, antes de subir un cambio**. La CI sigue pasando todas las pruebas de Jest en cada PR: si la selección se deja alguna, la CI la ejecuta.

## Criterio para elegir

| Ha cambiado | Se eligen |
|---|---|
| Un fichero `.ts` | Las pruebas que lo importan, directamente o a través de otros ficheros (`jest --findRelatedTests`) |
| Una vista o un estilo de transportistas | Todas las de esa app, porque no se importan |
| `package.json`, `tsconfig`, la configuración de las pruebas de API o `db/` | Todas las de la raíz, porque afectan a todo |
| Solo documentación | Ninguna |

Los tipos de los eventos de Kafka están en `libs/contratos`, que importan los dos servicios. Por eso, si cambia un evento, se eligen las pruebas de quien lo publica y de quien lo recibe.

## Cómo se ejecuta

```bash
npm run test:regresion                    # lo que cambia respecto a main
npm run test:regresion -- --desde HEAD    # solo lo que no tiene commit
npm run test:regresion -- --api           # añade las pruebas de API (necesitan Docker)
npm run test:regresion -- --listar        # enseña las elegidas, sin ejecutarlas
```

Termina con error si falla alguna prueba. El código está en `scripts/pruebas-regresion.mjs`.

## Caso: editar y dar de baja estaciones (E3-109)

El cambio tocó 31 ficheros de `estaciones-bici`, de las peticiones de ejemplo y de los scripts. Se repite la selección sobre el código actual:

```bash
npm run test:regresion -- --desde 02644d1^ --hasta 02644d1 --listar
```

| Pruebas | ¿Elegidas? | Por qué |
|---|---|---|
| Dominio, servicio, controlador y errores de estaciones | Sí | Es el código que cambia |
| Estaciones cercanas | Sí | Tienen que dejar de mostrar las dadas de baja |
| Alta, traslado, alquiler y devolución de bicis | Sí | Usan la estación: una dada de baja no admite bicis |
| Las 13 de API de `estaciones-bici` | Sí | Arrancan el servicio entero, así que importan todo su código |
| `usuarios`, `prestamos`, `incidencias` y la pasarela | No | No importan nada de lo que cambia |
| Transportistas | No | Se comunica por HTTP. Ver los límites |

### Selección frente a ejecución completa

Medidas el 29 de diciembre de 2026 en un portátil con 16 núcleos lógicos:

| | Selección | Completa | Ahorro |
|---|---|---|---|
| Unitarias: ficheros | 20 | 147 | 86 % |
| Unitarias: pruebas | 225 | 1321 | 83 % |
| Unitarias: tiempo | 6,3 s | 10,1 s | 38 % |
| API: ficheros | 13 | 36 | 64 % |
| API: pruebas | 119 | 341 | 65 % |
| API: tiempo | 27 s | 65 s | 59 % |

En las unitarias el tiempo baja menos que el número de pruebas, porque Jest ya las reparte entre los núcleos. Donde más se nota es en las de API, que van de una en una contra la base de datos.

### ¿Detecta los fallos?

Se han introducido cinco fallos en el código de E3-109, de uno en uno. Para cada uno se han pasado las unitarias elegidas para ese fichero y después todas:

| Fallo | Pruebas que fallan en la selección | En la completa |
|---|---|---|
| Deja dar de baja una estación con bicis | 2 | 2 |
| Al editar, la estación se compara consigo misma | 2 | 2 |
| Las cercanas muestran solo las dadas de baja | 3 | 3 |
| La baja no se guarda | 1 | 1 |
| Dar de baja una estación con bicis responde 400 en vez de 409 | 1 | 1 |

La selección ha detectado los cinco, y la ejecución completa no ha encontrado ninguno más. Es lo que se llama una selección **segura** [2], aunque aquí solo está comprobado para estos cinco fallos.

## Límites

- **HTTP:** Jest sigue los `import`, y las aplicaciones se llaman entre sí por HTTP. Además, las pruebas de transportistas simulan la API de CicloHub, así que pasarían aunque cambiara una respuesta. Eso solo lo detecta Cypress contra el sistema real, y el script lo recuerda cuando cambia una de las aplicaciones que hay detrás.
- **Base de datos:** los bloqueos y los índices solo se prueban con las de API, así que si cambia la persistencia hay que añadir `--api`. Se ha comprobado quitando el bloqueo de la estación al modificarla: las unitarias elegidas pasan, y en las de API elegidas fallan 2.

