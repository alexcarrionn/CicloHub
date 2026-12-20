import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { DataSource } from 'typeorm';
import { Migraciones, opcionesPostgres } from './opciones-postgres';

type EntidadTypeorm = new (...argumentos: never[]) => object;

/**
 * Conexión que usa la CLI de TypeORM para generar, aplicar y revertir las
 * migraciones de un servicio. La CLI se ejecuta con ts-node sobre el código
 * fuente, así que aquí sí se buscan las entidades con un patrón.
 *
 * @param carpetaServicio carpeta `src/` del servicio
 */
export function dataSourceCli(
  migraciones: Migraciones,
  carpetaServicio: string,
  entidadesAdicionales: EntidadTypeorm[] = [],
): DataSource {
  return new DataSource({
    ...opcionesPostgres(migraciones),
    entities: [
      join(carpetaServicio, '**', '*.entity.ts'),
      ...entidadesAdicionales,
    ],
  });
}

/**
 * Nombres de las clases de migración que hay en una carpeta, ordenados.
 * TypeORM genera ficheros `<timestamp>-<Nombre>.ts` con la clase
 * `<Nombre><timestamp>`.
 *
 * Sirve para comprobar en una prueba que la lista de migraciones del servicio
 * no se ha olvidado ninguna: la app se compila con webpack y solo aplica las
 * que están en la lista.
 */
export async function migracionesDeCarpeta(carpeta: string): Promise<string[]> {
  const ficheros = await readdir(carpeta);
  return ficheros
    .map((fichero) => /^(\d+)-(\w+)\.ts$/.exec(fichero))
    .filter((partes) => partes !== null)
    .map(([, timestamp, nombre]) => `${nombre}${timestamp}`)
    .sort();
}
