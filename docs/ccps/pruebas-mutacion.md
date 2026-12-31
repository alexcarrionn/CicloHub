# Pruebas de mutación (E3-204)

Comprueban la calidad de las pruebas unitarias, no la del código. Stryker hace cambios pequeños en el código (**mutantes**) y vuelve a pasar las pruebas. Si alguna falla, el mutante está muerto. Si pasan todas, está vivo: hay un cambio que nadie detecta.

## Cómo se ejecuta

```bash
npm run test:mutacion
```

Los módulos que se analizan están en `stryker.config.json`. El comando falla si la puntuación baja del 80 %. El informe queda en `reports/mutation/index.html`.

## Altas de gestores (E3-19 y E3-85)

Se han elegido porque deciden quién puede entrar como gestor. Medido el 29 de diciembre de 2026, antes y después de mejorar las pruebas:

| Módulo | Mutantes | Sin detectar antes | Puntuación antes | Puntuación después |
|---|---|---|---|---|
| Gestores: dominio, servicios y mappers | 208 | 13 | 93,75 % | 100 % |
| Límite de solicitudes de alta por IP | 8 | 5 | 37,5 % | 100 % |
| **Total** | **216** | **18** | **91,67 %** | **100 %** |

De los 18, 15 se han matado con pruebas nuevas y 3 están marcados como equivalentes. Los marcados no cuentan en la puntuación.

### Por qué sobrevivían

| Dónde | Mutantes | Causa | Qué se ha hecho |
|---|---|---|---|
| Límite de solicitudes por IP | 5 | Faltaba un caso | Prueba nueva |
| Mensajes de los errores | 8 | Faltaba un caso | Prueba nueva |
| Cuenta creada por otra petición a la vez | 2 | Faltaba un caso | Prueba nueva |
| Fallo al crear el usuario del gestor | 3 | Equivalentes | Marcados con su motivo |

**Límite de solicitudes por IP.** Las pruebas comprobaban cuántas solicitudes pasan y cuándo se rechaza la siguiente, pero no qué se responde. Este mutante seguía vivo:

```diff
- codigo: 'DEMASIADAS_SOLICITUDES',
+ codigo: "",
```

La prueba nueva comprueba el código, el mensaje y las cabeceras del 429, y mata los cinco.

**Mensajes de los errores.** Las pruebas miraban el tipo del error y no su texto. Como el texto llega al cliente en la respuesta, se comprueba ahora en `errores.spec.ts`.

**Cuenta creada a la vez.** Al autorizar una solicitud se comprueba dos veces que el email no tenga cuenta: antes de empezar y al guardar. Con las unitarias solo se probaba la primera:

```diff
- if (guardado.isLeft()) {
+ if (false) {
```

Es el más importante de los 18: con ese cambio, el servicio daría la solicitud por autorizada aunque la cuenta no se hubiera guardado. La prueba nueva simula que otra petición crea la cuenta entre medias, y comprueba que no se guardan ni el gestor ni el evento.

**Fallo al crear el usuario del gestor.** El servicio crea el usuario siempre con rol GESTOR y con su gestor, así que esa creación no puede fallar. La rama que trata el fallo está por seguridad y ninguna entrada llega a ella. Por eso sus mutantes se comportan igual que el original, que es la definición de mutante equivalente. Están marcados en `servicio-revision-solicitudes-impl.ts` con `// Stryker disable` y el motivo.



## Límites

- **Un mutante oculto de más.** En la rama marcada, Stryker no deja separar los tres equivalentes de un cuarto que las pruebas ya mataban (`if (true)`). Ese tampoco cuenta.
- **Solo se usan las unitarias.** La puntuación no dice nada de las pruebas de API, ni de los bloqueos e índices de la base de datos.
- **Un 100 % no significa que no haya errores.** Solo que las pruebas detectan los cambios que Stryker sabe hacer.
