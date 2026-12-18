import type { DataSource } from 'typeorm';

/**
 * Apoyo para las pruebas de API contra PostgreSQL. Se importa desde
 * `@app/persistencia/pruebas` y no desde `@app/persistencia`, para que no
 * llegue al código de las apps.
 */

/** Las bases de datos de pruebas terminan así: las demás no se vacían nunca. */
export const SUFIJO_BASE_DE_PRUEBAS = '_test';

const NOMBRE_TABLA = /^\w+$/;

function exigirBaseDePruebas(base: string): void {
  if (!base.endsWith(SUFIJO_BASE_DE_PRUEBAS)) {
    throw new Error(
      `La base de datos "${base}" no es de pruebas (tiene que terminar en ${SUFIJO_BASE_DE_PRUEBAS}): no se sigue para no borrar sus datos`,
    );
  }
}

/**
 * URL de la base de datos de pruebas de un servicio. Cada servicio la tiene en
 * su propia variable (`DATABASE_URL_USUARIOS`…) porque las pruebas de API de
 * todos se ejecutan en el mismo proceso de Jest. Sale de `.test.env`, que
 * carga el `ConfigModule` del servicio (Jest pone `NODE_ENV=test`), o del
 * entorno de la CI.
 */
export function urlBaseDePruebas(
  variable: string,
  entorno: NodeJS.ProcessEnv = process.env,
): string {
  const url = entorno[variable];
  if (!url) {
    throw new Error(
      `Falta la variable ${variable}: copia .test.env.example a .test.env y levanta postgres-pruebas (ver CONTRIBUTING.md)`,
    );
  }
  exigirBaseDePruebas(new URL(url).pathname.slice(1));
  return url;
}

/**
 * Comprobación de seguridad: falla si la conexión no es a una base de pruebas.
 * Se llama al final del `beforeAll`, antes de vaciar nada.
 */
export async function comprobarBaseDePruebas(
  dataSource: DataSource,
): Promise<void> {
  const [{ base }] = await dataSource.query<{ base: string }[]>(
    'SELECT current_database() AS base',
  );
  exigirBaseDePruebas(base);
}

/**
 * Deja vacías las tablas de un caso para que empiece en un estado conocido.
 * Vuelve a comprobar que la base es de pruebas antes de borrar.
 */
export async function vaciarTablas(
  dataSource: DataSource,
  tablas: string[],
): Promise<void> {
  const noValida = tablas.find((tabla) => !NOMBRE_TABLA.test(tabla));
  if (noValida !== undefined) {
    throw new Error(`Nombre de tabla no válido: "${noValida}"`);
  }
  await comprobarBaseDePruebas(dataSource);
  if (tablas.length === 0) {
    return;
  }
  const lista = tablas.map((tabla) => `"${tabla}"`).join(', ');
  await dataSource.query(`TRUNCATE TABLE ${lista} RESTART IDENTITY CASCADE`);
}
